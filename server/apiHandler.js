import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { getBlobSyncDiagnostics } from './blobDbSync.js';
import {
  getCatalog,
  updatePackageInDb,
  createPackageInDb,
  updateServiceInDb,
  updateAddonInDb,
  updateTemplateInDb,
  createTemplateInDb,
  deleteTemplateInDb,
  calculateAuthoritativeQuote,
  createAuthoritativeOrder,
  submitOrderPaymentVerification,
  adminVerifyOrderPayment,
  adminUpdateOrderStatus,
  getOrdersFromDb,
  authenticateUser,
  registerUserInDb,
  resetPasswordWithOtp,
  getSessionByToken,
  deleteSessionByToken,
  getAllUsersFromDb,
  updateWorkerStatusInDb,
  deleteUserByAdmin,
  getUserProfileForSession,
  updateOwnUserProfile,
  createEnquiryInDb,
  getEnquiriesFromDb,
  updateEnquiryStatusInDb,
  getAuditLogsFromDb,
  getOtpChallengeAuditMetadata,
  getAuthorizedAdminEmail,
  isAuthorizedAdminSession,
  logAudit,
  getDb
} from './db.js';
import {
  extractClientIp,
  requestEmailOtpChallenge,
  verifyEmailOtpChallenge
} from './otpEngine.js';
import { handleLifecycleRequest } from './lifecycleRoutes.js';
import { handleAiStudioRequest } from './aiStudioRoutes.js';
import { handlePlatformV2Request } from './platformV2Routes.js';
import { handleEnterpriseRequest } from './enterpriseRoutes.js';
import { handleEnterpriseOsRequest } from './enterpriseOsRoutes.js';
import { handleRecruitmentRequest } from './recruitmentRoutes.js';
import { handleTrainingAcademyRequest } from './trainingAcademyRoutes.js';
import { handleCoordinationRequest } from './coordinationRoutes.js';
import { handleAutomationRequest } from './automationRoutes.js';
import { onNewEnquiryAutomation } from './automationEngine.js';
import { maybeAutoConfirmPaymentContinuous } from './osCrmSuccessFinanceDb.js';
import { getEmergencySecurityState } from './financeAndSecurityDb.js';
import { checkRateLimit } from './rateLimiter.js';

const SESSION_COOKIE_NAME = 'kavron_session';
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 8 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const header = req.headers?.cookie;
  const out = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function extractBearerToken(req) {
  const auth = req.headers['authorization'] || req.headers['x-kavron-token'] || '';
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return typeof auth === 'string' && auth.trim() ? auth.trim() : '';
}

function extractSessionToken(req) {
  const bearer = extractBearerToken(req);
  if (bearer) return bearer;
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE_NAME] || '';
}

function isSecureRequest(req, env) {
  if (env?.NODE_ENV === 'production') return true;
  if (req.headers?.['x-forwarded-proto'] === 'https') return true;
  return Boolean(req.socket?.encrypted);
}

function setSessionCookie(res, token, req, env) {
  const secureFlag = isSecureRequest(req, env) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}${secureFlag}`
  );
}

function clearSessionCookie(res, req, env) {
  const secureFlag = isSecureRequest(req, env) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`
  );
}

function passesOriginCsrfCheck(req) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const cookies = parseCookies(req);
  const usingCookie = Boolean(cookies[SESSION_COOKIE_NAME]) && !extractBearerToken(req);
  if (!usingCookie) return true;

  const origin = req.headers?.origin;
  const host = req.headers?.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function getAuthSession(req, dbPath = null, env = process.env) {
  const token = extractSessionToken(req);
  if (!token) return null;
  return getSessionByToken(token, dbPath, env);
}

/**
 * Handles all KAVRON backend REST routes under /api/*.
 * Returns true if the request was handled, false otherwise.
 */
