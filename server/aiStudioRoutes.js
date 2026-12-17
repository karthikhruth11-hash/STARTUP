import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import {
  adminAssignAiRequest,
  adminGetPrompts,
  adminReviewAiRequest,
  adminSavePrompt,
  adminUpdateTroubleshootingTicket,
  adminUpsertAiTool,
  clientApproveAiDelivery,
  clientRespondAiQuotation,
  createAiPaymentOrder,
  getAiPrivateMessages,
  getAiRequestsForSession,
  getAiStudioAnalytics,
  getAiToolsDirectory,
  getOptionalAiIntegrationStatus,
  sendAiPrivateMessage,
  submitAiPaymentUtr,
  submitAiServiceRequest,
  updateAiWorkspaceAndVersions,
  verifyAiRazorpayOrAdminPayment
} from './aiStudioDb.js';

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

function requireAuthSession(res, session) {
  if (!session) {
    sendJson(res, 401, { success: false, error: 'Authentication required. Please verify your email first.' });
    return false;
  }
  return true;
}

function requireAdminGuard(res, session, env, dbPath, method, pathname) {
  const configuredAdmin = getAuthorizedAdminEmail(env);
  if (!session) {
    sendJson(res, 401, { success: false, error: 'Administrator authentication required.' });
    return false;
  }
  if (!configuredAdmin || !isAuthorizedAdminSession(session, env)) {
    logAudit(
      getDb(dbPath),
      session.email,
      'UNAUTHORIZED_ADMIN_AI_ACCESS',
      `Blocked ${method} ${pathname} (role=${session.role})`
    );
    sendJson(res, 403, {
      success: false,
      error: 'Forbidden: Exclusively restricted to the authorized administrator.'
    });
    return false;
  }
  return true;
}

function sendResult(res, result, successCode = 200) {
  if (!result?.ok) {
    return sendJson(res, result?.status || 400, { success: false, error: result?.error || 'Request failed.' });
  }
  return sendJson(res, successCode, { success: true, ...result });
}

