import crypto from 'node:crypto';
import { adminVerifyOrderPayment, getDb, isAuthorizedAdminSession } from './db.js';
import { getEmployeeByEmail } from './lifecycleDb.js';
import { recordAdminActivity } from './enterpriseClientOpsDb.js';

const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

export const CRM_STAGES = [
  'New Lead',
  'Contacted',
  'Consultation',
  'Requirements Collected',
  'Quotation Sent',
  'Negotiation',
  'Agreement Approved',
  'Project Won',
  'Project Lost'
];

function isSalesAuthorized(session, dbPath, env) {
  if (isAuthorizedAdminSession(session, env)) return true;
  if (String(session?.role || '').toUpperCase() !== 'EMPLOYEE') return false;
  const db = getDb(dbPath);
  const emp = getEmployeeByEmail(session.email, dbPath);
  if (!emp) return false;
  const m = db.prepare(`SELECT id FROM department_members WHERE employee_id = ? AND department_id IN ('DEPT-SALES','DEPT-MKT')`).get(emp.id);
  return Boolean(m);
}

// ============================================================================
// PART 5: ENTERPRISE CRM & 8-STAGE SALES PIPELINE
// ============================================================================
export function getCrmDashboardData(session, dbPath = null, env = process.env) {
  if (!isSalesAuthorized(session, dbPath, env)) {
    return { ok: false, status: 403, error: 'Forbidden: CRM pipeline restricted to Administrator & Sales/Marketing personnel.' };
  }
  const db = getDb(dbPath);
  const leads = db.prepare('SELECT * FROM crm_leads ORDER BY updated_at DESC').all();
  const partners = db.prepare('SELECT * FROM partners_referrals ORDER BY created_at DESC').all();
  const wonLeads = leads.filter((l) => l.stage === 'Project Won');
  const conversionRate = leads.length ? Math.round((wonLeads.length / leads.length) * 100) : 0;
  const totalAcqCost = leads.reduce((s, l) => s + Number(l.acquisition_cost_inr || 0), 0);
  const cacInr = wonLeads.length ? Math.round(totalAcqCost / wonLeads.length) : 0;
  const avgClvInr = wonLeads.length ? Math.round(wonLeads.reduce((s, l) => s + Number(l.estimated_value_inr || 0), 0) / wonLeads.length) : 0;

  return {
    ok: true,
    stages: CRM_STAGES,
    leads,
    partners,
    analytics: {
      totalLeads: leads.length,
      wonDeals: wonLeads.length,
      conversionRatePercent: conversionRate,
      cacInr,
      estimatedAvgClvInr: avgClvInr
    }
  };
}

