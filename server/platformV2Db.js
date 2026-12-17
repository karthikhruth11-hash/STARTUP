import crypto from 'node:crypto';
import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminEmail, isAuthorizedAdminSession, logAudit } from './db.js';
import { encryptSensitiveText, maskSecretTail } from './cryptoUtils.js';
import { emitRealtimeEventToEmails } from './realtimeBus.js';
import {
  transferRepositoryToCompany,
  verifyGithubRepositoryAccess,
  verifyOrCreateVercelDeployment
} from './githubVercelService.js';
import { createNotification, getEmployeeByEmail, sanitizeAttachments } from './lifecycleDb.js';
import {
  appendPaymentLedgerEntry,
  appendVerificationHistory,
  detectEvidenceDuplicates,
  initPaymentSecurityTables
} from './paymentSecurityEngine.js';
import { initEnterpriseTables } from './enterpriseMigrations.js';

export function initPlatformV2Tables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS consultancy_bookings (
      id TEXT PRIMARY KEY,
      client_user_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      client_name TEXT NOT NULL,
      option_type TEXT NOT NULL,
      fee_inr INTEGER NOT NULL,
      gateway TEXT NOT NULL DEFAULT 'razorpay',
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      gateway_signature TEXT,
      utr_number TEXT NOT NULL DEFAULT '',
      idempotency_key TEXT UNIQUE,
      payment_status TEXT NOT NULL DEFAULT 'CREATED',
      verified_by_server INTEGER NOT NULL DEFAULT 0,
      receipt_number TEXT,
      chat_unlocked INTEGER NOT NULL DEFAULT 0,
      workflow_unlocked INTEGER NOT NULL DEFAULT 0,
      requirements_json TEXT NOT NULL DEFAULT '{}',
      admin_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'AWAITING_PAYMENT',
      linked_enquiry_id TEXT,
      created_at TEXT NOT NULL,
      verified_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_progress_updates (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      progress_percent INTEGER NOT NULL,
      stage_label TEXT NOT NULL,
      explanation TEXT NOT NULL DEFAULT '',
      preview_url TEXT NOT NULL DEFAULT '',
      screenshots_json TEXT NOT NULL DEFAULT '[]',
      is_50_milestone_report INTEGER NOT NULL DEFAULT 0,
      approved_by_admin INTEGER NOT NULL DEFAULT 0,
      visible_to_client INTEGER NOT NULL DEFAULT 1,
      created_by_email TEXT NOT NULL,
      created_by_role TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_repo_submissions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      employee_email TEXT NOT NULL,
      repo_url TEXT NOT NULL,
      repo_owner TEXT NOT NULL DEFAULT '',
      repo_name TEXT NOT NULL DEFAULT '',
      branch TEXT NOT NULL DEFAULT 'main',
      commit_sha TEXT NOT NULL DEFAULT '',
      commit_message TEXT NOT NULL DEFAULT '',
      submission_version TEXT NOT NULL DEFAULT 'v1.0.0',
      notes TEXT NOT NULL DEFAULT '',
      access_verified INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
      verification_details_json TEXT NOT NULL DEFAULT '{}',
      admin_review_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      admin_feedback TEXT NOT NULL DEFAULT '',
      transfer_status TEXT NOT NULL DEFAULT 'NONE',
      company_repo_url TEXT NOT NULL DEFAULT '',
      company_commit_sha TEXT NOT NULL DEFAULT '',
      vercel_deployment_id TEXT NOT NULL DEFAULT '',
      vercel_preview_url TEXT NOT NULL DEFAULT '',
      client_visible INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_payment_requests (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      employee_email TEXT NOT NULL,
      milestone_stage TEXT NOT NULL DEFAULT 'COMPLETION',
      requested_amount_inr INTEGER NOT NULL,
      payout_method TEXT NOT NULL DEFAULT 'UPI',
      payout_details_encrypted TEXT NOT NULL DEFAULT '',
      payout_details_masked TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING',
      admin_note TEXT NOT NULL DEFAULT '',
      transaction_reference TEXT NOT NULL DEFAULT '',
      receipt_number TEXT,
      reviewed_by TEXT,
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      client_user_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      client_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General Support',
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Standard',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'OPEN',
      admin_response TEXT NOT NULL DEFAULT '',
      resolved_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_webhook_events (
      event_key TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      processed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_payment_milestones (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      stage_code TEXT NOT NULL DEFAULT 'CUSTOM',
      title TEXT NOT NULL,
      percentage REAL NOT NULL DEFAULT 0,
      amount_inr INTEGER NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'PENDING',
      payment_id TEXT,
      due_date TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Safe incremental column migrations for existing databases (preserving all existing records)
  const ensureColumn = (table, colName, colDef) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(colName)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${colName} ${colDef};`);
    }
  };

  ensureColumn('company_financial_settings', 'standard_chat_fee_inr', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('company_financial_settings', 'standard_chat_enabled', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('company_financial_settings', 'advanced_consultancy_fee_inr', 'INTEGER NOT NULL DEFAULT 100');
  ensureColumn('company_financial_settings', 'advanced_consultancy_enabled', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('company_financial_settings', 'standard_chat_eligibility', `TEXT NOT NULL DEFAULT 'All clients seeking initial project scope & quote clarification'`);
  ensureColumn('company_financial_settings', 'advanced_consultancy_eligibility', `TEXT NOT NULL DEFAULT 'Enterprise apps, AI systems, SaaS platforms & bespoke multi-module builds'`);

  ensureColumn('projects', 'quotation_status', `TEXT NOT NULL DEFAULT 'APPROVED'`);
  ensureColumn('projects', 'milestone_50_notified', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('projects', 'company_repo_url', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('projects', 'vercel_preview_url', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('projects', 'vercel_production_url', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('projects', 'github_transfer_status', `TEXT NOT NULL DEFAULT 'NONE'`);
  ensureColumn('projects', 'client_repo_visible', 'INTEGER NOT NULL DEFAULT 0');

  ensureColumn('project_payment_milestones', 'stage_code', `TEXT NOT NULL DEFAULT 'CUSTOM'`);
  ensureColumn('project_payment_milestones', 'percentage', 'REAL NOT NULL DEFAULT 0');
  ensureColumn('project_payment_milestones', 'amount_inr', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('project_payment_milestones', 'payment_status', `TEXT NOT NULL DEFAULT 'PENDING'`);
  ensureColumn('project_payment_milestones', 'payment_id', 'TEXT');

  // Performance composite indexes for 100k+ scale readiness
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_projects_client_status ON projects (client_email, status);
    CREATE INDEX IF NOT EXISTS idx_projects_emp_status ON projects (assigned_employee_id, status);
    CREATE INDEX IF NOT EXISTS idx_payments_proj_status ON project_payments (project_id, status);
    CREATE INDEX IF NOT EXISTS idx_messages_thread ON private_messages (project_id, channel_type, created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications (recipient_email, is_read, created_at);
    CREATE INDEX IF NOT EXISTS idx_consultancy_client ON consultancy_bookings (client_email, status);
    CREATE INDEX IF NOT EXISTS idx_support_client ON support_tickets (client_email, status);
    CREATE INDEX IF NOT EXISTS idx_repo_proj ON project_repo_submissions (project_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_payout_req_emp ON employee_payment_requests (employee_id, status);
    CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_logs (timestamp);
  `);

  initPaymentSecurityTables(db);
  initEnterpriseTables(db);
}

// ============================================================================
// MODULE 1: ENTRY ACCESS OPTIONS (₹1 STANDARD CHAT vs ₹100 ADVANCED CONSULTANCY)
// ============================================================================
export function getEntryConsultancyConfig(dbPath = null) {
  const db = getDb(dbPath);
  const row = db.prepare(`SELECT * FROM company_financial_settings WHERE id = 'default'`).get() || {};
  return {
    standardChatEnabled: Boolean(row.standard_chat_enabled ?? 1),
    standardChatFeeInr: Number(row.standard_chat_fee_inr ?? 1),
    standardChatEligibility: String(
      row.standard_chat_eligibility || 'All clients seeking initial project scope & quote clarification'
    ),
    advancedConsultancyEnabled: Boolean(row.advanced_consultancy_enabled ?? 1),
    advancedConsultancyFeeInr: Number(row.advanced_consultancy_fee_inr ?? 100),
    advancedConsultancyEligibility: String(
      row.advanced_consultancy_eligibility || 'Enterprise apps, AI systems, SaaS platforms & bespoke multi-module builds'
    )
  };
}

export function adminUpdateEntryConsultancyConfig(payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const current = getEntryConsultancyConfig(dbPath);
  const stdFee = Math.round(Number(payload.standardChatFeeInr ?? current.standardChatFeeInr));
  const advFee = Math.round(Number(payload.advancedConsultancyFeeInr ?? current.advancedConsultancyFeeInr));
  if (!Number.isFinite(stdFee) || stdFee < 1 || !Number.isFinite(advFee) || advFee < 1) {
    return { ok: false, status: 400, error: 'Entry service fees must be at least ₹1.' };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE company_financial_settings
    SET standard_chat_enabled = ?, standard_chat_fee_inr = ?, standard_chat_eligibility = ?,
        advanced_consultancy_enabled = ?, advanced_consultancy_fee_inr = ?, advanced_consultancy_eligibility = ?,
        updated_at = ?
    WHERE id = 'default'
  `).run(
    payload.standardChatEnabled === false ? 0 : 1,
    stdFee,
    String(payload.standardChatEligibility ?? current.standardChatEligibility).trim(),
    payload.advancedConsultancyEnabled === false ? 0 : 1,
    advFee,
    String(payload.advancedConsultancyEligibility ?? current.advancedConsultancyEligibility).trim(),
    now
  );

  logAudit(db, adminEmail, 'ENTRY_CONFIG_UPDATED', `Updated entry options: Chat=₹${stdFee}, Consultancy=₹${advFee}`);
  return { ok: true, config: getEntryConsultancyConfig(dbPath) };
}

function serializeBookingRow(b) {
  return {
    id: b.id,
    clientUserId: b.client_user_id,
    clientEmail: b.client_email,
    clientName: b.client_name,
    optionType: b.option_type,
    feeInr: Number(b.fee_inr),
    gateway: b.gateway,
    gatewayOrderId: b.gateway_order_id,
    gatewayPaymentId: b.gateway_payment_id,
    utrNumber: b.utr_number,
    paymentStatus: b.payment_status,
    verifiedByServer: Boolean(b.verified_by_server),
    verificationLevel: b.verification_level || (b.payment_status === 'VERIFIED' ? 'VERIFIED' : b.payment_status === 'FAILED' ? 'REJECTED' : b.payment_status === 'PENDING_VERIFICATION' ? 'UNDER_REVIEW' : 'CREATED'),
    riskScore: Number(b.risk_score || 0),
    fraudIndicators: JSON.parse(b.fraud_indicators_json || '[]'),
    duplicateFlags: JSON.parse(b.duplicate_flags_json || '[]'),
    verificationReason: b.verification_reason || b.admin_notes || '',
    escalated: Boolean(b.escalated),
    receiptNumber: b.receipt_number,
    chatUnlocked: Boolean(b.chat_unlocked),
    workflowUnlocked: Boolean(b.workflow_unlocked),
    requirements: JSON.parse(b.requirements_json || '{}'),
    adminNotes: b.admin_notes,
    status: b.status,
    linkedEnquiryId: b.linked_enquiry_id,
    createdAt: b.created_at,
    verifiedAt: b.verified_at,
    updatedAt: b.updated_at
  };
}

export async function createConsultancyBookingOrder(session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (String(session.role || '').toUpperCase() === 'EMPLOYEE') {
    return { ok: false, status: 403, error: 'Employees cannot create client consultancy bookings.' };
  }

  const optionType = String(payload.optionType || '').toUpperCase().trim();
  if (optionType !== 'STANDARD_CHAT' && optionType !== 'ADVANCED_CONSULTANCY') {
    return { ok: false, status: 400, error: 'Select a single option: STANDARD_CHAT or ADVANCED_CONSULTANCY.' };
  }

  const cfg = getEntryConsultancyConfig(dbPath);
  if (optionType === 'STANDARD_CHAT' && !cfg.standardChatEnabled) {
    return { ok: false, status: 403, error: 'Standard Project Chat entry is currently disabled by administrator.' };
  }
  if (optionType === 'ADVANCED_CONSULTANCY' && !cfg.advancedConsultancyEnabled) {
    return { ok: false, status: 403, error: 'Advanced Consultancy booking is currently disabled by administrator.' };
  }

  const feeInr = optionType === 'STANDARD_CHAT' ? cfg.standardChatFeeInr : cfg.advancedConsultancyFeeInr;
  const idempotencyKey = String(payload.idempotencyKey || `${session.user_id}:${optionType}:${crypto.randomBytes(6).toString('hex')}`).trim();
  const existing = db.prepare('SELECT * FROM consultancy_bookings WHERE idempotency_key = ?').get(idempotencyKey);
  if (existing) {
    return { ok: true, booking: serializeBookingRow(existing), duplicateBlocked: true };
  }

  const bookingId = `CON-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const gateway = String(payload.gateway || 'razorpay').toLowerCase();
  let gatewayOrderId = `order_con_${crypto.randomBytes(8).toString('hex')}`;
  let razorpayEnabled = false;

  const rzpKeyId = String(env.RAZORPAY_KEY_ID || '').trim();
  const rzpSecret = String(env.RAZORPAY_KEY_SECRET || '').trim();
  if (gateway === 'razorpay' && rzpKeyId && rzpSecret) {
    razorpayEnabled = true;
    try {
      const auth = Buffer.from(`${rzpKeyId}:${rzpSecret}`).toString('base64');
      const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: feeInr * 100,
          currency: 'INR',
          receipt: bookingId,
          notes: { bookingId, optionType }
        })
      });
      if (rzpResp.ok) {
        const rzpJson = await rzpResp.json();
        gatewayOrderId = rzpJson.id || gatewayOrderId;
      }
    } catch {
      // Keep authoritative server fallback ID
    }
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO consultancy_bookings (
      id, client_user_id, client_email, client_name, option_type, fee_inr,
      gateway, gateway_order_id, idempotency_key, payment_status, verified_by_server,
      chat_unlocked, workflow_unlocked, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CREATED', 0, 0, 0, 'AWAITING_PAYMENT', ?, ?)
  `).run(bookingId, session.user_id, String(session.email).toLowerCase(), session.name, optionType, feeInr, gateway, gatewayOrderId, idempotencyKey, now, now);

  logAudit(db, session.email, 'CONSULTANCY_ORDER_CREATED', `Created ${optionType} booking ${bookingId} for ₹${feeInr}`);
  return {
    ok: true,
    booking: serializeBookingRow(db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(bookingId)),
    gatewayConfig: { razorpayEnabled, razorpayKeyId: razorpayEnabled ? rzpKeyId : null }
  };
}

export function finalizeConsultancyPayment(db, booking, { gatewayPaymentId = '', signature = '', verificationSource = 'GATEWAY_HMAC', actorEmail = 'gateway', decisionReason = 'Verified consultancy payment.' }, env = process.env, mailTransport = null) {
  const now = new Date().toISOString();
  const receiptNumber = booking.receipt_number || `CRCPT-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
  const unlockChat = booking.option_type === 'STANDARD_CHAT' ? 1 : 1; // Consultation chat available for both once paid
  const unlockWorkflow = booking.option_type === 'ADVANCED_CONSULTANCY' ? 1 : 0;

  db.prepare(`
    UPDATE consultancy_bookings
    SET payment_status = 'VERIFIED',
        verified_by_server = 1,
        verification_level = 'VERIFIED',
        verification_reason = ?,
        gateway_payment_id = COALESCE(NULLIF(?, ''), gateway_payment_id),
        gateway_signature = COALESCE(NULLIF(?, ''), gateway_signature),
        receipt_number = ?,
        chat_unlocked = ?,
        workflow_unlocked = ?,
        status = ?,
        verified_at = ?,
        updated_at = ?
    WHERE id = ? AND payment_status != 'VERIFIED'
  `).run(
    decisionReason,
    gatewayPaymentId,
    signature,
    receiptNumber,
    unlockChat,
    unlockWorkflow,
    unlockWorkflow ? 'WORKFLOW_UNLOCKED' : 'CHAT_UNLOCKED',
    now,
    now,
    booking.id
  );

  appendPaymentLedgerEntry(db, {
    customerId: booking.client_user_id,
    customerEmail: booking.client_email,
    projectId: booking.linked_enquiry_id || booking.id,
    paymentId: booking.id,
    orderId: booking.gateway_order_id || '',
    gatewayTransactionId: gatewayPaymentId || booking.gateway_payment_id || '',
    utrNumber: booking.utr_number || '',
    amountInr: booking.fee_inr,
    currency: 'INR',
    verificationLevel: 'VERIFIED',
    transactionStatus: 'PAID',
    verificationSource,
    gatewayResponseRef: receiptNumber,
    decisionReason,
    actorEmail
  });

  appendVerificationHistory(db, {
    paymentId: booking.id,
    previousLevel: booking.verification_level || 'CREATED',
    newLevel: 'VERIFIED',
    action: 'PAYMENT_VERIFIED',
    actorEmail,
    actorRole: verificationSource.startsWith('ADMIN') ? 'ADMIN' : 'SYSTEM',
    reason: decisionReason
  });

  createNotification(db, {
    recipientEmail: booking.client_email,
    recipientRole: 'CLIENT',
    eventType: 'CONSULTANCY_UNLOCKED',
    title: `${booking.option_type === 'STANDARD_CHAT' ? 'Project Chat Unlocked' : 'Advanced Consultancy Unlocked'} (${receiptNumber})`,
    message: `Payment of ₹${booking.fee_inr} verified. Your consultation ${unlockWorkflow ? 'workflow & brief submission' : 'private admin chat'} is now unlocked.`,
    entityType: 'consultancy',
    entityId: booking.id,
    recipientName: booking.client_name,
    env,
    mailTransport
  });

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'NEW_CONSULTANCY_BOOKING',
      title: `Paid ${booking.option_type}: ${booking.client_name} (₹${booking.fee_inr})`,
      message: `${booking.client_email} verified ₹${booking.fee_inr} for ${booking.id}.`,
      entityType: 'consultancy',
      entityId: booking.id,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  emitRealtimeEventToEmails([booking.client_email, adminEmail].filter(Boolean), 'consultancy:updated', { bookingId: booking.id });
}

export function verifyConsultancyPayment(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const bookingId = String(payload.bookingId || '').trim();
  const rzpOrderId = String(payload.razorpay_order_id || '').trim();
  const booking = bookingId
    ? db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(bookingId)
    : db.prepare('SELECT * FROM consultancy_bookings WHERE gateway_order_id = ?').get(rzpOrderId);

  if (!booking) return { ok: false, status: 404, error: 'Consultancy booking not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && booking.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Booking does not belong to your account.' };
  }

  // Case 1: UPI UTR Submission by Client (requires Admin approval — never self-verified!)
  if (payload.utrNumber && !payload.razorpay_signature && !isAdmin) {
    const utr = String(payload.utrNumber || '').trim();
    if (utr.length < 8) return { ok: false, status: 400, error: 'Valid UTR / Transaction ID (minimum 8 chars) required.' };
    if (booking.payment_status === 'VERIFIED') return { ok: false, status: 409, error: 'Already verified.' };

    db.prepare(`UPDATE consultancy_bookings SET utr_number = ?, payment_status = 'PENDING_VERIFICATION', updated_at = ? WHERE id = ?`).run(
      utr,
      new Date().toISOString(),
      booking.id
    );
    const adminEmail = getAuthorizedAdminEmail(env);
    if (adminEmail) {
      createNotification(db, {
        recipientEmail: adminEmail,
        recipientRole: 'ADMIN',
        eventType: 'PAYMENT_VERIFICATION_NEEDED',
        title: `Verify Entry Payment ₹${booking.fee_inr} (${booking.id})`,
        message: `${booking.client_email} submitted UTR ${utr}. Verify against bank records to unlock.`,
        entityType: 'consultancy',
        entityId: booking.id,
        recipientName: 'Administrator',
        env,
        mailTransport
      });
    }
    return { ok: true, booking: serializeBookingRow(db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(booking.id)) };
  }

  // Case 2: Explicit Admin Approve / Reject of pending UTR
  if (isAdmin && payload.adminAction) {
    const act = String(payload.adminAction).toUpperCase();
    if (act === 'APPROVE') {
      if (booking.payment_status === 'VERIFIED') return { ok: false, status: 409, error: 'Already verified.' };
      const dups = detectEvidenceDuplicates(db, {
        paymentId: booking.id,
        entityId: booking.id,
        clientEmail: booking.client_email,
        utrNumber: booking.utr_number,
        gatewayPaymentId: booking.gateway_payment_id
      });
      if (dups.some((d) => d.code.includes('ALREADY_CREDITED'))) {
        return { ok: false, status: 409, error: `Duplicate payment reference blocked: ${dups[0].message}` };
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        finalizeConsultancyPayment(db, booking, { verificationSource: 'ADMIN_BANK_RECONCILIATION', actorEmail: session.email, decisionReason: payload.notes || 'Verified against bank records by Admin.' }, env, mailTransport);
        logAudit(db, session.email, 'ADMIN_VERIFY_CONSULTANCY_PAYMENT', `Verified ₹${booking.fee_inr} booking ${booking.id}`);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch { /* ignore */ }
        throw err;
      }
      return { ok: true, booking: serializeBookingRow(db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(booking.id)) };
    }
    if (act === 'REJECT') {
      const reason = String(payload.notes || 'Payment could not be verified.');
      db.prepare(`UPDATE consultancy_bookings SET payment_status = 'FAILED', status = 'PAYMENT_FAILED', verification_level = 'REJECTED', verification_reason = ?, admin_notes = ?, updated_at = ? WHERE id = ?`).run(
        reason,
        reason,
        new Date().toISOString(),
        booking.id
      );
      return { ok: true, booking: serializeBookingRow(db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(booking.id)) };
    }
  }

  // Case 3: Server-Side Razorpay HMAC Signature Verification (never trust fake frontend boolean!)
  const rzpPaymentId = String(payload.razorpay_payment_id || '').trim();
  const rzpSig = String(payload.razorpay_signature || '').trim();
  const effectiveOrderId = rzpOrderId || booking.gateway_order_id;
  if (!rzpPaymentId || !rzpSig) {
    return { ok: false, status: 400, error: 'Cryptographic payment signature is required. Client-side payment success is never trusted.' };
  }
  const secret = String(env.RAZORPAY_KEY_SECRET || '').trim();
  if (!secret) {
    return { ok: false, status: 503, error: 'Razorpay secret not configured on server.' };
  }

  if (booking.payment_status === 'VERIFIED') {
    return { ok: true, booking: serializeBookingRow(booking), alreadyVerified: true };
  }

  const expected = crypto.createHmac('sha256', secret).update(`${effectiveOrderId}|${rzpPaymentId}`).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(rzpSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    db.prepare(`UPDATE consultancy_bookings SET payment_status = 'FAILED', updated_at = ? WHERE id = ?`).run(new Date().toISOString(), booking.id);
    logAudit(db, session.email, 'CONSULTANCY_SIG_FAILED', `Rejected forged signature on ${booking.id}`);
    return { ok: false, status: 400, error: 'Payment signature verification failed.' };
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    finalizeConsultancyPayment(db, booking, { gatewayPaymentId: rzpPaymentId, signature: rzpSig }, env, mailTransport);
    logAudit(db, session.email, 'CONSULTANCY_RAZORPAY_VERIFIED', `Verified ${booking.option_type} ${booking.id}`);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  return { ok: true, booking: serializeBookingRow(db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(booking.id)) };
}

export function submitConsultancyRequirements(bookingId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const booking = db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(bookingId);
  if (!booking) return { ok: false, status: 404, error: 'Consultancy booking not found.' };
  if (booking.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Not your consultancy booking.' };
  }
  if (!booking.workflow_unlocked || booking.payment_status !== 'VERIFIED') {
    return { ok: false, status: 403, error: 'Advanced Consultancy workflow is locked until payment is verified on the server.' };
  }

  const reqData = {
    projectTitle: String(payload.projectTitle || '').trim(),
    category: String(payload.category || 'Enterprise Web App').trim(),
    requirements: String(payload.requirements || '').trim(),
    budget: String(payload.budget || '').trim(),
    deadline: String(payload.deadline || '').trim(),
    features: String(payload.features || '').trim(),
    technicalPreferences: String(payload.technicalPreferences || '').trim(),
    submittedAt: new Date().toISOString()
  };
  if (!reqData.projectTitle || !reqData.requirements) {
    return { ok: false, status: 400, error: 'Project title and requirements summary are required.' };
  }

  const enquiryId = booking.linked_enquiry_id || `ENQ-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    if (!booking.linked_enquiry_id) {
      db.prepare(`
        INSERT INTO project_enquiries (
          id, client_user_id, client_email, client_name, project_name, project_category,
          project_description, initial_requirements_json, expected_budget, preferred_delivery_date,
          priority, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'High', 'PENDING_REVIEW', ?, ?)
      `).run(
        enquiryId,
        booking.client_user_id,
        booking.client_email,
        booking.client_name,
        reqData.projectTitle,
        reqData.category,
        reqData.requirements,
        JSON.stringify({ features: reqData.features, technicalPreferences: reqData.technicalPreferences, consultancyBookingId: booking.id }),
        reqData.budget,
        reqData.deadline,
        now,
        now
      );
    }

    db.prepare(`
      UPDATE consultancy_bookings
      SET requirements_json = ?, linked_enquiry_id = ?, status = 'REQUIREMENTS_SUBMITTED', updated_at = ?
      WHERE id = ?
    `).run(JSON.stringify(reqData), enquiryId, now, booking.id);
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
      eventType: 'CONSULTANCY_REQUIREMENTS_SUBMITTED',
      title: `Consultancy Brief Ready: ${reqData.projectTitle}`,
      message: `${booking.client_name} completed ₹${booking.fee_inr} Advanced Consultancy intake (${enquiryId}). Prepare quotation.`,
      entityType: 'enquiry',
      entityId: enquiryId,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  return {
    ok: true,
    booking: serializeBookingRow(db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(booking.id)),
    enquiryId
  };
}

export function getConsultancyBookingsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM consultancy_bookings ORDER BY created_at DESC').all().map(serializeBookingRow);
  }
  return db
    .prepare('SELECT * FROM consultancy_bookings WHERE LOWER(client_email) = LOWER(?) ORDER BY created_at DESC')
    .all(String(session.email || ''))
    .map(serializeBookingRow);
}

// ============================================================================
// MODULE 5: CLIENT QUOTATION APPROVAL/REJECTION & MILESTONE SCHEDULE PAYMENTS
// ============================================================================
export function clientRespondProjectQuotation(projectId, session, { decision, note = '' }, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };
  if (!isAuthorizedAdminSession(session, env) && project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Only owning client can approve or reject this quotation.' };
  }

  const dec = String(decision || '').toUpperCase().trim();
  const now = new Date().toISOString();

  if (dec === 'REJECT' || dec === 'DECLINE') {
    db.prepare(`UPDATE projects SET quotation_status = 'REJECTED', status = 'QUOTATION_REJECTED', updated_at = ? WHERE id = ?`).run(now, projectId);
    if (project.enquiry_id) {
      db.prepare(`UPDATE project_enquiries SET status = 'QUOTATION_REJECTED', updated_at = ? WHERE id = ?`).run(now, project.enquiry_id);
    }
    const adminEmail = getAuthorizedAdminEmail(env);
    if (adminEmail) {
      createNotification(db, {
        recipientEmail: adminEmail,
        recipientRole: 'ADMIN',
        eventType: 'QUOTATION_REJECTED',
        title: `Quotation Declined: ${project.project_name}`,
        message: `${project.client_name}: ${note || 'Client rejected quotation terms.'}`,
        entityType: 'project',
        entityId: projectId,
        env,
        mailTransport
      });
    }
    logAudit(db, session.email, 'CLIENT_REJECT_QUOTATION', `Client declined quotation for ${projectId}`);
    return { ok: true, quotationStatus: 'REJECTED' };
  }

  if (dec === 'APPROVE' || dec === 'ACCEPT') {
    const nextStatus = Number(project.advance_amount_inr) === 0 && project.status === 'AWAITING_ADVANCE'
      ? 'ADVANCE_VERIFIED_NEEDS_SPECS'
      : project.status;
    db.prepare(`UPDATE projects SET quotation_status = 'APPROVED', status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, now, projectId);
    const adminEmail = getAuthorizedAdminEmail(env);
    if (adminEmail) {
      createNotification(db, {
        recipientEmail: adminEmail,
        recipientRole: 'ADMIN',
        eventType: 'QUOTATION_APPROVED',
        title: `Quotation Approved: ${project.project_name}`,
        message: `${project.client_name} approved the quotation & payment milestone schedule (${projectId}).`,
        entityType: 'project',
        entityId: projectId,
        env,
        mailTransport
      });
    }
    logAudit(db, session.email, 'CLIENT_APPROVE_QUOTATION', `Client approved quotation for ${projectId}`);
    return { ok: true, quotationStatus: 'APPROVED', status: nextStatus };
  }

  return { ok: false, status: 400, error: 'Decision must be APPROVE or REJECT.' };
}

