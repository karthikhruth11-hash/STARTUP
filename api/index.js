import { handleApiRequest } from '../server/apiHandler.js';
import { syncDbFromBlobBeforeRequest, syncDbToBlobAfterMutation } from '../server/blobDbSync.js';

const ALLOWED_ORIGINS = [
  /^https:\/\/karthikhruth11-hash\.github\.io$/,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
  /^http:\/\/localhost:\d+$/
];

export default async function handler(req, res) {
  const origin = String(req.headers?.origin || '');
  if (origin && ALLOWED_ORIGINS.some((rx) => rx.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if ((req.method || '').toUpperCase() === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const urlPath = String(req.url || '').split('?')[0];
  if (urlPath === '/api/lifecycle/stream') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.end(`event: connected\ndata: ${JSON.stringify({ mode: 'serverless', ts: Date.now() })}\n\n`);
    return;
  }

  const dbPath = process.env.KAVRON_DB_PATH || (process.env.VERCEL ? '/tmp/kavron.db' : null);
  await syncDbFromBlobBeforeRequest(dbPath, req.method, process.env);
  const handled = await handleApiRequest(req, res, process.env, dbPath);
  await syncDbToBlobAfterMutation(dbPath, req.method, res.statusCode, process.env);
  if (!handled) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'API route not found' }));
  }
}
