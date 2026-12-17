import { getDb, logAudit } from './db.js';
import { createNotification, finalizeVerifiedProjectPayment } from './lifecycleDb.js';
import { finalizeConsultancyPayment } from './platformV2Db.js';
import {
  appendPaymentLedgerEntry,
  appendVerificationHistory,
  detectEvidenceDuplicates,
  reconcileAuthoritativeGatewayRecord
} from './paymentSecurityEngine.js';

function loadPaymentTarget(db, paymentId) {
  const projPay = db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId);
  if (projPay) {
    const prj = db.prepare('SELECT client_name, project_name, total_price_inr, collected_amount_inr FROM projects WHERE id = ?').get(projPay.project_id);
    return {
      table: 'project_payments',
      row: projPay,
      entityId: projPay.project_id,
      expectedAmountInr: Number(projPay.amount_inr),
      clientName: prj?.client_name || projPay.client_email,
      statusField: 'status',
      currentStatus: projPay.status
    };
  }
  const conPay = db.prepare('SELECT * FROM consultancy_bookings WHERE id = ?').get(paymentId);
  if (conPay) {
    return {
      table: 'consultancy_bookings',
      row: conPay,
      entityId: conPay.id,
      expectedAmountInr: Number(conPay.fee_inr),
      clientName: conPay.client_name,
      statusField: 'payment_status',
      currentStatus: conPay.payment_status
    };
  }
  return null;
}

/**
 * Automated Gateway Reconciliation Workflow (Module 13 Section 4 & 7):
 * Checks merchant, order ID, amount, currency, gateway status, timestamp & duplicates.
 * Does NOT require a screenshot; only verified gateway records unlock service / update balance.
 */