export function recordWebhookEventIfNew(db, eventKey, eventType, rawBody) {
  const cleanKey = String(eventKey || '').trim();
  if (!cleanKey) return true;
  const existing = db.prepare('SELECT event_key FROM payment_webhook_events WHERE event_key = ?').get(cleanKey);
  if (existing) return false;
  const hash = crypto.createHash('sha256').update(String(rawBody || '')).digest('hex');
  db.prepare(`INSERT INTO payment_webhook_events (event_key, event_type, payload_hash, processed_at) VALUES (?, ?, ?, ?)`).run(
    cleanKey,
    String(eventType || 'unknown'),
    hash,
    new Date().toISOString()
  );
  return true;
}

// ============================================================================
// MODULE 2: EVIDENCE-BACKED PROGRESS UPDATES & 50% AUTO PROGRESS REPORT
// ============================================================================
export function recordDetailedProgressUpdate(projectId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session.email, dbPath);
  const team = JSON.parse(project.assigned_team_json || '[]');
  const isAssignedEmp = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));
  if (!isAdmin && !isAssignedEmp) {
    return { ok: false, status: 403, error: 'Forbidden: Only assigned employee or administrator can post progress updates.' };
  }

  const pct = Math.max(0, Math.min(100, Math.round(Number(payload.progressPercent ?? project.progress_percent))));
  const stageLabel = String(payload.stageLabel || (pct >= 50 && pct < 80 ? '50% completed' : 'Development update')).trim();
  const explanation = String(payload.explanation || '').trim();
  const previewUrl = String(payload.previewUrl || '').trim();
  const attRes = sanitizeAttachments(payload.screenshots || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

  const id = `PROG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const approveNow = isAdmin ? (payload.approvedByAdmin === false ? 0 : 1) : 0;
  const trigger50Report = approveNow === 1 && pct >= 50 && Number(project.milestone_50_notified || 0) === 0;

  db.prepare(`
    INSERT INTO project_progress_updates (
      id, project_id, progress_percent, stage_label, explanation, preview_url, screenshots_json,
      is_50_milestone_report, approved_by_admin, visible_to_client, created_by_email, created_by_role, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    projectId,
    pct,
    stageLabel,
    explanation,
    previewUrl,
    JSON.stringify(attRes.files),
    trigger50Report ? 1 : 0,
    approveNow,
    approveNow || !isAdmin ? 1 : 0,
    session.email,
    session.role,
    now
  );

  db.prepare(`
    UPDATE projects
    SET progress_percent = ?,
        milestone_50_notified = CASE WHEN ? = 1 THEN 1 ELSE milestone_50_notified END,
        vercel_preview_url = CASE WHEN ? != '' THEN ? ELSE vercel_preview_url END,
        updated_at = ?
    WHERE id = ?
  `).run(pct, trigger50Report ? 1 : 0, previewUrl, previewUrl, now, projectId);

  if (trigger50Report) {
    createNotification(db, {
      recipientEmail: project.client_email,
      recipientRole: 'CLIENT',
      eventType: 'MILESTONE_50_REPORT',
      title: `50% Milestone Approved Progress Report: ${project.project_name}`,
      message: `${explanation || 'Your project has reached 50% completion.'} View screenshots, preview links, and agreed next milestone in your dashboard.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: project.client_name,
      env,
      mailTransport
    });
  }

  emitRealtimeEventToEmails([project.client_email, getAuthorizedAdminEmail(env)].filter(Boolean), 'project:updated', {
    projectId,
    progressPercent: pct,
    trigger50Report
  });

  logAudit(db, session.email, 'DETAILED_PROGRESS_POSTED', `${projectId} -> ${pct}% (${stageLabel})${trigger50Report ? ' [50% Auto-Report]' : ''}`);
  return {
    ok: true,
    update: db.prepare('SELECT * FROM project_progress_updates WHERE id = ?').get(id),
    milestone50Triggered: trigger50Report
  };
}

// ============================================================================
// MODULE 2C & 10: GITHUB REPOSITORY SUBMISSION, VERIFICATION, SECURE TRANSFER & VERCEL
// ============================================================================
export async function employeeSubmitProjectRepo(projectId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session.email, dbPath);
  const team = JSON.parse(project.assigned_team_json || '[]');
  const isAssignedEmp = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));

  if (!isAdmin && !isAssignedEmp) {
    logAudit(db, session.email, 'UNAUTHORIZED_REPO_SUBMIT', `Blocked repo submission on ${projectId}`);
    return { ok: false, status: 403, error: 'Forbidden: Only assigned employees or administrator may submit project repositories.' };
  }

  const verification = await verifyGithubRepositoryAccess({
    repoUrl: payload.repoUrl,
    branch: payload.branch || '',
    env
  });
  if (!verification.ok) {
    return { ok: false, status: verification.status || 400, error: verification.error };
  }

  const subId = `REPO-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const empId = emp?.id || 'ADMIN_DIRECT';

  db.prepare(`
    INSERT INTO project_repo_submissions (
      id, project_id, employee_id, employee_email, repo_url, repo_owner, repo_name, branch,
      commit_sha, commit_message, submission_version, notes, access_verified, verification_status,
      verification_details_json, admin_review_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?, ?)
  `).run(
    subId,
    projectId,
    empId,
    session.email,
    verification.parsed.canonicalUrl,
    verification.parsed.owner,
    verification.parsed.repo,
    verification.branch || 'main',
    String(payload.commitSha || verification.commitSha || '').trim(),
    String(payload.commitMessage || verification.commitMessage || '').trim(),
    String(payload.submissionVersion || 'v1.0.0').trim(),
    String(payload.notes || '').trim(),
    verification.accessVerified ? 1 : 0,
    verification.verificationStatus,
    JSON.stringify(verification),
    now,
    now
  );

  db.prepare(`UPDATE projects SET status = 'WAITING_ADMIN_REVIEW', employee_status = 'Repo Submitted for Review', updated_at = ? WHERE id = ?`).run(
    now,
    projectId
  );

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail && !isAdmin) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'EMPLOYEE_REPO_SUBMITTED',
      title: `Repository Submitted: ${project.project_name}`,
      message: `${emp?.name || session.email} submitted ${verification.parsed.canonicalUrl} (${verification.verificationStatus}).`,
      entityType: 'project',
      entityId: projectId,
      env,
      mailTransport
    });
  }

  logAudit(db, session.email, 'REPO_SUBMITTED', `Submitted ${verification.parsed.canonicalUrl} (${verification.verificationStatus}) for ${projectId}`);
  return {
    ok: true,
    submission: db.prepare('SELECT * FROM project_repo_submissions WHERE id = ?').get(subId)
  };
}

