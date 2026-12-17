import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import {
  adminDeployProjectVercel,
  adminReviewEmployeePayoutRequest,
  adminReviewProjectRepo,
  adminSetUserAccessStatus,
  adminTransferRepoToCompany,
  adminUpdateEntryConsultancyConfig,
  adminUpdateSupportTicket,
  clientRespondProjectQuotation,
  createConsultancyBookingOrder,
  employeeSubmitPayoutRequest,
  employeeSubmitProjectRepo,
  getAuthorizedChatParticipants,
  getConsultancyBookingsForSession,
  getEmployeePayoutRequestsForSession,
  getEntryConsultancyConfig,
  getSupportTicketsForSession,
  getUnreadMessageCountsForSession,
  recordDetailedProgressUpdate,
  submitConsultancyRequirements,
  submitSupportTicket,
  verifyConsultancyPayment
} from './platformV2Db.js';
import { createDatabaseBackup, listDatabaseBackups, verifyAndRestoreBackup } from './backupService.js';
import { inspectDatabaseHealth, optimizeAndCleanDatabase } from './dbHealth.js';
import { emitRealtimeEventToEmails, subscribeRealtimeClient } from './realtimeBus.js';
import { getAdminPaymentSecurityCenter, submitSupplementaryPaymentEvidence } from './paymentSecurityEngine.js';
import { executeAdminPaymentSecurityAction, reconcilePaymentWithGateway } from './paymentSecurityActions.js';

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
    logAudit(getDb(dbPath), session.email, 'UNAUTHORIZED_ADMIN_V2_ACCESS', `Blocked ${method} ${pathname} (role=${session.role})`);
    sendJson(res, 403, { success: false, error: 'Forbidden: Exclusively restricted to the authorized administrator.' });
    return false;
  }
  return true;
}

