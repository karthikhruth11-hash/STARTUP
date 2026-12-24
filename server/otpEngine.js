import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {
  createSessionForUser,
  getAuthorizedAdminEmail,
  getDb,
  isAuthorizedAdminEmail,
  logAudit,
  resolveEffectiveRole,
  serializeUser
} from './db.js';
import { resolveOtpHmacSecret, signTokenPayload, verifySignedTokenPayload } from './cryptoUtils.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';

export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes strict validity
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds cooldown
export const MAX_VERIFY_ATTEMPTS = 5;
export const VERIFICATION_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes to finish registration after OTP verify

const RATE_WINDOW_MS = 15 * 60 * 1000; // 15-minute sliding window
const MAX_SENDS_PER_EMAIL = 5;
const MAX_SENDS_PER_IP = 15;
const MAX_VERIFIES_PER_IP = 25;

const ALLOWED_PURPOSES = new Set(['login', 'register', 'verify_email', 'admin_verification', 'password_reset']);

export function normalizeEmail(rawEmail) {
  const cleaned = String(rawEmail || '').trim().toLowerCase();
  if (!cleaned || cleaned.length > 254 || /[\r\n]/.test(cleaned)) {
    return '';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
    return '';
  }
  return cleaned;
}

export function normalizePurpose(rawPurpose) {
  const lower = String(rawPurpose || 'login').trim().toLowerCase();
  if (ALLOWED_PURPOSES.has(lower)) return lower;
  if (lower.includes('reset') || lower.includes('forgot') || lower.includes('password')) return 'password_reset';
  if (lower.includes('register') || lower.includes('registration') || lower.includes('staff')) return 'register';
  if (lower.includes('admin')) return 'admin_verification';
  if (lower.includes('verify')) return 'verify_email';
  return 'login';
}