export function adminReviewProjectRepo(submissionId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const sub = db.prepare('SELECT * FROM project_repo_submissions WHERE id = ?').get(submissionId);
  if (!sub) return { ok: false, status: 404, error: 'Repository submission not found.' };
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(sub.project_id);

  const decision = String(payload.decision || '').toUpperCase().trim();
  if (!['APPROVED', 'REJECTED', 'REVISION_REQUESTED'].includes(decision)) {
    return { ok: false, status: 400, error: 'Decision must be APPROVED, REJECTED, or REVISION_REQUESTED.' };
  }

  const now = new Date().toISOString();
  const feedback = String(payload.feedback || '').trim();
  const clientVisible = Boolean(decision === 'APPROVED' && payload.clientVisible);

  db.prepare(`
    UPDATE project_repo_submissions
    SET admin_review_status = ?, admin_feedback = ?, client_visible = ?, updated_at = ?
    WHERE id = ?
  `).run(decision, feedback, clientVisible ? 1 : 0, now, submissionId);

  if (decision === 'APPROVED' && clientVisible) {
    db.prepare(`UPDATE projects SET client_repo_visible = 1, updated_at = ? WHERE id = ?`).run(now, sub.project_id);
  }

  if (decision === 'REVISION_REQUESTED' || decision === 'REJECTED') {
    db.prepare(`UPDATE projects SET status = 'REVISION_REQUIRED', employee_status = 'Revision Required', updated_at = ? WHERE id = ?`).run(now, sub.project_id);
  }

  createNotification(db, {
    recipientEmail: sub.employee_email,
    recipientRole: 'EMPLOYEE',
    eventType: decision === 'APPROVED' ? 'REPO_APPROVED' : 'REPO_REJECTED',
    title: `Repository ${decision}: ${project?.project_name || sub.project_id}`,
    message: feedback || `Administrator marked submission ${submissionId} as ${decision}.`,
    entityType: 'project',
    entityId: sub.project_id,
    env,
    mailTransport
  });

  logAudit(db, adminEmail, `REPO_${decision}`, `${submissionId} -> ${decision}`);
  return { ok: true, submission: db.prepare('SELECT * FROM project_repo_submissions WHERE id = ?').get(submissionId) };
}

