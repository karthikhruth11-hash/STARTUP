import { isAuthorizedAdminSession } from './db.js';
import {
  adminDecideEmployeeTraining,
  adminManageEmployeeAccount,
  assessEmployeeSkillsWithAi,
  changeEmployeePassword,
  createTrainingClass,
  createTrainingSource,
  deleteTrainingSource,
  getAdminEmployeesOverview,
  getAdminTrainingOverview,
  getClassroomJoinInfo,
  getEmployeeEnterprisePortalOverview,
  getEmployeeTrainingPortal,
  markTrainingSourceProgress,
  pollRtcSignals,
  postRtcSignal,
  updateEmployeeAccountSettings,
  updateTrainingClassStatus,
  updateTrainingSettings,
  updateTrainingSource
} from './trainingAcademyDb.js';

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readRawBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) reject(new Error('Payload too large'));
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function parseJsonSafe(raw) {
  if (!raw || !raw.trim()) return {};
  return JSON.parse(raw);
}

export async function handleTrainingAcademyRequest({
  req,
  res,
  pathname,
  method,
  query = {},
  session,
  env = process.env,
  dbPath = null
}) {
  if (
    !pathname.startsWith('/api/training') &&
    !pathname.startsWith('/api/admin/training') &&
    pathname !== '/api/admin/employees-overview' &&
    !pathname.startsWith('/api/admin/employees/') &&
    pathname !== '/api/employee/portal-overview' &&
    pathname !== '/api/employee/account' &&
    pathname !== '/api/employee/change-password' &&
    pathname !== '/api/rtc/signal'
  ) {
    return false;
  }

  try {
    // Hybrid HTTPS WebRTC Signaling Relay (token-authorized for rooms)
    if (pathname === '/api/rtc/signal') {
      if (method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req, 512 * 1024));
        const r = postRtcSignal(body, dbPath);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }
      if (method === 'GET') {
        const r = pollRtcSignals({
          roomCode: query.roomCode,
          token: query.token,
          sinceId: query.sinceId,
          peerId: query.peerId
        }, dbPath);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }
    }

    // Admin Training Academy Routes
    if (pathname.startsWith('/api/admin/training')) {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      if (!isAuthorizedAdminSession(session, env)) {
        sendJson(res, 403, { ok: false, error: 'Administrator privileges required.' });
        return true;
      }

      if (pathname === '/api/admin/training/overview' && method === 'GET') {
        const r = getAdminTrainingOverview(session, dbPath, env);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }

      if (pathname === '/api/admin/training/settings' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const r = updateTrainingSettings(session, body, dbPath, env);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }

      if (pathname === '/api/admin/training/assess' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const r = await assessEmployeeSkillsWithAi(session, body, dbPath, env);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }

      if (pathname === '/api/admin/training/decide' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const r = adminDecideEmployeeTraining(session, body, dbPath, env);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }

      if (pathname === '/api/admin/training/classes' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const r = createTrainingClass(session, body, dbPath, env);
        sendJson(res, r.ok ? 201 : (r.status || 400), r);
        return true;
      }

      const clsMatch = pathname.match(/^\/api\/admin\/training\/classes\/([^/]+)$/);
      if (clsMatch && method === 'PUT') {
        const body = parseJsonSafe(await readRawBody(req));
        const r = updateTrainingClassStatus(session, decodeURIComponent(clsMatch[1]), body, dbPath, env);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }

      if (pathname === '/api/admin/training/sources' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const r = createTrainingSource(session, body, dbPath, env);
        sendJson(res, r.ok ? 201 : (r.status || 400), r);
        return true;
      }

      const srcMatch = pathname.match(/^\/api\/admin\/training\/sources\/([^/]+)$/);
      if (srcMatch && method === 'PUT') {
        const body = parseJsonSafe(await readRawBody(req));
        const r = updateTrainingSource(session, decodeURIComponent(srcMatch[1]), body, dbPath, env);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }
      if (srcMatch && method === 'DELETE') {
        const r = deleteTrainingSource(session, decodeURIComponent(srcMatch[1]), dbPath, env);
        sendJson(res, r.ok ? 200 : (r.status || 400), r);
        return true;
      }
    }

    // Unified Admin Employees Overview & Account Controls
    if (pathname === '/api/admin/employees-overview' && method === 'GET') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      if (!isAuthorizedAdminSession(session, env)) {
        sendJson(res, 403, { ok: false, error: 'Administrator privileges required.' });
        return true;
      }
      const r = getAdminEmployeesOverview(session, dbPath, env);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    const adminEmpActMatch = pathname.match(/^\/api\/admin\/employees\/([^/]+)\/account-action$/);
    if (adminEmpActMatch && method === 'POST') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      if (!isAuthorizedAdminSession(session, env)) {
        sendJson(res, 403, { ok: false, error: 'Administrator privileges required.' });
        return true;
      }
      const body = parseJsonSafe(await readRawBody(req));
      const r = adminManageEmployeeAccount(session, decodeURIComponent(adminEmpActMatch[1]), body, dbPath, env);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    // Enterprise Employee Portal Overview & Account Settings
    if (pathname === '/api/employee/portal-overview' && method === 'GET') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      const r = getEmployeeEnterprisePortalOverview(session, dbPath, env);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    if (pathname === '/api/employee/account' && method === 'PUT') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      const body = parseJsonSafe(await readRawBody(req, 4 * 1024 * 1024));
      const r = updateEmployeeAccountSettings(session, body, dbPath, env);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    if (pathname === '/api/employee/change-password' && method === 'POST') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      const body = parseJsonSafe(await readRawBody(req));
      const r = changeEmployeePassword(session, body, dbPath);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    // Employee / Trainee Classroom & Portal Routes
    if (pathname === '/api/training/portal' && method === 'GET') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      const r = getEmployeeTrainingPortal(session, dbPath);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    const progMatch = pathname.match(/^\/api\/training\/sources\/([^/]+)\/progress$/);
    if (progMatch && method === 'POST') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      const body = parseJsonSafe(await readRawBody(req));
      const r = markTrainingSourceProgress(session, decodeURIComponent(progMatch[1]), body, dbPath);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    const joinMatch = pathname.match(/^\/api\/training\/classes\/([^/]+)\/join$/);
    if (joinMatch && method === 'GET') {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      const r = getClassroomJoinInfo(session, decodeURIComponent(joinMatch[1]), dbPath, env);
      sendJson(res, r.ok ? 200 : (r.status || 400), r);
      return true;
    }

    return false;
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err?.message || 'Training Academy handler failure.' });
    return true;
  }
}
