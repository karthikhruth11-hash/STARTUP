import { isAuthorizedAdminSession } from './db.js';
import {
  getAdminAutomationHub,
  getLiveAutomationPulse,
  handlePublicAiConcierge,
  probeAdminOllamaConnection,
  runAutomationTick,
  updateAutomationSettingsAndRule
} from './automationEngine.js';

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readRawBody(req, maxBytes = 1024 * 1024) {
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

export async function handleAutomationRequest({
  req,
  res,
  pathname,
  method,
  session,
  env = process.env,
  dbPath = null
}) {
  if (
    !pathname.startsWith('/api/automation') &&
    !pathname.startsWith('/api/admin/automation') &&
    pathname !== '/api/public/ai-concierge'
  ) {
    return false;
  }

  try {
    if (pathname === '/api/public/ai-concierge' && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      const result = await handlePublicAiConcierge(body, dbPath, env);
      sendJson(res, result.ok ? 200 : (result.status || 400), result);
      return true;
    }

    if (pathname === '/api/automation/live-pulse' && method === 'GET') {
      const pulse = getLiveAutomationPulse(dbPath, env);
      sendJson(res, 200, pulse);
      return true;
    }

    if (pathname === '/api/automation/heartbeat-tick' && method === 'POST') {
      const result = runAutomationTick(dbPath, env, 'HEARTBEAT');
      sendJson(res, 200, result);
      return true;
    }

    if (pathname.startsWith('/api/admin/automation')) {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      if (!isAuthorizedAdminSession(session, env)) {
        sendJson(res, 403, { ok: false, error: 'Administrator privileges required.' });
        return true;
      }

      if (pathname === '/api/admin/automation/hub' && method === 'GET') {
        sendJson(res, 200, getAdminAutomationHub(dbPath, env));
        return true;
      }

      if (pathname === '/api/admin/automation/ollama-test' && method === 'POST') {
        const probeRes = await probeAdminOllamaConnection(session, dbPath, env);
        sendJson(res, probeRes.ok ? 200 : (probeRes.status >= 400 ? probeRes.status : 200), probeRes);
        return true;
      }

      if (pathname === '/api/admin/automation/toggle' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const resData = updateAutomationSettingsAndRule(session, body, dbPath, env);
        sendJson(res, resData.ok ? 200 : (resData.status || 400), resData);
        return true;
      }

      if (pathname === '/api/admin/automation/tick' && method === 'POST') {
        const tickRes = runAutomationTick(dbPath, env, 'ADMIN_MANUAL');
        const hub = getAdminAutomationHub(dbPath, env);
        sendJson(res, 200, { ...hub, tickResult: tickRes });
        return true;
      }
    }

    return false;
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err?.message || 'Automation handler failure.' });
    return true;
  }
}