export async function adminTransferRepoToCompany(submissionId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const sub = db.prepare('SELECT * FROM project_repo_submissions WHERE id = ?').get(submissionId);
  if (!sub) return { ok: false, status: 404, error: 'Repository submission not found.' };
  if (sub.admin_review_status !== 'APPROVED') {
    return { ok: false, status: 400, error: 'Repository must be APPROVED by admin before transferring into company infrastructure.' };
  }

  const transferResult = await transferRepositoryToCompany({
    sourceRepoUrl: sub.repo_url,
    targetRepoName: payload.targetRepoName || `${sub.project_id.toLowerCase()}-${sub.repo_name}`,
    mode: payload.mode || 'IMPORT_PRESERVE_HISTORY',
    env
  });

  const now = new Date().toISOString();
  if (!transferResult.ok) {
    db.prepare(`UPDATE project_repo_submissions SET transfer_status = ?, updated_at = ? WHERE id = ?`).run(
      transferResult.transferStatus || 'TRANSFER_FAILED',
      now,
      submissionId
    );
    return transferResult;
  }

  db.prepare(`
    UPDATE project_repo_submissions
    SET transfer_status = ?, company_repo_url = ?, company_commit_sha = ?, client_visible = ?, updated_at = ?
    WHERE id = ?
  `).run(
    transferResult.transferStatus,
    transferResult.companyRepoUrl,
    transferResult.companyCommitSha || sub.commit_sha,
    payload.clientVisible ? 1 : sub.client_visible,
    now,
    submissionId
  );

  db.prepare(`
    UPDATE projects
    SET company_repo_url = ?, github_transfer_status = ?, client_repo_visible = CASE WHEN ? = 1 THEN 1 ELSE client_repo_visible END, updated_at = ?
    WHERE id = ?
  `).run(transferResult.companyRepoUrl, transferResult.transferStatus, payload.clientVisible ? 1 : 0, now, sub.project_id);

  logAudit(db, adminEmail, 'COMPANY_REPO_TRANSFERRED', `Transferred ${sub.repo_url} -> ${transferResult.companyRepoUrl}`);
  return { ok: true, submission: db.prepare('SELECT * FROM project_repo_submissions WHERE id = ?').get(submissionId), transferResult };
}

