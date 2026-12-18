import { apiRequest } from './apiClient.js';
import { BUSINESS_CONFIG } from '../config/businessConfig.js';

/**
 * Clean up any legacy plaintext OTP keys if present in browser storage.
 */
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('kavron_active_otps');
    localStorage.removeItem('kavron_otp_dispatch_history');
    localStorage.removeItem('kavron_gateway_config');
  }
} catch {
  // Ignore storage restrictions
}

/**
 * Validate phone number structure for contact & SIM call metadata.
 */
export function validatePhoneNumber(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { isValid: false, error: 'Phone number cannot be empty.' };
  }

  let cleaned = rawPhone.replace(/[^\d+]/g, '');

  if (/^\d{10}$/.test(cleaned)) {
    cleaned = '+91' + cleaned;
  } else if (/^91\d{10}$/.test(cleaned)) {
    cleaned = '+' + cleaned;
  } else if (/^0\d{10}$/.test(cleaned)) {
    cleaned = '+91' + cleaned.slice(1);
  }

  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    return {
      isValid: false,
      error: 'Please enter a valid 10-digit mobile number or international number with country code (e.g. +91 9177164536).'
    };
  }

  return {
    isValid: true,
    sanitizedPhone: cleaned,
    displayPhone: cleaned.startsWith('+91') && digitsOnly.length === 12
      ? `+91 ${digitsOnly.slice(2, 7)} ${digitsOnly.slice(7)}`
      : cleaned
  };
}

/**
 * Validate standard email address structure.
 */
export function validateEmail(rawEmail) {
  if (!rawEmail || typeof rawEmail !== 'string') {
    return { isValid: false, error: 'Email address is required.' };
  }

  const cleaned = rawEmail.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (!emailRegex.test(cleaned)) {
    return { isValid: false, error: 'Please enter a valid Gmail or email address (e.g. name@gmail.com).' };
  }

  return { isValid: true, sanitizedEmail: cleaned };
}

const challengeTokenMem = new Map();
const verifiedRegTokenMem = new Map();

function saveChallengeToken(purpose, email, token) {
  if (!token) return;
  const k = `${purpose}:${email}`;
  const record = { token, expiresAt: Date.now() + 5 * 60 * 1000 };
  challengeTokenMem.set(k, token);
  const serialized = JSON.stringify(record);
  try { sessionStorage.setItem(`kavron_chal_${k}`, serialized); } catch { /* ignore */ }
  try { localStorage.setItem(`kavron_chal_${k}`, serialized); } catch { /* ignore */ }
}

function loadChallengeToken(purpose, email) {
  const k = `${purpose}:${email}`;
  if (challengeTokenMem.has(k)) return challengeTokenMem.get(k);
  for (const store of [
    () => (typeof sessionStorage !== 'undefined' ? sessionStorage : null),
    () => (typeof localStorage !== 'undefined' ? localStorage : null)
  ]) {
    try {
      const s = store();
      if (!s) continue;
      const raw = s.getItem(`kavron_chal_${k}`);
      if (!raw) continue;
      if (!raw.startsWith('{')) return raw;
      const parsed = JSON.parse(raw);
      if (parsed?.token && (!parsed.expiresAt || Number(parsed.expiresAt) > Date.now())) {
        return parsed.token;
      }
      s.removeItem(`kavron_chal_${k}`);
    } catch { /* ignore */ }
  }
  return '';
}