export function extractClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return String(req.socket?.remoteAddress || req.connection?.remoteAddress || '127.0.0.1').slice(0, 64);
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function computeOtpHmac(secret, challengeId, email, salt, otp) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${challengeId}:${email}:${salt}:${otp}`)
    .digest('hex');
}

function checkAndIncrementRateLimit(db, rateKey, maxAllowed, windowMs = RATE_WINDOW_MS) {
  const now = Date.now();
  const existing = db.prepare('SELECT window_start, count FROM otp_rate_limits WHERE rate_key = ?').get(rateKey);

  if (!existing || now - Number(existing.window_start) >= windowMs) {
    db.prepare(`
      INSERT INTO otp_rate_limits (rate_key, window_start, count)
      VALUES (?, ?, 1)
      ON CONFLICT(rate_key) DO UPDATE SET window_start = excluded.window_start, count = 1
    `).run(rateKey, now);
    return { allowed: true, remaining: maxAllowed - 1, retryAfterSeconds: 0 };
  }

  const currentCount = Number(existing.count);
  if (currentCount >= maxAllowed) {
    const retryAfterSeconds = Math.max(1, Math.ceil((Number(existing.window_start) + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  db.prepare('UPDATE otp_rate_limits SET count = count + 1 WHERE rate_key = ?').run(rateKey);
  return { allowed: true, remaining: maxAllowed - currentCount - 1, retryAfterSeconds: 0 };
}

function findUserAccountByEmail(db, cleanEmail, env = process.env) {
  const configuredAdmin = getAuthorizedAdminEmail(env);
  if (configuredAdmin && cleanEmail === configuredAdmin) {
    return {
      id: 'usr_admin_karthik',
      name: `${BUSINESS_CONFIG.founderName} (Administrator)`,
      email: configuredAdmin,
      phone: BUSINESS_CONFIG.phone,
      company: BUSINESS_CONFIG.companyName,
      role: 'ADMIN',
      staffWorker: false,
      status: 'Active',
      isVerified: true,
      phoneVerified: true
    };
  }
  const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (!row) return null;
  return serializeUser(row, env, db);
}

export function buildOtpEmailHtml({ recipientEmail, userName, otp, purpose }) {
  const safeName = escapeHtml(userName || 'Client');
  const safeEmail = escapeHtml(recipientEmail);
  const safeOtp = escapeHtml(otp);
  const purposeLabel =
    purpose === 'register'
      ? 'Account Registration Verification'
      : purpose === 'password_reset'
        ? 'Password Reset Verification'
        : purpose === 'admin_verification'
          ? 'Administrator Security Verification'
          : purpose === 'verify_email'
            ? 'Email Ownership Verification'
            : 'Secure Sign-In Verification';

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>KAVRON Verification Code</title>
    </head>
    <body style="margin:0; padding:0; background-color:#0B1220; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#F5F7FB;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0B1220; padding:32px 16px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px; background-color:#111827; border:1px solid #1E293B; border-radius:16px; overflow:hidden; box-shadow:0 20px 50px rgba(0,0,0,0.45);">
              <tr>
                <td style="background:linear-gradient(135deg, #0B1220 0%, #1D4ED8 100%); padding:26px 32px; border-bottom:1px solid rgba(34,211,238,0.25);">
                  <div style="font-size:20px; font-weight:800; letter-spacing:2px; color:#FFFFFF;">
                    ${escapeHtml(BUSINESS_CONFIG.companyName)} <span style="color:#22D3EE; font-weight:600; font-size:12px; letter-spacing:1.5px;">| BEYOND LIMITS</span>
                  </div>
                  <div style="margin-top:6px; font-size:13px; color:#CBD5E1;">
                    ${escapeHtml(purposeLabel)}
                  </div>
                </td>
              </tr>
              <tr>
                <td style="padding:32px;">
                  <p style="margin:0 0 14px 0; font-size:15px; color:#F5F7FB;">
                    Hello <strong>${safeName}</strong>,
                  </p>
                  <p style="margin:0 0 22px 0; font-size:14px; line-height:1.6; color:#94A3B8;">
                    Use the one-time verification code below to verify <strong style="color:#E2E8F0;">${safeEmail}</strong> on ${escapeHtml(BUSINESS_CONFIG.companyName)}.
                  </p>

                  <div style="background-color:#0B1220; border:1px solid #2563EB; border-radius:12px; padding:22px 16px; text-align:center; margin:0 0 22px 0;">
                    <div style="font-size:11px; text-transform:uppercase; letter-spacing:1.8px; color:#94A3B8; margin-bottom:8px;">
                      6-Digit One-Time Verification Code
                    </div>
                    <div style="font-size:34px; font-weight:800; letter-spacing:10px; color:#22D3EE; font-family:'Courier New', Courier, monospace;">
                      ${safeOtp}
                    </div>
                    <div style="margin-top:10px; font-size:12px; color:#FBBF24; font-weight:600;">
                      Expires in 5 minutes &bull; Single-use only
                    </div>
                  </div>

                  <div style="background-color:rgba(239, 68, 68, 0.08); border-left:3px solid #EF4444; border-radius:6px; padding:12px 14px; margin-bottom:22px;">
                    <div style="font-size:12px; font-weight:700; color:#FCA5A5; margin-bottom:4px;">
                      Security Warning
                    </div>
                    <div style="font-size:12px; line-height:1.55; color:#CBD5E1;">
                      Never share this verification code with anyone, including ${escapeHtml(BUSINESS_CONFIG.companyName)} staff. Entering more than 5 incorrect attempts will invalidate this code. If you did not request this email, you can safely ignore it.
                    </div>
                  </div>

                  <p style="margin:0; font-size:12px; color:#64748B;">
                    Issued automatically for ${escapeHtml(BUSINESS_CONFIG.companyName)} Authentication Gateway.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const text = `${BUSINESS_CONFIG.companyName} - ${purposeLabel}\n\nYour 6-digit verification code is: ${otp}\n\nThis code expires in 5 minutes and is valid for single use only.\nSecurity warning: Never share this code with anyone, including KAVRON staff.`;

  return { html, text, subject: `${BUSINESS_CONFIG.companyName} Verification Code` };
}

export async function deliverRawEmail({ recipientEmail, subject, html, text, env = process.env, mailTransport = null, otp = undefined }) {
  // Custom test transport strictly injected via server-side automated test harness
  if (typeof mailTransport === 'function') {
    try {
      const res = await mailTransport({ to: recipientEmail, subject, html, text, ...(otp ? { otp } : {}) });
      return { ok: true, provider: res?.provider || 'custom-transport' };
    } catch (err) {
      return { ok: false, error: `Email delivery failed: ${err?.message || 'transport error'}` };
    }
  }

  const smtpHost = String(env.SMTP_HOST || '').trim();
  const smtpPort = Number(env.SMTP_PORT || 587);
  const smtpUser = String(env.SMTP_USER || '').trim();
  const smtpPass = String(env.SMTP_PASS || '').trim();

  const gmailSender = String(env.OTP_SENDER_EMAIL || env.VITE_OTP_SENDER_EMAIL || BUSINESS_CONFIG.adminEmail).trim();
  const gmailPass = String(env.GMAIL_APP_PASSWORD || env.VITE_GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
  const resendKey = String(env.RESEND_API_KEY || env.VITE_RESEND_API_KEY || '').trim();
  const resendFrom = String(env.RESEND_FROM_EMAIL || `${BUSINESS_CONFIG.companyName} Security <onboarding@resend.dev>`).trim();

  const errors = [];

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass }
      });
      await transporter.sendMail({
        from: `${BUSINESS_CONFIG.companyName} <${smtpUser}>`,
        to: recipientEmail,
        subject,
        html,
        text
      });
      return { ok: true, provider: 'smtp' };
    } catch (err) {
      errors.push(`SMTP delivery failed: ${err?.message || 'error'}`);
    }
  }

  if (gmailSender && gmailPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailSender, pass: gmailPass }
      });
      await transporter.sendMail({
        from: `${BUSINESS_CONFIG.companyName} <${gmailSender}>`,
        to: recipientEmail,
        subject,
        html,
        text
      });
      return { ok: true, provider: 'gmail_smtp' };
    } catch (err) {
      errors.push(`Gmail SMTP delivery failed: ${err?.message || 'error'}`);
    }
  }

  if (resendKey && !resendKey.includes('placeholder') && !resendKey.includes('your_')) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [recipientEmail],
          subject,
          html,
          text
        })
      });
      if (resp.ok) {
        return { ok: true, provider: 'resend' };
      }
      const errData = await resp.json().catch(() => ({}));
      errors.push(`Resend rejected request (${resp.status}): ${errData.message || 'delivery blocked'}`);
    } catch (err) {
      errors.push(`Resend network failure: ${err?.message || 'error'}`);
    }
  }

  if (errors.length === 0) {
    return {
      ok: false,
      error: 'Email delivery provider is not configured on the server. Configure Gmail SMTP (GMAIL_APP_PASSWORD) or RESEND_API_KEY.'
    };
  }

  return {
    ok: false,
    error: errors[errors.length - 1]
  };
}

export async function sendLifecycleEmail({ to, title, message, recipientName = 'Partner', env = process.env, mailTransport = null }) {
  const cleanEmail = normalizeEmail(to);
  if (!cleanEmail) return { ok: false, error: 'Invalid recipient email' };

  const safeTitle = escapeHtml(title);
  const safeMsg = escapeHtml(message).replace(/\n/g, '<br/>');
  const safeName = escapeHtml(recipientName);
  const subject = `[${BUSINESS_CONFIG.companyName}] ${title}`;
  const html = `
    <div style="margin:0;padding:24px;background:#0B1220;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F5F7FB;">
      <div style="max-width:560px;margin:0 auto;background:#111827;border:1px solid #1E293B;border-radius:14px;overflow:hidden;">
        <div style="background:linear-gradient(135deg,#0B1220 0%,#2563EB 100%);padding:22px 28px;border-bottom:1px solid rgba(34,211,238,0.25);">
          <div style="font-size:18px;font-weight:800;letter-spacing:1.5px;color:#fff;">
            ${escapeHtml(BUSINESS_CONFIG.companyName)} <span style="color:#22D3EE;font-size:11px;">| PROJECT PORTAL</span>
          </div>
          <div style="margin-top:6px;font-size:14px;font-weight:700;color:#E2E8F0;">${safeTitle}</div>
        </div>
        <div style="padding:26px 28px;font-size:14px;line-height:1.65;color:#CBD5E1;">
          <p style="margin:0 0 12px 0;color:#F5F7FB;">Hello <strong>${safeName}</strong>,</p>
          <p style="margin:0 0 18px 0;">${safeMsg}</p>
          <p style="margin:0;font-size:12px;color:#64748B;">Sign in to your ${escapeHtml(BUSINESS_CONFIG.companyName)} portal via Gmail OTP to view full details.</p>
        </div>
      </div>
    </div>
  `;
  const text = `${BUSINESS_CONFIG.companyName} - ${title}\n\nHello ${recipientName},\n\n${message}`;
  return deliverRawEmail({ recipientEmail: cleanEmail, subject, html, text, env, mailTransport });
}

async function deliverOtpEmail({ recipientEmail, userName, otp, purpose, env = process.env, mailTransport = null }) {
  const { html, text, subject } = buildOtpEmailHtml({ recipientEmail, userName, otp, purpose });
  return deliverRawEmail({ recipientEmail, subject, html, text, env, mailTransport, otp });
}

export async function requestEmailOtpChallenge({
  email,
  purpose = 'login',
  userName = 'Client',
  ipAddress = '127.0.0.1',
  env = process.env,
  dbPath = null,
  mailTransport = null
}) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }

  const canonicalPurpose = normalizePurpose(purpose);
  const db = getDb(dbPath);
  const now = Date.now();

  // Check IP rate limit + email rate limit
  const ipLimit = checkAndIncrementRateLimit(db, `send:ip:${ipAddress}`, MAX_SENDS_PER_IP);
  if (!ipLimit.allowed) {
    logAudit(db, cleanEmail, 'OTP_RATE_LIMITED_IP', `Blocked OTP send from IP (${canonicalPurpose})`);
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: ipLimit.retryAfterSeconds,
      error: `Too many verification requests. Please wait ${ipLimit.retryAfterSeconds} seconds and try again.`
    };
  }

  // Enforce 60-second resend cooldown per (email, purpose) before consuming send quota
  const latest = db.prepare(`
    SELECT id, last_sent_at
    FROM otp_challenges
    WHERE LOWER(email) = ? AND purpose = ?
    ORDER BY last_sent_at DESC
    LIMIT 1
  `).get(cleanEmail, canonicalPurpose);

  if (latest && now - Number(latest.last_sent_at) < RESEND_COOLDOWN_MS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - (now - Number(latest.last_sent_at))) / 1000));
    return {
      ok: false,
      status: 429,
      retryAfterSeconds,
      error: `Please wait ${retryAfterSeconds}s before requesting a new verification code.`
    };
  }

  const cooldownKey = `cooldown:${canonicalPurpose}:${cleanEmail}`;
  const cooldownRow = db.prepare('SELECT window_start FROM otp_rate_limits WHERE rate_key = ?').get(cooldownKey);
  if (cooldownRow && now - Number(cooldownRow.window_start) < RESEND_COOLDOWN_MS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - (now - Number(cooldownRow.window_start))) / 1000));
    return {
      ok: false,
      status: 429,
      retryAfterSeconds,
      error: `Please wait ${retryAfterSeconds}s before requesting a new verification code.`
    };
  }

  // Check per-email rate limit
  const emailLimit = checkAndIncrementRateLimit(db, `send:email:${cleanEmail}`, MAX_SENDS_PER_EMAIL);
  if (!emailLimit.allowed) {
    logAudit(db, cleanEmail, 'OTP_RATE_LIMITED_EMAIL', `Blocked excessive OTP requests (${canonicalPurpose})`);
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: emailLimit.retryAfterSeconds,
      error: `Too many OTP requests for this email. Please try again in ${emailLimit.retryAfterSeconds} seconds.`
    };
  }

  db.prepare(`
    INSERT INTO otp_rate_limits (rate_key, window_start, count)
    VALUES (?, ?, 1)
    ON CONFLICT(rate_key) DO UPDATE SET window_start = excluded.window_start, count = 1
  `).run(cooldownKey, now);

  // Account eligibility check without leaking email existence on login or password_reset
  const existingUser = findUserAccountByEmail(db, cleanEmail, env);
  if (canonicalPurpose === 'login' || canonicalPurpose === 'password_reset') {
    const isEligible = canonicalPurpose === 'password_reset'
      ? Boolean(existingUser)
      : (
          Boolean(existingUser) &&
          Boolean(existingUser.isVerified) &&
          (!existingUser.staffWorker || existingUser.status === 'Active')
        );

    if (!isEligible) {
      logAudit(db, cleanEmail, 'OTP_REQUEST_GENERIC', `Processed ${canonicalPurpose} OTP request for ineligible/unregistered email`);
      return {
        ok: true,
        status: 200,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        cooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
        message: `If an eligible account matches ${cleanEmail}, a 6-digit verification code has been requested. Check your inbox (expires in 5 minutes).`
      };
    }
  }

  const secret = resolveOtpHmacSecret(env, dbPath);
  const challengeId = `otp_${crypto.randomUUID()}`;
  const salt = crypto.randomBytes(16).toString('hex');
  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = computeOtpHmac(secret, challengeId, cleanEmail, salt, otp);
  const expiresAt = now + OTP_TTL_MS;
  const createdAt = new Date(now).toISOString();
  const displayName = existingUser?.name || String(userName || 'Client').trim() || 'Client';

  // Invalidate prior pending challenges & insert new challenge atomically
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE otp_challenges
      SET status = 'invalidated'
      WHERE LOWER(email) = ? AND purpose = ? AND status = 'pending'
    `).run(cleanEmail, canonicalPurpose);

    db.prepare(`
      INSERT INTO otp_challenges (
        id, email, purpose, user_name, otp_hash, salt, expires_at, attempts, max_attempts,
        last_sent_at, status, delivery_provider, delivery_status, ip_address, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'pending', NULL, 'sending', ?, ?)
    `).run(
      challengeId,
      cleanEmail,
      canonicalPurpose,
      displayName,
      otpHash,
      salt,
      expiresAt,
      MAX_VERIFY_ATTEMPTS,
      now,
      ipAddress,
      createdAt
    );
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  // Deliver OTP strictly via configured backend email transport (never expose or log OTP!)
  const delivery = await deliverOtpEmail({
    recipientEmail: cleanEmail,
    userName: displayName,
    otp,
    purpose: canonicalPurpose,
    env,
    mailTransport
  });

  if (!delivery.ok) {
    // Do NOT leave an undelivered OTP active
    db.prepare(`UPDATE otp_challenges SET status = 'delivery_failed', delivery_status = 'failed' WHERE id = ?`).run(challengeId);
    logAudit(db, cleanEmail, 'OTP_DELIVERY_FAILED', `Email delivery failed for ${canonicalPurpose}`);
    return {
      ok: false,
      status: 502,
      error: delivery.error || 'Could not deliver verification email. Please verify provider settings.'
    };
  }

  db.prepare(`UPDATE otp_challenges SET delivery_provider = ?, delivery_status = 'sent' WHERE id = ?`).run(delivery.provider, challengeId);
  logAudit(db, cleanEmail, 'OTP_SENT', `Dispatched 6-digit OTP (${canonicalPurpose}) via ${delivery.provider}`);

  const challengeToken = signTokenPayload(secret, {
    v: 1,
    id: challengeId,
    email: cleanEmail,
    purpose: canonicalPurpose,
    userName: displayName,
    salt,
    expiresAt,
    sig: otpHash
  });

  return {
    ok: true,
    status: 200,
    challengeId,
    challengeToken,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    cooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
    message:
      canonicalPurpose === 'login'
        ? `If an eligible account matches ${cleanEmail}, a 6-digit verification code has been requested. Check your inbox (expires in 5 minutes).`
        : `Verification code sent to ${cleanEmail}. Check your inbox (expires in 5 minutes).`
  };
}

