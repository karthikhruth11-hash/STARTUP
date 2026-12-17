import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import {
  adminManageDepartment,
  adminManageRecruitment,
  getDevOpsCommandData,
  getHrWorkforceOverview,
  getOrgChartAndDepartments,
  getRecruitmentCenterData,
  listPublicJobVacancies,
  manageDevOpsAction,
  manageHrRecord,
  submitPublicJobApplication
} from './osHrDevOpsDb.js';
import {
  getAiApprovalHubData,
  getCrmDashboardData,
  getCustomerSuccessData,
  getFounderCommandCenterData,
  manageAccountingAndBiAction,
  manageAiApprovalAction,
  manageCrmRecord,
  manageCustomerSuccessSubscription
} from './osCrmSuccessFinanceDb.js';
import {
  executeSpecializedAiAgent,
  getAiCommandCenterData,
  getMarketplaceAndSaasData,
  getOrUpdateNotificationPreferences,
  manageMarketplaceOrSaas,
  manageWorkflowAutomation,
  runMultiAgentOrchestration
} from './osAiCommandDb.js';
import {
  getCompanyGrowthDashboardData,
  manageGrowthDashboardAction
} from './osGrowthAdvisorDb.js';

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
      if (raw.length > 16 * 1024 * 1024) reject(new Error('Payload too large'));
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
    logAudit(getDb(dbPath), session.email, 'UNAUTHORIZED_ADMIN_OS_ACCESS', `Blocked ${method} ${pathname}`);
    sendJson(res, 403, { success: false, error: 'Forbidden: Exclusively restricted to the authorized administrator.' });
    return false;
  }
  return true;
}

function respondOp(res, result) {
  if (!result.ok) {
    return sendJson(res, result.status || 400, { success: false, error: result.error || 'Operation failed.' }), true;
  }
  return sendJson(res, 200, { success: true, ...result }), true;
}

export async function handleEnterpriseOsRequest({
  req,
  res,
  pathname,
  method,
  session,
  env = process.env,
  dbPath = null,
  options = {}
}) {
  const mailer = options?.mailTransport || null;

  // PUBLIC CAREERS & MARKETPLACE CATALOG
  if (pathname === '/api/public/os/careers' && method === 'GET') {
    return respondOp(res, listPublicJobVacancies(dbPath));
  }
  if (pathname === '/api/public/os/careers/apply' && method === 'POST') {
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, submitPublicJobApplication(body, dbPath, env, mailer));
  }
  if (pathname === '/api/public/os/marketplace' && method === 'GET') {
    return respondOp(res, getMarketplaceAndSaasData(session, dbPath, env));
  }

  // DEPARTMENTS & ORG CHART (Part 3)
  if (pathname === '/api/os/departments' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getOrgChartAndDepartments(session, dbPath, env));
  }
  if (pathname === '/api/admin/os/departments' && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminManageDepartment(body, session.email, dbPath));
  }

  // HR & REMOTE WORKFORCE (Part 3)
  if (pathname === '/api/os/hr' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getHrWorkforceOverview(session, dbPath, env));
  }
  if (pathname === '/api/os/hr' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageHrRecord(session, body, dbPath, env, mailer));
  }

  // RECRUITMENT ATS (Part 8)
  if (pathname === '/api/os/recruitment' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getRecruitmentCenterData(session, dbPath, env));
  }
  if (pathname === '/api/os/recruitment' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, adminManageRecruitment(session, body, dbPath, env));
  }

  // DEVOPS, CI/CD, INCIDENTS, API ANALYTICS (Part 4)
  if (pathname === '/api/os/devops' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getDevOpsCommandData(session, dbPath, env));
  }
  if (pathname === '/api/os/devops' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageDevOpsAction(session, body, dbPath, env));
  }

  // CRM & SALES PIPELINE (Part 5)
  if (pathname === '/api/os/crm' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getCrmDashboardData(session, dbPath, env));
  }
  if (pathname === '/api/os/crm' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageCrmRecord(session, body, dbPath, env));
  }

  // CUSTOMER SUCCESS & MAINTENANCE (Part 6)
  if (pathname === '/api/os/customer-success' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getCustomerSuccessData(session, dbPath, env));
  }
  if (pathname === '/api/os/customer-success' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageCustomerSuccessSubscription(session, body, dbPath, env));
  }

  // FOUNDER COMMAND CENTER, ACCOUNTING, COMPLIANCE & BI (Parts 7, 9, 10, 11)
  if (pathname === '/api/admin/os/founder' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return respondOp(res, getFounderCommandCenterData(dbPath));
  }
  if (pathname === '/api/admin/os/ai-approval' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return respondOp(res, getAiApprovalHubData(dbPath));
  }
  if (pathname === '/api/admin/os/ai-approval' && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageAiApprovalAction(session, body, dbPath, env));
  }
  if (pathname === '/api/admin/os/growth-dashboard' && method === 'GET') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    return respondOp(res, getCompanyGrowthDashboardData(dbPath, env));
  }
  if (pathname === '/api/admin/os/growth-dashboard' && method === 'POST') {
    if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, await manageGrowthDashboardAction(session, body, dbPath, env));
  }
  if (pathname === '/api/os/accounting-bi' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageAccountingAndBiAction(session, body, dbPath, env));
  }
  if (pathname === '/api/os/expense-claims' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    const db = getDb(dbPath);
    const claims = isAuthorizedAdminSession(session, env)
      ? db.prepare('SELECT * FROM expense_claims ORDER BY created_at DESC LIMIT 50').all()
      : db.prepare('SELECT * FROM expense_claims WHERE LOWER(claimant_email) = LOWER(?) ORDER BY created_at DESC LIMIT 30').all(String(session.email || ''));
    return sendJson(res, 200, { success: true, claims }), true;
  }

  // AI COMMAND CENTER, 10 AGENTS, WORKFLOWS, MARKETPLACE & NOTIF PREFS (Parts 12 & 17)
  if (pathname === '/api/os/ai-command' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getAiCommandCenterData(session, dbPath, env));
  }
  if (pathname === '/api/os/ai-command/run' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, await executeSpecializedAiAgent(session, body, dbPath, env));
  }
  if (pathname === '/api/os/ai-command/orchestrate' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, await runMultiAgentOrchestration(session, body, dbPath, env));
  }
  if (pathname === '/api/os/workflows' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageWorkflowAutomation(session, body, dbPath, env));
  }
  if (pathname === '/api/os/marketplace' && method === 'GET') {
    if (!requireAuth(res, session)) return true;
    return respondOp(res, getMarketplaceAndSaasData(session, dbPath, env));
  }
  if (pathname === '/api/os/marketplace' && method === 'POST') {
    if (!requireAuth(res, session)) return true;
    const body = parseJsonSafe(await readRawBody(req));
    return respondOp(res, manageMarketplaceOrSaas(session, body, dbPath, env));
  }
  if (pathname === '/api/os/notifications/preferences' && (method === 'GET' || method === 'POST')) {
    if (!requireAuth(res, session)) return true;
    const body = method === 'POST' ? parseJsonSafe(await readRawBody(req)) : null;
    return respondOp(res, getOrUpdateNotificationPreferences(session, body, dbPath));
  }

  return false;
}
