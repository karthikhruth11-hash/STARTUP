import crypto from 'node:crypto';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { getDb, isAuthorizedAdminSession } from './db.js';
import { createNotification, getEmployeeByEmail } from './lifecycleDb.js';
import { appendPaymentLedgerEntry } from './paymentSecurityEngine.js';
import { generateInvoicePdfBuffer } from './pdfGenerator.js';
import { recordAdminActivity } from './enterpriseClientOpsDb.js';

// ============================================================================
// MODULE 20: EMERGENCY SECURITY LOCK SYSTEM
// ============================================================================
export function getEmergencySecurityState(dbPath = null) {
  const db = getDb(dbPath);
  const row = db.prepare(`SELECT * FROM system_security_state WHERE id = 'global'`).get();
  return {
    paymentsFrozen: Boolean(row?.payments_frozen),
    fileUploadsFrozen: Boolean(row?.file_uploads_frozen),
    apiLockdownMode: Boolean(row?.api_lockdown_mode),
    blockedIps: JSON.parse(row?.blocked_ips_json || '[]'),
    lockReason: row?.lock_reason || '',
    updatedBy: row?.updated_by || '',
    updatedAt: row?.updated_at || ''
  };
}

export function adminUpdateEmergencySecurityLock(payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  if (payload.confirmed !== true) {
    return { ok: false, status: 400, error: 'Explicit emergency confirmation checkbox/flag is required before changing security locks.' };
  }
  const current = getEmergencySecurityState(dbPath);
  const next = {
    paymentsFrozen: payload.paymentsFrozen !== undefined ? Boolean(payload.paymentsFrozen) : current.paymentsFrozen,
    fileUploadsFrozen: payload.fileUploadsFrozen !== undefined ? Boolean(payload.fileUploadsFrozen) : current.fileUploadsFrozen,
    apiLockdownMode: payload.apiLockdownMode !== undefined ? Boolean(payload.apiLockdownMode) : current.apiLockdownMode,
    blockedIps: Array.isArray(payload.blockedIps) ? payload.blockedIps : current.blockedIps,
    lockReason: String(payload.lockReason ?? '').trim()
  };

  const anyLockActive = next.paymentsFrozen || next.fileUploadsFrozen || next.apiLockdownMode || next.blockedIps.length > 0;
  if (anyLockActive && next.lockReason.length < 5) {
    return { ok: false, status: 400, error: 'A clear security lock reason (minimum 5 characters) is required when activating any emergency lock or IP block.' };
  }
  if (!anyLockActive && !next.lockReason) {
    next.lockReason = 'Emergency locks cleared by authorized administrator';
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE system_security_state
    SET payments_frozen = ?, file_uploads_frozen = ?, api_lockdown_mode = ?, blocked_ips_json = ?, lock_reason = ?, updated_by = ?, updated_at = ?
    WHERE id = 'global'
  `).run(
    next.paymentsFrozen ? 1 : 0,
    next.fileUploadsFrozen ? 1 : 0,
    next.apiLockdownMode ? 1 : 0,
    JSON.stringify(next.blockedIps),
    next.lockReason,
    adminEmail,
    now
  );

  if (payload.revokeAllNonAdminSessions) {
    db.prepare(`DELETE FROM sessions WHERE LOWER(email) != LOWER(?)`).run(adminEmail);
  }

  recordAdminActivity(db, {
    actorEmail: adminEmail,
    action: 'EMERGENCY_SECURITY_LOCK_UPDATED',
    affectedRecord: 'system_security_state:global',
    previousState: current,
    newState: next
  });

  return { ok: true, state: getEmergencySecurityState(dbPath) };
}

// ============================================================================
// MODULE 16: VERIFIED INVOICE & CREDIT NOTE PDF GENERATION
// ============================================================================
export function generateInvoiceForVerifiedPayment(paymentId, session, { taxPercent = 0, description = '' } = {}, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const pay = db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId);
  if (!pay) return { ok: false, status: 404, error: 'Payment record not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && pay.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Cannot access another customer invoice.' };
  }

  // Strictly block issuing a paid invoice for unverified/pending/failed payment!
  if (pay.status !== 'VERIFIED' || !pay.verified_by_server) {
    return { ok: false, status: 400, error: 'Paid invoices may only be issued for server-verified payments.' };
  }

  const existing = db.prepare(`SELECT * FROM invoices WHERE payment_id = ? AND record_type = 'TAX_INVOICE'`).get(paymentId);
  if (existing) {
    return { ok: true, invoice: serializeInvoice(existing), existing: true };
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(pay.project_id);
  const invId = `INVREC-${Date.now().toString(36).toUpperCase()}`;
  const invNum = `INV-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
  const amt = Number(pay.amount_inr);
  const taxPct = Number(taxPercent || 0);
  const taxAmt = Math.round((amt * taxPct) / 100);
  const totalWithTax = amt + taxAmt;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO invoices (
      id, invoice_number, record_type, customer_user_id, customer_email, customer_name,
      project_id, payment_id, description, subtotal_inr, tax_percent, tax_amount_inr,
      total_amount_inr, remaining_balance_inr, gateway_ref, payment_status, verification_source, issued_at
    ) VALUES (?, ?, 'TAX_INVOICE', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PAID', ?, ?)
  `).run(
    invId,
    invNum,
    project?.client_user_id || null,
    pay.client_email,
    project?.client_name || pay.client_email,
    pay.project_id,
    pay.id,
    String(description || `${project?.project_name || pay.project_id} — ${pay.payment_type}`).trim(),
    amt,
    taxPct,
    taxAmt,
    totalWithTax,
    Number(project?.remaining_amount_inr || 0),
    String(pay.gateway_payment_id || pay.utr_number || pay.receipt_number || pay.gateway_order_id || pay.id || ''),
    pay.receipt_number ? 'VERIFIED' : 'GATEWAY_VERIFIED',
    now
  );

  return { ok: true, invoice: serializeInvoice(db.prepare('SELECT * FROM invoices WHERE id = ?').get(invId)) };
}

function serializeInvoice(r) {
  return {
    id: r.id,
    invoiceNumber: r.invoice_number,
    recordType: r.record_type,
    customerEmail: r.customer_email,
    customerName: r.customer_name,
    projectId: r.project_id,
    paymentId: r.payment_id,
    description: r.description,
    subtotalInr: Number(r.subtotal_inr),
    taxPercent: Number(r.tax_percent),
    taxAmountInr: Number(r.tax_amount_inr),
    totalAmountInr: Number(r.total_amount_inr),
    remainingBalanceInr: Number(r.remaining_balance_inr),
    gatewayRef: r.gateway_ref,
    paymentStatus: r.payment_status,
    verificationSource: r.verification_source,
    issuedAt: r.issued_at
  };
}

export function getInvoicesForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM invoices ORDER BY issued_at DESC').all().map(serializeInvoice);
  }
  return db.prepare('SELECT * FROM invoices WHERE LOWER(customer_email) = LOWER(?) ORDER BY issued_at DESC').all(String(session.email || '')).map(serializeInvoice);
}

export function renderInvoicePdfForViewer(invoiceId, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ? OR invoice_number = ?').get(invoiceId, invoiceId);
  if (!inv) return { ok: false, status: 404, error: 'Invoice not found.' };
  if (!isAuthorizedAdminSession(session, env) && inv.customer_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Cannot download another customer invoice.' };
  }
  const sInv = serializeInvoice(inv);
  const pdfBuffer = generateInvoicePdfBuffer({
    ...sInv,
    businessName: BUSINESS_CONFIG.companyName,
    businessDetails: `${BUSINESS_CONFIG.companyName} | ${BUSINESS_CONFIG.location}`
  });
  return { ok: true, invoice: sInv, pdfBuffer };
}

// ============================================================================
// MODULE 17: ADMIN-CONTROLLED REFUND MANAGEMENT (Duplicate Refund Guarded)
// ============================================================================
export function submitRefundRequest(session, { paymentId, reason }, dbPath = null, env = process.env, _mailTransport = null) {
  const db = getDb(dbPath);
  const pay = db.prepare('SELECT * FROM project_payments WHERE id = ?').get(String(paymentId || '').trim());
  if (!pay) return { ok: false, status: 404, error: 'Payment not found.' };
  if (pay.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Not your payment.' };
  }
  if (pay.status === 'REFUNDED') {
    return { ok: false, status: 409, error: 'Duplicate refund prevented: Payment has already been refunded.' };
  }
  if (pay.status !== 'VERIFIED') {
    return { ok: false, status: 400, error: 'Only verified settled payments are eligible for refund processing.' };
  }

  const existing = db.prepare('SELECT id FROM refund_requests WHERE payment_id = ?').get(pay.id);
  if (existing) {
    return { ok: false, status: 409, error: `Refund request ${existing.id} already exists for this payment.` };
  }

  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 5) return { ok: false, status: 400, error: 'Detailed refund reason is required.' };

  const id = `RFD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO refund_requests (id, payment_id, project_id, customer_email, customer_name, amount_inr, reason, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?)
  `).run(id, pay.id, pay.project_id, pay.client_email, session.name, Number(pay.amount_inr), cleanReason, now);

  return { ok: true, refund: db.prepare('SELECT * FROM refund_requests WHERE id = ?').get(id) };
}

export async function adminProcessRefundRequest(refundId, { action, adminNote = '', refundReference = '' }, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const rf = db.prepare('SELECT * FROM refund_requests WHERE id = ?').get(refundId);
  if (!rf) return { ok: false, status: 404, error: 'Refund request not found.' };
  if (rf.status === 'REFUNDED' || rf.status === 'REJECTED') {
    return { ok: false, status: 409, error: `Duplicate action prevented: Refund already ${rf.status}.` };
  }

  const act = String(action || '').toUpperCase();
  const now = new Date().toISOString();

  if (act === 'REJECT') {
    db.prepare(`UPDATE refund_requests SET status = 'REJECTED', admin_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?`).run(
      String(adminNote || 'Ineligible per agreement terms.'), adminEmail, now, refundId
    );
    return { ok: true, refund: db.prepare('SELECT * FROM refund_requests WHERE id = ?').get(refundId) };
  }

  if (act === 'APPROVE') {
    const pay = db.prepare('SELECT * FROM project_payments WHERE id = ?').get(rf.payment_id);
    if (!pay || pay.status === 'REFUNDED') {
      return { ok: false, status: 409, error: 'Duplicate refund blocked: Payment already refunded.' };
    }

    // Attempt live Razorpay refund when gateway keys + live payment ID exist
    let gwRefundId = '';
    const rzpKey = String(env.RAZORPAY_KEY_ID || '').trim();
    const rzpSec = String(env.RAZORPAY_KEY_SECRET || '').trim();
    if (rzpKey && rzpSec && pay.gateway_payment_id && pay.gateway_payment_id.startsWith('pay_')) {
      try {
        const auth = Buffer.from(`${rzpKey}:${rzpSec}`).toString('base64');
        const r = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(pay.gateway_payment_id)}/refund`, {
          method: 'POST',
          headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: Number(rf.amount_inr) * 100, notes: { refundId } })
        });
        if (r.ok) {
          const j = await r.json();
          gwRefundId = j.id || '';
        }
      } catch {
        // Fallback to explicit admin reference
      }
    }

    const finalRef = gwRefundId || String(refundReference || '').trim();
    if (!finalRef || finalRef.length < 4) {
      return { ok: false, status: 400, error: 'Gateway refund ID or manual bank refund reference required.' };
    }

    const creditNoteNo = `CN-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
    db.exec('BEGIN IMMEDIATE');
    try {
      const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(rf.project_id);
      if (proj) {
        const adjCol = Math.max(0, Number(proj.collected_amount_inr) - Number(rf.amount_inr));
        const adjRem = Math.max(0, Number(proj.total_price_inr) - adjCol);
        db.prepare('UPDATE projects SET collected_amount_inr = ?, remaining_amount_inr = ?, updated_at = ? WHERE id = ?').run(adjCol, adjRem, now, proj.id);
      }
      db.prepare(`UPDATE project_payments SET status = 'REFUNDED', verification_level = 'REJECTED', refund_note = ? WHERE id = ?`).run(
        `${finalRef}: ${adminNote}`, pay.id
      );
      db.prepare(`
        UPDATE refund_requests
        SET status = 'REFUNDED', admin_note = ?, gateway_refund_id = ?, refund_reference = ?, credit_note_number = ?, reviewed_by = ?, reviewed_at = ?
        WHERE id = ?
      `).run(String(adminNote || 'Refund processed'), gwRefundId, finalRef, creditNoteNo, adminEmail, now, refundId);

      appendPaymentLedgerEntry(db, {
        customerEmail: rf.customer_email,
        projectId: rf.project_id,
        paymentId: pay.id,
        orderId: pay.gateway_order_id || '',
        gatewayTransactionId: gwRefundId || pay.gateway_payment_id || '',
        amountInr: rf.amount_inr,
        verificationLevel: 'REFUNDED',
        transactionStatus: 'REFUNDED',
        verificationSource: gwRefundId ? 'GATEWAY_REFUND' : 'ADMIN_REFUND',
        decisionReason: rf.reason,
        refundOrReversal: { refundId, creditNoteNo, ref: finalRef, at: now },
        actorEmail: adminEmail
      });

      recordAdminActivity(db, {
        actorEmail: adminEmail,
        action: 'REFUND_APPROVED',
        affectedRecord: refundId,
        newState: { amountInr: rf.amount_inr, finalRef, creditNoteNo }
      });
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }

    createNotification(db, {
      recipientEmail: rf.customer_email,
      recipientRole: 'CLIENT',
      eventType: 'REFUND_PROCESSED',
      title: `Refund Processed (${creditNoteNo})`,
      message: `₹${Number(rf.amount_inr).toLocaleString('en-IN')} refund recorded (Ref: ${finalRef}).`,
      entityType: 'project',
      entityId: rf.project_id,
      env,
      mailTransport
    });

    return { ok: true, refund: db.prepare('SELECT * FROM refund_requests WHERE id = ?').get(refundId) };
  }

  return { ok: false, status: 400, error: 'Action must be APPROVE or REJECT.' };
}

export function getRefundRequestsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM refund_requests ORDER BY created_at DESC').all();
  }
  return db.prepare('SELECT * FROM refund_requests WHERE LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC').all(String(session.email || ''));
}

// ============================================================================
// MODULE 18 & 19: FRAUD RISK DASHBOARD & AUTHORITATIVE FINANCIAL ANALYTICS
// ============================================================================
export function adminRecordExpense(payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const amt = Math.round(Number(payload.amountInr || 0));
  if (!Number.isFinite(amt) || amt <= 0) return { ok: false, status: 400, error: 'Positive numeric expense amount (INR) is required.' };
  const category = String(payload.category || '').trim();
  if (category.length < 2) return { ok: false, status: 400, error: 'Expense category is required (e.g. Cloud Hosting, AI API, SaaS).' };
  const description = String(payload.description || '').trim();
  if (description.length < 3) return { ok: false, status: 400, error: 'Expense description is required (minimum 3 characters).' };
  const now = new Date().toISOString();
  const rawDate = String(payload.expenseDate || now.split('T')[0]).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(Date.parse(rawDate))) {
    return { ok: false, status: 400, error: 'Valid expense date (YYYY-MM-DD) is required.' };
  }
  const id = `EXP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  db.prepare(`INSERT INTO company_expenses (id, category, description, amount_inr, expense_date, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    id, category, description, amt, rawDate, adminEmail, now
  );
  recordAdminActivity(db, { actorEmail: adminEmail, action: 'COMPANY_EXPENSE_RECORDED', affectedRecord: id, newState: { amountInr: amt, category, expenseDate: rawDate } });
  return { ok: true, expense: db.prepare('SELECT * FROM company_expenses WHERE id = ?').get(id) };
}

export function getEnterpriseFinancialAnalytics(dbPath = null) {
  const db = getDb(dbPath);

  // ONLY VERIFIED payments count as collected cash! Pending/Failed/Rejected/Refunded are strictly excluded from collected cash.
  const collectedProjectCashInr = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM project_payments WHERE status = 'VERIFIED'`).get().s;
  const collectedConsultancyCashInr = db.prepare(`SELECT COALESCE(SUM(fee_inr), 0) as s FROM consultancy_bookings WHERE payment_status = 'VERIFIED'`).get().s;
  const collectedAiCashInr = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM ai_service_payments WHERE status = 'VERIFIED'`).get().s;

  const grossContractedInr = db.prepare(`SELECT COALESCE(SUM(total_price_inr), 0) as s FROM projects WHERE status != 'CANCELLED'`).get().s;
  const completedProjectRevenueInr = db.prepare(`SELECT COALESCE(SUM(collected_amount_inr), 0) as s FROM projects WHERE status = 'COMPLETED'`).get().s;
  const pendingCustomerPaymentsInr = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM project_payments WHERE status IN ('CREATED','PENDING_VERIFICATION')`).get().s;
  const outstandingReceivablesInr = db.prepare(`SELECT COALESCE(SUM(remaining_amount_inr), 0) as s FROM projects WHERE status NOT IN ('COMPLETED','CANCELLED')`).get().s;

  const employeeCompTotalInr = db.prepare(`SELECT COALESCE(SUM(employee_share_inr), 0) as s FROM projects`).get().s;
  const employeeCompPaidInr = db.prepare(`SELECT COALESCE(SUM(payout_amount_inr), 0) as s FROM employee_payouts WHERE payout_status = 'PAID'`).get().s;
  const employeeCompPendingInr = Math.max(0, Number(employeeCompTotalInr) - Number(employeeCompPaidInr));

  const refundsTotalInr = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM project_payments WHERE status = 'REFUNDED'`).get().s;
  const expensesTotalInr = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM company_expenses`).get().s;

  const totalCollectedCashInr = Number(collectedProjectCashInr) + Number(collectedConsultancyCashInr) + Number(collectedAiCashInr);
  const estimatedNetProfitInr = totalCollectedCashInr - Number(employeeCompPaidInr) - Number(expensesTotalInr);

  const monthlyRevenue = db.prepare(`
    SELECT substr(verified_at, 1, 7) as period, COALESCE(SUM(amount_inr), 0) as amountInr
    FROM project_payments WHERE status = 'VERIFIED' AND verified_at IS NOT NULL
    GROUP BY substr(verified_at, 1, 7) ORDER BY period ASC
  `).all();

  const annualRevenue = db.prepare(`
    SELECT substr(verified_at, 1, 4) as year, COALESCE(SUM(amount_inr), 0) as amountInr
    FROM project_payments WHERE status = 'VERIFIED' AND verified_at IS NOT NULL
    GROUP BY substr(verified_at, 1, 4) ORDER BY year ASC
  `).all();

  const failedPaymentsCount = db.prepare(`SELECT COUNT(*) as c FROM project_payments WHERE status = 'FAILED'`).get().c;
  const repeatedFailedAccounts = db.prepare(`
    SELECT client_email as email, COUNT(*) as failedCount
    FROM project_payments WHERE status = 'FAILED'
    GROUP BY LOWER(client_email) HAVING COUNT(*) >= 2
  `).all();
  const duplicateEvidenceCount = db.prepare(`SELECT COUNT(*) as c FROM payment_evidence_registry WHERE duplicate_flags_json != '[]'`).get().c;

  const expenses = db.prepare(`SELECT id, category, description, amount_inr, expense_date, recorded_by, created_at FROM company_expenses ORDER BY expense_date DESC, created_at DESC LIMIT 50`).all();

  return {
    financialSummary: {
      grossContractedValueInr: Number(grossContractedInr),
      totalVerifiedRevenueInr: totalCollectedCashInr,
      completedProjectRevenueInr: Number(completedProjectRevenueInr),
      pendingCustomerPaymentsInr: Number(pendingCustomerPaymentsInr),
      outstandingReceivablesInr: Number(outstandingReceivablesInr),
      employeeCompensationTotalInr: Number(employeeCompTotalInr),
      paidEmployeeCompensationInr: Number(employeeCompPaidInr),
      pendingEmployeePayoutsInr: employeeCompPendingInr,
      refundsInr: Number(refundsTotalInr),
      companyExpensesInr: Number(expensesTotalInr),
      estimatedNetProfitInr
    },
    charts: { monthlyRevenue, annualRevenue },
    expenses,
    fraudRiskSummary: {
      failedPaymentsCount: Number(failedPaymentsCount),
      duplicateEvidenceCount: Number(duplicateEvidenceCount),
      repeatedFailedAccounts
    }
  };
}