export async function adminDeployProjectVercel(projectId, payload, adminEmail, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const deployRes = await verifyOrCreateVercelDeployment({
    projectName: payload.vercelProjectName || project.id,
    githubOwner: payload.githubOwner || '',
    githubRepo: payload.githubRepo || '',
    branch: payload.branch || 'main',
    env
  });
  if (!deployRes.ok) return deployRes;

  db.prepare(`UPDATE projects SET vercel_preview_url = ?, updated_at = ? WHERE id = ?`).run(
    deployRes.previewUrl || project.vercel_preview_url,
    new Date().toISOString(),
    projectId
  );
  logAudit(db, adminEmail, 'VERCEL_DEPLOY_TRIGGERED', `Deployment ${deployRes.deploymentId} -> ${deployRes.previewUrl}`);
  return { ok: true, deployment: deployRes };
}

// ============================================================================
// MODULE 6: EMPLOYEE PAYMENT REQUESTS & ADMIN VERIFIED PAYOUTS
// ============================================================================
export function employeeSubmitPayoutRequest(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const emp = getEmployeeByEmail(session.email, dbPath);
  if (!emp) return { ok: false, status: 403, error: 'Forbidden: Registered employee account required.' };

  const projectId = String(payload.projectId || '').trim();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const team = JSON.parse(project.assigned_team_json || '[]');
  if (project.assigned_employee_id !== emp.id && !team.includes(emp.id)) {
    return { ok: false, status: 403, error: 'Forbidden: You are not assigned to this project.' };
  }

  const paidSoFar = db.prepare(`SELECT COALESCE(SUM(payout_amount_inr), 0) as s FROM employee_payouts WHERE project_id = ? AND employee_id = ? AND payout_status = 'PAID'`).get(projectId, emp.id).s;
  const maxRemaining = Math.max(0, Number(project.employee_share_inr) - Number(paidSoFar));
  const requestedAmount = Math.round(Number(payload.requestedAmountInr || maxRemaining));
  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || requestedAmount > maxRemaining) {
    return {
      ok: false,
      status: 400,
      error: `Requested payout must be between ₹1 and your remaining project share (₹${maxRemaining.toLocaleString('en-IN')}).`
    };
  }

  const rawPayoutDest = String(payload.upiOrAccountDetails || '').trim();
  if (rawPayoutDest.length < 4) {
    return { ok: false, status: 400, error: 'Valid UPI ID or bank account reference is required.' };
  }

  const id = `EPREQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO employee_payment_requests (
      id, project_id, employee_id, employee_email, milestone_stage, requested_amount_inr,
      payout_method, payout_details_encrypted, payout_details_masked, notes, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
  `).run(
    id,
    projectId,
    emp.id,
    emp.email,
    String(payload.milestoneStage || 'MILESTONE').trim(),
    requestedAmount,
    String(payload.payoutMethod || 'UPI').toUpperCase(),
    encryptSensitiveText(rawPayoutDest, env, dbPath),
    maskSecretTail(rawPayoutDest, 4),
    String(payload.notes || '').trim(),
    now
  );

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'EMPLOYEE_PAYOUT_REQUESTED',
      title: `Employee Payout Request: ₹${requestedAmount.toLocaleString('en-IN')}`,
      message: `${emp.name} requested ₹${requestedAmount.toLocaleString('en-IN')} (${payload.milestoneStage || 'MILESTONE'}) for ${project.project_name}.`,
      entityType: 'payout',
      entityId: id,
      env,
      mailTransport
    });
  }

  logAudit(db, session.email, 'EMPLOYEE_PAYOUT_REQUEST', `Requested ₹${requestedAmount} (${id}) for ${projectId}`);
  return { ok: true, request: serializePayoutRequestRow(db.prepare('SELECT * FROM employee_payment_requests WHERE id = ?').get(id)) };
}