export async function handleAiStudioRequest({
  req,
  res,
  pathname,
  method,
  session,
  env = process.env,
  dbPath = null,
  options = {}
}) {
  const isAiRoute =
    pathname.startsWith('/api/ai-studio/') ||
    pathname === '/api/ai-studio' ||
    pathname.startsWith('/api/admin/ai-studio/') ||
    pathname === '/api/admin/ai-studio';

  if (!isAiRoute) return false;

  const mailer = options?.mailTransport || null;

  try {
    // Public integration & manual processing readiness check (exposes booleans only, zero keys)
    if (pathname === '/api/ai-studio/status' && method === 'GET') {
      sendJson(res, 200, {
        success: true,
        integrations: getOptionalAiIntegrationStatus(env)
      });
      return true;
    }

    // ------------------------------------------------------------------------
    // ADMIN-ONLY AI STUDIO ROUTES (Exclusively karthikhruth@gmail.com)
    // ------------------------------------------------------------------------
    if (pathname.startsWith('/api/admin/ai-studio')) {
      if (!requireAdminGuard(res, session, env, dbPath, method, pathname)) return true;

      if (pathname === '/api/admin/ai-studio/tools' && method === 'GET') {
        sendJson(res, 200, { success: true, tools: getAiToolsDirectory(dbPath) });
        return true;
      }

      if (pathname === '/api/admin/ai-studio/tools' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        sendResult(res, adminUpsertAiTool(body, session.email, dbPath));
        return true;
      }

      if (pathname === '/api/admin/ai-studio/prompts' && method === 'GET') {
        sendJson(res, 200, { success: true, prompts: adminGetPrompts(dbPath) });
        return true;
      }

      if (pathname === '/api/admin/ai-studio/prompts' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        sendResult(res, adminSavePrompt(body, session.email, dbPath));
        return true;
      }

      if (pathname === '/api/admin/ai-studio/analytics' && method === 'GET') {
        sendJson(res, 200, {
          success: true,
          ...getAiStudioAnalytics(dbPath),
          integrations: getOptionalAiIntegrationStatus(env)
        });
        return true;
      }

      const reviewMatch = pathname.match(/^\/api\/admin\/ai-studio\/requests\/([^/]+)\/review$/);
      if (reviewMatch && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        sendResult(res, adminReviewAiRequest(decodeURIComponent(reviewMatch[1]), body, session.email, dbPath, env, mailer));
        return true;
      }

      const troubleshootMatch = pathname.match(/^\/api\/admin\/ai-studio\/requests\/([^/]+)\/troubleshooting$/);
      if (troubleshootMatch && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        sendResult(
          res,
          adminUpdateTroubleshootingTicket(decodeURIComponent(troubleshootMatch[1]), body, session.email, dbPath, env, mailer)
        );
        return true;
      }

      const assignMatch = pathname.match(/^\/api\/admin\/ai-studio\/requests\/([^/]+)\/assign$/);
      if (assignMatch && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        sendResult(res, adminAssignAiRequest(decodeURIComponent(assignMatch[1]), body, session.email, dbPath, env, mailer));
        return true;
      }

      const verifyPayMatch = pathname.match(/^\/api\/admin\/ai-studio\/payments\/([^/]+)\/verify$/);
      if (verifyPayMatch && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        sendResult(
          res,
          verifyAiRazorpayOrAdminPayment({
            paymentId: decodeURIComponent(verifyPayMatch[1]),
            action: body.action || 'APPROVE',
            actorEmail: session.email,
            env,
            dbPath,
            mailTransport: mailer
          })
        );
        return true;
      }

      sendJson(res, 404, { success: false, error: 'Admin AI Studio endpoint not found.' });
      return true;
    }

    // ------------------------------------------------------------------------
    // AUTHENTICATED CLIENT / EMPLOYEE / ADMIN AI STUDIO ROUTES
    // ------------------------------------------------------------------------
    if (!requireAuthSession(res, session)) return true;

    if (pathname === '/api/ai-studio/requests' && method === 'GET') {
      sendJson(res, 200, {
        success: true,
        requests: getAiRequestsForSession(session, dbPath, env)
      });
      return true;
    }

    if (pathname === '/api/ai-studio/requests' && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      sendResult(res, submitAiServiceRequest(session, body, dbPath, env, mailer), 201);
      return true;
    }

    const quoteRespMatch = pathname.match(/^\/api\/ai-studio\/requests\/([^/]+)\/quotation-response$/);
    if (quoteRespMatch && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      sendResult(res, clientRespondAiQuotation(decodeURIComponent(quoteRespMatch[1]), session, body, dbPath, env, mailer));
      return true;
    }

    const payOrderMatch = pathname.match(/^\/api\/ai-studio\/requests\/([^/]+)\/payment-order$/);
    if (payOrderMatch && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      sendResult(res, createAiPaymentOrder(decodeURIComponent(payOrderMatch[1]), session, body, dbPath, env), 201);
      return true;
    }

    const utrMatch = pathname.match(/^\/api\/ai-studio\/payments\/([^/]+)\/utr$/);
    if (utrMatch && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      sendResult(
        res,
        submitAiPaymentUtr(
          session,
          { paymentId: decodeURIComponent(utrMatch[1]), utrNumber: body.utrNumber },
          dbPath,
          env,
          mailer
        )
      );
      return true;
    }

    if (pathname === '/api/ai-studio/payments/verify-razorpay' && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      if (!body.razorpay_signature) {
        sendJson(res, 400, { success: false, error: 'Razorpay signature is required for gateway verification.' });
        return true;
      }
      sendResult(
        res,
        verifyAiRazorpayOrAdminPayment({
          paymentId: body.paymentId || '',
          razorpay_order_id: body.razorpay_order_id || '',
          razorpay_payment_id: body.razorpay_payment_id || '',
          razorpay_signature: body.razorpay_signature,
          action: 'APPROVE',
          actorEmail: session.email,
          env,
          dbPath,
          mailTransport: mailer
        })
      );
      return true;
    }

    const wsMatch = pathname.match(/^\/api\/ai-studio\/requests\/([^/]+)\/workspace$/);
    if (wsMatch && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      sendResult(res, updateAiWorkspaceAndVersions(decodeURIComponent(wsMatch[1]), session, body, dbPath, env, mailer));
      return true;
    }

    const delivMatch = pathname.match(/^\/api\/ai-studio\/requests\/([^/]+)\/delivery-response$/);
    if (delivMatch && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      sendResult(res, clientApproveAiDelivery(decodeURIComponent(delivMatch[1]), session, body, dbPath, env, mailer));
      return true;
    }

    const msgMatch = pathname.match(/^\/api\/ai-studio\/requests\/([^/]+)\/messages\/([^/]+)$/);
    if (msgMatch) {
      const reqId = decodeURIComponent(msgMatch[1]);
      const chan = decodeURIComponent(msgMatch[2]);
      if (method === 'GET') {
        sendResult(res, getAiPrivateMessages(reqId, chan, session, dbPath, env));
        return true;
      }
      if (method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        sendResult(res, sendAiPrivateMessage(reqId, chan, session, body, dbPath, env, mailer), 201);
        return true;
      }
    }

    sendJson(res, 404, { success: false, error: 'AI Studio API endpoint not found.' });
    return true;
  } catch (err) {
    console.error('[AI Studio API Error]', err?.message);
    sendJson(res, 400, { success: false, error: err?.message || 'Malformed AI Studio request.' });
    return true;
  }
}
