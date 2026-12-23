import fs from 'node:fs';
import { get, list, put } from '@vercel/blob';
import { getDb, resetDbConnectionForTests } from './db.js';

const BLOB_PATH = 'kavron-db/kavron.db';

let lastSyncedStamp = '';
let lastCheckMs = 0;
let cachedAccessMode = 'public'; // Auto-detects 'public' vs 'private' store
let lastSyncStatus = 'IDLE';
let lastSyncError = '';
let lastBlobSize = 0;

function getToken(env = process.env) {
  return String(env.BLOB_READ_WRITE_TOKEN || '').trim();
}

export function getBlobSyncDiagnostics(dbPath = null, env = process.env) {
  const token = getToken(env);
  let usersCount = null;
  let applicationsCount = null;
  try {
    if (dbPath && fs.existsSync(dbPath)) {
      const db = getDb(dbPath);
      usersCount = Number(db.prepare('SELECT COUNT(*) as c FROM users').get()?.c || 0);
      const hasApps = db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'employee_applications'`).get();
      if (hasApps) {
        applicationsCount = Number(db.prepare('SELECT COUNT(*) as c FROM employee_applications').get()?.c || 0);
      }
    }
  } catch {
    // ignore
  }
  return {
    blobEnabled: Boolean(token && dbPath && String(dbPath).startsWith('/tmp/')),
    accessMode: cachedAccessMode,
    lastSyncStatus,
    lastSyncError: lastSyncError || null,
    lastBlobSize,
    usersCount,
    applicationsCount
  };
}

async function downloadBlobBuffer(latest, token) {
  if (cachedAccessMode === 'private') {
    const priv = await get(latest.url, { access: 'private', token });
    if (priv?.stream) {
      return Buffer.from(await new Response(priv.stream).arrayBuffer());
    }
  }

  const urlWithBust = `${latest.downloadUrl || latest.url}${(latest.downloadUrl || latest.url).includes('?') ? '&' : '?'}ts=${Date.now()}`;
  const resp = await fetch(urlWithBust, { cache: 'no-store' });
  if (resp.ok) {
    return Buffer.from(await resp.arrayBuffer());
  }

  // Fallback to private SDK get if public fetch returned 401/403
  const priv = await get(latest.url, { access: 'private', token });
  if (priv?.stream) {
    cachedAccessMode = 'private';
    return Buffer.from(await new Response(priv.stream).arrayBuffer());
  }
  throw new Error(`Blob download failed (${resp.status})`);
}

export async function syncDbFromBlobBeforeRequest(dbPath, method = 'GET', env = process.env) {
  const token = getToken(env);
  if (!token || !dbPath || !String(dbPath).startsWith('/tmp/')) return;

  const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || 'GET').toUpperCase());
  const localExists = fs.existsSync(dbPath);
  const nowMs = Date.now();

  if (localExists && !isWrite && nowMs - lastCheckMs < 1500) {
    return;
  }
  lastCheckMs = nowMs;

  try {
    const { blobs } = await list({ prefix: BLOB_PATH, limit: 1, token });
    const latest = (blobs || []).find((b) => b.pathname === BLOB_PATH) || blobs?.[0];
    if (!latest || !latest.url) {
      lastSyncStatus = 'NO_REMOTE_BLOB_YET';
      return;
    }

    const remoteStamp = `${new Date(latest.uploadedAt || 0).getTime()}:${latest.size || 0}`;
    if (localExists && remoteStamp && remoteStamp === lastSyncedStamp) {
      lastSyncStatus = 'IN_SYNC';
      return;
    }

    const buf = await downloadBlobBuffer(latest, token);
    if (!buf || buf.length < 4096) return;

    resetDbConnectionForTests();
    for (const suffix of ['-wal', '-shm']) {
      try {
        if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
      } catch {
        // ignore
      }
    }
    const tmpWrite = `${dbPath}.dl.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmpWrite, buf);
    fs.renameSync(tmpWrite, dbPath);
    lastSyncedStamp = remoteStamp;
    lastBlobSize = buf.length;
    lastSyncStatus = 'PULLED_OK';
    lastSyncError = '';
  } catch (err) {
    lastSyncStatus = 'PULL_ERROR';
    lastSyncError = String(err?.message || err);
    console.warn('[KAVRON BLOB SYNC PULL]', lastSyncError);
  }
}

export async function syncDbToBlobAfterMutation(dbPath, method = 'GET', statusCode = 200, env = process.env) {
  const token = getToken(env);
  if (!token || !dbPath || !String(dbPath).startsWith('/tmp/')) return;
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || 'GET').toUpperCase())) return;
  if (statusCode >= 500 || !fs.existsSync(dbPath)) return;
  if (lastSyncStatus === 'PULL_ERROR') return; // Never overwrite remote Blob if initial pull failed

  try {
    try {
      const db = getDb(dbPath);
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // ignore checkpoint error if connection already closed
    }

    const buf = fs.readFileSync(dbPath);
    if (!buf || buf.length < 4096) return;

    let result = null;
    try {
      result = await put(BLOB_PATH, buf, {
        access: cachedAccessMode,
        allowOverwrite: true,
        addRandomSuffix: false,
        cacheControlMaxAge: 0,
        contentType: 'application/octet-stream',
        token
      });
    } catch {
      const altMode = cachedAccessMode === 'public' ? 'private' : 'public';
      result = await put(BLOB_PATH, buf, {
        access: altMode,
        allowOverwrite: true,
        addRandomSuffix: false,
        cacheControlMaxAge: 0,
        contentType: 'application/octet-stream',
        token
      });
      cachedAccessMode = altMode;
    }

    if (result?.url) {
      const { blobs } = await list({ prefix: BLOB_PATH, limit: 1, token }).catch(() => ({ blobs: [] }));
      const latest = (blobs || []).find((b) => b.pathname === BLOB_PATH) || blobs?.[0];
      lastSyncedStamp = latest
        ? `${new Date(latest.uploadedAt || 0).getTime()}:${latest.size || buf.length}`
        : `${Date.now()}:${buf.length}`;
      lastBlobSize = buf.length;
      lastCheckMs = Date.now();
      lastSyncStatus = 'PUSHED_OK';
      lastSyncError = '';
    }
  } catch (err) {
    lastSyncStatus = 'PUSH_ERROR';
    lastSyncError = String(err?.message || err);
    console.warn('[KAVRON BLOB SYNC PUSH]', lastSyncError);
  }
}