function serializePayoutRequestRow(r) {
  return {
    id: r.id,
    projectId: r.project_id,
    employeeId: r.employee_id,
    employeeEmail: r.employee_email,
    milestoneStage: r.milestone_stage,
    requestedAmountInr: Number(r.requested_amount_inr),
    payoutMethod: r.payout_method,
    payoutDetailsMasked: r.payout_details_masked,
    notes: r.notes,
    status: r.status,
    adminNote: r.admin_note,
    transactionReference: r.transaction_reference,
    receiptNumber: r.receipt_number,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at
  };
}

export function getEmployeePayoutRequestsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM employee_payment_requests ORDER BY created_at DESC').all().map(serializePayoutRequestRow);
  }
  const emp = getEmployeeByEmail(session.email, dbPath);
  if (!emp) return [];
  return db
    .prepare('SELECT * FROM employee_payment_requests WHERE employee_id = ? ORDER BY created_at DESC')
    .all(emp.id)
    .map(serializePayoutRequestRow);
}

export function adminReviewEmployeePayoutRequest(requestId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM employee_payment_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'Employee payout request not found.' };
  if (reqRow.status !== 'PENDING') return { ok: false, status: 409, error: 'Payout request has already been reviewed.' };

  const act = String(payload.action || '').toUpperCase();
  const now = new Date().toISOString();

  if (act === 'REJECT') {
    db.prepare(`UPDATE employee_payment_requests SET status = 'REJECTED', admin_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?`).run(
      String(payload.adminNote || 'Declined by administrator.'),
      adminEmail,
      now,
      requestId
    );
    createNotification(db, {
      recipientEmail: reqRow.employee_email,
      recipientRole: 'EMPLOYEE',
      eventType: 'EMPLOYEE_PAYOUT_REJECTED',
      title: `Payout Request Update (${reqRow.project_id})`,
      message: String(payload.adminNote || 'Your payout request requires further milestone completion.'),
      entityType: 'payout',
      entityId: requestId,
      env,
      mailTransport
    });
    return { ok: true, request: serializePayoutRequestRow(db.prepare('SELECT * FROM employee_payment_requests WHERE id = ?').get(requestId)) };
  }

  if (act === 'APPROVE') {
    const txRef = String(payload.transactionReference || '').trim();
    if (!payload.confirmed || txRef.length < 4) {
      return { ok: false, status: 400, error: 'Explicit admin payout confirmation and transaction reference (min 4 chars) required.' };
    }
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(reqRow.project_id);
    const payId = `EMP-PAY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const receiptNo = `ERCPT-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`
        INSERT INTO employee_payouts (
          id, project_id, employee_id, employee_email, project_total_inr,
          employee_share_percent, company_share_percent, employee_share_inr, company_share_inr,
          payout_amount_inr, payout_status, payment_method, transaction_reference, paid_at, approved_by, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PAID', ?, ?, ?, ?, ?, ?)
      `).run(
        payId,
        reqRow.project_id,
        reqRow.employee_id,
        reqRow.employee_email,
        project?.total_price_inr || 0,
        project?.employee_share_percent || 30,
        project?.company_share_percent || 70,
        project?.employee_share_inr || reqRow.requested_amount_inr,
        project?.company_share_inr || 0,
        reqRow.requested_amount_inr,
        reqRow.payout_method,
        txRef,
        now,
        adminEmail,
        String(payload.adminNote || `Approved request ${requestId} (${receiptNo})`),
        now
      );

      const paidSum = db.prepare(`SELECT COALESCE(SUM(payout_amount_inr), 0) as s FROM employee_payouts WHERE project_id = ? AND payout_status = 'PAID'`).get(reqRow.project_id).s;
      const pStatus = project && Number(paidSum) >= Number(project.employee_share_inr) ? 'PAID' : 'PARTIAL';
      if (project) {
        db.prepare(`UPDATE projects SET employee_payout_status = ?, updated_at = ? WHERE id = ?`).run(pStatus, now, project.id);
      }

      db.prepare(`
        UPDATE employee_payment_requests
        SET status = 'APPROVED_PAID', admin_note = ?, transaction_reference = ?, receipt_number = ?, reviewed_by = ?, reviewed_at = ?
        WHERE id = ?
      `).run(String(payload.adminNote || 'Verified & disbursed'), txRef, receiptNo, adminEmail, now, requestId);

      logAudit(db, adminEmail, 'EMPLOYEE_PAYOUT_APPROVED', `Approved ₹${reqRow.requested_amount_inr} (${requestId}, ref=${txRef})`);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }

    createNotification(db, {
      recipientEmail: reqRow.employee_email,
      recipientRole: 'EMPLOYEE',
      eventType: 'PAYMENT_RECORDED',
      title: `Payout Approved & Paid: ₹${reqRow.requested_amount_inr.toLocaleString('en-IN')}`,
      message: `Approved by Admin. Ref: ${txRef} • Receipt: ${receiptNo}.`,
      entityType: 'payout',
      entityId: payId,
      env,
      mailTransport
    });

    return { ok: true, request: serializePayoutRequestRow(db.prepare('SELECT * FROM employee_payment_requests WHERE id = ?').get(requestId)) };
  }

  return { ok: false, status: 400, error: 'Action must be APPROVE or REJECT.' };
}