export async function handlePlatformV2Request({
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

  try {
    // Public Entry & Consultancy Pricing Config
    if (pathname === '/api/lifecycle/entry-options' && method === 'GET') {
      return sendJson(res, 200, { success: true, config: getEntryConsultancyConfig(dbPath) }), true;
    }

    if (pathname === '/api/admin/lifecycle/entry-options' && method === 'PUT') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = adminUpdateEntryConsultancyConfig(body, session.email, dbPath);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, config: r.config }), true;
    }

    // Real-Time Server-Sent Events (SSE) Stream
    if (pathname === '/api/lifecycle/stream' && method === 'GET') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required for live stream.' }), true;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ email: session.email, role: session.role, ts: Date.now() })}\n\n`);
      const unsubscribe = subscribeRealtimeClient(session.email, res);
      req.on('close', unsubscribe);
      return true;
    }

    if (pathname === '/api/lifecycle/typing' && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const auth = getAuthorizedChatParticipants(body.projectId, body.channelType, session, dbPath, env);
      if (!auth.ok) return sendJson(res, auth.status || 403, { success: false, error: auth.error }), true;
      const recipients = (auth.participants || []).filter((e) => e.toLowerCase() !== String(session.email || '').toLowerCase());
      emitRealtimeEventToEmails(recipients, 'chat:typing', {
        projectId: body.projectId,
        channelType: String(body.channelType || '').toUpperCase(),
        senderEmail: session.email,
        senderName: session.name,
        isTyping: Boolean(body.isTyping)
      });
      return sendJson(res, 200, { success: true }), true;
    }

    if (pathname === '/api/lifecycle/messages/unread-counts' && method === 'GET') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      return sendJson(res, 200, { success: true, ...getUnreadMessageCountsForSession(session, dbPath, env) }), true;
    }

    // Module 1: ₹1 Standard Chat & ₹100 Advanced Consultancy
    if (pathname === '/api/consultancy/bookings' && method === 'GET') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      if (String(session.role).toUpperCase() === 'EMPLOYEE' && !isAuthorizedAdminSession(session, env)) {
        return sendJson(res, 403, { success: false, error: 'Forbidden: Employees cannot access client consultancy records.' }), true;
      }
      return sendJson(res, 200, { success: true, bookings: getConsultancyBookingsForSession(session, dbPath, env) }), true;
    }

    if (pathname === '/api/consultancy/book' && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = await createConsultancyBookingOrder(session, body, dbPath, env);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 201, { success: true, booking: r.booking, gatewayConfig: r.gatewayConfig, duplicateBlocked: Boolean(r.duplicateBlocked) }), true;
    }

    if (pathname === '/api/consultancy/verify-payment' && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = verifyConsultancyPayment(session, body, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, booking: r.booking, alreadyVerified: Boolean(r.alreadyVerified) }), true;
    }

    const reqConMatch = pathname.match(/^\/api\/consultancy\/([^/]+)\/requirements$/);
    if (reqConMatch && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = submitConsultancyRequirements(decodeURIComponent(reqConMatch[1]), session, body, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 403, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, booking: r.booking, enquiryId: r.enquiryId }), true;
    }

    // Module 5: Client Quotation Accept / Reject
    const quoteRespMatch = pathname.match(/^\/api\/lifecycle\/projects\/([^/]+)\/quotation-response$/);
    if (quoteRespMatch && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = clientRespondProjectQuotation(decodeURIComponent(quoteRespMatch[1]), session, body, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 403, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    // Module 2: Detailed Evidence Progress & 50% Auto-Report
    const progRepMatch = pathname.match(/^\/api\/lifecycle\/projects\/([^/]+)\/progress-report$/);
    if (progRepMatch && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = recordDetailedProgressUpdate(decodeURIComponent(progRepMatch[1]), session, body, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 403, { success: false, error: r.error }), true;
      return sendJson(res, 201, { success: true, update: r.update, milestone50Triggered: Boolean(r.milestone50Triggered) }), true;
    }

    // Module 2C & 10: Employee GitHub Submission + Admin Review/Transfer + Vercel Deploy
    const repoSubMatch = pathname.match(/^\/api\/employee\/projects\/([^/]+)\/repo-submit$/);
    if (repoSubMatch && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = await employeeSubmitProjectRepo(decodeURIComponent(repoSubMatch[1]), session, body, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 201, { success: true, submission: r.submission }), true;
    }

    const repoRevMatch = pathname.match(/^\/api\/admin\/lifecycle\/repo-submissions\/([^/]+)\/review$/);
    if (repoRevMatch && method === 'PUT') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = adminReviewProjectRepo(decodeURIComponent(repoRevMatch[1]), body, session.email, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, submission: r.submission }), true;
    }

    const repoTransferMatch = pathname.match(/^\/api\/admin\/lifecycle\/repo-submissions\/([^/]+)\/transfer$/);
    if (repoTransferMatch && method === 'POST') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = await adminTransferRepoToCompany(decodeURIComponent(repoTransferMatch[1]), body, session.email, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error, transferStatus: r.transferStatus }), true;
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    const vercelMatch = pathname.match(/^\/api\/admin\/lifecycle\/projects\/([^/]+)\/vercel-deploy$/);
    if (vercelMatch && method === 'POST') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = await adminDeployProjectVercel(decodeURIComponent(vercelMatch[1]), body, session.email, dbPath, env);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, deployment: r.deployment }), true;
    }

    // Module 6: Employee Payout Requests
    if (pathname === '/api/employee/payout-requests' && method === 'GET') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      if (String(session.role).toUpperCase() === 'CLIENT' && !isAuthorizedAdminSession(session, env)) {
        return sendJson(res, 403, { success: false, error: 'Forbidden: Clients cannot access employee payout requests.' }), true;
      }
      return sendJson(res, 200, { success: true, requests: getEmployeePayoutRequestsForSession(session, dbPath, env) }), true;
    }

    if (pathname === '/api/employee/payout-requests' && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      if (String(session.role).toUpperCase() === 'CLIENT' && !isAuthorizedAdminSession(session, env)) {
        return sendJson(res, 403, { success: false, error: 'Forbidden: Only assigned employees can submit payout requests.' }), true;
      }
      const body = parseJsonSafe(await readRawBody(req));
      const r = employeeSubmitPayoutRequest(session, body, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 201, { success: true, request: r.request }), true;
    }

    const payoutReqRevMatch = pathname.match(/^\/api\/admin\/lifecycle\/payout-requests\/([^/]+)\/review$/);
    if (payoutReqRevMatch && method === 'PUT') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = adminReviewEmployeePayoutRequest(decodeURIComponent(payoutReqRevMatch[1]), body, session.email, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, request: r.request }), true;
    }

    // Module 2: Customer Support Tickets & User Access Control
    if (pathname === '/api/support/tickets' && method === 'GET') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      if (String(session.role).toUpperCase() === 'EMPLOYEE' && !isAuthorizedAdminSession(session, env)) {
        return sendJson(res, 403, { success: false, error: 'Forbidden: Customer support tickets are private between client and admin.' }), true;
      }
      return sendJson(res, 200, { success: true, tickets: getSupportTicketsForSession(session, dbPath, env) }), true;
    }

    if (pathname === '/api/support/tickets' && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = submitSupportTicket(session, body, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 201, { success: true, ticket: r.ticket }), true;
    }

    const supRevMatch = pathname.match(/^\/api\/admin\/support\/tickets\/([^/]+)$/);
    if (supRevMatch && method === 'PUT') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = adminUpdateSupportTicket(decodeURIComponent(supRevMatch[1]), body, session.email, dbPath, env, mailer);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, ticket: r.ticket }), true;
    }

    const userAccessMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/access-status$/);
    if (userAccessMatch && method === 'PUT') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = adminSetUserAccessStatus(decodeURIComponent(userAccessMatch[1]), body.status, body.reason, session.email, dbPath, env);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    // Module 4: Database Backups & Integrity Restore
    if (pathname === '/api/admin/system/backups' && method === 'GET') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      return sendJson(res, 200, { success: true, backups: listDatabaseBackups(dbPath) }), true;
    }

    if (pathname === '/api/admin/system/backups' && method === 'POST') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const backup = createDatabaseBackup({ dbPath, label: body.label || 'admin-manual' });
      logAudit(getDb(dbPath), session.email, 'DATABASE_BACKUP_CREATED', `Created verified backup ${backup.fileName}`);
      return sendJson(res, 201, { success: true, backup }), true;
    }

    if (pathname === '/api/admin/system/backups/restore' && method === 'POST') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = verifyAndRestoreBackup({ fileName: body.fileName, dbPath });
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      logAudit(getDb(dbPath), session.email, 'DATABASE_RESTORED', `Restored verified snapshot ${r.restoredFrom}`);
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    if (pathname === '/api/admin/system/db-health' && method === 'GET') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const health = inspectDatabaseHealth(dbPath);
      return sendJson(res, 200, { success: true, health }), true;
    }

    if (pathname === '/api/admin/system/db-optimize' && method === 'POST') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = optimizeAndCleanDatabase(session, body, dbPath, env);
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    // Module 13: Payment Fraud Detection, Evidence Forensics, Reconciliation & Admin Verification Center
    const evdSubmitMatch = pathname.match(/^\/api\/payment-security\/([^/]+)\/evidence$/);
    if (evdSubmitMatch && method === 'POST') {
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = submitSupplementaryPaymentEvidence(
        session,
        { ...body, paymentId: decodeURIComponent(evdSubmitMatch[1]) },
        dbPath,
        env,
        mailer
      );
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    if (pathname === '/api/admin/payment-security/records' && method === 'GET') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      return sendJson(res, 200, { success: true, ...getAdminPaymentSecurityCenter(dbPath) }), true;
    }

    const reconcileMatch = pathname.match(/^\/api\/admin\/payment-security\/([^/]+)\/reconcile-gateway$/);
    if (reconcileMatch && method === 'POST') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = await reconcilePaymentWithGateway({
        paymentId: decodeURIComponent(reconcileMatch[1]),
        gatewayPayload: body.gatewayPayload || null,
        actorEmail: session.email,
        env,
        dbPath,
        mailTransport: mailer
      });
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    const secDecisionMatch = pathname.match(/^\/api\/admin\/payment-security\/([^/]+)\/decision$/);
    if (secDecisionMatch && method === 'POST') {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;
      const body = parseJsonSafe(await readRawBody(req));
      const r = executeAdminPaymentSecurityAction({
        paymentId: decodeURIComponent(secDecisionMatch[1]),
        action: body.action,
        reason: body.reason,
        authoritativeConfirmed: Boolean(body.authoritativeConfirmed),
        transactionRef: body.transactionRef || '',
        adminEmail: session.email,
        env,
        dbPath,
        mailTransport: mailer
      });
      if (!r.ok) return sendJson(res, r.status || 400, { success: false, error: r.error }), true;
      return sendJson(res, 200, { success: true, ...r }), true;
    }

    return false;
  } catch (err) {
    console.error('[PlatformV2 API Error]', err?.message);
    sendJson(res, 400, { success: false, error: err?.message || 'Malformed request.' });
    return true;
  }
}
