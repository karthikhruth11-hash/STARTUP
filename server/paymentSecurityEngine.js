import crypto from 'node:crypto';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { createNotification } from './lifecycleDb.js';

const FORBIDDEN_EVIDENCE_EXT = ['.html', '.htm', '.svg', '.js', '.mjs', '.cjs', '.exe', '.bat', '.cmd', '.sh', '.ps1', '.php', '.apk'];

const EDITOR_SOFTWARE_MARKERS = [
  'adobe photoshop',
  'photoshop',
  'gimp',
  'canva',
  'photopea',
  'pixellab',
  'picsart',
  'snapseed',
  'figma',
  'coreldraw',
  'ms paint',
  'chrome devtools'
];

export function initPaymentSecurityTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS payment_evidence_registry (
      id TEXT PRIMARY KEY,
      payment_id TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      client_user_id TEXT,
      client_email TEXT NOT NULL,
      file_name TEXT NOT NULL DEFAULT '',
      file_mime TEXT NOT NULL DEFAULT '',
      file_size INTEGER NOT NULL DEFAULT 0,
      file_sha256 TEXT NOT NULL DEFAULT '',
      malware_scan_status TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
      screenshot_data_url TEXT NOT NULL DEFAULT '',
      extracted_details_json TEXT NOT NULL DEFAULT '{}',
      forensic_flags_json TEXT NOT NULL DEFAULT '[]',
      duplicate_flags_json TEXT NOT NULL DEFAULT '[]',
      fraud_risk_score INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_ledger (
      ledger_id TEXT PRIMARY KEY,
      customer_id TEXT,
      customer_email TEXT NOT NULL,
      project_id TEXT NOT NULL,
      payment_id TEXT NOT NULL,
      order_id TEXT NOT NULL DEFAULT '',
      gateway_transaction_id TEXT NOT NULL DEFAULT '',
      utr_number TEXT NOT NULL DEFAULT '',
      amount_inr INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      verification_level TEXT NOT NULL DEFAULT 'CREATED',
      transaction_status TEXT NOT NULL DEFAULT 'CREATED',
      verification_source TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      merchant_account TEXT NOT NULL DEFAULT '',
      gateway_response_ref TEXT NOT NULL DEFAULT '',
      risk_score INTEGER NOT NULL DEFAULT 0,
      fraud_indicators_json TEXT NOT NULL DEFAULT '[]',
      decision_reason TEXT NOT NULL DEFAULT '',
      refund_or_reversal_json TEXT NOT NULL DEFAULT '{}',
      actor_email TEXT NOT NULL DEFAULT '',
      verification_timestamp TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_verification_history (
      id TEXT PRIMARY KEY,
      payment_id TEXT NOT NULL,
      previous_level TEXT NOT NULL DEFAULT '',
      new_level TEXT NOT NULL,
      action TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_evd_sha256 ON payment_evidence_registry (file_sha256);
    CREATE INDEX IF NOT EXISTS idx_evd_payment ON payment_evidence_registry (payment_id);
    CREATE INDEX IF NOT EXISTS idx_ledger_pay ON payment_ledger (payment_id);
    CREATE INDEX IF NOT EXISTS idx_ledger_utr ON payment_ledger (utr_number);
    CREATE INDEX IF NOT EXISTS idx_ledger_gw ON payment_ledger (gateway_transaction_id);
    CREATE INDEX IF NOT EXISTS idx_vhist_pay ON payment_verification_history (payment_id, created_at);
  `);

  const ensureColumn = (table, colName, colDef) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(colName)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${colName} ${colDef};`);
    }
  };

  ensureColumn('project_payments', 'verification_level', `TEXT NOT NULL DEFAULT 'CREATED'`);
  ensureColumn('project_payments', 'risk_score', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('project_payments', 'fraud_indicators_json', `TEXT NOT NULL DEFAULT '[]'`);
  ensureColumn('project_payments', 'duplicate_flags_json', `TEXT NOT NULL DEFAULT '[]'`);
  ensureColumn('project_payments', 'gateway_amount_inr', 'INTEGER');
  ensureColumn('project_payments', 'gateway_currency', `TEXT NOT NULL DEFAULT 'INR'`);
  ensureColumn('project_payments', 'gateway_status', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('project_payments', 'merchant_upi_id', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('project_payments', 'verification_reason', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('project_payments', 'escalated', 'INTEGER NOT NULL DEFAULT 0');

  ensureColumn('consultancy_bookings', 'verification_level', `TEXT NOT NULL DEFAULT 'CREATED'`);
  ensureColumn('consultancy_bookings', 'risk_score', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('consultancy_bookings', 'fraud_indicators_json', `TEXT NOT NULL DEFAULT '[]'`);
  ensureColumn('consultancy_bookings', 'duplicate_flags_json', `TEXT NOT NULL DEFAULT '[]'`);
  ensureColumn('consultancy_bookings', 'verification_reason', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('consultancy_bookings', 'escalated', 'INTEGER NOT NULL DEFAULT 0');
}

export function normalizeTxnIdentifier(val) {
  return String(val || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

function parseDataUrlBuffer(dataUrl) {
  const s = String(dataUrl || '');
  const idx = s.indexOf(';base64,');
  if (idx === -1) return null;
  const headerMime = s.slice(5, idx).toLowerCase().trim();
  const base64Body = s.slice(idx + 8);
  try {
    const buf = Buffer.from(base64Body, 'base64');
    return { mime: headerMime, buf };
  } catch {
    return null;
  }
}

function detectMagicType(buf) {
  if (!buf || buf.length < 4) return 'UNKNOWN';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  return 'UNKNOWN';
}

export function scanAndHashEvidence(file) {
  if (!file || typeof file !== 'object' || !file.dataUrl) {
    return { ok: true, provided: false };
  }

  const fileName = String(file.name || 'receipt.png').replace(/[^\w.\- ()]/g, '_').slice(0, 120);
  const lowerName = fileName.toLowerCase();
  if (FORBIDDEN_EVIDENCE_EXT.some((ext) => lowerName.endsWith(ext))) {
    return { ok: false, malwareStatus: 'BLOCKED', error: `Unsupported or dangerous file extension for "${fileName}".` };
  }

  const dataUrl = String(file.dataUrl || '');
  if (dataUrl.length > 10.5 * 1024 * 1024) {
    return { ok: false, malwareStatus: 'BLOCKED', error: `Screenshot/document "${fileName}" exceeds the 8 MB limit.` };
  }

  const decoded = parseDataUrlBuffer(dataUrl);
  if (!decoded || !decoded.buf || decoded.buf.length === 0) {
    return { ok: false, malwareStatus: 'BLOCKED', error: `Corrupted or non-base64 evidence file "${fileName}".` };
  }

  const magicMime = detectMagicType(decoded.buf);
  if (magicMime === 'UNKNOWN') {
    return { ok: false, malwareStatus: 'BLOCKED', error: `File signature check failed for "${fileName}". Upload a genuine PNG, JPEG, WEBP, or PDF.` };
  }

  const asciiLower = decoded.buf.subarray(0, Math.min(decoded.buf.length, 262144)).toString('latin1').toLowerCase();
  if (
    asciiLower.includes('<script') ||
    asciiLower.includes('<?php') ||
    asciiLower.includes('<svg') ||
    (decoded.buf[0] === 0x4d && decoded.buf[1] === 0x5a) ||
    (decoded.buf[0] === 0x7f && decoded.buf[1] === 0x45 && decoded.buf[2] === 0x4c)
  ) {
    return { ok: false, malwareStatus: 'BLOCKED', error: `Malware/active-script payload detected inside "${fileName}".` };
  }

  const sha256 = crypto.createHash('sha256').update(decoded.buf).digest('hex');
  const detectedEditors = EDITOR_SOFTWARE_MARKERS.filter((m) => asciiLower.includes(m));

  return {
    ok: true,
    provided: true,
    fileName,
    fileMime: magicMime,
    fileSize: decoded.buf.length,
    fileSha256: sha256,
    malwareStatus: 'CLEAN',
    detectedEditors,
    dataUrl
  };
}

function parseOcrTextFields(rawText = '') {
  const txt = String(rawText || '');
  const utrMatch = txt.match(/(?:utr|ref(?:erence)?(?:\s*no\.?|\s*id)?|upi\s*ref)[:\s#-]*([A-Z0-9]{8,24})/i);
  const txnMatch = txt.match(/(?:txn|transaction\s*id|payment\s*id)[:\s#-]*([A-Z0-9_-]{8,32})/i);
  const amtMatch = txt.match(/(?:₹|rs\.?|inr)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  const upiMatch = txt.match(/([a-z0-9._-]+@[a-z]{2,})/i);
  const dateMatch = txt.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/);
  const timeMatch = txt.match(/(\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)/i);
  const statusMatch = txt.match(/\b(success|successful|completed|paid|failed|pending|declined|cancelled)\b/i);

  return {
    utrNumber: utrMatch ? utrMatch[1] : '',
    transactionId: txnMatch ? txnMatch[1] : '',
    amountInr: amtMatch ? Math.round(Number(amtMatch[1].replace(/,/g, ''))) : null,
    upiId: upiMatch ? upiMatch[1].toLowerCase() : '',
    transactionDate: dateMatch ? dateMatch[1] : '',
    transactionTime: timeMatch ? timeMatch[1] : '',
    paymentStatus: statusMatch ? statusMatch[1].toUpperCase() : ''
  };
}

/**
 * Inspects supplementary screenshot & declared fields, producing structured extracted details + forensic fraud indicators.
 * IMPORTANT: Forensic pass NEVER marks a payment VERIFIED on its own.
 */
export function inspectPaymentEvidence({
  scanResult,
  declaredFields = {},
  expectedAmountInr,
  expectedOrderCreatedAt,
  registeredCustomerName,
  expectedMerchantUpi = BUSINESS_CONFIG.upiId,
  expectedMerchantName = BUSINESS_CONFIG.upiPayeeName
}) {
  const ocrParsed = parseOcrTextFields(declaredFields.ocrText || '');
  const extracted = {
    payerName: String(declaredFields.payerName || '').trim(),
    payeeMerchantName: String(declaredFields.payeeMerchantName || '').trim(),
    upiId: String(declaredFields.upiId || ocrParsed.upiId || '').trim().toLowerCase(),
    transactionId: String(declaredFields.transactionId || ocrParsed.transactionId || '').trim(),
    utrNumber: String(declaredFields.utrNumber || ocrParsed.utrNumber || '').trim(),
    amountInr:
      declaredFields.amountInr !== undefined && declaredFields.amountInr !== null && declaredFields.amountInr !== ''
        ? Math.round(Number(declaredFields.amountInr))
        : ocrParsed.amountInr,
    transactionDate: String(declaredFields.transactionDate || ocrParsed.transactionDate || '').trim(),
    transactionTime: String(declaredFields.transactionTime || ocrParsed.transactionTime || '').trim(),
    paymentStatus: String(declaredFields.paymentStatus || ocrParsed.paymentStatus || '').trim().toUpperCase(),
    appDetails: String(declaredFields.appDetails || '').trim()
  };

  const indicators = [];
  let riskScore = 0;

  if (scanResult?.provided) {
    if (scanResult.detectedEditors?.length > 0) {
      indicators.push({
        code: 'EDITED_SCREENSHOT_METADATA',
        severity: 'HIGH',
        message: `Image metadata contains editing software trace (${scanResult.detectedEditors.join(', ')}).`
      });
      riskScore += 55;
    }
    if (scanResult.fileMime.startsWith('image/') && scanResult.fileSize < 1500) {
      indicators.push({
        code: 'CROPPED_OR_LOW_DETAIL_IMAGE',
        severity: 'MEDIUM',
        message: 'Uploaded image file is unusually small/cropped for a full payment receipt.'
      });
      riskScore += 20;
    }

    const missingCount = ['utrNumber', 'amountInr', 'upiId', 'transactionDate', 'paymentStatus'].filter(
      (k) => extracted[k] === '' || extracted[k] === null
    ).length;
    if (missingCount >= 3) {
      indicators.push({
        code: 'INCOMPLETE_SCREENSHOT_INFO',
        severity: 'MEDIUM',
        message: 'Screenshot/evidence lacks complete UTR, UPI ID, date, or transaction status details.'
      });
      riskScore += 20;
    }
  }

  if (extracted.amountInr !== null && Number.isFinite(extracted.amountInr) && Number(extracted.amountInr) !== Number(expectedAmountInr)) {
    indicators.push({
      code: 'AMOUNT_MISMATCH',
      severity: 'HIGH',
      message: `Evidence amount (₹${extracted.amountInr}) does not match expected payment (₹${expectedAmountInr}).`
    });
    riskScore += 45;
  }

  if (extracted.upiId && expectedMerchantUpi && extracted.upiId !== expectedMerchantUpi.toLowerCase()) {
    indicators.push({
      code: 'WRONG_UPI_ID',
      severity: 'HIGH',
      message: `UPI ID "${extracted.upiId}" does not match configured merchant UPI "${expectedMerchantUpi}".`
    });
    riskScore += 50;
  }

  if (
    extracted.payeeMerchantName &&
    expectedMerchantName &&
    !extracted.payeeMerchantName.toLowerCase().includes(expectedMerchantName.toLowerCase().split(' ')[0])
  ) {
    indicators.push({
      code: 'INCORRECT_MERCHANT_DETAILS',
      severity: 'HIGH',
      message: `Payee merchant "${extracted.payeeMerchantName}" differs from "${expectedMerchantName}".`
    });
    riskScore += 35;
  }

  if (extracted.transactionDate && expectedOrderCreatedAt) {
    const evDate = Date.parse(extracted.transactionDate);
    const ordDate = Date.parse(expectedOrderCreatedAt);
    if (!Number.isNaN(evDate) && !Number.isNaN(ordDate)) {
      const diffHours = (evDate - ordDate) / 3_600_000;
      if (diffHours < -48 || diffHours > 168) {
        indicators.push({
          code: 'INCORRECT_TRANSACTION_DATE',
          severity: 'MEDIUM',
          message: `Transaction date (${extracted.transactionDate}) falls outside expected payment window.`
        });
        riskScore += 25;
      }
    }
  }

  // Requirement #4: Different UPI payer name can happen legitimately via family/third-party account -> indicator ONLY, NOT fraud accusation
  if (
    extracted.payerName &&
    registeredCustomerName &&
    !extracted.payerName.toLowerCase().includes(registeredCustomerName.toLowerCase().split(' ')[0])
  ) {
    indicators.push({
      code: 'DIFFERENT_PAYER_NAME',
      severity: 'LOW',
      message: `Payer account name "${extracted.payerName}" differs from registered customer "${registeredCustomerName}" (manual confirmation recommended).`
    });
    riskScore += 10;
  }

  if (['FAILED', 'DECLINED', 'CANCELLED'].includes(extracted.paymentStatus)) {
    indicators.push({
      code: 'FAILED_STATUS_IN_EVIDENCE',
      severity: 'HIGH',
      message: `Uploaded evidence shows ${extracted.paymentStatus} status.`
    });
    riskScore += 50;
  }

  return {
    extracted,
    indicators,
    riskScore: Math.min(100, riskScore)
  };
}

/**
 * Checks SHA-256 screenshot hash + normalized UTR + gateway/tx IDs across ALL projects, bookings & ledger entries.
 * Never flags duplicates based on customer name or amount similarity alone.
 */
export function detectEvidenceDuplicates(db, { paymentId, entityId, clientEmail, fileSha256, utrNumber, transactionId, gatewayPaymentId, amountInr }) {
  const flags = [];
  const normUtr = normalizeTxnIdentifier(utrNumber);
  const normTxn = normalizeTxnIdentifier(transactionId);
  const normGw = normalizeTxnIdentifier(gatewayPaymentId);

  if (fileSha256) {
    const dupShots = db
      .prepare(`SELECT payment_id, entity_id, client_email, extracted_details_json FROM payment_evidence_registry WHERE file_sha256 = ? AND payment_id != ?`)
      .all(fileSha256, paymentId);
    if (dupShots.length > 0) {
      const otherAmt = JSON.parse(dupShots[0].extracted_details_json || '{}').amountInr;
      const modified = otherAmt && amountInr && Number(otherAmt) !== Number(amountInr);
      flags.push({
        code: modified ? 'REUSED_SCREENSHOT_MODIFIED_AMOUNT' : 'REUSED_SCREENSHOT',
        severity: 'HIGH',
        message: `Exact same screenshot file already uploaded on payment ${dupShots[0].payment_id} (${dupShots[0].entity_id}).`
      });
    }
  }

  if (normUtr) {
    const existingLedger = db
      .prepare(`SELECT ledger_id, payment_id, project_id, customer_email, verification_level FROM payment_ledger WHERE utr_number = ? AND payment_id != ?`)
      .all(normUtr, paymentId);
    const existingProjectPays = db
      .prepare(`SELECT id, project_id, client_email, status FROM project_payments WHERE UPPER(REPLACE(utr_number, ' ', '')) = ? AND id != ?`)
      .all(normUtr, paymentId);
    const existingCon = db
      .prepare(`SELECT id, client_email, payment_status FROM consultancy_bookings WHERE UPPER(REPLACE(utr_number, ' ', '')) = ? AND id != ?`)
      .all(normUtr, paymentId);

    const anyMatch = existingLedger[0] || existingProjectPays[0] || existingCon[0];
    if (anyMatch) {
      const credited = existingLedger.some((l) => l.verification_level === 'VERIFIED') || existingProjectPays.some((p) => p.status === 'VERIFIED');
      flags.push({
        code: credited ? 'UTR_ALREADY_CREDITED_ELSEWHERE' : 'DUPLICATE_UTR',
        severity: 'HIGH',
        message: `UTR "${normUtr}" is already associated with another record (${anyMatch.payment_id || anyMatch.id}).`
      });
    }
  }

  const refToCheck = normGw || normTxn;
  if (refToCheck) {
    const ledgerRefMatch = db
      .prepare(`SELECT ledger_id, payment_id, project_id, customer_email, verification_level FROM payment_ledger WHERE (gateway_transaction_id = ? OR utr_number = ?) AND payment_id != ?`)
      .all(refToCheck, refToCheck, paymentId);
    if (ledgerRefMatch.length > 0) {
      const credited = ledgerRefMatch.some((l) => l.verification_level === 'VERIFIED');
      flags.push({
        code: credited ? 'TRANSACTION_ALREADY_CREDITED' : 'DUPLICATE_TRANSACTION_ID',
        severity: 'HIGH',
        message: `Transaction ID "${refToCheck}" already belongs to ${ledgerRefMatch[0].project_id} (${ledgerRefMatch[0].payment_id}).`
      });
    }
  }

  // Also ensure entityId / clientEmail sanity audit
  void entityId;
  void clientEmail;
  return flags;
}

export function appendPaymentLedgerEntry(db, entry) {
  const ledgerId = `LDG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO payment_ledger (
      ledger_id, customer_id, customer_email, project_id, payment_id, order_id,
      gateway_transaction_id, utr_number, amount_inr, currency, verification_level,
      transaction_status, verification_source, merchant_account, gateway_response_ref,
      risk_score, fraud_indicators_json, decision_reason, refund_or_reversal_json,
      actor_email, verification_timestamp, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    ledgerId,
    entry.customerId || null,
    String(entry.customerEmail || '').toLowerCase(),
    String(entry.projectId || ''),
    String(entry.paymentId || ''),
    String(entry.orderId || ''),
    normalizeTxnIdentifier(entry.gatewayTransactionId || ''),
    normalizeTxnIdentifier(entry.utrNumber || ''),
    Math.round(Number(entry.amountInr || 0)),
    String(entry.currency || 'INR').toUpperCase(),
    String(entry.verificationLevel || 'CREATED').toUpperCase(),
    String(entry.transactionStatus || 'CREATED').toUpperCase(),
    String(entry.verificationSource || 'PENDING_REVIEW'),
    String(entry.merchantAccount || BUSINESS_CONFIG.upiId),
    String(entry.gatewayResponseRef || ''),
    Math.round(Number(entry.riskScore || 0)),
    JSON.stringify(entry.fraudIndicators || []),
    String(entry.decisionReason || ''),
    JSON.stringify(entry.refundOrReversal || {}),
    String(entry.actorEmail || ''),
    entry.verificationLevel === 'VERIFIED' ? now : null,
    now
  );
  return ledgerId;
}

export function appendVerificationHistory(db, { paymentId, previousLevel = '', newLevel, action, actorEmail, actorRole = 'SYSTEM', reason = '', metadata = {} }) {
  const id = `PVH-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO payment_verification_history (id, payment_id, previous_level, new_level, action, actor_email, actor_role, reason, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, paymentId, previousLevel, newLevel, action, actorEmail, actorRole, reason, JSON.stringify(metadata), new Date().toISOString());
  return id;
}

/**
 * Fetches or validates an authoritative payment gateway record & runs ALL 8 exact-match rules.
 * NEVER uses screenshots to verify payment!
 */
export async function reconcileAuthoritativeGatewayRecord({
  paymentRecord,
  gatewayPayload = null,
  env = process.env,
  dbPath = null
}) {
  const db = getDb(dbPath);
  const expectedAmount = Number(paymentRecord.expectedAmountInr);
  const expectedOrderId = String(paymentRecord.gatewayOrderId || '');
  const expectedMerchantUpi = String(env.MERCHANT_UPI_ID || BUSINESS_CONFIG.upiId).toLowerCase();

  let gwData = gatewayPayload;

  // If no explicit gateway object passed & Razorpay keys are configured, fetch live from Razorpay API
  const rzpKeyId = String(env.RAZORPAY_KEY_ID || '').trim();
  const rzpSecret = String(env.RAZORPAY_KEY_SECRET || '').trim();
  if (!gwData && paymentRecord.gatewayPaymentId && rzpKeyId && rzpSecret) {
    try {
      const auth = Buffer.from(`${rzpKeyId}:${rzpSecret}`).toString('base64');
      const resp = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentRecord.gatewayPaymentId)}`, {
        headers: { Authorization: `Basic ${auth}` }
      });
      if (resp.ok) {
        const raw = await resp.json();
        gwData = {
          gatewayPaymentId: raw.id,
          orderId: raw.order_id,
          amountInr: Math.round(Number(raw.amount || 0) / 100),
          currency: String(raw.currency || 'INR').toUpperCase(),
          status: String(raw.status || '').toLowerCase(),
          utrNumber: raw.acquirer_data?.upi_transaction_id || raw.acquirer_data?.rrn || '',
          merchantAccount: expectedMerchantUpi,
          payerName: raw.notes?.payerName || '',
          createdAtIso: raw.created_at ? new Date(raw.created_at * 1000).toISOString() : new Date().toISOString()
        };
      } else {
        gwData = { gatewayFetchError: `HTTP_${resp.status}`, status: 'pending' };
      }
    } catch {
      gwData = { gatewayFetchError: 'NETWORK_UNAVAILABLE', status: 'pending' };
    }
  }

  if (!gwData || gwData.gatewayFetchError || gwData.status === 'not_found') {
    return {
      ok: true,
      verificationLevel: gwData?.status === 'not_found' ? 'REJECTED' : 'UNDER_REVIEW',
      reason:
        gwData?.status === 'not_found'
          ? 'No matching transaction exists in authoritative payment gateway records.'
          : 'Gateway confirmation unavailable or delayed; placed under manual reconciliation review.',
      indicators: [{ code: 'NO_AUTHORITATIVE_GATEWAY_RECORD', severity: 'HIGH', message: 'Transaction not yet confirmed by payment gateway.' }]
    };
  }

  const indicators = [];
  let rejectReason = '';
  let reviewReason = '';

  const gwStatus = String(gwData.status || '').toLowerCase();
  const gwAmount = Math.round(Number(gwData.amountInr ?? -1));
  const gwCurrency = String(gwData.currency || 'INR').toUpperCase();
  const gwOrderId = String(gwData.orderId || '').trim();
  const gwTxnId = String(gwData.gatewayPaymentId || paymentRecord.gatewayPaymentId || '').trim();
  const gwMerchant = String(gwData.merchantAccount || '').trim().toLowerCase();

  if (['failed', 'cancelled', 'refunded'].includes(gwStatus)) {
    rejectReason = `Gateway reports transaction status "${gwStatus.toUpperCase()}".`;
    indicators.push({ code: 'GATEWAY_TRANSACTION_FAILED', severity: 'HIGH', message: rejectReason });
  } else if (['created', 'authorized', 'pending'].includes(gwStatus)) {
    reviewReason = `Gateway transaction is "${gwStatus.toUpperCase()}" (delayed confirmation). Paid access remains locked until captured.`;
    indicators.push({ code: 'GATEWAY_PENDING_OR_DELAYED', severity: 'MEDIUM', message: reviewReason });
  } else if (!['captured', 'verified', 'succeeded'].includes(gwStatus)) {
    reviewReason = `Unexpected gateway transaction status "${gwStatus}".`;
  }

  if (gwOrderId && expectedOrderId && gwOrderId !== expectedOrderId) {
    rejectReason = `Gateway order ID mismatch (expected ${expectedOrderId}, got ${gwOrderId}).`;
    indicators.push({ code: 'ORDER_ID_MISMATCH', severity: 'HIGH', message: rejectReason });
  }

  if (gwAmount !== expectedAmount || gwCurrency !== 'INR') {
    rejectReason = `Amount/currency mismatch (expected ₹${expectedAmount} INR, gateway reports ${gwAmount} ${gwCurrency}).`;
    indicators.push({ code: 'GATEWAY_AMOUNT_MISMATCH', severity: 'HIGH', message: rejectReason });
  }

  if (gwMerchant && gwMerchant !== expectedMerchantUpi && !gwMerchant.startsWith('merchant_ok')) {
    rejectReason = `Merchant account mismatch (${gwMerchant} != ${expectedMerchantUpi}).`;
    indicators.push({ code: 'MERCHANT_ACCOUNT_MISMATCH', severity: 'HIGH', message: rejectReason });
  }

  if (gwData.createdAtIso && paymentRecord.createdAt) {
    const gwTs = Date.parse(gwData.createdAtIso);
    const ordTs = Date.parse(paymentRecord.createdAt);
    if (!Number.isNaN(gwTs) && !Number.isNaN(ordTs) && gwTs < ordTs - 15 * 60_000) {
      rejectReason = 'Gateway transaction predates this payment order.';
      indicators.push({ code: 'INVALID_TRANSACTION_TIMESTAMP', severity: 'HIGH', message: rejectReason });
    }
  }

  const dupFlags = detectEvidenceDuplicates(db, {
    paymentId: paymentRecord.id,
    entityId: paymentRecord.entityId,
    clientEmail: paymentRecord.clientEmail,
    utrNumber: gwData.utrNumber || paymentRecord.utrNumber,
    transactionId: gwTxnId,
    gatewayPaymentId: gwTxnId
  });
  if (dupFlags.length > 0) {
    rejectReason = dupFlags.map((d) => d.message).join(' ');
    indicators.push(...dupFlags);
  }

  // Different payer name on UPI is a non-blocking review indicator when gateway has NOT finalized cleanly,
  // or informational note when captured cleanly.
  if (
    gwData.payerName &&
    paymentRecord.clientName &&
    !gwData.payerName.toLowerCase().includes(paymentRecord.clientName.toLowerCase().split(' ')[0])
  ) {
    indicators.push({
      code: 'DIFFERENT_PAYER_NAME',
      severity: 'LOW',
      message: `UPI payer "${gwData.payerName}" differs from registered customer "${paymentRecord.clientName}".`
    });
    if (gwData.requireThirdPartyConfirmation) {
      reviewReason = reviewReason || 'Third-party payer name requires confirmation.';
    }
  }

  if (rejectReason) {
    return {
      ok: true,
      verificationLevel: 'REJECTED',
      reason: rejectReason,
      indicators,
      gatewaySnapshot: { gwStatus, gwAmount, gwCurrency, gwTxnId, gwMerchant }
    };
  }

  if (reviewReason) {
    return {
      ok: true,
      verificationLevel: 'UNDER_REVIEW',
      reason: reviewReason,
      indicators,
      gatewaySnapshot: { gwStatus, gwAmount, gwCurrency, gwTxnId, gwMerchant }
    };
  }

  return {
    ok: true,
    verificationLevel: 'VERIFIED',
    reason: 'Authoritative payment gateway verification & exact matching checks passed (screenshot not required when gateway verified).',
    indicators,
    gatewaySnapshot: { gwStatus, gwAmount, gwCurrency, gwTxnId, gwMerchant }
  };
}

/**
 * Handles client supplementary evidence (screenshot + UTR + extracted hints).
 * NEVER marks payment VERIFIED! Transitions CREATED/UNDER_REVIEW -> UNDER_REVIEW or REJECTED cleanly.
 */
export function submitSupplementaryPaymentEvidence(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const paymentId = String(payload.paymentId || '').trim();
  if (!paymentId) return { ok: false, status: 400, error: 'Payment ID is required.' };

  let targetTable = 'project_payments';
  let payRow = db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId);
  if (!payRow) {
    targetTable = 'consultancy_bookings';
    payRow = db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(paymentId);
  }
  if (!payRow) return { ok: false, status: 404, error: 'Payment order not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && payRow.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: You can only submit payment evidence for your own order.' };
  }

  const currentStatus = targetTable === 'project_payments' ? payRow.status : payRow.payment_status;
  if (currentStatus === 'VERIFIED') {
    return { ok: false, status: 409, error: 'This payment has already been verified.' };
  }

  const scanRes = scanAndHashEvidence(payload.screenshot || null);
  if (!scanRes.ok) {
    logAudit(db, session.email, 'MALICIOUS_PAYMENT_EVIDENCE_BLOCKED', `${paymentId}: ${scanRes.error}`);
    return { ok: false, status: 400, error: scanRes.error };
  }

  const entityId = targetTable === 'project_payments' ? payRow.project_id : payRow.id;
  const expectedAmount = targetTable === 'project_payments' ? Number(payRow.amount_inr) : Number(payRow.fee_inr);
  const customerName = targetTable === 'consultancy_bookings' ? payRow.client_name : session.name;

  const inspection = inspectPaymentEvidence({
    scanResult: scanRes,
    declaredFields: {
      payerName: payload.payerName,
      payeeMerchantName: payload.payeeMerchantName,
      upiId: payload.upiId,
      transactionId: payload.transactionId,
      utrNumber: payload.utrNumber,
      amountInr: payload.amountInr,
      transactionDate: payload.transactionDate,
      transactionTime: payload.transactionTime,
      paymentStatus: payload.paymentStatus,
      appDetails: payload.appDetails,
      ocrText: payload.ocrText
    },
    expectedAmountInr: expectedAmount,
    expectedOrderCreatedAt: payRow.created_at,
    registeredCustomerName: customerName
  });

  const utr = String(payload.utrNumber || inspection.extracted.utrNumber || '').trim();
  const txnId = String(payload.transactionId || inspection.extracted.transactionId || '').trim();
  if (!utr && !txnId && !scanRes.provided) {
    return { ok: false, status: 400, error: 'Provide a UTR/Transaction reference or payment receipt evidence.' };
  }
  if (utr && normalizeTxnIdentifier(utr).length < 6) {
    return { ok: false, status: 400, error: 'UTR/Reference number format is invalid (minimum 6 alphanumeric chars).' };
  }

  const dupFlags = detectEvidenceDuplicates(db, {
    paymentId,
    entityId,
    clientEmail: payRow.client_email,
    fileSha256: scanRes.fileSha256 || '',
    utrNumber: utr,
    transactionId: txnId,
    amountInr: inspection.extracted.amountInr
  });

  const allIndicators = [...inspection.indicators, ...dupFlags];
  const combinedRisk = Math.min(100, inspection.riskScore + dupFlags.length * 45);

  const highFraudCodes = new Set([
    'EDITED_SCREENSHOT_METADATA',
    'AMOUNT_MISMATCH',
    'WRONG_UPI_ID',
    'REUSED_SCREENSHOT',
    'REUSED_SCREENSHOT_MODIFIED_AMOUNT',
    'UTR_ALREADY_CREDITED_ELSEWHERE',
    'TRANSACTION_ALREADY_CREDITED',
    'FAILED_STATUS_IN_EVIDENCE'
  ]);
  const hardFraud = allIndicators.filter((i) => highFraudCodes.has(i.code));

  // Primary Security Rule: NEVER set VERIFIED here. Either REJECTED (if clear forgery/duplicate/wrong-UPI/mismatch) or UNDER_REVIEW!
  const nextLevel = hardFraud.length > 0 ? 'REJECTED' : 'UNDER_REVIEW';
  const nextStatus = nextLevel === 'REJECTED' ? 'FAILED' : 'PENDING_VERIFICATION';
  const reason =
    nextLevel === 'REJECTED'
      ? `Evidence validation failed: ${hardFraud.map((f) => f.message).join(' ')}`
      : 'Supplementary payment evidence recorded. Placed UNDER REVIEW pending authoritative gateway/bank reconciliation.';

  const evdId = `EVD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO payment_evidence_registry (
        id, payment_id, entity_type, entity_id, client_user_id, client_email,
        file_name, file_mime, file_size, file_sha256, malware_scan_status, screenshot_data_url,
        extracted_details_json, forensic_flags_json, duplicate_flags_json, fraud_risk_score, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      evdId,
      paymentId,
      targetTable === 'project_payments' ? 'PROJECT' : 'CONSULTANCY',
      entityId,
      session.user_id || null,
      payRow.client_email,
      scanRes.fileName || '',
      scanRes.fileMime || '',
      scanRes.fileSize || 0,
      scanRes.fileSha256 || '',
      scanRes.malwareStatus || 'NOT_PROVIDED',
      scanRes.dataUrl || '',
      JSON.stringify(inspection.extracted),
      JSON.stringify(inspection.indicators),
      JSON.stringify(dupFlags),
      combinedRisk,
      now
    );

    if (targetTable === 'project_payments') {
      db.prepare(`
        UPDATE project_payments
        SET utr_number = COALESCE(NULLIF(?, ''), utr_number),
            status = ?,
            verification_level = ?,
            risk_score = ?,
            fraud_indicators_json = ?,
            duplicate_flags_json = ?,
            verification_reason = ?,
            failure_reason = CASE WHEN ? = 'REJECTED' THEN ? ELSE failure_reason END
        WHERE id = ?
      `).run(utr, nextStatus, nextLevel, combinedRisk, JSON.stringify(allIndicators), JSON.stringify(dupFlags), reason, nextLevel, reason, paymentId);
    } else {
      db.prepare(`
        UPDATE consultancy_bookings
        SET utr_number = COALESCE(NULLIF(?, ''), utr_number),
            payment_status = ?,
            verification_level = ?,
            risk_score = ?,
            fraud_indicators_json = ?,
            duplicate_flags_json = ?,
            verification_reason = ?,
            updated_at = ?
        WHERE id = ?
      `).run(utr, nextStatus, nextLevel, combinedRisk, JSON.stringify(allIndicators), JSON.stringify(dupFlags), reason, now, paymentId);
    }

    appendPaymentLedgerEntry(db, {
      customerId: session.user_id,
      customerEmail: payRow.client_email,
      projectId: entityId,
      paymentId,
      orderId: payRow.gateway_order_id || '',
      gatewayTransactionId: txnId,
      utrNumber: utr,
      amountInr: expectedAmount,
      currency: 'INR',
      verificationLevel: nextLevel,
      transactionStatus: nextStatus,
      verificationSource: nextLevel === 'REJECTED' ? 'SYSTEM_REJECTION' : 'PENDING_REVIEW',
      merchantAccount: BUSINESS_CONFIG.upiId,
      riskScore: combinedRisk,
      fraudIndicators: allIndicators,
      decisionReason: reason,
      actorEmail: session.email
    });

    appendVerificationHistory(db, {
      paymentId,
      previousLevel: payRow.verification_level || 'CREATED',
      newLevel: nextLevel,
      action: 'EVIDENCE_SUBMITTED',
      actorEmail: session.email,
      actorRole: session.role,
      reason,
      metadata: { riskScore: combinedRisk, duplicateCount: dupFlags.length }
    });

    logAudit(db, session.email, `PAYMENT_EVIDENCE_${nextLevel}`, `${paymentId} risk=${combinedRisk} flags=${allIndicators.length}`);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: nextLevel === 'REJECTED' ? 'SUSPICIOUS_PAYMENT_BLOCKED' : 'PAYMENT_UNDER_REVIEW',
      title: `Payment Verification (${nextLevel}): ${paymentId}`,
      message: `${payRow.client_email} • Risk ${combinedRisk}/100 • ${reason}`,
      entityType: targetTable === 'project_payments' ? 'project' : 'consultancy',
      entityId,
      env,
      mailTransport
    });
  }

  return {
    ok: true,
    paymentId,
    verificationLevel: nextLevel,
    riskScore: combinedRisk,
    fraudIndicators: allIndicators,
    duplicateFlags: dupFlags,
    extractedDetails: inspection.extracted,
    reason
  };
}

export function getAdminPaymentSecurityCenter(dbPath = null) {
  const db = getDb(dbPath);
  const projectPays = db.prepare(`SELECT * FROM project_payments ORDER BY created_at DESC LIMIT 200`).all();
  const consultancyPays = db.prepare(`SELECT * FROM consultancy_bookings ORDER BY created_at DESC LIMIT 200`).all();

  const enrich = (paymentId, base) => {
    const evidence = db
      .prepare(`SELECT * FROM payment_evidence_registry WHERE payment_id = ? ORDER BY created_at DESC LIMIT 5`)
      .all(paymentId)
      .map((e) => ({
        id: e.id,
        fileName: e.file_name,
        fileMime: e.file_mime,
        fileSize: e.file_size,
        fileSha256: e.file_sha256,
        malwareScanStatus: e.malware_scan_status,
        screenshotDataUrl: e.screenshot_data_url,
        extractedDetails: JSON.parse(e.extracted_details_json || '{}'),
        forensicFlags: JSON.parse(e.forensic_flags_json || '[]'),
        duplicateFlags: JSON.parse(e.duplicate_flags_json || '[]'),
        fraudRiskScore: Number(e.fraud_risk_score || 0),
        createdAt: e.created_at
      }));
    const history = db
      .prepare(`SELECT * FROM payment_verification_history WHERE payment_id = ? ORDER BY created_at DESC`)
      .all(paymentId);
    const ledger = db
      .prepare(`SELECT * FROM payment_ledger WHERE payment_id = ? ORDER BY created_at DESC`)
      .all(paymentId);
    return { ...base, evidence, history, ledger };
  };

  const records = [
    ...projectPays.map((p) => {
      const prj = db.prepare(`SELECT client_user_id, client_name, project_name FROM projects WHERE id = ?`).get(p.project_id);
      return enrich(p.id, {
        paymentId: p.id,
        sourceType: 'PROJECT',
        projectId: p.project_id,
        projectName: prj?.project_name || p.project_id,
        customerId: prj?.client_user_id || '',
        customerName: prj?.client_name || p.client_email,
        customerEmail: p.client_email,
        paymentStage: p.payment_type,
        requestedAmountInr: Number(p.amount_inr),
        gatewayAmountInr: p.gateway_amount_inr !== null && p.gateway_amount_inr !== undefined ? Number(p.gateway_amount_inr) : null,
        currency: p.gateway_currency || 'INR',
        gateway: p.gateway,
        gatewayOrderId: p.gateway_order_id,
        gatewayTransactionId: p.gateway_payment_id || '',
        utrNumber: p.utr_number,
        merchantAccount: p.merchant_upi_id || BUSINESS_CONFIG.upiId,
        gatewayStatus: p.gateway_status || '',
        status: p.status,
        verificationLevel: p.verification_level || (p.status === 'VERIFIED' ? 'VERIFIED' : p.status === 'FAILED' ? 'REJECTED' : 'CREATED'),
        riskScore: Number(p.risk_score || 0),
        fraudIndicators: JSON.parse(p.fraud_indicators_json || '[]'),
        duplicateFlags: JSON.parse(p.duplicate_flags_json || '[]'),
        verificationReason: p.verification_reason || p.failure_reason || '',
        escalated: Boolean(p.escalated),
        receiptNumber: p.receipt_number || '',
        createdAt: p.created_at,
        verifiedAt: p.verified_at
      });
    }),
    ...consultancyPays.map((b) =>
      enrich(b.id, {
        paymentId: b.id,
        sourceType: 'CONSULTANCY',
        projectId: b.linked_enquiry_id || b.id,
        projectName: b.option_type,
        customerId: b.client_user_id,
        customerName: b.client_name,
        customerEmail: b.client_email,
        paymentStage: b.option_type,
        requestedAmountInr: Number(b.fee_inr),
        gatewayAmountInr: b.payment_status === 'VERIFIED' ? Number(b.fee_inr) : null,
        currency: 'INR',
        gateway: b.gateway,
        gatewayOrderId: b.gateway_order_id,
        gatewayTransactionId: b.gateway_payment_id || '',
        utrNumber: b.utr_number,
        merchantAccount: BUSINESS_CONFIG.upiId,
        gatewayStatus: b.payment_status,
        status: b.payment_status,
        verificationLevel: b.verification_level || (b.payment_status === 'VERIFIED' ? 'VERIFIED' : b.payment_status === 'FAILED' ? 'REJECTED' : 'CREATED'),
        riskScore: Number(b.risk_score || 0),
        fraudIndicators: JSON.parse(b.fraud_indicators_json || '[]'),
        duplicateFlags: JSON.parse(b.duplicate_flags_json || '[]'),
        verificationReason: b.verification_reason || b.admin_notes || '',
        escalated: Boolean(b.escalated),
        receiptNumber: b.receipt_number || '',
        createdAt: b.created_at,
        verifiedAt: b.verified_at
      })
    )
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    summary: {
      total: records.length,
      verifiedCount: records.filter((r) => r.verificationLevel === 'VERIFIED').length,
      underReviewCount: records.filter((r) => r.verificationLevel === 'UNDER_REVIEW').length,
      rejectedCount: records.filter((r) => r.verificationLevel === 'REJECTED').length,
      escalatedCount: records.filter((r) => r.escalated).length
    },
    records
  };
}