// ============================================================================
// MODULE 2: CLIENT SUPPORT & COMPLAINT MANAGEMENT + ADMIN ACCESS SUSPENSION
// ============================================================================
export function submitSupportTicket(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const subject = String(payload.subject || '').trim();
  const description = String(payload.description || '').trim();
  if (subject.length < 3 || description.length < 5) {
    return { ok: false, status: 400, error: 'Support subject and description are required.' };
  }
  const attRes = sanitizeAttachments(payload.attachments || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

  const id = `SUP-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO support_tickets (
      id, project_id, client_user_id, client_email, client_name, category, subject, description,
      priority, attachments_json, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)
  `).run(
    id,
    payload.projectId ? String(payload.projectId).trim() : null,
    session.user_id,
    String(session.email).toLowerCase(),
    session.name,
    String(payload.category || 'General Support').trim(),
    subject,
    description,
    String(payload.priority || 'Standard').trim(),
    JSON.stringify(attRes.files),
    now,
    now
  );

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'SUPPORT_TICKET_OPENED',
      title: `Support Ticket (${id}): ${subject}`,
      message: `${session.name} (${session.email}) opened a ${payload.priority || 'Standard'} support ticket.`,
      entityType: 'support',
      entityId: id,
      env,
      mailTransport
    });
  }

  return { ok: true, ticket: serializeSupportRow(db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(id)) };
}

function serializeSupportRow(t) {
  return {
    id: t.id,
    projectId: t.project_id,
    clientUserId: t.client_user_id,
    clientEmail: t.client_email,
    clientName: t.client_name,
    category: t.category,
    subject: t.subject,
    description: t.description,
    priority: t.priority,
    attachments: JSON.parse(t.attachments_json || '[]'),
    status: t.status,
    adminResponse: t.admin_response,
    resolvedAt: t.resolved_at,
    createdAt: t.created_at,
    updatedAt: t.updated_at
  };
}