export async function reconcilePaymentWithGateway({
  paymentId,
  gatewayPayload = null,
  actorEmail = 'system',
  env = process.env,
  dbPath = null,
  mailTransport = null
}) {
  const db = getDb(dbPath);
  const target = loadPaymentTarget(db, paymentId);
  if (!target) return { ok: false, status: 404, error: 'Payment record not found.' };
  if (target.currentStatus === 'VERIFIED') {
    return { ok: true, alreadyVerified: true, verificationLevel: 'VERIFIED' };
  }

  const recRes = await reconcileAuthoritativeGatewayRecord({
    paymentRecord: {
      id: target.row.id,
      entityId: target.entityId,
      clientEmail: target.row.client_email,
      clientName: target.clientName,
      expectedAmountInr: target.expectedAmountInr,
      gatewayOrderId: target.row.gateway_order_id,
      gatewayPaymentId: gatewayPayload?.gatewayPaymentId || target.row.gateway_payment_id,
      utrNumber: target.row.utr_number,
      createdAt: target.row.created_at
    },
    gatewayPayload,
    env,
    dbPath
  });

  const now = new Date().toISOString();
  const level = recRes.verificationLevel;
  const gwTxn = recRes.gatewaySnapshot?.gwTxnId || gatewayPayload?.gatewayPaymentId || '';
  const gwStatus = recRes.gatewaySnapshot?.gwStatus || '';
  const gwAmt = recRes.gatewaySnapshot?.gwAmount ?? null;
  const gwMerch = recRes.gatewaySnapshot?.gwMerchant || '';

  if (level === 'VERIFIED') {
    db.exec('BEGIN IMMEDIATE');
    try {
      if (target.table === 'project_payments') {
        finalizeVerifiedProjectPayment(
          db,
          target.row,
          {
            gatewayPaymentId: gwTxn,
            notes: recRes.reason,
            verificationSource: 'GATEWAY_API',
            actorEmail
          },
          env,
          mailTransport
        );
      } else {
        finalizeConsultancyPayment(
          db,
          target.row,
          {
            gatewayPaymentId: gwTxn,
            verificationSource: 'GATEWAY_API',
            actorEmail,
            decisionReason: recRes.reason
          },
          env,
          mailTransport
        );
      }
      logAudit(db, actorEmail, 'GATEWAY_RECONCILIATION_VERIFIED', `${paymentId} reconciled cleanly (${gwTxn || 'gateway'})`);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }
    return { ok: true, verificationLevel: 'VERIFIED', reason: recRes.reason, indicators: recRes.indicators };
  }

  // UNDER_REVIEW or REJECTED — NEVER unlock service or increment balance!
  const nextDbStatus = level === 'REJECTED' ? 'FAILED' : 'PENDING_VERIFICATION';
  if (target.table === 'project_payments') {
    db.prepare(`
      UPDATE project_payments
      SET status = ?, verification_level = ?, gateway_amount_inr = ?, gateway_status = ?,
          merchant_upi_id = COALESCE(NULLIF(?, ''), merchant_upi_id),
          fraud_indicators_json = ?, verification_reason = ?, failure_reason = CASE WHEN ? = 'REJECTED' THEN ? ELSE failure_reason END
      WHERE id = ?
    `).run(nextDbStatus, level, gwAmt, gwStatus, gwMerch, JSON.stringify(recRes.indicators), recRes.reason, level, recRes.reason, paymentId);
  } else {
    db.prepare(`
      UPDATE consultancy_bookings
      SET payment_status = ?, verification_level = ?, fraud_indicators_json = ?, verification_reason = ?, updated_at = ?
      WHERE id = ?
    `).run(nextDbStatus, level, JSON.stringify(recRes.indicators), recRes.reason, now, paymentId);
  }

  appendPaymentLedgerEntry(db, {
    customerEmail: target.row.client_email,
    projectId: target.entityId,
    paymentId,
    orderId: target.row.gateway_order_id || '',
    gatewayTransactionId: gwTxn,
    utrNumber: target.row.utr_number || '',
    amountInr: target.expectedAmountInr,
    verificationLevel: level,
    transactionStatus: nextDbStatus,
    verificationSource: 'GATEWAY_RECONCILIATION',
    merchantAccount: gwMerch,
    fraudIndicators: recRes.indicators,
    decisionReason: recRes.reason,
    actorEmail
  });

  appendVerificationHistory(db, {
    paymentId,
    previousLevel: target.row.verification_level || 'CREATED',
    newLevel: level,
    action: 'GATEWAY_RECONCILE',
    actorEmail,
    actorRole: 'SYSTEM',
    reason: recRes.reason
  });

  logAudit(db, actorEmail, `GATEWAY_RECONCILIATION_${level}`, `${paymentId}: ${recRes.reason}`);
  return { ok: true, verificationLevel: level, reason: recRes.reason, indicators: recRes.indicators };
}

/**
 * Authorized Admin Payment Security Actions (Module 13 Section 6):
 * Every decision requires a recorded reason and writes an immutable ledger & audit trail.
 * Manual approval NEVER pretends to be gateway-confirmed without authoritative confirmation.
 */