export function getCachedRegistrationToken(email, otpCode) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = String(otpCode || '').replace(/\s+/g, '');
  if (!cleanEmail || !cleanOtp) return '';
  const hit = verifiedRegTokenMem.get(cleanEmail);
  if (hit && hit.otp === cleanOtp && hit.expiresAt > Date.now()) return hit.verificationToken;
  for (const store of [
    () => (typeof sessionStorage !== 'undefined' ? sessionStorage : null),
    () => (typeof localStorage !== 'undefined' ? localStorage : null)
  ]) {
    try {
      const s = store();
      const raw = s?.getItem(`kavron_regtok_${cleanEmail}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.otp === cleanOtp && parsed.expiresAt > Date.now()) return parsed.verificationToken;
      }
    } catch { /* ignore */ }
  }
  return '';
}

export function clearCachedRegistrationToken(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  verifiedRegTokenMem.delete(cleanEmail);
  try { sessionStorage.removeItem(`kavron_regtok_${cleanEmail}`); } catch { /* ignore */ }
  try { localStorage.removeItem(`kavron_regtok_${cleanEmail}`); } catch { /* ignore */ }
}

/**
 * Request a genuine backend-generated 6-digit email OTP.
 * Never generates, receives, logs, or stores any OTP on the frontend.
 */
export async function sendOtpDispatch({
  email = '',
  purpose = 'login',
  userName = 'Client'
}) {
  const emailCheck = validateEmail(email);
  if (!emailCheck.isValid) {
    return { success: false, error: emailCheck.error };
  }

  clearCachedRegistrationToken(emailCheck.sanitizedEmail);

  try {
    const res = await apiRequest('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: emailCheck.sanitizedEmail,
        purpose,
        userName: String(userName || 'Client').trim()
      })
    });

    if (res.challengeToken) {
      saveChallengeToken(purpose, emailCheck.sanitizedEmail, res.challengeToken);
    }

    return {
      success: true,
      challengeId: res.challengeId,
      challengeToken: res.challengeToken || '',
      expiresInSeconds: res.expiresInSeconds || 300,
      cooldownSeconds: res.cooldownSeconds || 60,
      message: res.message || `Verification code requested for ${emailCheck.sanitizedEmail}. Check your inbox (expires in 5 minutes).`
    };
  } catch (err) {
    return {
      success: false,
      status: err.status || 400,
      retryAfterSeconds: err.data?.retryAfterSeconds,
      error: err.message || 'Unable to dispatch verification code.'
    };
  }
}

export const sendOtpSms = sendOtpDispatch;

export function isPhoneDuplicate() {
  return false;
}

/**
 * Verify a 6-digit email OTP strictly on the backend.
 */
export async function verifyOtpCode({ email, identifier, code, purpose = 'login', challengeToken = '' }) {
  const targetEmail = (email || identifier || '').trim().toLowerCase();
  const emailCheck = validateEmail(targetEmail);
  if (!emailCheck.isValid) {
    return { success: false, error: emailCheck.error };
  }

  const cleanCode = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return { success: false, error: 'Please enter a valid 6-digit numeric verification code.' };
  }

  const resolvedChallengeToken = challengeToken || loadChallengeToken(purpose, emailCheck.sanitizedEmail);

  try {
    const res = await apiRequest('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: emailCheck.sanitizedEmail,
        otp: cleanCode,
        purpose,
        ...(resolvedChallengeToken ? { challengeToken: resolvedChallengeToken } : {})
      })
    });

    if (purpose === 'register' && res.verificationToken) {
      const cacheEntry = {
        otp: cleanCode,
        verificationToken: res.verificationToken,
        expiresAt: Date.now() + 14 * 60 * 1000
      };
      verifiedRegTokenMem.set(emailCheck.sanitizedEmail, cacheEntry);
      const serializedCache = JSON.stringify(cacheEntry);
      try { sessionStorage.setItem(`kavron_regtok_${emailCheck.sanitizedEmail}`, serializedCache); } catch { /* ignore */ }
      try { localStorage.setItem(`kavron_regtok_${emailCheck.sanitizedEmail}`, serializedCache); } catch { /* ignore */ }
    }

    return {
      success: true,
      verified: true,
      purpose: res.purpose,
      user: res.user || null,
      token: res.token || null,
      verificationToken: res.verificationToken || null,
      message: res.message || 'Email verified successfully.'
    };
  } catch (err) {
    return {
      success: false,
      verified: false,
      status: err.status || 401,
      expired: Boolean(err.data?.expired),
      blocked: Boolean(err.data?.blocked),
      remainingAttempts: err.data?.remainingAttempts,
      error: err.message || 'Invalid or expired verification code.'
    };
  }
}

/**
 * Legacy synchronous stubs (plaintext browser OTP exposure disabled for security).
 */
export function getActiveOtpsList() {
  return [];
}

export function getOtpDispatchHistory() {
  return [];
}

/**
 * Fetch redacted OTP challenge audit metadata from the backend (Admin only).
 */
export async function fetchAdminOtpAudit() {
  try {
    const res = await apiRequest('/api/admin/otp-audit');
    return {
      success: true,
      active: Array.isArray(res.active) ? res.active : [],
      history: Array.isArray(res.history) ? res.history : []
    };
  } catch (err) {
    return { success: false, active: [], history: [], error: err.message };
  }
}

/**
 * Non-secret gateway indicator stubs (all credentials reside exclusively on backend .env).
 */
export function getGatewayConfig() {
  return {
    providerMode: 'Backend Environment (.env)',
    senderEmail: BUSINESS_CONFIG.adminEmail
  };
}

export function saveGatewayConfig() {
  return getGatewayConfig();
}

export async function testLiveGatewayConnection({ email } = {}) {
  const recipient = (email || BUSINESS_CONFIG.adminEmail).trim();
  const res = await sendOtpDispatch({
    email: recipient,
    purpose: 'admin_verification',
    userName: BUSINESS_CONFIG.founderName
  });
  return {
    success: Boolean(res.success),
    message: res.message,
    error: res.error
  };
}
