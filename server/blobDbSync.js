import fs from 'node:fs';
import { list, put } from '@vercel/blob';
import { getDb, resetDbConnectionForTests } from './db.js';

const BLOB_PATH = 'kavron-db/kavron.db';

let lastSyncedAtStr = '';
let lastCheckMs = 0;

function getToken(env = process.env) {
  return String(env.BLOB_READ_WRITE_TOKEN || '').trim();
}

export async function syncDbFromBlobBeforeRequest(dbPath, method = 'GET', env = process.env) {
  const token = getToken(env);
  if (!token || !dbPath || !String(dbPath).startsWith('/tmp/')) return;

  const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || 'GET').toUpperCase());
  const localExists = fs.existsSync(dbPath);
  const nowMs = Date.now();

  // Always check Blob on cold start (!localExists), on write requests, or if > 1.5s since last read check
  if (localExists && !isWrite && nowMs - lastCheckMs < 1500) {
    return;
  }
  lastCheckMs = nowMs;

  try {
    const { blobs } = await list({ prefix: BLOB_PATH, limit: 1, token });
    const latest = (blobs || []).find((b) => b.pathname === BLOB_PATH) || blobs?.[0];
    if (!latest || !latest.url) return;

    const remoteStamp = String(latest.uploadedAt || latest.size || '');
    if (localExists && remoteStamp && remoteStamp === lastSyncedAtStr) {
      return;
    }

    const resp = await fetch(latest.downloadUrl || latest.url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      cache: 'no-store'
    });
    if (!resp.ok) return;

    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length < 4096) return; // Never overwrite with empty/invalid blob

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
    lastSyncedAtStr = remoteStamp;
  } catch (err) {
    console.warn('[KAVRON BLOB SYNC PULL]', err?.message || err);
  }
}

export async function syncDbToBlobAfterMutation(dbPath, method = 'GET', statusCode = 200, env = process.env) {
  const token = getToken(env);
  if (!token || !dbPath || !String(dbPath).startsWith('/tmp/')) return;
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || 'GET').toUpperCase())) return;
  if (statusCode >= 500 || !fs.existsSync(dbPath)) return;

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
        access: 'private',
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: 'application/octet-stream',
        token
      });
    } catch (privErr) {
      // Fallback if Vercel Blob store is configured as public-only
      if (/private/i.test(String(privErr?.message || ''))) {
        result = await put(BLOB_PATH, buf, {
          access: 'public',
          allowOverwrite: true,
          addRandomSuffix: false,
          contentType: 'application/octet-stream',
          token
        });
      } else {
        throw privErr;
      }
    }
    if (result?.url) {
      lastSyncedAtStr = String(Date.now());
      lastCheckMs = Date.now();
    }
  } catch (err) {
    console.warn('[KAVRON BLOB SYNC PUSH]', err?.message || err);
  }
}