export function manageCrmRecord(session, payload, dbPath = null, env = process.env) {
  if (!isSalesAuthorized(session, dbPath, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Sales CRM modification restricted.' };
  }
  const db = getDb(dbPath);
  const now = new Date().toISOString();

  if (payload.partnerPayload) {
    const pp = payload.partnerPayload;
    if (!pp.partnerName || !pp.referralCode) return { ok: false, status: 400, error: 'Partner name and referral code required.' };
    const id = uid('PRT');
    db.prepare(`INSERT INTO partners_referrals (id, partner_name, partner_email, referral_code, commission_percent, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, String(pp.partnerName).trim(), String(pp.partnerEmail || '').trim(), String(pp.referralCode).toUpperCase().trim(), Number(pp.commissionPercent || 10), now);
    return { ok: true, partner: db.prepare('SELECT * FROM partners_referrals WHERE id = ?').get(id) };
  }

  if (payload.leadId) {
    const lead = db.prepare('SELECT * FROM crm_leads WHERE id = ?').get(payload.leadId);
    if (!lead) return { ok: false, status: 404, error: 'CRM Lead not found.' };
    const nextStage = payload.stage && CRM_STAGES.includes(payload.stage) ? payload.stage : lead.stage;
    const proposal = payload.generateProposal
      ? `# Business Proposal — ${lead.company_name || lead.lead_name}\n- Proposed Value: ₹${Number(payload.estimatedValueInr ?? lead.estimated_value_inr).toLocaleString('en-IN')}\n- Architecture: Full-stack web platform + server-verified payment gateway\n- Milestone Plan: Agreed consultation + milestone schedule.`
      : String(payload.proposalMarkdown || lead.proposal_markdown);
    db.prepare(`
      UPDATE crm_leads
      SET stage = ?, qualification_score = COALESCE(?, qualification_score),
          estimated_value_inr = COALESCE(?, estimated_value_inr),
          follow_up_date = COALESCE(NULLIF(?, ''), follow_up_date),
          notes = COALESCE(NULLIF(?, ''), notes),
          proposal_markdown = ?, updated_at = ?
      WHERE id = ?
    `).run(nextStage, payload.qualificationScore !== undefined ? Number(payload.qualificationScore) : null, payload.estimatedValueInr !== undefined ? Number(payload.estimatedValueInr) : null, String(payload.followUpDate || ''), String(payload.notes || ''), proposal, now, lead.id);
    return { ok: true, lead: db.prepare('SELECT * FROM crm_leads WHERE id = ?').get(lead.id) };
  }

  if (!payload.leadName || !payload.email) return { ok: false, status: 400, error: 'Lead name and email required.' };
  const id = uid('LEAD');
  db.prepare(`
    INSERT INTO crm_leads (
      id, lead_name, company_name, email, phone, source, stage, qualification_score,
      estimated_value_inr, acquisition_cost_inr, assigned_to_email, follow_up_date, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, String(payload.leadName).trim(), String(payload.companyName || '').trim(),
    String(payload.email).trim().toLowerCase(), String(payload.phone || '').trim(),
    String(payload.source || 'Website'), 'New Lead', Number(payload.qualificationScore || 60),
    Math.max(0, Number(payload.estimatedValueInr || 0)), Math.max(0, Number(payload.acquisitionCostInr || 0)),
    String(payload.assignedToEmail || session.email), String(payload.followUpDate || ''), String(payload.notes || '').trim(), now, now
  );
  return { ok: true, lead: db.prepare('SELECT * FROM crm_leads WHERE id = ?').get(id) };
}

// ============================================================================
// PART 6: CUSTOMER SUCCESS, MAINTENANCE PACKAGES & DOMAIN/HOSTING RENEWALS
// ============================================================================
export function getCustomerSuccessData(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const role = String(session?.role || '').toUpperCase();
  const packages = db.prepare('SELECT * FROM maintenance_packages WHERE is_active = 1 ORDER BY monthly_price_inr ASC').all();

  const subs = isAdmin || role === 'EMPLOYEE'
    ? db.prepare(`SELECT ms.*, mp.name as package_name, mp.monthly_price_inr, mp.sla_response_hours FROM maintenance_subscriptions ms JOIN maintenance_packages mp ON mp.id = ms.package_id ORDER BY ms.created_at DESC`).all()
    : db.prepare(`SELECT ms.*, mp.name as package_name, mp.monthly_price_inr, mp.sla_response_hours FROM maintenance_subscriptions ms JOIN maintenance_packages mp ON mp.id = ms.package_id WHERE LOWER(ms.client_email) = LOWER(?) ORDER BY ms.created_at DESC`).all(String(session?.email || ''));

  const avgCsatRows = subs.filter((s) => s.csat_score !== null);
  const avgCsat = avgCsatRows.length ? Number((avgCsatRows.reduce((a, s) => a + Number(s.csat_score), 0) / avgCsatRows.length).toFixed(2)) : null;

  return { ok: true, packages, subscriptions: subs, avgCsat };
}

export function manageCustomerSuccessSubscription(session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const now = new Date().toISOString();

  if (payload.subscriptionId && payload.csatScore !== undefined) {
    const sub = db.prepare('SELECT * FROM maintenance_subscriptions WHERE id = ?').get(payload.subscriptionId);
    if (!sub) return { ok: false, status: 404, error: 'Subscription not found.' };
    if (!isAdmin && sub.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
      return { ok: false, status: 403, error: 'Forbidden: Subscription belongs to another customer.' };
    }
    const csat = Math.max(1, Math.min(5, Math.round(Number(payload.csatScore))));
    db.prepare('UPDATE maintenance_subscriptions SET csat_score = ? WHERE id = ?').run(csat, sub.id);
    return { ok: true, subscription: db.prepare('SELECT * FROM maintenance_subscriptions WHERE id = ?').get(sub.id) };
  }

  const pkg = db.prepare('SELECT * FROM maintenance_packages WHERE id = ? AND is_active = 1').get(String(payload.packageId || ''));
  if (!pkg) return { ok: false, status: 404, error: 'Maintenance package not found.' };

  const clientEmail = isAdmin && payload.clientEmail ? String(payload.clientEmail).trim().toLowerCase() : String(session.email || '').toLowerCase();
  const id = uid('MSUB');
  const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().split('T')[0];

  db.prepare(`
    INSERT INTO maintenance_subscriptions (
      id, project_id, package_id, client_email, cs_manager_email, domain_name,
      domain_renewal_date, hosting_provider, hosting_renewal_date, warranty_until, status, next_renewal_date, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, String(payload.projectId || ''), pkg.id, clientEmail,
    String(payload.csManagerEmail || 'karthikhruth@gmail.com'),
    String(payload.domainName || '').trim(), String(payload.domainRenewalDate || ''),
    String(payload.hostingProvider || 'Vercel / Cloud'), String(payload.hostingRenewalDate || ''),
    String(payload.warrantyUntil || ''), isAdmin ? 'ACTIVE' : 'PENDING_BILLING_ACTIVATION', nextMonth, now
  );
  return { ok: true, subscription: db.prepare('SELECT * FROM maintenance_subscriptions WHERE id = ?').get(id) };
}

// ============================================================================
// PARTS 7, 9, 10, 11: FOUNDER COMMAND CENTER, ACCOUNTING, COMPLIANCE & BI
// ============================================================================
export function getFounderCommandCenterData(dbPath = null) {
  const db = getDb(dbPath);
  const collectedProjectCash = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM project_payments WHERE status = 'VERIFIED'`).get().s;
  const collectedConsultancy = db.prepare(`SELECT COALESCE(SUM(fee_inr), 0) as s FROM consultancy_bookings WHERE payment_status = 'VERIFIED'`).get().s;
  const collectedAi = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM ai_service_payments WHERE status = 'VERIFIED'`).get().s;
  const actualCollectedCash = Number(collectedProjectCash) + Number(collectedConsultancy) + Number(collectedAi);

  const grossContractedRevenue = db.prepare(`SELECT COALESCE(SUM(total_price_inr), 0) as s FROM projects WHERE status != 'CANCELLED'`).get().s;
  const outstandingReceivables = db.prepare(`SELECT COALESCE(SUM(remaining_amount_inr), 0) as s FROM projects WHERE status NOT IN ('COMPLETED','CANCELLED')`).get().s;
  const operatingExpenses = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM company_expenses`).get().s;
  const approvedClaims = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM expense_claims WHERE status = 'APPROVED'`).get().s;
  const employeePayoutsPaid = db.prepare(`SELECT COALESCE(SUM(payout_amount_inr), 0) as s FROM employee_payouts WHERE payout_status = 'PAID'`).get().s;
  const salaryObligations = db.prepare(`SELECT COALESCE(SUM(net_amount_inr), 0) as s FROM salary_records WHERE status != 'CANCELLED'`).get().s;
  const vendorPos = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM purchase_orders WHERE status = 'APPROVED'`).get().s;
  const gstInvoicesTax = db.prepare(`SELECT COALESCE(SUM(tax_amount_inr), 0) as s FROM invoices`).get().s;
  const aiSpendInr = Math.round(db.prepare(`SELECT COALESCE(SUM(estimated_cost_inr), 0) as s FROM ai_agent_runs`).get().s);

  const totalOutflows = Number(operatingExpenses) + Number(approvedClaims) + Number(employeePayoutsPaid) + Number(vendorPos);
  const availableCash = Math.max(0, actualCollectedCash - totalOutflows);
  const estimatedProfitLoss = actualCollectedCash - totalOutflows - Number(gstInvoicesTax);
  const monthlyBurn = Math.max(1000, Number(operatingExpenses) + Number(salaryObligations));
  const runwayMonths = Number((availableCash / monthlyBurn).toFixed(1));

  // Pending Approvals Queue
  const pendingExpenseClaims = db.prepare(`SELECT * FROM expense_claims WHERE status = 'PENDING_APPROVAL' ORDER BY created_at DESC LIMIT 20`).all();
  const pendingLeaves = db.prepare(`SELECT * FROM employee_leave_requests WHERE status = 'PENDING' ORDER BY created_at DESC LIMIT 20`).all();
  const pendingRefunds = db.prepare(`SELECT * FROM refund_requests WHERE status IN ('REQUESTED','PENDING_REVIEW') ORDER BY created_at DESC LIMIT 20`).all();
  const pendingPurchaseOrders = db.prepare(`SELECT * FROM purchase_orders WHERE status = 'PENDING_APPROVAL' ORDER BY created_at DESC LIMIT 20`).all();

  const compliance = db.prepare('SELECT * FROM compliance_records ORDER BY id ASC').all();
  const qbrReports = db.prepare('SELECT * FROM qbr_abr_reports ORDER BY created_at DESC LIMIT 12').all();
  const salaries = db.prepare('SELECT * FROM salary_records ORDER BY created_at DESC LIMIT 30').all();
  const vendors = db.prepare('SELECT * FROM vendors ORDER BY created_at DESC LIMIT 30').all();
  const purchaseOrders = db.prepare('SELECT * FROM purchase_orders ORDER BY created_at DESC LIMIT 30').all();
  const legalContracts = db.prepare('SELECT * FROM legal_agreements_registry ORDER BY created_at DESC LIMIT 30').all();

  const authFailures = db.prepare(`SELECT COUNT(*) as c FROM audit_logs WHERE action LIKE '%FAIL%' OR action LIKE '%BLOCK%'`).get().c;
  const aiApprovalHub = getAiApprovalHubData(dbPath);

  return {
    ok: true,
    executiveMetrics: {
      grossContractedRevenueInr: Number(grossContractedRevenue),
      actualCollectedCashInr: actualCollectedCash,
      outstandingReceivablesInr: Number(outstandingReceivables),
      operatingExpensesInr: Number(operatingExpenses),
      approvedExpenseClaimsInr: Number(approvedClaims),
      employeeCompensationPaidInr: Number(employeePayoutsPaid),
      salaryObligationsInr: Number(salaryObligations),
      vendorLiabilitiesInr: Number(vendorPos),
      gstTaxLiabilitiesInr: Number(gstInvoicesTax),
      aiAndCloudSpendInr: aiSpendInr,
      availableCashInr: availableCash,
      estimatedProfitLossInr: estimatedProfitLoss,
      monthlyBurnInr: monthlyBurn,
      estimatedRunwayMonths: runwayMonths
    },
    pendingApprovals: {
      expenseClaims: pendingExpenseClaims,
      leaves: pendingLeaves,
      refunds: pendingRefunds,
      purchaseOrders: pendingPurchaseOrders,
      pendingPayments: aiApprovalHub.pendingPayments,
      totalCount: pendingExpenseClaims.length + pendingLeaves.length + pendingRefunds.length + pendingPurchaseOrders.length + aiApprovalHub.pendingPayments.length
    },
    aiApprovalHub,
    accounting: { salaries, vendors, purchaseOrders, expenseClaims: db.prepare('SELECT * FROM expense_claims ORDER BY created_at DESC LIMIT 30').all() },
    securityAndCompliance: { suspiciousAuthEventsCount: Number(authFailures), compliance, legalContracts },
    businessIntelligence: { qbrReports }
  };
}

export function manageAccountingAndBiAction(session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const now = new Date().toISOString();
  const type = String(payload.actionType || '').toUpperCase();

  if (type === 'SUBMIT_EXPENSE_CLAIM') {
    const amt = Math.round(Number(payload.amountInr || 0));
    if (!amt || amt <= 0 || !payload.description || !payload.category) return { ok: false, status: 400, error: 'Category, description & positive amount required.' };
    const id = uid('CLM');
    db.prepare(`INSERT INTO expense_claims (id, claimant_email, category, description, amount_inr, claim_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, session.email, String(payload.category).trim(), String(payload.description).trim(), amt, String(payload.claimDate || now.split('T')[0]), now);
    return { ok: true, claim: db.prepare('SELECT * FROM expense_claims WHERE id = ?').get(id) };
  }

  if (!isAdmin) return { ok: false, status: 403, error: 'Forbidden: Exclusively restricted to Founder/Administrator approval.' };

  if (type === 'REVIEW_EXPENSE_CLAIM') {
    const decision = String(payload.decision || '').toUpperCase() === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    db.prepare(`UPDATE expense_claims SET status=?, approved_by=?, decision_note=?, reviewed_at=? WHERE id=?`)
      .run(decision, session.email, String(payload.note || ''), now, payload.claimId);
    recordAdminActivity(db, { actorEmail: session.email, action: `EXPENSE_CLAIM_${decision}`, affectedRecord: payload.claimId });
    return { ok: true };
  }

  if (type === 'RECORD_SALARY') {
    const gross = Math.round(Number(payload.grossAmountInr || 0));
    const tds = Math.round(Number(payload.taxTdsInr || 0));
    if (!payload.payeeEmail || !payload.payeeName || gross <= 0) return { ok: false, status: 400, error: 'Payee name, email & positive salary required.' };
    const id = uid('SAL');
    db.prepare(`INSERT INTO salary_records (id, payee_email, payee_name, payee_type, pay_period, gross_amount_inr, tax_tds_inr, net_amount_inr, approved_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, String(payload.payeeEmail).toLowerCase(), String(payload.payeeName).trim(), String(payload.payeeType || 'EMPLOYEE'), String(payload.payPeriod || now.slice(0, 7)), gross, tds, Math.max(0, gross - tds), session.email, now);
    recordAdminActivity(db, { actorEmail: session.email, action: 'SALARY_RECORDED', affectedRecord: id, newState: { netAmountInr: gross - tds } });
    return { ok: true, id };
  }

  if (type === 'CREATE_VENDOR') {
    if (!payload.name || !payload.serviceType) return { ok: false, status: 400, error: 'Vendor name & service type required.' };
    const id = uid('VND');
    db.prepare(`INSERT INTO vendors (id, name, service_type, gstin, contact_email, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, String(payload.name).trim(), String(payload.serviceType).trim(), String(payload.gstin || ''), String(payload.contactEmail || ''), now);
    return { ok: true, id };
  }

  if (type === 'CREATE_PO') {
    const amt = Math.round(Number(payload.amountInr || 0));
    if (!payload.vendorId || !payload.description || amt <= 0) return { ok: false, status: 400, error: 'Vendor, description & positive PO amount required.' };
    const id = uid('PO');
    const approved = payload.approveImmediately === true ? 'APPROVED' : 'PENDING_APPROVAL';
    db.prepare(`INSERT INTO purchase_orders (id, vendor_id, description, amount_inr, gst_percent, status, approved_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, payload.vendorId, String(payload.description).trim(), amt, Number(payload.gstPercent ?? 18), approved, approved === 'APPROVED' ? session.email : '', now);
    return { ok: true, id };
  }

  if (type === 'REVIEW_PO') {
    if (!payload.poId) return { ok: false, status: 400, error: 'poId required.' };
    const nextStatus = String(payload.decision || '').toUpperCase() === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    db.prepare('UPDATE purchase_orders SET status = ?, approved_by = ? WHERE id = ?').run(nextStatus, session.email, payload.poId);
    recordAdminActivity(db, { actorEmail: session.email, action: `PO_${nextStatus}`, affectedRecord: payload.poId });
    return { ok: true };
  }

  if (type === 'GENERATE_QBR') {
    const fc = getFounderCommandCenterData(dbPath).executiveMetrics;
    const id = uid('QBR');
    const rType = String(payload.reportType || 'QBR').toUpperCase();
    const period = String(payload.periodLabel || 'Q4 2026').trim();
    const summary = `${rType} (${period}): Verified collected cash ₹${fc.actualCollectedCashInr.toLocaleString('en-IN')}, operating expenses ₹${fc.operatingExpensesInr.toLocaleString('en-IN')}, estimated net P&L ₹${fc.estimatedProfitLossInr.toLocaleString('en-IN')}, available cash ₹${fc.availableCashInr.toLocaleString('en-IN')}. Metrics computed strictly from verified SQLite ledger.`;
    db.prepare(`INSERT INTO qbr_abr_reports (id, report_type, period_label, metrics_json, executive_summary, generated_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, rType, period, JSON.stringify(fc), summary, session.email, now);
    return { ok: true, report: db.prepare('SELECT * FROM qbr_abr_reports WHERE id = ?').get(id) };
  }

  if (type === 'UPDATE_COMPLIANCE') {
    if (!payload.controlId) return { ok: false, status: 400, error: 'controlId required.' };
    db.prepare(`UPDATE compliance_records SET status = COALESCE(NULLIF(?, ''), status), evidence_note = COALESCE(NULLIF(?, ''), evidence_note), owner_email = ?, updated_at = ? WHERE id = ?`)
      .run(String(payload.status || ''), String(payload.evidenceNote || ''), session.email, now, payload.controlId);
    return { ok: true };
  }

  if (type === 'LOG_LEGAL_AGREEMENT') {
    if (!payload.title || !payload.partyEmail) return { ok: false, status: 400, error: 'Legal contract title and party email required.' };
    const id = uid('LGL');
    db.prepare(`INSERT INTO legal_agreements_registry (id, agreement_type, party_email, title, summary_note, status, signed_at, created_at) VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`)
      .run(id, String(payload.agreementType || 'CLIENT_IP_NDA'), String(payload.partyEmail).toLowerCase(), String(payload.title).trim(), String(payload.summaryNote || ''), now, now);
    return { ok: true, id };
  }

  return { ok: false, status: 400, error: 'Invalid accounting/BI actionType.' };
}

// ============================================================================
// BUILT-IN DUAL-MODE AI + HUMAN APPROVAL & PAYMENT CONFIRMATION AGENT
// Runs deterministically in-house with zero external AI key dependencies.
// ============================================================================
function inspectOrderPaymentForAi(db, order, policy) {
  const utr = String(order.utr_number || '').trim();
  const cleanUtr = /^[A-Za-z0-9]{8,40}$/.test(utr);
  const advanceInr = Number(order.advance_amount_inr || 0);

  const dupRow = cleanUtr
    ? db.prepare(`SELECT COUNT(*) as c FROM orders WHERE UPPER(utr_number) = UPPER(?) AND id != ?`).get(utr, order.id)
    : { c: 0 };
  const duplicateUtr = Number(dupRow?.c || 0) > 0;

  let fraudFlagged = false;
  try {
    const riskRow = db.prepare(`
      SELECT risk_score, verification_level
      FROM payment_security_records
      WHERE reference_id = ? OR LOWER(payer_email) = LOWER(?)
      ORDER BY created_at DESC LIMIT 1
    `).get(order.id, String(order.customer_email || ''));
    if (riskRow && (Number(riskRow.risk_score || 0) >= 40 || riskRow.verification_level === 'REJECTED')) {
      fraudFlagged = true;
    }
  } catch {
    // Table may not exist in older minimal DB snapshots
  }

  const maxCap = Number(policy.max_auto_payment_inr || 10000);
  const withinCap = advanceInr > 0 && advanceInr <= maxCap;

  let blockReason = '';
  if (!cleanUtr) blockReason = 'Missing/incomplete UTR reference — Human review needed';
  else if (duplicateUtr) blockReason = 'Duplicate UTR detected — blocked from AI auto-confirm';
  else if (fraudFlagged) blockReason = 'Payment security risk alert — escalated for Human Founder';
  else if (!withinCap) blockReason = `Advance ₹${advanceInr} exceeds AI auto-limit ₹${maxCap}`;

  return {
    orderId: order.id,
    projectName: order.project_name,
    customerName: order.customer_name,
    customerEmail: order.customer_email,
    advanceInr,
    utrNumber: utr,
    status: order.status,
    paymentStatus: order.payment_status,
    cleanUtr,
    duplicateUtr,
    fraudFlagged,
    withinCap,
    eligibleForAi: cleanUtr && !duplicateUtr && !fraudFlagged && withinCap,
    reason: blockReason || 'Clean unique UTR, zero fraud flags & within AI auto-confirm cap',
    createdAt: order.created_at
  };
}

export function getAiApprovalHubData(dbPath = null) {
  const db = getDb(dbPath);
  const policy = db.prepare(`SELECT * FROM ai_approval_policy WHERE id = 'POLICY-DEFAULT'`).get() || {
    id: 'POLICY-DEFAULT',
    approval_mode: 'AI_AND_HUMAN',
    auto_run_continuous: 0,
    ai_auto_approve_payments: 1,
    ai_auto_approve_expenses: 1,
    ai_auto_approve_leaves: 1,
    ai_auto_approve_pos: 1,
    max_auto_payment_inr: 10000,
    max_auto_expense_inr: 5000,
    max_auto_po_inr: 10000,
    max_auto_leave_days: 3
  };

  const rawPendingOrders = db.prepare(`
    SELECT * FROM orders
    WHERE payment_status IN ('pending_verification', 'pending') OR LOWER(status) LIKE '%pending%'
    ORDER BY created_at DESC LIMIT 30
  `).all();

  const pendingPayments = rawPendingOrders.map((o) => inspectOrderPaymentForAi(db, o, policy));
  const recentRuns = db.prepare(`SELECT * FROM ai_approval_runs ORDER BY created_at DESC LIMIT 30`).all();

  const counts = db.prepare(`
    SELECT
      SUM(CASE WHEN decision LIKE 'AI_%' THEN 1 ELSE 0 END) as aiCount,
      SUM(CASE WHEN decision LIKE 'HUMAN_%' THEN 1 ELSE 0 END) as humanCount,
      SUM(CASE WHEN decision = 'ESCALATED_TO_HUMAN' THEN 1 ELSE 0 END) as escalatedCount
    FROM ai_approval_runs
  `).get() || { aiCount: 0, humanCount: 0, escalatedCount: 0 };

  return {
    ok: true,
    policy: {
      approvalMode: policy.approval_mode,
      autoRunContinuous: Boolean(policy.auto_run_continuous),
      aiAutoApprovePayments: Boolean(policy.ai_auto_approve_payments),
      aiAutoApproveExpenses: Boolean(policy.ai_auto_approve_expenses),
      aiAutoApproveLeaves: Boolean(policy.ai_auto_approve_leaves),
      aiAutoApprovePos: Boolean(policy.ai_auto_approve_pos),
      maxAutoPaymentInr: Number(policy.max_auto_payment_inr),
      maxAutoExpenseInr: Number(policy.max_auto_expense_inr),
      maxAutoPoInr: Number(policy.max_auto_po_inr),
      maxAutoLeaveDays: Number(policy.max_auto_leave_days),
      updatedBy: policy.updated_by,
      updatedAt: policy.updated_at
    },
    pendingPayments,
    recentRuns,
    stats: {
      aiApprovedCount: Number(counts.aiCount || 0),
      humanApprovedCount: Number(counts.humanCount || 0),
      escalatedCount: Number(counts.escalatedCount || 0)
    }
  };
}

function recordAiRun(db, { triggerMode, category, targetId, decision, decidedBy, confidence, reason }) {
  db.prepare(`
    INSERT INTO ai_approval_runs (id, trigger_mode, target_category, target_id, decision, decided_by, confidence_score, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uid('APR'), triggerMode, category, targetId, decision, decidedBy, confidence, reason, new Date().toISOString());
}

export function maybeAutoConfirmPaymentContinuous(orderId, dbPath = null) {
  const db = getDb(dbPath);
  const policy = db.prepare(`SELECT * FROM ai_approval_policy WHERE id = 'POLICY-DEFAULT'`).get();
  if (!policy || policy.approval_mode !== 'AI_AND_HUMAN' || !policy.auto_run_continuous || !policy.ai_auto_approve_payments) {
    return { executed: false };
  }
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return { executed: false };
  const check = inspectOrderPaymentForAi(db, order, policy);
  if (!check.eligibleForAi) {
    recordAiRun(db, {
      triggerMode: 'CONTINUOUS_AUTO',
      category: 'PAYMENT',
      targetId: order.id,
      decision: 'ESCALATED_TO_HUMAN',
      decidedBy: 'AI_PAYMENT_AGENT',
      confidence: 88,
      reason: check.reason
    });
    return { executed: true, approved: false, escalated: true, reason: check.reason };
  }

  const res = adminVerifyOrderPayment(
    order.id,
    { action: 'approve', notes: `Auto-confirmed continuously by KAVRON Built-In AI Payment Agent (UTR ${check.utrNumber}, zero fraud flags).` },
    'AI_PAYMENT_AGENT',
    dbPath
  );
  recordAiRun(db, {
    triggerMode: 'CONTINUOUS_AUTO',
    category: 'PAYMENT',
    targetId: order.id,
    decision: 'AI_CONFIRMED',
    decidedBy: 'AI_PAYMENT_AGENT',
    confidence: 97,
    reason: check.reason
  });
  return { executed: true, approved: true, order: res?.order || null };
}

export function manageAiApprovalAction(session, payload, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only Founder/Admin can configure or invoke AI & Human Approval Co-Pilot.' };
  }
  const db = getDb(dbPath);
  const now = new Date().toISOString();
  const type = String(payload?.actionType || '').toUpperCase();

  if (type === 'UPDATE_POLICY') {
    const mode = String(payload.approvalMode || 'AI_AND_HUMAN').toUpperCase() === 'HUMAN_ONLY' ? 'HUMAN_ONLY' : 'AI_AND_HUMAN';
    db.prepare(`
      UPDATE ai_approval_policy
      SET approval_mode = ?,
          auto_run_continuous = ?,
          ai_auto_approve_payments = ?,
          ai_auto_approve_expenses = ?,
          ai_auto_approve_leaves = ?,
          ai_auto_approve_pos = ?,
          max_auto_payment_inr = ?,
          max_auto_expense_inr = ?,
          max_auto_po_inr = ?,
          max_auto_leave_days = ?,
          updated_by = ?,
          updated_at = ?
      WHERE id = 'POLICY-DEFAULT'
    `).run(
      mode,
      payload.autoRunContinuous ? 1 : 0,
      payload.aiAutoApprovePayments !== false ? 1 : 0,
      payload.aiAutoApproveExpenses !== false ? 1 : 0,
      payload.aiAutoApproveLeaves !== false ? 1 : 0,
      payload.aiAutoApprovePos !== false ? 1 : 0,
      Math.max(100, Math.round(Number(payload.maxAutoPaymentInr || 10000))),
      Math.max(100, Math.round(Number(payload.maxAutoExpenseInr || 5000))),
      Math.max(100, Math.round(Number(payload.maxAutoPoInr || 10000))),
      Math.max(1, Math.round(Number(payload.maxAutoLeaveDays || 3))),
      session.email,
      now
    );
    recordAdminActivity(db, { actorEmail: session.email, action: 'AI_APPROVAL_POLICY_UPDATED', affectedRecord: mode });
    return { ok: true, hub: getAiApprovalHubData(dbPath) };
  }

  if (type === 'HUMAN_PAYMENT_DECISION') {
    const orderId = String(payload.orderId || '');
    const decision = String(payload.decision || 'APPROVE').toUpperCase() === 'APPROVE' ? 'approve' : 'reject';
    const res = adminVerifyOrderPayment(orderId, { action: decision, notes: payload.notes || '' }, session.email, dbPath);
    if (!res.ok) return res;
    recordAiRun(db, {
      triggerMode: 'HUMAN_MANUAL',
      category: 'PAYMENT',
      targetId: orderId,
      decision: decision === 'approve' ? 'HUMAN_APPROVED' : 'HUMAN_REJECTED',
      decidedBy: session.email,
      confidence: 100,
      reason: decision === 'approve' ? 'Confirmed manually by Human Founder' : 'Rejected manually by Human Founder'
    });
    return { ok: true, order: res.order, hub: getAiApprovalHubData(dbPath) };
  }

  if (type === 'AI_APPROVE_SINGLE_PAYMENT') {
    const policy = db.prepare(`SELECT * FROM ai_approval_policy WHERE id = 'POLICY-DEFAULT'`).get();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(String(payload.orderId || ''));
    if (!order) return { ok: false, status: 404, error: 'Order not found.' };
    const check = inspectOrderPaymentForAi(db, order, policy);
    if (!check.eligibleForAi) {
      recordAiRun(db, {
        triggerMode: 'MANUAL_AI_RUN',
        category: 'PAYMENT',
        targetId: order.id,
        decision: 'ESCALATED_TO_HUMAN',
        decidedBy: 'AI_PAYMENT_AGENT',
        confidence: 90,
        reason: check.reason
      });
      return { ok: false, status: 400, error: `AI Agent escalated to Human: ${check.reason}` };
    }
    const res = adminVerifyOrderPayment(order.id, { action: 'approve', notes: `Confirmed by KAVRON Built-In AI Payment Agent (UTR ${check.utrNumber}).` }, 'AI_PAYMENT_AGENT', dbPath);
    recordAiRun(db, {
      triggerMode: 'MANUAL_AI_RUN',
      category: 'PAYMENT',
      targetId: order.id,
      decision: 'AI_CONFIRMED',
      decidedBy: 'AI_PAYMENT_AGENT',
      confidence: 97,
      reason: check.reason
    });
    return { ok: true, order: res.order, hub: getAiApprovalHubData(dbPath) };
  }

  if (type === 'RUN_AI_AGENT') {
    const policy = db.prepare(`SELECT * FROM ai_approval_policy WHERE id = 'POLICY-DEFAULT'`).get();
    if (!policy || policy.approval_mode === 'HUMAN_ONLY') {
      return { ok: false, status: 400, error: 'Platform is in Strict Human-Only Mode. Switch to "AI + Human Hybrid" to let the Built-In AI Agent verify items.' };
    }

    const summary = { paymentsConfirmed: 0, claimsApproved: 0, leavesApproved: 0, posApproved: 0, escalated: 0 };

    if (policy.ai_auto_approve_payments) {
      const orders = db.prepare(`SELECT * FROM orders WHERE payment_status IN ('pending_verification', 'pending') OR LOWER(status) LIKE '%pending%'`).all();
      for (const ord of orders) {
        const chk = inspectOrderPaymentForAi(db, ord, policy);
        if (chk.eligibleForAi) {
          adminVerifyOrderPayment(ord.id, { action: 'approve', notes: `Auto-confirmed by KAVRON Built-In AI Payment Agent (UTR ${chk.utrNumber}).` }, 'AI_PAYMENT_AGENT', dbPath);
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'PAYMENT', targetId: ord.id, decision: 'AI_CONFIRMED', decidedBy: 'AI_PAYMENT_AGENT', confidence: 97, reason: chk.reason });
          summary.paymentsConfirmed++;
        } else {
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'PAYMENT', targetId: ord.id, decision: 'ESCALATED_TO_HUMAN', decidedBy: 'AI_PAYMENT_AGENT', confidence: 88, reason: chk.reason });
          summary.escalated++;
        }
      }
    }

    if (policy.ai_auto_approve_expenses) {
      const claims = db.prepare(`SELECT * FROM expense_claims WHERE status = 'PENDING_APPROVAL'`).all();
      for (const cl of claims) {
        if (Number(cl.amount_inr || 0) <= Number(policy.max_auto_expense_inr || 5000) && String(cl.description || '').trim().length >= 3) {
          db.prepare(`UPDATE expense_claims SET status='APPROVED', approved_by='AI_APPROVAL_AGENT', decision_note=?, reviewed_at=? WHERE id=?`)
            .run(`Auto-approved by KAVRON Built-In AI Agent (within ₹${policy.max_auto_expense_inr} limit)`, now, cl.id);
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'EXPENSE_CLAIM', targetId: cl.id, decision: 'AI_APPROVED', decidedBy: 'AI_APPROVAL_AGENT', confidence: 95, reason: `Claim ₹${cl.amount_inr} within policy cap ₹${policy.max_auto_expense_inr}` });
          summary.claimsApproved++;
        } else {
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'EXPENSE_CLAIM', targetId: cl.id, decision: 'ESCALATED_TO_HUMAN', decidedBy: 'AI_APPROVAL_AGENT', confidence: 85, reason: `Claim ₹${cl.amount_inr} exceeds AI limit — held for Human` });
          summary.escalated++;
        }
      }
    }

    if (policy.ai_auto_approve_leaves) {
      const leaves = db.prepare(`SELECT * FROM employee_leave_requests WHERE status = 'PENDING'`).all();
      for (const lv of leaves) {
        const d1 = Date.parse(lv.start_date || '');
        const d2 = Date.parse(lv.end_date || '');
        const days = !Number.isNaN(d1) && !Number.isNaN(d2) ? Math.max(1, Math.round((d2 - d1) / 86400000) + 1) : 1;
        if (days <= Number(policy.max_auto_leave_days || 3)) {
          db.prepare(`UPDATE employee_leave_requests SET status='APPROVED', reviewed_by='AI_APPROVAL_AGENT' WHERE id=?`).run(lv.id);
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'LEAVE', targetId: lv.id, decision: 'AI_APPROVED', decidedBy: 'AI_APPROVAL_AGENT', confidence: 94, reason: `${days} day(s) within ${policy.max_auto_leave_days}-day AI allowance` });
          summary.leavesApproved++;
        } else {
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'LEAVE', targetId: lv.id, decision: 'ESCALATED_TO_HUMAN', decidedBy: 'AI_APPROVAL_AGENT', confidence: 86, reason: `${days} days exceeds AI leave cap` });
          summary.escalated++;
        }
      }
    }

    if (policy.ai_auto_approve_pos) {
      const pos = db.prepare(`SELECT * FROM purchase_orders WHERE status = 'PENDING_APPROVAL'`).all();
      for (const po of pos) {
        if (Number(po.amount_inr || 0) <= Number(policy.max_auto_po_inr || 10000)) {
          db.prepare(`UPDATE purchase_orders SET status='APPROVED', approved_by='AI_APPROVAL_AGENT' WHERE id=?`).run(po.id);
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'PURCHASE_ORDER', targetId: po.id, decision: 'AI_APPROVED', decidedBy: 'AI_APPROVAL_AGENT', confidence: 95, reason: `Vendor PO ₹${po.amount_inr} within cap ₹${policy.max_auto_po_inr}` });
          summary.posApproved++;
        } else {
          recordAiRun(db, { triggerMode: 'AI_AGENT_BATCH', category: 'PURCHASE_ORDER', targetId: po.id, decision: 'ESCALATED_TO_HUMAN', decidedBy: 'AI_APPROVAL_AGENT', confidence: 85, reason: `PO ₹${po.amount_inr} exceeds AI limit — Human approval required` });
          summary.escalated++;
        }
      }
    }

    recordAdminActivity(db, { actorEmail: session.email, action: 'AI_APPROVAL_AGENT_EXECUTED', affectedRecord: 'BATCH', newState: summary });
    return { ok: true, summary, hub: getAiApprovalHubData(dbPath) };
  }

  return { ok: false, status: 400, error: 'Unsupported ai-approval actionType.' };
}