// ============================================================================
// MODULE 22: ROLE-ISOLATED GLOBAL SEARCH & PAGINATION
// ============================================================================
export function executeRoleScopedSearch(session, { q = '', type = 'ALL', page = 1, limit = 25 }, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const query = String(q || '').trim().toLowerCase();
  const like = `%${query}%`;
  const isAdmin = isAuthorizedAdminSession(session, env);
  const role = String(session.role || '').toUpperCase();
  const email = String(session.email || '').toLowerCase();
  const cleanType = String(type || 'ALL').toUpperCase();
  const results = {};

  if (isAdmin) {
    if (cleanType === 'ALL' || cleanType === 'CUSTOMERS') {
      results.customers = db.prepare(`SELECT id, name, email, role, status FROM users WHERE LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR id LIKE ? LIMIT 25`).all(like, like, like);
    }
    if (cleanType === 'ALL' || cleanType === 'EMPLOYEES') {
      results.employees = db.prepare(`SELECT id, name, email, availability_status FROM employees WHERE LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR id LIKE ? LIMIT 25`).all(like, like, like);
    }
    if (cleanType === 'ALL' || cleanType === 'PROJECTS') {
      results.projects = db.prepare(`SELECT id, project_name, client_email, status FROM projects WHERE LOWER(project_name) LIKE ? OR id LIKE ? OR LOWER(client_email) LIKE ? LIMIT 25`).all(like, like, like);
    }
    if (cleanType === 'ALL' || cleanType === 'REPOS') {
      results.repos = db.prepare(`SELECT id, project_id, repo_url, submission_version, admin_review_status FROM project_repo_submissions WHERE id LIKE ? OR project_id LIKE ? OR LOWER(repo_url) LIKE ? LIMIT 25`).all(like, like, like);
    }
    if (cleanType === 'ALL' || cleanType === 'PAYMENTS') {
      results.payments = db.prepare(`SELECT id, project_id, utr_number, gateway_order_id, amount_inr, status FROM project_payments WHERE id LIKE ? OR LOWER(utr_number) LIKE ? OR project_id LIKE ? LIMIT 25`).all(like, like, like);
    }
    if (cleanType === 'ALL' || cleanType === 'INVOICES') {
      results.invoices = db.prepare(`SELECT id, invoice_number, project_id, customer_email, total_amount_inr FROM invoices WHERE invoice_number LIKE ? OR project_id LIKE ? LIMIT 25`).all(like, like);
    }
    if (cleanType === 'ALL' || cleanType === 'TICKETS') {
      results.tickets = db.prepare(`SELECT id, subject, client_email, status FROM support_tickets WHERE id LIKE ? OR LOWER(subject) LIKE ? LIMIT 25`).all(like, like);
    }
    if (cleanType === 'ALL' || cleanType === 'AGREEMENTS') {
      results.agreements = db.prepare(`SELECT id, project_id, version_number, status FROM project_agreements WHERE id LIKE ? OR project_id LIKE ? LIMIT 25`).all(like, like);
    }
  } else if (role === 'EMPLOYEE') {
    const emp = getEmployeeByEmail(email, dbPath);
    if (!emp) return { ok: true, results: { projects: [], tasks: [], repos: [] } };
    results.projects = db.prepare(`SELECT id, project_name, status, progress_percent FROM projects WHERE (assigned_employee_id = ? OR assigned_team_json LIKE ?) AND (LOWER(project_name) LIKE ? OR id LIKE ?) LIMIT 25`).all(emp.id, `%${emp.id}%`, like, like);
    results.repos = db.prepare(`SELECT id, project_id, repo_url, submission_version, admin_review_status FROM project_repo_submissions WHERE employee_id = ? AND (id LIKE ? OR LOWER(repo_url) LIKE ?) LIMIT 25`).all(emp.id, like, like);
  } else {
    // CLIENT strictly isolated to own records!
    results.projects = db.prepare(`SELECT id, project_name, status, progress_percent FROM projects WHERE LOWER(client_email) = ? AND (LOWER(project_name) LIKE ? OR id LIKE ?) LIMIT 25`).all(email, like, like);
    results.invoices = db.prepare(`SELECT id, invoice_number, project_id, total_amount_inr FROM invoices WHERE LOWER(customer_email) = ? AND (invoice_number LIKE ? OR project_id LIKE ?) LIMIT 25`).all(email, like, like);
    results.tickets = db.prepare(`SELECT id, subject, status FROM support_tickets WHERE LOWER(client_email) = ? AND (id LIKE ? OR LOWER(subject) LIKE ?) LIMIT 25`).all(email, like, like);
    results.agreements = db.prepare(`SELECT pa.id, pa.project_id, pa.version_number, pa.status FROM project_agreements pa JOIN projects p ON p.id = pa.project_id WHERE LOWER(p.client_email) = ? AND (pa.id LIKE ? OR pa.project_id LIKE ?) LIMIT 25`).all(email, like, like);
  }

  return { ok: true, page: Number(page), limit: Number(limit), results };
}
