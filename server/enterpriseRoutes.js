import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import {
  ENTERPRISE_AI_CAPABILITIES,
  askAiCustomerAssistant,
  computeProjectRiskPrediction,
  generateAiProjectManagerReport,
  generateAiWebsiteRequirements,
  getAiExecutionHistory,
  getAiIntegrationStatus,
  getCodeReviewsForSession,
  runEnterpriseAiToolkit,
  runIsolatedAiCodeReview
} from './aiEnterpriseEngine.js';
import {
  accessPreviewByToken,
  adminAddTimelineEvent,
  adminCreateAgreementVersion,
  adminCreateOrUpdatePreview,
  adminManageCodeRelease,
  adminManageSupportTicketLifecycle,
  adminRespondFeedbackReview,
  clientAcceptAgreement,
  clientSubmitDetailedFeedback,
  employeeCheckInOut,
  getAdminActivityLogs,
  getAgreementsForViewer,
  getAssignableEnterpriseDirectory,
  getEmployeePerformanceAnalytics,
  getPreviewsForProjectViewer,
  getProjectTimelineForViewer,
  manageProjectTask,
  submitOrReviewLeaveRequest,
  submitPreviewFeedback,
  verifyAdminActivityChain
} from './enterpriseClientOpsDb.js';
import {
  adminProcessRefundRequest,
  adminRecordExpense,
  adminUpdateEmergencySecurityLock,
  executeRoleScopedSearch,
  generateInvoiceForVerifiedPayment,
  getEmergencySecurityState,
  getEnterpriseFinancialAnalytics,
  getInvoicesForSession,
  getRefundRequestsForSession,
  renderInvoicePdfForViewer,
  submitRefundRequest
} from './financeAndSecurityDb.js';
import {
  adminReviewEnquiry,
  getEmployeeByEmail,
  submitProjectEnquiry
} from './lifecycleDb.js';

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 16 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function parseJsonSafe(raw) {
  if (!raw || !raw.trim()) return {};
  return JSON.parse(raw);
}

function requireAuth(res, session) {
  if (!session) {
    sendJson(res, 401, { success: false, error: 'Authentication required.' });
    return false;
  }
  return true;
}

function requireAdminGuard(res, session, env, dbPath, method, pathname) {
  if (!requireAuth(res, session)) return false;
  const configuredAdmin = getAuthorizedAdminEmail(env);
  if (!configuredAdmin || !isAuthorizedAdminSession(session, env)) {
    logAudit(getDb(dbPath), session.email, 'UNAUTHORIZED_ADMIN_ENTERPRISE_ACCESS', `Blocked ${method} ${pathname} (role=${session.role})`);
    sendJson(res, 403, { success: false, error: 'Forbidden: Exclusively restricted to the authorized administrator.' });
    return false;
  }
  return true;
}

function respondOp(res, result) {
  if (!result.ok) {
    return sendJson(res, result.status || 400, {
      success: false,
      error: result.error || 'Operation failed.',
      ...(result.integrationRequired ? { integrationRequired: true, requiredEnvVars: result.requiredEnvVars || [] } : {})
    }), true;
  }
  return sendJson(res, 200, { success: true, ...result }), true;
}

