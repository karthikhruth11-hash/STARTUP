import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import {
  adminManageDeliveryAndMilestones,
  adminManageProjectPayment,
  adminRecordEmployeePayout,
  adminReviewEnquiry,
  adminReviewRevisionRequest,
  adminReviewSpecifications,
  adminUpdateFinancialPolicy,
  adminUpsertEmployee,
  adminAssignProjectToEmployees,
  clientApproveDelivery,
  computeRankedEmployeeMatches,
  createProjectPaymentOrder,
  getAdminAnalytics,
  getAllEmployeesForAdmin,
  getEmployeeByEmail,
  getEnquiriesForSession,
  getFinancialPolicy,
  getNotificationsForSession,
  getPayoutsForSession,
  getPrivateMessages,
  getProjectByIdForViewer,
  getProjectsForSession,
  handleRazorpayWebhook,
  markNotificationsRead,
  sendPrivateMessage,
  submitProjectEnquiry,
  submitProjectSpecifications,
  submitProjectUtrVerification,
  submitRevisionRequest,
  updateProjectProgressByEmployeeOrAdmin,
  verifyRazorpayPaymentSignature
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

function requireAdminGuard(res, session, env, dbPath, method, pathname) {
  const configuredAdmin = getAuthorizedAdminEmail(env);
  if (!session) {
    sendJson(res, 401, { success: false, error: 'Administrator authentication required.' });
    return false;
  }
  if (!configuredAdmin || !isAuthorizedAdminSession(session, env)) {
    logAudit(getDb(dbPath), session.email, 'UNAUTHORIZED_ADMIN_API_ACCESS', `Blocked ${method} ${pathname} (role=${session.role})`);
    sendJson(res, 403, { success: false, error: 'Forbidden: Exclusively restricted to the authorized administrator.' });
    return false;
  }
  return true;
}

export async function handleLifecycleRequest({ req, res, pathname, method, session, env = process.env, dbPath = null, options = {} }) {
  const isLifecycleRoute =
    pathname.startsWith('/api/lifecycle/') ||
    pathname.startsWith('/api/admin/lifecycle/') ||
    pathname.startsWith('/api/employee/') ||
    pathname.startsWith('/api/notifications');

  if (!isLifecycleRoute) return false;

  const mailer = options?.mailTransport || null;

  // Razorpay Webhook (authenticated solely via HMAC signature header, no session cookie)
  if (pathname === '/api/lifecycle/payments/webhook' && method === 'POST') {
    const raw = await readRawBody(req);
    const sig = req.headers['x-razorpay-signature'];
    const result = handleRazorpayWebhook(raw, sig, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true }), true;
  }

  // Notifications (Any authenticated user sees own notifications only)
  if (pathname === '/api/notifications' && method === 'GET') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    return sendJson(res, 200, { success: true, ...getNotificationsForSession(session, dbPath) }), true;
  }

  if (pathname === '/api/notifications/read' && method === 'PUT') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const body = parseJsonSafe(await readRawBody(req));
    markNotificationsRead(session, body.notificationId || null, dbPath);
    return sendJson(res, 200, { success: true }), true;
  }

  // Employee self-service profile
  if (pathname === '/api/employee/profile' && method === 'GET') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    if (String(session.role).toUpperCase() !== 'EMPLOYEE' && !isAuthorizedAdminSession(session, env)) {
      return sendJson(res, 403, { success: false, error: 'Forbidden: Employee account required.' }), true;
    }
    const emp = getEmployeeByEmail(session.email, dbPath);
    if (!emp) return sendJson(res, 404, { success: false, error: 'Employee profile not found.' }), true;
    return sendJson(res, 200, { success: true, employee: emp }), true;
  }

  // MODULE 2: Enquiries (Form 1 Before Payment)
  if (pathname === '/api/lifecycle/enquiries' && method === 'POST') {
    const body = parseJsonSafe(await readRawBody(req));
    if (session && String(session.role).toUpperCase() === 'EMPLOYEE') {
      return sendJson(res, 403, { success: false, error: 'Employees cannot submit client enquiries using an employee account.' }), true;
    }
    const result = submitProjectEnquiry(session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 201, { success: true, enquiry: result.enquiry }), true;
  }

  if (pathname === '/api/lifecycle/enquiries' && method === 'GET') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    if (String(session.role).toUpperCase() === 'EMPLOYEE' && !isAuthorizedAdminSession(session, env)) {
      return sendJson(res, 403, { success: false, error: 'Forbidden: Employees cannot access raw client enquiries or contact details.' }), true;
    }
    return sendJson(res, 200, { success: true, enquiries: getEnquiriesForSession(session, dbPath, env) }), true;
  }

  // MODULE 3: Admin Enquiry Review & Quotation
  if (pathname.match(/^\/api\/admin\/lifecycle\/enquiries\/[^/]+\/review$/) && method === 'PUT') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const enquiryId = decodeURIComponent(pathname.split('/')[5]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminReviewEnquiry(enquiryId, body, session.email, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, enquiry: result.enquiry, project: result.project }), true;
  }

  // Projects List & Detail (Strict Role Scoping)
  if (pathname === '/api/lifecycle/projects' && method === 'GET') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    return sendJson(res, 200, { success: true, projects: getProjectsForSession(session, dbPath, env) }), true;
  }

  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+$/) && method === 'GET') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const projectId = decodeURIComponent(pathname.split('/')[4]);
    const result = getProjectByIdForViewer(projectId, session, dbPath, env);
    if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, project: result.project }), true;
  }

  // MODULE 4: Project Payments
  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+\/create-payment-order$/) && method === 'POST') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const projectId = decodeURIComponent(pathname.split('/')[4]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = await createProjectPaymentOrder(projectId, session, body, dbPath, env);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 201, { success: true, payment: result.payment, gatewayConfig: result.gatewayConfig, duplicateBlocked: Boolean(result.duplicateBlocked) }), true;
  }

  if (pathname === '/api/lifecycle/payments/verify-razorpay' && method === 'POST') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const body = parseJsonSafe(await readRawBody(req));
    const result = verifyRazorpayPaymentSignature(session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, payment: result.payment, project: result.project }), true;
  }

  if (pathname === '/api/lifecycle/payments/submit-utr' && method === 'POST') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const body = parseJsonSafe(await readRawBody(req));
    const result = submitProjectUtrVerification(session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, payment: result.payment }), true;
  }

  if (pathname.match(/^\/api\/admin\/lifecycle\/payments\/[^/]+$/) && method === 'PUT') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const paymentId = decodeURIComponent(pathname.split('/')[5]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminManageProjectPayment(paymentId, body, session.email, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, payment: result.payment, project: result.project }), true;
  }

  // MODULE 5: Detailed Project Specifications (Form 2 Unlocked After 10% Advance)
  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+\/specifications$/) && method === 'POST') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const projectId = decodeURIComponent(pathname.split('/')[4]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = submitProjectSpecifications(projectId, session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, project: result.project }), true;
  }

  if (pathname.match(/^\/api\/admin\/lifecycle\/projects\/[^/]+\/specifications$/) && method === 'PUT') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.split('/')[5]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminReviewSpecifications(projectId, body, session.email, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, project: result.project }), true;
  }

  // MODULE 6 & 10: Strictly Isolated Private Chat
  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+\/messages\/[^/]+$/) && method === 'GET') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const parts = pathname.split('/');
    const projectId = decodeURIComponent(parts[4]);
    const channelType = decodeURIComponent(parts[6]);
    const result = getPrivateMessages(projectId, channelType, session, dbPath, env);
    if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, messages: result.messages }), true;
  }

  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+\/messages\/[^/]+$/) && method === 'POST') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const parts = pathname.split('/');
    const projectId = decodeURIComponent(parts[4]);
    const channelType = decodeURIComponent(parts[6]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = sendPrivateMessage(projectId, channelType, session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
    return sendJson(res, 201, { success: true, message: result.message }), true;
  }

  // MODULE 7 & 8: Employee Management & Skill Matching
  if (pathname === '/api/admin/lifecycle/employees' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return sendJson(res, 200, { success: true, employees: getAllEmployeesForAdmin(dbPath) }), true;
  }

  if (pathname === '/api/admin/lifecycle/employees' && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminUpsertEmployee(body, session.email, dbPath, env);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 201, { success: true, employee: result.employee }), true;
  }

  if (pathname.match(/^\/api\/admin\/lifecycle\/projects\/[^/]+\/employee-matches$/) && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.split('/')[5]);
    const result = computeRankedEmployeeMatches(projectId, dbPath);
    if (!result.ok) return sendJson(res, result.status || 404, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, requiredSkills: result.requiredSkills, matches: result.matches }), true;
  }

  if (pathname.match(/^\/api\/admin\/lifecycle\/projects\/[^/]+\/assign$/) && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.split('/')[5]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminAssignProjectToEmployees(projectId, body, session.email, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, project: result.project }), true;
  }

  // MODULE 9, 11, 13: Progress, Deliverables & Client Approval
  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+\/progress$/) && method === 'PUT') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const projectId = decodeURIComponent(pathname.split('/')[4]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = updateProjectProgressByEmployeeOrAdmin(projectId, session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, project: result.project }), true;
  }

  if (pathname.match(/^\/api\/admin\/lifecycle\/projects\/[^/]+\/manage$/) && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.split('/')[5]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminManageDeliveryAndMilestones(projectId, body, session.email, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, project: result.project }), true;
  }

  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+\/client-approve$/) && method === 'POST') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const projectId = decodeURIComponent(pathname.split('/')[4]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = clientApproveDelivery(projectId, session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, project: result.project }), true;
  }

  // MODULE 12: Revisions & Scope Changes
  if (pathname.match(/^\/api\/lifecycle\/projects\/[^/]+\/revisions$/) && method === 'POST') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    const projectId = decodeURIComponent(pathname.split('/')[4]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = submitRevisionRequest(projectId, session, body, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
    return sendJson(res, 201, { success: true, revision: result.revision }), true;
  }

  if (pathname.match(/^\/api\/admin\/lifecycle\/revisions\/[^/]+$/) && method === 'PUT') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const revisionId = decodeURIComponent(pathname.split('/')[5]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminReviewRevisionRequest(revisionId, body, session.email, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, revision: result.revision }), true;
  }

  // MODULE 14 & 16: 30/70 Financial Distribution & Real SQLite Analytics
  if (pathname === '/api/lifecycle/payouts' && method === 'GET') {
    if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
    if (String(session.role).toUpperCase() === 'CLIENT' && !isAuthorizedAdminSession(session, env)) {
      return sendJson(res, 403, { success: false, error: 'Forbidden: Clients cannot access internal employee payouts.' }), true;
    }
    return sendJson(res, 200, { success: true, payouts: getPayoutsForSession(session, dbPath, env) }), true;
  }

  if (pathname.match(/^\/api\/admin\/lifecycle\/payouts\/[^/]+$/) && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const projectId = decodeURIComponent(pathname.split('/')[5]);
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminRecordEmployeePayout(projectId, body, session.email, dbPath, env, mailer);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 201, { success: true, payout: result.payout }), true;
  }

  if (pathname === '/api/admin/lifecycle/financial-policy' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return sendJson(res, 200, { success: true, policy: getFinancialPolicy(dbPath) }), true;
  }

  if (pathname === '/api/admin/lifecycle/financial-policy' && method === 'PUT') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    const result = adminUpdateFinancialPolicy(body, session.email, dbPath);
    if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
    return sendJson(res, 200, { success: true, policy: result.policy }), true;
  }

  if (pathname === '/api/admin/lifecycle/analytics' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return sendJson(res, 200, { success: true, ...getAdminAnalytics(dbPath, env) }), true;
  }

  return sendJson(res, 404, { success: false, error: 'Lifecycle route not found' }), true;
}