export function getSupportTicketsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC').all().map(serializeSupportRow);
  }
  return db
    .prepare('SELECT * FROM support_tickets WHERE LOWER(client_email) = LOWER(?) ORDER BY created_at DESC')
    .all(String(session.email || ''))
    .map(serializeSupportRow);
}

export function adminUpdateSupportTicket(ticketId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticketId);
  if (!ticket) return { ok: false, status: 404, error: 'Support ticket not found.' };

  const nextStatus = String(payload.status || ticket.status).toUpperCase();
  const allowed = new Set(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);
  if (!allowed.has(nextStatus)) return { ok: false, status: 400, error: 'Invalid ticket status.' };

  const now = new Date().toISOString();
  const resolvedAt = nextStatus === 'RESOLVED' || nextStatus === 'CLOSED' ? now : ticket.resolved_at;
  db.prepare(`UPDATE support_tickets SET status = ?, admin_response = ?, resolved_at = ?, updated_at = ? WHERE id = ?`).run(
    nextStatus,
    String(payload.adminResponse ?? ticket.admin_response).trim(),
    resolvedAt,
    now,
    ticketId
  );

  createNotification(db, {
    recipientEmail: ticket.client_email,
    recipientRole: 'CLIENT',
    eventType: 'SUPPORT_TICKET_UPDATED',
    title: `Support Update (${ticket.id}): ${nextStatus}`,
    message: String(payload.adminResponse || `Ticket status updated to ${nextStatus}.`),
    entityType: 'support',
    entityId: ticket.id,
    env,
    mailTransport
  });

  logAudit(db, adminEmail, 'SUPPORT_TICKET_UPDATED', `${ticketId} -> ${nextStatus}`);
  return { ok: true, ticket: serializeSupportRow(db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticketId)) };
}

export function adminSetUserAccessStatus(userId, status, reason, adminEmail, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return { ok: false, status: 404, error: 'User not found.' };
  if (isAuthorizedAdminEmail(user.email, env)) {
    return { ok: false, status: 403, error: 'Cannot suspend the exclusive administrator account.' };
  }
  const cleanStatus = String(status || '').trim() === 'Suspended' ? 'Suspended' : 'Active';
  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET status = ?, updated_at = ? WHERE id = ?`).run(cleanStatus, now, userId);
  if (cleanStatus === 'Suspended') {
    db.prepare('DELETE FROM sessions WHERE LOWER(email) = LOWER(?)').run(user.email);
  }
  logAudit(db, adminEmail, 'ADMIN_USER_ACCESS_STATUS', `${user.email} -> ${cleanStatus} (${reason || 'policy action'})`);
  return { ok: true, userId, email: user.email, status: cleanStatus };
}

// ============================================================================
// MODULE 3: REAL-TIME CHAT UNREAD COUNTS & TYPING AUTHORIZATION CHECK
// ============================================================================
export function getAuthorizedChatParticipants(projectId, channelType, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const chan = String(channelType || '').toUpperCase();
  const isAdmin = isAuthorizedAdminSession(session, env);
  const adminEmail = getAuthorizedAdminEmail(env);

  // Support paid Consultation Chat rooms (`CON-...`) before a formal Project exists
  if (String(projectId || '').startsWith('CON-') && chan === 'CLIENT_ADMIN') {
    const booking = db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(projectId);
    if (!booking) return { ok: false, status: 404, error: 'Consultation booking not found.' };
    if (!booking.chat_unlocked || booking.payment_status !== 'VERIFIED') {
      return { ok: false, status: 403, error: 'Consultation chat is locked until gateway payment verification completes.' };
    }
    const isOwner = booking.client_email.toLowerCase() === String(session.email || '').toLowerCase();
    if (!isAdmin && !isOwner) {
      return { ok: false, status: 403, error: 'Forbidden: Consultation chat is private.' };
    }
    return { ok: true, participants: [booking.client_email, adminEmail].filter(Boolean), booking };
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const emp = getEmployeeByEmail(session.email, dbPath);
  const team = JSON.parse(project.assigned_team_json || '[]');
  const isAssignedEmp = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));
  const isOwner = project.client_email.toLowerCase() === String(session.email || '').toLowerCase();

  if (chan === 'CLIENT_ADMIN') {
    if (!isAdmin && !isOwner) return { ok: false, status: 403, error: 'Forbidden: Client-Admin chat is private.' };
    return { ok: true, participants: [project.client_email, adminEmail].filter(Boolean), project };
  }
  if (chan === 'ADMIN_EMPLOYEE') {
    if (!isAdmin && !isAssignedEmp) return { ok: false, status: 403, error: 'Forbidden: Admin-Employee chat is restricted.' };
    const empEmails = [];
    if (project.assigned_employee_id) {
      const eRow = db.prepare('SELECT email FROM employees WHERE id = ?').get(project.assigned_employee_id);
      if (eRow?.email) empEmails.push(eRow.email);
    }
    return { ok: true, participants: [...empEmails, adminEmail].filter(Boolean), project };
  }

  return { ok: false, status: 400, error: 'Invalid chat channel.' };
}

export function getUnreadMessageCountsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const email = String(session.email || '').toLowerCase();
  const isAdmin = isAuthorizedAdminSession(session, env);
  const role = String(session.role || '').toUpperCase();

  let rows = [];
  if (isAdmin) {
    rows = db.prepare(`
      SELECT project_id as projectId, channel_type as channelType, COUNT(*) as unread
      FROM private_messages
      WHERE LOWER(sender_email) != LOWER(?) AND is_read = 0
      GROUP BY project_id, channel_type
    `).all(email);
  } else if (role === 'EMPLOYEE') {
    rows = db.prepare(`
      SELECT pm.project_id as projectId, pm.channel_type as channelType, COUNT(*) as unread
      FROM private_messages pm
      JOIN projects p ON p.id = pm.project_id
      LEFT JOIN employees e ON e.email = ?
      WHERE pm.channel_type = 'ADMIN_EMPLOYEE'
        AND LOWER(pm.sender_email) != LOWER(?)
        AND pm.is_read = 0
        AND (p.assigned_employee_id = e.id OR p.assigned_team_json LIKE '%' || e.id || '%')
      GROUP BY pm.project_id, pm.channel_type
    `).all(email, email);
  } else {
    rows = db.prepare(`
      SELECT pm.project_id as projectId, pm.channel_type as channelType, COUNT(*) as unread
      FROM private_messages pm
      LEFT JOIN projects p ON p.id = pm.project_id
      LEFT JOIN consultancy_bookings cb ON cb.id = pm.project_id
      WHERE pm.channel_type = 'CLIENT_ADMIN'
        AND LOWER(pm.sender_email) != LOWER(?)
        AND pm.is_read = 0
        AND (LOWER(p.client_email) = LOWER(?) OR LOWER(cb.client_email) = LOWER(?))
      GROUP BY pm.project_id, pm.channel_type
    `).all(email, email, email);
  }

  const totalUnread = rows.reduce((s, r) => s + Number(r.unread || 0), 0);
  return { totalUnread, threads: rows };
}

export function paginateList(items = [], { page = 1, limit = 50 } = {}) {
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
  const safePage = Math.max(1, Number(page) || 1);
  const start = (safePage - 1) * safeLimit;
  return {
    items: items.slice(start, start + safeLimit),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / safeLimit))
    }
  };
}