export function verifyEmailOtpChallenge({
  email,
  otp,
  purpose = 'login',
  challengeToken = '',
  ipAddress = '127.0.0.1',
  priorToken = '',
  env = process.env,
  dbPath = null
}) {
  const cleanEmail = normalizeEmail(email);
  const cleanOtp = String(otp || '').replace(/\s+/g, '');
  const canonicalPurpose = normalizePurpose(purpose);
  const db = getDb(dbPath);

  if (!cleanEmail || !/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, status: 400, error: 'Please enter a valid email address and 6-digit numeric code.' };
  }

  const verifyLimit = checkAndIncrementRateLimit(db, `verify:ip:${ipAddress}`, MAX_VERIFIES_PER_IP);
  if (!verifyLimit.allowed) {
    logAudit(db, cleanEmail, 'OTP_VERIFY_RATE_LIMITED', `Rate limit exceeded from IP (${canonicalPurpose})`);
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: verifyLimit.retryAfterSeconds,
      error: `Too many verification attempts. Please wait ${verifyLimit.retryAfterSeconds} seconds.`
    };
  }

  const now = Date.now();
  const secret = resolveOtpHmacSecret(env, dbPath);

  db.exec('BEGIN IMMEDIATE');
  try {
    let challenge = db.prepare(`
      SELECT *
      FROM otp_challenges
      WHERE LOWER(email) = ? AND purpose = ? AND status = 'pending'
      ORDER BY last_sent_at DESC
      LIMIT 1
    `).get(cleanEmail, canonicalPurpose);

    // Serverless cross-container fallback: hydrate & verify from signed HMAC challengeToken if local SQLite row is absent
    let challengeStateHint = '';
    if (!challenge && challengeToken) {
      const signed = verifySignedTokenPayload(secret, challengeToken);
      if (signed && signed.email === cleanEmail && signed.purpose === canonicalPurpose && signed.id && signed.salt && signed.sig) {
        const existingSameId = db.prepare(`SELECT * FROM otp_challenges WHERE id = ?`).get(signed.id);
        if (!existingSameId) {
          if (now > Number(signed.expiresAt)) {
            db.exec('COMMIT');
            return { ok: false, status: 401, expired: true, error: 'Verification code has expired. Please request a new code.' };
          }
          db.prepare(`
            INSERT INTO otp_challenges (
              id, email, purpose, user_name, otp_hash, salt, expires_at, attempts, max_attempts,
              last_sent_at, status, delivery_provider, delivery_status, ip_address, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'pending', 'signed_token', 'sent', ?, ?)
          `).run(
            signed.id,
            cleanEmail,
            canonicalPurpose,
            String(signed.userName || 'Client'),
            signed.sig,
            signed.salt,
            Number(signed.expiresAt),
            MAX_VERIFY_ATTEMPTS,
            now,
            ipAddress,
            new Date(now).toISOString()
          );
          challenge = db.prepare(`SELECT * FROM otp_challenges WHERE id = ? AND status = 'pending'`).get(signed.id);
        } else if (existingSameId.status === 'pending') {
          challenge = existingSameId;
        } else {
          challengeStateHint = String(existingSameId.status || '');
        }
      }
    }

    if (!challenge) {
      db.exec('COMMIT');
      if (challengeStateHint === 'consumed' || challengeStateHint === 'used') {
        return { ok: false, status: 401, error: 'Verification code has already been used. Please click Send 6-Digit OTP for a fresh code.' };
      }
      if (challengeStateHint === 'blocked') {
        return { ok: false, status: 429, blocked: true, error: 'Too many incorrect verification attempts. Please request a new code.' };
      }
      if (canonicalPurpose === 'register') {
        return {
          ok: false,
          status: 401,
          expired: true,
          error: 'Verification session not found or expired for this code. Please click "Send 6-Digit OTP" now and enter the new 6-digit code sent to your email.'
        };
      }
      return { ok: false, status: 401, error: 'Invalid or expired verification code.' };
    }

    if (now > Number(challenge.expires_at)) {
      db.prepare(`UPDATE otp_challenges SET status = 'expired' WHERE id = ? AND status = 'pending'`).run(challenge.id);
      logAudit(db, cleanEmail, 'OTP_EXPIRED', `OTP challenge expired (${canonicalPurpose})`);
      db.exec('COMMIT');
      return { ok: false, status: 401, expired: true, error: 'Verification code has expired. Please request a new code.' };
    }

    if (Number(challenge.attempts) >= Number(challenge.max_attempts)) {
      db.prepare(`UPDATE otp_challenges SET status = 'blocked' WHERE id = ? AND status = 'pending'`).run(challenge.id);
      db.exec('COMMIT');
      return { ok: false, status: 429, blocked: true, error: 'Maximum verification attempts reached. Please request a new code.' };
    }

    const expectedHash = computeOtpHmac(secret, challenge.id, cleanEmail, challenge.salt, cleanOtp);
    const hashBufA = Buffer.from(expectedHash, 'hex');
    const hashBufB = Buffer.from(String(challenge.otp_hash || ''), 'hex');
    const isMatch = hashBufA.length === hashBufB.length && crypto.timingSafeEqual(hashBufA, hashBufB);

    if (!isMatch) {
      const nextAttempts = Number(challenge.attempts) + 1;
      const maxAttempts = Number(challenge.max_attempts);
      const isNowBlocked = nextAttempts >= maxAttempts;

      db.prepare(`
        UPDATE otp_challenges
        SET attempts = ?, status = ?
        WHERE id = ? AND status = 'pending'
      `).run(nextAttempts, isNowBlocked ? 'blocked' : 'pending', challenge.id);

      logAudit(db, cleanEmail, 'OTP_FAILED_ATTEMPT', `Incorrect OTP attempt ${nextAttempts}/${maxAttempts} (${canonicalPurpose})`);
      db.exec('COMMIT');

      const remaining = Math.max(0, maxAttempts - nextAttempts);
      return {
        ok: false,
        status: isNowBlocked ? 429 : 401,
        blocked: isNowBlocked,
        remainingAttempts: remaining,
        error: isNowBlocked
          ? 'Too many incorrect verification attempts. Please request a new code.'
          : `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
      };
    }

    // Atomic single-use OTP consumption (signed verificationToken works across serverless containers!)
    const needsVerificationToken = canonicalPurpose === 'register' || canonicalPurpose === 'password_reset';
    const verificationExpiresAt = needsVerificationToken ? now + VERIFICATION_TOKEN_TTL_MS : null;
    const verificationToken = needsVerificationToken
      ? signTokenPayload(secret, {
          v: 1,
          id: challenge.id,
          email: cleanEmail,
          purpose: canonicalPurpose,
          expiresAt: verificationExpiresAt,
          nonce: crypto.randomBytes(12).toString('hex')
        })
      : null;
    const consumedAt = new Date(now).toISOString();

    const updateRes = db.prepare(`
      UPDATE otp_challenges
      SET status = 'consumed',
          consumed_at = ?,
          verification_token = ?,
          verification_expires_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(consumedAt, verificationToken, verificationExpiresAt, challenge.id);

    if (updateRes.changes !== 1) {
      db.exec('ROLLBACK');
      return { ok: false, status: 401, error: 'Verification code has already been used.' };
    }

    // Handle purpose outcomes inside the atomic flow
    if (canonicalPurpose === 'register' || canonicalPurpose === 'password_reset') {
      logAudit(
        db,
        cleanEmail,
        canonicalPurpose === 'password_reset' ? 'OTP_VERIFIED_PASSWORD_RESET' : 'OTP_VERIFIED_REGISTER',
        canonicalPurpose === 'password_reset'
          ? 'Email verified via 6-digit OTP for password reset'
          : 'Email verified via 6-digit OTP for registration'
      );
      db.exec('COMMIT');
      return {
        ok: true,
        status: 200,
        verified: true,
        purpose: canonicalPurpose,
        verificationToken,
        message: canonicalPurpose === 'password_reset'
          ? 'Reset code verified. Enter your new password.'
          : 'Email verified successfully.'
      };
    }

    if (canonicalPurpose === 'verify_email') {
      db.prepare(`UPDATE users SET is_verified = 1 WHERE LOWER(email) = ?`).run(cleanEmail);
      logAudit(db, cleanEmail, 'EMAIL_VERIFIED', 'Marked account email as verified via OTP');
      db.exec('COMMIT');
      return {
        ok: true,
        status: 200,
        verified: true,
        purpose: canonicalPurpose,
        message: 'Email verified successfully.'
      };
    }

    // Login or admin_verification -> verify eligible existing user, assign role strictly on server, regenerate session
    const user = findUserAccountByEmail(db, cleanEmail, env);
    if (!user || !user.isVerified || (user.staffWorker && user.status !== 'Active')) {
      logAudit(db, cleanEmail, 'OTP_LOGIN_REJECTED', 'Rejected OTP login for unverified or ineligible account');
      db.exec('COMMIT');
      return { ok: false, status: 403, error: 'Account is not verified or eligible to sign in.' };
    }

    const assignedRole = resolveEffectiveRole(cleanEmail, env, db);
    const effectiveUser = { ...user, role: assignedRole };

    if (!isAuthorizedAdminEmail(cleanEmail, env)) {
      db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(consumedAt, consumedAt, user.id);
      effectiveUser.lastLoginAt = consumedAt;
      effectiveUser.updatedAt = consumedAt;
    }

    const sessionToken = createSessionForUser(db, effectiveUser, priorToken, env, dbPath);
    logAudit(db, effectiveUser.email, assignedRole === 'ADMIN' ? 'ADMIN_OTP_LOGIN' : 'OTP_LOGIN_SUCCESS', `Verified OTP login (${assignedRole})`);
    db.exec('COMMIT');

    return {
      ok: true,
      status: 200,
      verified: true,
      purpose: canonicalPurpose,
      user: effectiveUser,
      token: sessionToken,
      redirectTo: assignedRole === 'ADMIN' ? '/admin' : assignedRole === 'EMPLOYEE' ? '/employee' : '/dashboard',
      message: 'Verification successful. Signed in.'
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }
}