export function executeAdminPaymentSecurityAction({
  paymentId,
  action,
  reason = '',
  authoritativeConfirmed = false,
  transactionRef = '',
  adminEmail,
  env = process.env,
  dbPath = null,
  mailTransport = null
}) {
  const db = getDb(dbPath);
  const target = loadPaymentTarget(db, paymentId);
  if (!target) return { ok: false, status: 404, error: 'Payment record not found.' };

  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 4) {
    return { ok: false, status: 400, error: 'A clear documented reason (minimum 4 characters) is mandatory for every admin security decision.' };
  }

  const act = String(action || '').toUpperCase().trim();
  const prevLevel = target.row.verification_level || 'CREATED';
  const now = new Date().toISOString();

  if (act === 'APPROVE_AUTHORITATIVE') {
    if (!authoritativeConfirmed) {
      return {
        ok: false,
        status: 400,
        error: 'Manual approval requires explicit confirmation against authoritative bank or gateway settlement records.'
      };
    }
    if (target.currentStatus === 'VERIFIED') {
      return { ok: false, status: 409, error: 'Payment is already verified.' };
    }
    const effectiveUtr = String(transactionRef || target.row.utr_number || '').trim();
    const dups = detectEvidenceDuplicates(db, {
      paymentId,
      entityId: target.entityId,
      clientEmail: target.row.client_email,
      utrNumber: effectiveUtr,
      gatewayPaymentId: target.row.gateway_payment_id
    });
    if (dups.some((d) => d.code.includes('ALREADY_CREDITED') || d.code === 'DUPLICATE_UTR')) {
      return { ok: false, status: 409, error: `Cannot approve duplicate reference: ${dups[0].message}` };
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      if (target.table === 'project_payments') {
        if (effectiveUtr && !target.row.utr_number) {
          db.prepare('UPDATE project_payments SET utr_number = ? WHERE id = ?').run(effectiveUtr, paymentId);
          target.row.utr_number = effectiveUtr;
        }
        finalizeVerifiedProjectPayment(
          db,
          target.row,
          {
            gatewayPaymentId: target.row.gateway_payment_id || '',
            notes: cleanReason,
            verificationSource: 'ADMIN_BANK_RECONCILIATION',
            actorEmail: adminEmail
          },
          env,
          mailTransport
        );
      } else {
        finalizeConsultancyPayment(
          db,
          target.row,
          {
            verificationSource: 'ADMIN_BANK_RECONCILIATION',
            actorEmail: adminEmail,
            decisionReason: cleanReason
          },
          env,
          mailTransport
        );
      }
      logAudit(db, adminEmail, 'ADMIN_PAYMENT_AUTHORITATIVE_APPROVAL', `Approved ${paymentId}: ${cleanReason}`);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }
    return { ok: true, verificationLevel: 'VERIFIED', verificationSource: 'ADMIN_BANK_RECONCILIATION', reason: cleanReason };
  }

  if (act === 'REQUEST_INFO' || act === 'ESCALATE') {
    const escalatedVal = act === 'ESCALATE' ? 1 : Number(target.row.escalated || 0);
    if (target.table === 'project_payments') {
      db.prepare(`UPDATE project_payments SET verification_level = 'UNDER_REVIEW', status = 'PENDING_VERIFICATION', escalated = ?, verification_reason = ? WHERE id = ?`).run(
        escalatedVal,
        cleanReason,
        paymentId
      );
    } else {
      db.prepare(`UPDATE consultancy_bookings SET verification_level = 'UNDER_REVIEW', payment_status = 'PENDING_VERIFICATION', escalated = ?, verification_reason = ?, updated_at = ? WHERE id = ?`).run(
        escalatedVal,
        cleanReason,
        now,
        paymentId
      );
    }

    appendVerificationHistory(db, {
      paymentId,
      previousLevel: prevLevel,
      newLevel: 'UNDER_REVIEW',
      action: act,
      actorEmail: adminEmail,
      actorRole: 'ADMIN',
      reason: cleanReason
    });

    createNotification(db, {
      recipientEmail: target.row.client_email,
      recipientRole: 'CLIENT',
      eventType: act === 'ESCALATE' ? 'PAYMENT_UNDER_REVIEW' : 'PAYMENT_INFO_REQUESTED',
      title: `Payment Verification Update (${paymentId})`,
      message: cleanReason,
      entityType: target.table === 'project_payments' ? 'project' : 'consultancy',
      entityId: target.entityId,
      env,
      mailTransport
    });

    logAudit(db, adminEmail, `ADMIN_PAYMENT_${act}`, `${paymentId}: ${cleanReason}`);
    return { ok: true, verificationLevel: 'UNDER_REVIEW', escalated: Boolean(escalatedVal), reason: cleanReason };
  }

  if (act === 'REJECT' || act === 'REFUND' || act === 'CHARGEBACK' || act === 'REVERSE') {
    const dbStatus = act === 'REJECT' ? 'FAILED' : act;
    const nextLevel = 'REJECTED';

    db.exec('BEGIN IMMEDIATE');
    try {
      // Reverse project balance if previously VERIFIED and now REFUND / CHARGEBACK / REVERSE
      if (target.table === 'project_payments' && target.currentStatus === 'VERIFIED' && act !== 'REJECT') {
        const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(target.entityId);
        if (proj) {
          const adjCollected = Math.max(0, Number(proj.collected_amount_inr) - target.expectedAmountInr);
          const adjRemaining = Math.max(0, Number(proj.total_price_inr) - adjCollected);
          db.prepare('UPDATE projects SET collected_amount_inr = ?, remaining_amount_inr = ?, updated_at = ? WHERE id = ?').run(
            adjCollected,
            adjRemaining,
            now,
            proj.id
          );
        }
      } else if (target.table === 'consultancy_bookings' && target.currentStatus === 'VERIFIED' && act !== 'REJECT') {
        db.prepare(`UPDATE consultancy_bookings SET chat_unlocked = 0, workflow_unlocked = 0, status = 'REVERSED' WHERE id = ?`).run(paymentId);
      }

      if (target.table === 'project_payments') {
        db.prepare(`UPDATE project_payments SET status = ?, verification_level = ?, verification_reason = ?, failure_reason = ?, refund_note = ? WHERE id = ?`).run(
          dbStatus,
          nextLevel,
          cleanReason,
          act === 'REJECT' ? cleanReason : target.row.failure_reason,
          act !== 'REJECT' ? cleanReason : target.row.refund_note,
          paymentId
        );
      } else {
        db.prepare(`UPDATE consultancy_bookings SET payment_status = ?, verification_level = ?, verification_reason = ?, admin_notes = ?, updated_at = ? WHERE id = ?`).run(
          dbStatus,
          nextLevel,
          cleanReason,
          cleanReason,
          now,
          paymentId
        );
      }

      appendPaymentLedgerEntry(db, {
        customerEmail: target.row.client_email,
        projectId: target.entityId,
        paymentId,
        orderId: target.row.gateway_order_id || '',
        gatewayTransactionId: target.row.gateway_payment_id || '',
        utrNumber: target.row.utr_number || '',
        amountInr: target.expectedAmountInr,
        verificationLevel: nextLevel,
        transactionStatus: dbStatus,
        verificationSource: act === 'REJECT' ? 'ADMIN_REJECTION' : `ADMIN_${act}`,
        decisionReason: cleanReason,
        refundOrReversal: act !== 'REJECT' ? { type: act, reason: cleanReason, at: now, by: adminEmail } : {},
        actorEmail: adminEmail
      });

      appendVerificationHistory(db, {
        paymentId,
        previousLevel: prevLevel,
        newLevel: nextLevel,
        action: `ADMIN_${act}`,
        actorEmail: adminEmail,
        actorRole: 'ADMIN',
        reason: cleanReason
      });

      logAudit(db, adminEmail, `ADMIN_PAYMENT_${act}`, `${paymentId}: ${cleanReason}`);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }

    createNotification(db, {
      recipientEmail: target.row.client_email,
      recipientRole: 'CLIENT',
      eventType: act === 'REJECT' ? 'PAYMENT_NOT_VERIFIED' : `PAYMENT_${act}`,
      title: `Payment Not Verified (${paymentId})`,
      message: `${cleanReason}. Submit a valid payment or request manual review from your dashboard.`,
      entityType: target.table === 'project_payments' ? 'project' : 'consultancy',
      entityId: target.entityId,
      env,
      mailTransport
    });

    return { ok: true, verificationLevel: nextLevel, status: dbStatus, reason: cleanReason };
  }

  return { ok: false, status: 400, error: `Unsupported admin security decision "${action}".` };
}