export async function handleApiRequest(req, res, env = process.env, dbPath = null, options = {}) {
  const fullUrl = req.url || '/';
  const [pathname, queryString = ''] = fullUrl.split('?');
  const searchParams = new URLSearchParams(queryString);
  const method = (req.method || 'GET').toUpperCase();

  if (
    !pathname.startsWith('/api/health') &&
    !pathname.startsWith('/api/public/') &&
    !pathname.startsWith('/api/auth/') &&
    !pathname.startsWith('/api/user/') &&
    !pathname.startsWith('/api/admin/') &&
    !pathname.startsWith('/api/orders') &&
    !pathname.startsWith('/api/payments/') &&
    !pathname.startsWith('/api/enquiries') &&
    !pathname.startsWith('/api/lifecycle/') &&
    !pathname.startsWith('/api/employee/') &&
    !pathname.startsWith('/api/notifications') &&
    !pathname.startsWith('/api/consultancy') &&
    !pathname.startsWith('/api/support') &&
    !pathname.startsWith('/api/payment-security') &&
    !pathname.startsWith('/api/ai-studio') &&
    !pathname.startsWith('/api/admin/ai-studio') &&
    !pathname.startsWith('/api/enterprise') &&
    !pathname.startsWith('/api/admin/enterprise') &&
    !pathname.startsWith('/api/invoices') &&
    !pathname.startsWith('/api/refunds') &&
    !pathname.startsWith('/api/os') &&
    !pathname.startsWith('/api/admin/os') &&
    !pathname.startsWith('/api/public/os') &&
    pathname !== '/api/public/ai-concierge' &&
    !pathname.startsWith('/api/automation') &&
    !pathname.startsWith('/api/admin/automation') &&
    !pathname.startsWith('/api/recruitment') &&
    !pathname.startsWith('/api/admin/recruitment') &&
    !pathname.startsWith('/api/training') &&
    !pathname.startsWith('/api/coordination') &&
    pathname !== '/api/rtc/signal'
  ) {
    return false;
  }

  // Reject cross-origin cookie-backed mutations (CSRF protection)
  if (!passesOriginCsrfCheck(req)) {
    return sendJson(res, 403, { success: false, error: 'Cross-site request rejected.' }), true;
  }

  // Enforce HTTPS in production unless forwarded via HTTPS proxy or local loopback
  if (env?.NODE_ENV === 'production') {
    const proto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase();
    const host = String(req.headers?.host || '').toLowerCase();
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    if (!isLocal && !req.socket?.encrypted && proto !== 'https') {
      return sendJson(res, 403, { success: false, error: 'HTTPS is required in production.' }), true;
    }
  }

  // Ensure DB initialized
  const activeDb = getDb(dbPath);

  if (pathname !== '/api/lifecycle/stream' && pathname !== '/api/health') {
    const reqStartedMs = Date.now();
    res.once?.('finish', () => {
      try {
        const pathGroup = pathname.split('/').slice(0, 4).join('/') || '/api';
        const dur = Math.max(0, Date.now() - reqStartedMs);
        activeDb.prepare(`INSERT INTO api_usage_metrics (id, method, path_group, status_code, duration_ms, actor_role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .run(`API-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`, method, pathGroup, res.statusCode || 200, dur, 'API', new Date().toISOString());
      } catch {
        // Non-blocking telemetry
      }
    });
  }

  // Sliding-window API rate limit (excludes health ping & long-lived SSE stream; bypassable only in internal unit test env if explicitly flagged)
  if (pathname !== '/api/health' && pathname !== '/api/lifecycle/stream' && !env?.DISABLE_RATE_LIMIT_FOR_TESTS) {
    const clientIp = extractClientIp(req);
    const limitCfg = method === 'POST' && (pathname.includes('/payment') || pathname.includes('/consultancy/book'))
      ? { maxRequests: 60, windowMs: 60_000 }
      : { maxRequests: 300, windowMs: 60_000 };
    const rl = checkRateLimit(`${clientIp}:${method}:${pathname.split('/').slice(0, 4).join('/')}`, limitCfg);
    if (!rl.allowed) {
      return sendJson(res, 429, { success: false, error: 'Too many requests. Please retry shortly.' }), true;
    }
  }

  try {
    const sessionForLifecycle = getAuthSession(req, dbPath, env);
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const queryObj = Object.fromEntries(reqUrl.searchParams.entries());
    const clientIp = extractClientIp(req);

    // Module 20: Emergency Security Lock Controls (Enforced before state-changing handlers)
    const secState = getEmergencySecurityState(dbPath);
    const isAdminSess = Boolean(sessionForLifecycle && isAuthorizedAdminSession(sessionForLifecycle, env));
    const isSecUnlockRoute = pathname.startsWith('/api/admin/enterprise/security-lock');

    if (Array.isArray(secState.blockedIps) && secState.blockedIps.includes(clientIp) && !(isAdminSess && isSecUnlockRoute)) {
      return sendJson(res, 403, { success: false, error: `Access blocked by security administrator (${secState.lockReason || 'IP Restricted'}).` }), true;
    }

    if (secState.apiLockdownMode && !isAdminSess && pathname !== '/api/health' && !pathname.startsWith('/api/auth/')) {
      return sendJson(res, 503, { success: false, error: `Platform temporarily in emergency lockdown mode: ${secState.lockReason || 'Maintenance in progress.'}` }), true;
    }

    if (
      secState.paymentsFrozen &&
      method === 'POST' &&
      !isAdminSess &&
      (pathname.startsWith('/api/payments/') || pathname.startsWith('/api/orders') || pathname.startsWith('/api/consultancy/book') || pathname.startsWith('/api/consultancy/verify') || pathname.startsWith('/api/ai-studio/pay') || pathname.startsWith('/api/lifecycle/payments/'))
    ) {
      return sendJson(res, 503, { success: false, error: `Payments temporarily frozen by administrator: ${secState.lockReason || 'Verification review active.'}` }), true;
    }

    if (
      secState.fileUploadsFrozen &&
      method === 'POST' &&
      !isAdminSess &&
      (pathname.includes('/evidence') || pathname.includes('/code-review') || pathname.includes('/upload') || pathname.includes('/specifications'))
    ) {
      return sendJson(res, 503, { success: false, error: `File & code uploads temporarily frozen by administrator: ${secState.lockReason || 'Security scan active.'}` }), true;
    }

    // Founder-Led Recruitment, External Exams, IST Interviews, Zoom Training & Task Coordination
    const handledCoordination = await handleCoordinationRequest({
      req,
      res,
      pathname,
      method,
      query: queryObj,
      session: sessionForLifecycle,
      env,
      dbPath,
      options
    });
    if (handledCoordination) return true;

    // Enterprise Suite (Modules 1-22+: AI Engine, Previews, 16-Stage Timeline, Agreements, Feedback, Attendance, Finance, Invoices, Search)
    const handledEnterprise = await handleEnterpriseRequest({
      req,
      res,
      pathname,
      method,
      query: queryObj,
      session: sessionForLifecycle,
      env,
      dbPath,
      options
    });
    if (handledEnterprise) return true;

    // Enterprise OS (Departments, HR, Recruitment, DevOps, CRM, CS, Founder Accounting, Compliance, 10 AI Agents)
    const handledOs = await handleEnterpriseOsRequest({
      req,
      res,
      pathname,
      method,
      session: sessionForLifecycle,
      env,
      dbPath,
      options
    });
    if (handledOs) return true;

    // KARVAN Full Recruitment, Mock Exams, Live WebRTC Interview, Evaluation & Onboarding System
    const handledRec = await handleRecruitmentRequest({
      req,
      res,
      pathname,
      method,
      query: queryObj,
      session: sessionForLifecycle,
      env,
      dbPath,
      options
    });
    if (handledRec) return true;

    // Employee Verification, Interview -> AI Skill Decision & Zoom-Style Online Training Academy
    const handledTraining = await handleTrainingAcademyRequest({
      req,
      res,
      pathname,
      method,
      query: queryObj,
      session: sessionForLifecycle,
      env,
      dbPath
    });
    if (handledTraining) return true;

    // 24/7 Autonomous AI Concierge, ML Lead Scorer & Real-Time Automation Engine
    const handledAuto = await handleAutomationRequest({
      req,
      res,
      pathname,
      method,
      session: sessionForLifecycle,
      env,
      dbPath
    });
    if (handledAuto) return true;

    // Platform V2 Extensions (SSE Real-Time, ₹1/₹100 Consultancy, Milestones, GitHub/Vercel, Payout Requests, Support, Backups)
    const handledV2 = await handlePlatformV2Request({
      req,
      res,
      pathname,
      method,
      session: sessionForLifecycle,
      env,
      dbPath,
      options
    });
    if (handledV2) return true;

    // Lifecycle, RBAC Project Management, Private Chats, 30/70 Payouts, Notifications, Analytics
    const handledLifecycle = await handleLifecycleRequest({
      req,
      res,
      pathname,
      method,
      session: sessionForLifecycle,
      env,
      dbPath,
      options
    });
    if (handledLifecycle) return true;

    // Module 22: AI Solutions, Creative Studio & Troubleshooting Services
    const handledAiStudio = await handleAiStudioRequest({
      req,
      res,
      pathname,
      method,
      session: sessionForLifecycle,
      env,
      dbPath,
      options
    });
    if (handledAiStudio) return true;

    // 1. Health Check
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        service: 'KAVRON API',
        timestamp: new Date().toISOString(),
        blobSync: getBlobSyncDiagnostics(dbPath, env)
      }), true;
    }

    // 2. Public Authoritative Catalog (Only enabled packages/services/addons/templates)
    if (pathname === '/api/public/catalog' && method === 'GET') {
      const catalog = getCatalog({ includeDisabled: false, dbPath });
      return sendJson(res, 200, {
        success: true,
        ...catalog,
        paymentGateways: {
          upiEnabled: true,
          upiId: BUSINESS_CONFIG.upiId,
          upiPayeeName: BUSINESS_CONFIG.upiPayeeName,
          upiQrImage: BUSINESS_CONFIG.upiQrImage,
          stripeConfigured: Boolean(env.VITE_STRIPE_PUBLIC_KEY && !env.VITE_STRIPE_PUBLIC_KEY.includes('sample')),
          razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET)
        }
      }), true;
    }

    // 3. Auth & Real-Time Email OTP Endpoints
    if (pathname === '/api/auth/send-otp' && method === 'POST') {
      const body = await readJsonBody(req);
      const ipAddress = extractClientIp(req);
      const result = await requestEmailOtpChallenge({
        email: body.email,
        purpose: body.purpose || 'login',
        userName: body.userName || 'Client',
        ipAddress,
        env,
        dbPath,
        mailTransport: options?.mailTransport || null
      });
      if (!result.ok) {
        return sendJson(res, result.status || 400, {
          success: false,
          error: result.error,
          retryAfterSeconds: result.retryAfterSeconds
        }), true;
      }
      return sendJson(res, 200, {
        success: true,
        challengeId: result.challengeId,
        challengeToken: result.challengeToken,
        expiresInSeconds: result.expiresInSeconds,
        cooldownSeconds: result.cooldownSeconds,
        message: result.message
      }), true;
    }

    if (pathname === '/api/auth/verify-otp' && method === 'POST') {
      const body = await readJsonBody(req);
      const ipAddress = extractClientIp(req);
      const result = verifyEmailOtpChallenge({
        email: body.email,
        otp: body.otp,
        purpose: body.purpose || 'login',
        challengeToken: body.challengeToken || '',
        ipAddress,
        priorToken: extractSessionToken(req),
        env,
        dbPath
      });
      if (!result.ok) {
        return sendJson(res, result.status || 401, {
          success: false,
          verified: false,
          expired: Boolean(result.expired),
          blocked: Boolean(result.blocked),
          remainingAttempts: result.remainingAttempts,
          retryAfterSeconds: result.retryAfterSeconds,
          error: result.error
        }), true;
      }
      if (result.token) {
        setSessionCookie(res, result.token, req, env);
      }
      return sendJson(res, 200, {
        success: true,
        verified: true,
        purpose: result.purpose,
        user: result.user || undefined,
        token: result.token || undefined,
        verificationToken: result.verificationToken || undefined,
        redirectTo: result.redirectTo || undefined,
        message: result.message
      }), true;
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = authenticateUser({ ...body, priorToken: extractSessionToken(req) }, dbPath, env);
      if (!result.ok) {
        return sendJson(res, result.status || 401, {
          success: false,
          error: result.error,
          requiresOtp: Boolean(result.requiresOtp),
          requiresVerification: Boolean(result.requiresVerification),
          isUnregistered: Boolean(result.isUnregistered)
        }), true;
      }
      setSessionCookie(res, result.token, req, env);
      return sendJson(res, 200, {
        success: true,
        user: result.user,
        token: result.token,
        redirectTo: result.user.role === 'ADMIN' ? '/admin' : '/dashboard'
      }), true;
    }

    if (pathname === '/api/auth/reset-password' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = resetPasswordWithOtp(body, dbPath, env);
      return sendJson(res, result.ok ? 200 : (result.status || 400), {
        success: Boolean(result.ok),
        message: result.message,
        error: result.error
      }), true;
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = registerUserInDb({ ...body, priorToken: extractSessionToken(req) }, dbPath, env);
      if (!result.ok) {
        return sendJson(res, result.status || 400, {
          success: false,
          requiresVerification: Boolean(result.requiresVerification),
          error: result.error
        }), true;
      }
      if (result.token) {
        setSessionCookie(res, result.token, req, env);
      }
      return sendJson(res, 201, {
        success: true,
        user: result.user,
        token: result.token,
        pendingApproval: result.pendingApproval,
        redirectTo: result.pendingApproval ? '/login' : '/dashboard'
      }), true;
    }

    if (pathname === '/api/auth/otp-session' && method === 'POST') {
      return sendJson(res, 410, {
        success: false,
        error: 'Direct OTP session creation is disabled. Use POST /api/auth/verify-otp.'
      }), true;
    }

    if ((pathname === '/api/auth/session' || pathname === '/api/auth/me') && method === 'GET') {
      const session = getAuthSession(req, dbPath, env);
      if (!session) return sendJson(res, 401, { success: false, authenticated: false, error: 'Unauthorized' }), true;
      const profileRes = getUserProfileForSession(session, '', dbPath, env);
      const hydratedUser = profileRes.ok
        ? profileRes.user
        : {
            id: session.user_id,
            email: session.email,
            role: session.role,
            name: session.name
          };
      return sendJson(res, 200, {
        success: true,
        authenticated: true,
        user: hydratedUser
      }), true;
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      const token = extractSessionToken(req);
      deleteSessionByToken(token, dbPath);
      clearSessionCookie(res, req, env);
      return sendJson(res, 200, { success: true }), true;
    }

    // 3B. Normal User Self-Service Profile Endpoints (Strict Ownership + Anti-Escalation)
    if (pathname === '/api/user/profile' && method === 'GET') {
      const session = getAuthSession(req, dbPath, env);
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const requestedTarget = searchParams.get('userId') || searchParams.get('email') || '';
      const result = getUserProfileForSession(session, requestedTarget, dbPath, env);
      if (!result.ok) return sendJson(res, result.status || 403, { success: false, error: result.error }), true;
      return sendJson(res, 200, { success: true, user: result.user }), true;
    }

    if (pathname === '/api/user/profile' && method === 'PUT') {
      const session = getAuthSession(req, dbPath, env);
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
      const body = await readJsonBody(req);
      const result = updateOwnUserProfile(session, body, dbPath, env);
      if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
      return sendJson(res, 200, { success: true, user: result.user }), true;
    }

    // 4. Authoritative Quote & Order Endpoints (Server calculates ALL prices)
    if (pathname === '/api/orders/quote' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = calculateAuthoritativeQuote(body, dbPath);
      if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
      return sendJson(res, 200, { success: true, quote: result.quote }), true;
    }

    if (pathname === '/api/orders/create' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = createAuthoritativeOrder(body, dbPath);
      if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
      return sendJson(res, 201, { success: true, order: result.order }), true;
    }

    if (pathname === '/api/orders' && method === 'GET') {
      const session = getAuthSession(req, dbPath, env);
      if (!session) return sendJson(res, 401, { success: false, error: 'Authentication required to view orders.' }), true;
      const requestedEmail = searchParams.get('email');
      if (requestedEmail && requestedEmail.toLowerCase() !== session.email.toLowerCase() && !isAuthorizedAdminSession(session, env)) {
        return sendJson(res, 403, { success: false, error: 'Forbidden: You cannot access another user\'s orders.' }), true;
      }
      const orders = getOrdersFromDb({ role: session.role, email: session.email }, dbPath);
      return sendJson(res, 200, { success: true, orders }), true;
    }

    if (pathname === '/api/payments/verify' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = submitOrderPaymentVerification(body, dbPath);
      if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
      const autoRes = maybeAutoConfirmPaymentContinuous(result.order?.id, dbPath);
      const latestOrder = autoRes?.approved && autoRes?.order ? autoRes.order : result.order;
      return sendJson(res, 200, { success: true, order: latestOrder, aiAutoConfirmed: Boolean(autoRes?.approved) }), true;
    }

    // 5. Enquiries
    if (pathname === '/api/enquiries' && method === 'POST') {
      const body = await readJsonBody(req);
      const enquiry = createEnquiryInDb(body, dbPath);
      const autoRes = await onNewEnquiryAutomation(enquiry, dbPath, env, options?.mailTransport || null).catch(() => null);
      return sendJson(res, 201, { success: true, enquiry, mlAnalysis: autoRes?.ml || null }), true;
    }

    // 6. EXCLUSIVE ADMIN-ONLY ENDPOINTS (Strict Role + Server ADMIN_EMAIL Check)
    if (pathname.startsWith('/api/admin/')) {
      const configuredAdmin = getAuthorizedAdminEmail(env);
      const session = getAuthSession(req, dbPath, env);
      if (!session) {
        return sendJson(res, 401, { success: false, error: 'Administrator authentication required.' }), true;
      }
      if (!configuredAdmin) {
        logAudit(getDb(dbPath), session.email, 'ADMIN_CONFIG_ERROR', `Rejected admin access because ADMIN_EMAIL is not configured`);
        return sendJson(res, 403, { success: false, error: 'Forbidden: Administrator email is not configured on the server.' }), true;
      }
      if (!isAuthorizedAdminSession(session, env)) {
        logAudit(getDb(dbPath), session.email, 'UNAUTHORIZED_ADMIN_API_ACCESS', `Blocked ${method} ${pathname} (role=${session.role})`);
        return sendJson(res, 403, { success: false, error: 'Forbidden: Exclusively restricted to the authorized administrator.' }), true;
      }

      if (pathname === '/api/admin/download-guide' && method === 'GET') {
        const pdfFile = path.resolve(process.cwd(), 'KAVRON_AdminDashboard_Complete_Guide.pdf');
        if (!fs.existsSync(pdfFile)) {
          return sendJson(res, 404, { success: false, error: 'PDF guide file not found.' }), true;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="KAVRON_AdminDashboard_Complete_Guide.pdf"');
        res.setHeader('Cache-Control', 'no-store');
        res.end(fs.readFileSync(pdfFile));
        return true;
      }

      if (pathname === '/api/admin/pricing' && method === 'GET') {
        const catalog = getCatalog({ includeDisabled: true, dbPath });
        return sendJson(res, 200, { success: true, ...catalog }), true;
      }

      if (pathname === '/api/admin/packages' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = createPackageInDb(body, session.email, dbPath);
        if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
        return sendJson(res, 201, { success: true, package: result.data }), true;
      }

      if (pathname.startsWith('/api/admin/packages/') && method === 'PUT') {
        const pkgId = decodeURIComponent(pathname.replace('/api/admin/packages/', ''));
        const body = await readJsonBody(req);
        const result = updatePackageInDb(pkgId, body, session.email, dbPath);
        if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true, package: result.data }), true;
      }

      if (pathname.startsWith('/api/admin/services/') && method === 'PUT') {
        const slug = decodeURIComponent(pathname.replace('/api/admin/services/', ''));
        const body = await readJsonBody(req);
        const result = updateServiceInDb(slug, body, session.email, dbPath);
        if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true, service: result.data }), true;
      }

      if (pathname.startsWith('/api/admin/addons/') && method === 'PUT') {
        const addonId = decodeURIComponent(pathname.replace('/api/admin/addons/', ''));
        const body = await readJsonBody(req);
        const result = updateAddonInDb(addonId, body, session.email, dbPath);
        if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true, addon: result.data }), true;
      }

      if (pathname === '/api/admin/templates' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = createTemplateInDb(body, session.email, dbPath);
        return sendJson(res, 201, { success: true, template: result.data }), true;
      }

      if (pathname.startsWith('/api/admin/templates/') && method === 'PUT') {
        const tplId = decodeURIComponent(pathname.replace('/api/admin/templates/', ''));
        const body = await readJsonBody(req);
        const result = updateTemplateInDb(tplId, body, session.email, dbPath);
        if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true, template: result.data }), true;
      }

      if (pathname.startsWith('/api/admin/templates/') && method === 'DELETE') {
        const tplId = decodeURIComponent(pathname.replace('/api/admin/templates/', ''));
        deleteTemplateInDb(tplId, session.email, dbPath);
        return sendJson(res, 200, { success: true }), true;
      }

      if (pathname.match(/^\/api\/admin\/orders\/[^/]+\/payment$/) && method === 'PUT') {
        const orderId = decodeURIComponent(pathname.split('/')[4]);
        const body = await readJsonBody(req);
        const result = adminVerifyOrderPayment(orderId, body, session.email, dbPath);
        if (!result.ok) return sendJson(res, result.status || 404, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true, order: result.order }), true;
      }

      if (pathname.match(/^\/api\/admin\/orders\/[^/]+\/status$/) && method === 'PUT') {
        const orderId = decodeURIComponent(pathname.split('/')[4]);
        const body = await readJsonBody(req);
        const result = adminUpdateOrderStatus(orderId, body, session.email, dbPath);
        if (!result.ok) return sendJson(res, result.status || 404, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true, order: result.order }), true;
      }

      if (pathname === '/api/admin/users' && method === 'GET') {
        return sendJson(res, 200, { success: true, users: getAllUsersFromDb(dbPath, env) }), true;
      }

      if (pathname.match(/^\/api\/admin\/users\/[^/]+$/) && method === 'DELETE') {
        const userId = decodeURIComponent(pathname.split('/')[4]);
        const result = deleteUserByAdmin(userId, session.email, dbPath, env);
        if (!result.ok) return sendJson(res, result.status || 400, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true }), true;
      }

      if (pathname.match(/^\/api\/admin\/users\/[^/]+\/role$/) && method === 'PUT') {
        return sendJson(res, 403, {
          success: false,
          error: 'Forbidden: Administrator role is restricted exclusively to ADMIN_EMAIL; other accounts hold USER role only.'
        }), true;
      }

      if (pathname.match(/^\/api\/admin\/users\/[^/]+\/worker-status$/) && method === 'PUT') {
        const userId = decodeURIComponent(pathname.split('/')[4]);
        const body = await readJsonBody(req);
        const result = updateWorkerStatusInDb(userId, body, session.email, dbPath, env);
        if (!result.ok) return sendJson(res, result.status || 404, { success: false, error: result.error }), true;
        return sendJson(res, 200, { success: true, user: result.user }), true;
      }

      if (pathname === '/api/admin/enquiries' && method === 'GET') {
        return sendJson(res, 200, { success: true, enquiries: getEnquiriesFromDb(dbPath) }), true;
      }

      if (pathname.match(/^\/api\/admin\/enquiries\/[^/]+$/) && method === 'PUT') {
        const enqId = decodeURIComponent(pathname.split('/')[4]);
        const body = await readJsonBody(req);
        updateEnquiryStatusInDb(enqId, body.status, dbPath);
        return sendJson(res, 200, { success: true }), true;
      }

      if (pathname === '/api/admin/audit-logs' && method === 'GET') {
        return sendJson(res, 200, { success: true, logs: getAuditLogsFromDb(dbPath) }), true;
      }

      if (pathname === '/api/admin/otp-audit' && method === 'GET') {
        return sendJson(res, 200, { success: true, ...getOtpChallengeAuditMetadata(dbPath) }), true;
      }
    }

    return sendJson(res, 404, { success: false, error: 'API route not found' }), true;
  } catch (err) {
    console.error('❌ [KAVRON API ERROR]', err);
    return sendJson(res, 500, { success: false, error: err.message || 'Internal server error' }), true;
  }
}
