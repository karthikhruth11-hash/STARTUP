import crypto from 'node:crypto';
import { getOrCreateAppSecret } from './db.js';

function resolveKey(env = process.env, dbPath = null) {
  const rawSecret = String(env.ENCRYPTION_SECRET || '').trim() || getOrCreateAppSecret('field_aes_key', dbPath);
  return crypto.createHash('sha256').update(rawSecret).digest();
}

export function encryptSensitiveText(plainText, env = process.env, dbPath = null) {
  const text = String(plainText ?? '');
  if (!text) return '';
  const key = resolveKey(env, dbPath);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitiveText(cipherPayload, env = process.env, dbPath = null) {
  const raw = String(cipherPayload ?? '');
  if (!raw) return '';
  if (!raw.startsWith('enc:v1:')) return raw;
  const parts = raw.split(':');
  if (parts.length !== 5) return '';
  try {
    const [, , ivHex, tagHex, dataHex] = parts;
    const key = resolveKey(env, dbPath);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecretTail(value, visibleChars = 4) {
  const s = String(value || '').trim();
  if (!s) return '';
  if (s.length <= visibleChars) return '*'.repeat(s.length);
  return `${'*'.repeat(Math.max(4, s.length - visibleChars))}${s.slice(-visibleChars)}`;
}

export function resolveOtpHmacSecret(env = process.env, dbPath = null) {
  const explicit = String(env.OTP_HASH_SECRET || env.ENCRYPTION_SECRET || '').trim();
  if (explicit) return explicit;
  if (env.VERCEL || dbPath === '/tmp/kavron.db') {
    const seed = `${env.GMAIL_APP_PASSWORD || ''}:${env.RESEND_API_KEY || ''}:${env.ADMIN_EMAIL || 'karthikhruth@gmail.com'}:karvan_otp_serverless_v2`;
    return crypto.createHash('sha256').update(seed).digest('hex');
  }
  return getOrCreateAppSecret('otp_hmac_secret', dbPath);
}

export function signTokenPayload(secret, payloadObj) {
  const b64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(`tok:${b64}`).digest('base64url');
  return `${b64}.${sig}`;
}

export function verifySignedTokenPayload(secret, token) {
  const raw = String(token || '').trim();
  if (!raw || !raw.includes('.')) return null;
  const [b64, sig] = raw.split('.');
  if (!b64 || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', secret).update(`tok:${b64}`).digest('base64url');
  const bufA = Buffer.from(sig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return null;
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}