export async function handleEnterpriseRequest({
  req,
  res,
  pathname,
  method,
  query,
  session,
  env = process.env,
  dbPath = null,
  options = {}
}) {
  const mailer = options?.mailTransport || null;
  const clientIp = req.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || '';

  // Public verified testimonials (ONLY completed projects approved by Admin)
  if (pathname === '/api/public/verified-reviews' && method === 'GET') {
    const db = getDb(dbPath);
    const rows = db.prepare(`
      SELECT r.id, r.project_id, r.client_name, r.overall_rating, r.design_rating, r.development_rating,
             r.communication_rating, r.delivery_rating, r.written_feedback, r.admin_response, r.created_at,
             p.project_name
      FROM project_feedback_reviews r
      JOIN projects p ON p.id = r.project_id
      WHERE r.public_visible = 1 AND p.status = 'COMPLETED'
      ORDER BY r.created_at DESC
      LIMIT 30
    `).all();
    return sendJson(res, 200, { success: true, reviews: rows }), true;
  }

  // --------------------------------------------------------------------------
  // AI ENTERPRISE SUITE (Modules 1-5 + Extended 22-Feature Toolkit)
  // --------------------------------------------------------------------------
  if (pathname === '/api/enterprise/ai/capabilities' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return sendJson(res, 200, {
      success: true,
      totalCount: ENTERPRISE_AI_CAPABILITIES.length,
      capabilities: ENTERPRISE_AI_CAPABILITIES,
      integrations: getAiIntegrationStatus(env)
    }), true;
  }

  if (pathname === '/api/enterprise/ai/history' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getAiExecutionHistory(session, { limit: query?.limit || 25 }, dbPath, env));
  }

  if (pathname === '/api/admin/enterprise/directory' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return sendJson(res, 200, {
      success: true,
      ...getAssignableEnterpriseDirectory(dbPath),
      integrations: getAiIntegrationStatus(env)
    }), true;
  }

  if (pathname === '/api/admin/enterprise/projects/quick-create' && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    const db = getDb(dbPath);
    let clientName = String(body.clientName || '').trim();
    let clientEmail = String(body.clientEmail || '').trim().toLowerCase();
    let projectName = String(body.projectName || '').trim();
    let totalPriceInr = Math.round(Number(body.totalPriceInr || 0));

    if (body.orderId) {
      const ord = db.prepare('SELECT * FROM orders WHERE id = ?').get(String(body.orderId));
      if (!ord) return sendJson(res, 404, { success: false, error: 'Order not found.' }), true;
      clientName = clientName || ord.customer_name || 'Customer';
      clientEmail = clientEmail || String(ord.customer_email || '').toLowerCase();
      projectName = projectName || ord.project_name || `Project (${ord.id})`;
      totalPriceInr = totalPriceInr > 0 ? totalPriceInr : Math.max(1000, Number(ord.total_amount_inr || 15000));
    }

    if (!clientName || !clientEmail || !projectName || totalPriceInr <= 0) {
      return sendJson(res, 400, { success: false, error: 'Client name, valid email, project name, and positive project price (INR) required.' }), true;
    }
    const enqRes = submitProjectEnquiry(
      { email: clientEmail, name: clientName },
      {
        clientName,
        clientEmail,
        projectName,
        projectCategory: String(body.category || 'Enterprise Web Application'),
        projectDescription: String(body.description || `Tracked workspace initialized by Admin for ${projectName}`)
      },
      dbPath,
      env,
      mailer
    );
    if (!enqRes.ok) return respondOp(res, enqRes);
    const quoteRes = adminReviewEnquiry(
      enqRes.enquiry.id,
      { action: 'ACCEPT', totalPriceInr, employeeSharePercent: Number(body.employeeSharePercent ?? 30) },
      session.email,
      dbPath,
      env,
      mailer
    );
    return respondOp(res, quoteRes);
  }

  if (pathname === '/api/enterprise/ai/project-manager' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, generateAiProjectManagerReport({ projectId: body.projectId || null, session, dbPath, env }));
  }

  if (pathname === '/api/enterprise/ai/customer-assistant' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, askAiCustomerAssistant(session, body, dbPath, env, mailer));
  }

  if (pathname === '/api/enterprise/ai/code-review' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, runIsolatedAiCodeReview({
      projectId: body.projectId,
      files: Array.isArray(body.files) ? body.files : [],
      sourceLabel: body.sourceLabel || 'Manual Code Snapshot',
      session,
      dbPath,
      env
    }));
  }

  if (pathname === '/api/enterprise/ai/code-reviews' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = query?.projectId || '';
    return respondOp(res, getCodeReviewsForSession(projectId, session, dbPath, env));
  }

  if (pathname === '/api/enterprise/ai/requirements' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, generateAiWebsiteRequirements(session, body, dbPath));
  }

  if (pathname.startsWith('/api/enterprise/ai/risk/') && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/enterprise/ai/risk/'.length));
    return respondOp(res, computeProjectRiskPrediction(projectId, session, dbPath, env));
  }

  if (pathname === '/api/enterprise/ai/toolkit' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, await runEnterpriseAiToolkit(session, body, dbPath, env));
  }

  // --------------------------------------------------------------------------
  // LIVE WEBSITE PREVIEWS (Module 6)
  // --------------------------------------------------------------------------
  if (pathname.startsWith('/api/admin/enterprise/previews/') && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/admin/enterprise/previews/'.length));
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, await adminCreateOrUpdatePreview(projectId, body, session.email, dbPath, env));
  }

  if (pathname.startsWith('/api/enterprise/previews/token/') && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const token = decodeURIComponent(pathname.slice('/api/enterprise/previews/token/'.length));
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, accessPreviewByToken(token, body.passcode || '', session, dbPath, env));
  }

  const prevFbMatch = pathname.match(/^\/api\/enterprise\/previews\/([^/]+)\/feedback$/);
  if (prevFbMatch && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const previewId = decodeURIComponent(prevFbMatch[1]);
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, submitPreviewFeedback(previewId, session, body, dbPath, env));
  }

  if (pathname.startsWith('/api/enterprise/previews/') && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/enterprise/previews/'.length));
    return respondOp(res, getPreviewsForProjectViewer(projectId, session, dbPath, env));
  }

  // --------------------------------------------------------------------------
  // 16-STAGE PROJECT TIMELINE (Module 7)
  // --------------------------------------------------------------------------
  if (pathname.startsWith('/api/admin/enterprise/timeline/') && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/admin/enterprise/timeline/'.length));
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminAddTimelineEvent(projectId, body, session.email, dbPath));
  }

  if (pathname.startsWith('/api/enterprise/timeline/') && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/enterprise/timeline/'.length));
    return respondOp(res, getProjectTimelineForViewer(projectId, session, dbPath, env));
  }

  // --------------------------------------------------------------------------
  // VERSIONED DIGITAL AGREEMENTS & SIGNATURES (Module 8)
  // --------------------------------------------------------------------------
  if (pathname.startsWith('/api/admin/enterprise/agreements/') && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/admin/enterprise/agreements/'.length));
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminCreateAgreementVersion(projectId, body, session.email, dbPath, env, mailer));
  }

  const agrAcceptMatch = pathname.match(/^\/api\/enterprise\/agreements\/([^/]+)\/accept$/);
  if (agrAcceptMatch && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const agreementId = decodeURIComponent(agrAcceptMatch[1]);
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, clientAcceptAgreement(agreementId, session, { signatureText: body.signatureText, ipAddress: clientIp }, dbPath, env, mailer));
  }

  if (pathname.startsWith('/api/enterprise/agreements/') && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/enterprise/agreements/'.length));
    return respondOp(res, getAgreementsForViewer(projectId, session, dbPath, env));
  }

  // --------------------------------------------------------------------------
  // VERIFIED FEEDBACK & RATINGS (Module 9)
  // --------------------------------------------------------------------------
  const fbRespMatch = pathname.match(/^\/api\/admin\/enterprise\/feedback\/([^/]+)\/respond$/);
  if (fbRespMatch && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const reviewId = decodeURIComponent(fbRespMatch[1]);
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminRespondFeedbackReview(reviewId, body, session.email, dbPath));
  }

  if (pathname.startsWith('/api/enterprise/feedback/') && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/enterprise/feedback/'.length));
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, clientSubmitDetailedFeedback(projectId, session, body, dbPath, env, mailer));
  }

  if (pathname.startsWith('/api/enterprise/feedback/') && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/enterprise/feedback/'.length));
    const db = getDb(dbPath);
    const proj = db.prepare('SELECT id, client_email FROM projects WHERE id = ?').get(projectId);
    if (!proj) return sendJson(res, 404, { success: false, error: 'Project not found.' }), true;
    if (!isAuthorizedAdminSession(session, env) && proj.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
      return sendJson(res, 403, { success: false, error: 'Forbidden: Feedback restricted to client/admin.' }), true;
    }
    const reviews = db.prepare('SELECT * FROM project_feedback_reviews WHERE project_id = ?').all(projectId);
    return sendJson(res, 200, { success: true, reviews }), true;
  }

  // --------------------------------------------------------------------------
  // SUPPORT ESCALATION, ATTENDANCE/LEAVE, TASKS, RELEASES, PERFORMANCE (Modules 10-14)
  // --------------------------------------------------------------------------
  const supportLifeMatch = pathname.match(/^\/api\/admin\/enterprise\/support\/([^/]+)\/lifecycle$/);
  if (supportLifeMatch && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const ticketId = decodeURIComponent(supportLifeMatch[1]);
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminManageSupportTicketLifecycle(ticketId, body, session.email, dbPath, env, mailer));
  }

  if (pathname === '/api/enterprise/employee/attendance' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, employeeCheckInOut(session, body, dbPath));
  }

  if (pathname === '/api/enterprise/employee/attendance' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const db = getDb(dbPath);
    if (isAuthorizedAdminSession(session, env)) {
      const records = db.prepare('SELECT * FROM employee_attendance ORDER BY created_at DESC LIMIT 100').all();
      return sendJson(res, 200, { success: true, records }), true;
    }
    const emp = getEmployeeByEmail(session.email, dbPath);
    if (!emp) return sendJson(res, 403, { success: false, error: 'Employee profile required.' }), true;
    const records = db.prepare('SELECT * FROM employee_attendance WHERE employee_id = ? ORDER BY created_at DESC LIMIT 50').all(emp.id);
    return sendJson(res, 200, { success: true, records }), true;
  }

  if (pathname === '/api/enterprise/employee/leave' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, submitOrReviewLeaveRequest(session, body, dbPath, env));
  }

  if (pathname === '/api/enterprise/employee/leave' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const db = getDb(dbPath);
    if (isAuthorizedAdminSession(session, env)) {
      const leaves = db.prepare('SELECT * FROM employee_leave_requests ORDER BY created_at DESC LIMIT 100').all();
      return sendJson(res, 200, { success: true, leaves }), true;
    }
    const emp = getEmployeeByEmail(session.email, dbPath);
    if (!emp) return sendJson(res, 403, { success: false, error: 'Employee profile required.' }), true;
    const leaves = db.prepare('SELECT * FROM employee_leave_requests WHERE employee_id = ? ORDER BY created_at DESC LIMIT 50').all(emp.id);
    return sendJson(res, 200, { success: true, leaves }), true;
  }

  const leaveRevMatch = pathname.match(/^\/api\/admin\/enterprise\/leave\/([^/]+)\/review$/);
  if (leaveRevMatch && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const leaveId = decodeURIComponent(leaveRevMatch[1]);
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, submitOrReviewLeaveRequest(session, { ...body, leaveId }, dbPath, env));
  }

  const taskPathMatch = pathname.match(/^\/api\/enterprise\/projects\/([^/]+)\/tasks$/);
  if (taskPathMatch && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(taskPathMatch[1]);
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageProjectTask(projectId, session, body, dbPath, env, mailer));
  }

  if (taskPathMatch && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(taskPathMatch[1]);
    const db = getDb(dbPath);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) return sendJson(res, 404, { success: false, error: 'Project not found.' }), true;
    const isAdmin = isAuthorizedAdminSession(session, env);
    const emp = getEmployeeByEmail(session.email, dbPath);
    const team = JSON.parse(project.assigned_team_json || '[]');
    const isAssigned = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));
    if (!isAdmin && !isAssigned) {
      return sendJson(res, 403, { success: false, error: 'Forbidden: Task list restricted to Admin & assigned engineers.' }), true;
    }
    const tasks = db.prepare('SELECT * FROM project_tasks WHERE project_id = ? ORDER BY created_at DESC').all(projectId);
    const history = db.prepare('SELECT * FROM task_history WHERE project_id = ? ORDER BY created_at DESC LIMIT 50').all(projectId);
    return sendJson(res, 200, { success: true, tasks, history }), true;
  }

  if (pathname.startsWith('/api/admin/enterprise/releases/') && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/admin/enterprise/releases/'.length));
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, await adminManageCodeRelease(projectId, body, session.email, dbPath, env));
  }

  if (pathname.startsWith('/api/enterprise/releases/') && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const projectId = decodeURIComponent(pathname.slice('/api/enterprise/releases/'.length));
    const db = getDb(dbPath);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) return sendJson(res, 404, { success: false, error: 'Project not found.' }), true;
    const isAdmin = isAuthorizedAdminSession(session, env);
    const emp = getEmployeeByEmail(session.email, dbPath);
    const team = JSON.parse(project.assigned_team_json || '[]');
    const isAssigned = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));
    if (!isAdmin && !isAssigned) return sendJson(res, 403, { success: false, error: 'Forbidden: Releases restricted to team/admin.' }), true;
    const releases = db.prepare('SELECT * FROM project_code_releases WHERE project_id = ? ORDER BY created_at DESC').all(projectId);
    return sendJson(res, 200, { success: true, releases }), true;
  }

  if (pathname === '/api/enterprise/employee/analytics' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getEmployeePerformanceAnalytics(session, query?.employeeId || '', dbPath, env));
  }

  // --------------------------------------------------------------------------
  // TAMPER-RESISTANT LOGS, EMERGENCY LOCKS, FINANCE, INVOICES, REFUNDS, SEARCH (Modules 15-22)
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/enterprise/activity-logs' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const page = Number(query?.page || 1);
    const limit = Number(query?.limit || 50);
    return sendJson(res, 200, { success: true, ...getAdminActivityLogs(dbPath, { page, limit }) }), true;
  }

  if (pathname === '/api/admin/enterprise/activity-logs/verify' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return sendJson(res, 200, { success: true, ...verifyAdminActivityChain(dbPath) }), true;
  }

  if (pathname === '/api/admin/enterprise/security-lock' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return sendJson(res, 200, { success: true, state: getEmergencySecurityState(dbPath) }), true;
  }

  if (pathname === '/api/admin/enterprise/security-lock' && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminUpdateEmergencySecurityLock(body, session.email, dbPath));
  }

  if (pathname.startsWith('/api/invoices/generate/') && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const paymentId = decodeURIComponent(pathname.slice('/api/invoices/generate/'.length));
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, generateInvoiceForVerifiedPayment(paymentId, session, body, dbPath, env));
  }

  if (pathname === '/api/invoices' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const invoices = getInvoicesForSession(session, dbPath, env);
    return sendJson(res, 200, { success: true, invoices }), true;
  }

  const invPdfMatch = pathname.match(/^\/api\/invoices\/([^/]+)\/pdf$/);
  if (invPdfMatch && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const invoiceId = decodeURIComponent(invPdfMatch[1]);
    const pdfRes = renderInvoicePdfForViewer(invoiceId, session, dbPath, env);
    if (!pdfRes.ok) {
      return sendJson(res, pdfRes.status || 400, { success: false, error: pdfRes.error }), true;
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${pdfRes.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.end(pdfRes.pdfBuffer);
    return true;
  }

  if (pathname === '/api/refunds' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, submitRefundRequest(session, body, dbPath, env, mailer));
  }

  if (pathname === '/api/refunds' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const refunds = getRefundRequestsForSession(session, dbPath, env);
    return sendJson(res, 200, { success: true, refunds }), true;
  }

  const refProcMatch = pathname.match(/^\/api\/admin\/enterprise\/refunds\/([^/]+)\/process$/);
  if (refProcMatch && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const refundId = decodeURIComponent(refProcMatch[1]);
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, await adminProcessRefundRequest(refundId, body, session.email, dbPath, env, mailer));
  }

  if (pathname === '/api/admin/enterprise/expenses' && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminRecordExpense(body, session.email, dbPath));
  }

  if (pathname === '/api/admin/enterprise/financial-analytics' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return sendJson(res, 200, { success: true, ...getEnterpriseFinancialAnalytics(dbPath) }), true;
  }

  if (pathname === '/api/enterprise/search' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, executeRoleScopedSearch(session, {
      q: query?.q || '',
      type: query?.type || 'ALL',
      page: Number(query?.page || 1),
      limit: Number(query?.limit || 25)
    }, dbPath, env));
  }

  return false;
}
