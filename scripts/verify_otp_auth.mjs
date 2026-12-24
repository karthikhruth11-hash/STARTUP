import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_otp_verify.db');
const TEST_ENV = { ...process.env, ADMIN_EMAIL: 'karthikhruth@gmail.com' };

function cleanupTestDb() {
  resetDbConnectionForTests();
  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${TEST_DB_PATH}${suffix}`;
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }
}

let deliveredMailQueue = [];
let shouldFailDelivery = false;

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH, {
        mailTransport: async (mail) => {
          if (shouldFailDelivery) {
            throw new Error('Simulated SMTP outage');
          }
          deliveredMailQueue.push(mail);
          return { provider: 'test-smtp-spy' };
        }
      });
      if (!handled) {
        res.statusCode = 404;
        res.end('Not Found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function httpJson(baseUrl, pathname, { method = 'GET', body = null, token = '', cookie = '' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  const resp = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const setCookie = resp.headers.get('set-cookie') || '';
  const data = await resp.json();
  return { status: resp.status, data, setCookie };
}

function extractCookiePair(setCookieHeader) {
  if (!setCookieHeader) return '';
  return setCookieHeader.split(';')[0].trim();
}

async function runTests() {
  cleanupTestDb();
  const { server, baseUrl } = await startTestServer();

  try {
    const testEmail = `security.client.${Date.now()}@gmail.com`;

    console.log('1. Test Send OTP (register) -> CSPRNG 6-digit delivered via mail transport, NEVER returned in API or stored plaintext...');
    const send1 = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: testEmail, purpose: 'register', userName: 'Kavron SecurityTester' }
    });
    assert.equal(send1.status, 200);
    assert.equal(send1.data.success, true);
    assert.equal(send1.data.expiresInSeconds, 300);
    assert.equal(send1.data.cooldownSeconds, 60);

    const sentMail1 = deliveredMailQueue.pop();
    assert.ok(sentMail1, 'OTP email must be handed to mail transport');
    assert.match(sentMail1.otp, /^\d{6}$/, 'OTP must be strictly 6 numeric digits');
    assert.ok(sentMail1.html.includes('KAVRON'), 'Email template must contain KAVRON branding');
    assert.ok(sentMail1.html.includes('5 minutes'), 'Email template must mention 5-minute expiration');
    assert.equal(JSON.stringify(send1.data).includes(sentMail1.otp), false, 'API response MUST NOT expose plaintext OTP');

    const db = getDb(TEST_DB_PATH);
    const dbRow1 = db.prepare('SELECT * FROM otp_challenges WHERE LOWER(email) = ?').get(testEmail.toLowerCase());
    assert.ok(dbRow1);
    assert.equal(JSON.stringify(dbRow1).includes(sentMail1.otp), false, 'DB row MUST NOT store plaintext OTP');
    const auditsAfterSend = db.prepare('SELECT details FROM audit_logs').all();
    assert.equal(JSON.stringify(auditsAfterSend).includes(sentMail1.otp), false, 'Audit logs MUST NOT record plaintext OTP');

    console.log('2. Test 60-second resend cooldown enforcement...');
    const sendCooldown = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: testEmail, purpose: 'register' }
    });
    assert.equal(sendCooldown.status, 429);
    assert.ok(sendCooldown.data.retryAfterSeconds > 0);

    console.log('3. Test incorrect OTP rejection & attempt counter increment...');
    const wrongOtp = sentMail1.otp === '000000' ? '111111' : '000000';
    const wrongVerify = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: wrongOtp, purpose: 'register' }
    });
    assert.equal(wrongVerify.status, 401);
    assert.equal(wrongVerify.data.remainingAttempts, 4);

    console.log('4. Test new OTP invalidates previous pending OTP...');
    // Fast-forward last_sent_at & cooldown key in SQLite by 65s for deterministic cooldown test progression
    db.prepare('UPDATE otp_challenges SET last_sent_at = last_sent_at - 65000').run();
    db.prepare('UPDATE otp_rate_limits SET window_start = window_start - 65000 WHERE rate_key LIKE ?').run('cooldown:%');

    const send2 = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: testEmail, purpose: 'register', userName: 'Kavron SecurityTester' }
    });
    assert.equal(send2.status, 200);
    const sentMail2 = deliveredMailQueue.pop();
    assert.match(sentMail2.otp, /^\d{6}$/);

    const oldOtpAttempt = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: sentMail1.otp, purpose: 'register' }
    });
    assert.equal(oldOtpAttempt.status, 401, 'Old invalidated OTP must be rejected');

    console.log('5. Test atomic single-use OTP verification under concurrent race...');
    // Ensure old invalidated attempt on sentMail2 didnt fail — check concurrent verify on sentMail2!
    // Wait: sentMail1 === sentMail2 only with 1-in-900000 chance; if different, sentMail2 is still at attempts = 1 (from oldOtpAttempt).
    const [raceA, raceB] = await Promise.all([
      httpJson(baseUrl, '/api/auth/verify-otp', {
        method: 'POST',
        body: { email: testEmail, otp: sentMail2.otp, purpose: 'register' }
      }),
      httpJson(baseUrl, '/api/auth/verify-otp', {
        method: 'POST',
        body: { email: testEmail, otp: sentMail2.otp, purpose: 'register' }
      })
    ]);
    const successes = [raceA, raceB].filter(r => r.status === 200 && r.data.verified);
    const failures = [raceA, raceB].filter(r => r.status !== 200);
    assert.equal(successes.length, 1, 'Exactly ONE concurrent verification request must consume the OTP');
    assert.equal(failures.length, 1, 'Second concurrent verification request MUST be rejected');
    const regToken = successes[0].data.verificationToken;
    assert.ok(regToken);

    console.log('6. Test reused OTP rejection after consumption...');
    const reuseRes = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: sentMail2.otp, purpose: 'register' }
    });
    assert.equal(reuseRes.status, 401);

    console.log('7. Test registration blocks unverified email & allows verified token -> sets HTTP-only cookie...');
    const unverifiedReg = await httpJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Fake Unverified User', email: 'unverified@gmail.com', phone: '+91 98490 00002', password: 'password123' }
    });
    assert.equal(unverifiedReg.status, 403);

    const verifiedReg = await httpJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Kavron SecurityTester',
        email: testEmail,
        phone: '+91 98490 12345',
        password: 'StrongPassword#2026',
        verificationToken: regToken
      }
    });
    assert.equal(verifiedReg.status, 201);
    assert.ok(verifiedReg.setCookie.includes('kavron_session='), 'Must set kavron_session cookie');
    assert.ok(verifiedReg.setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
    assert.ok(verifiedReg.setCookie.includes('SameSite=Lax'), 'Cookie must be SameSite=Lax');

    console.log('8. Test HTTP-only cookie session verification + logout invalidation...');
    const cookiePair = extractCookiePair(verifiedReg.setCookie);
    const sessionCheck = await httpJson(baseUrl, '/api/auth/session', { cookie: cookiePair });
    assert.equal(sessionCheck.status, 200);
    assert.equal(sessionCheck.data.authenticated, true);
    assert.equal(sessionCheck.data.user.email, testEmail.toLowerCase());

    const logoutRes = await httpJson(baseUrl, '/api/auth/logout', { method: 'POST', cookie: cookiePair });
    assert.equal(logoutRes.status, 200);
    assert.ok(logoutRes.setCookie.includes('Max-Age=0'), 'Logout must clear session cookie');

    const sessionAfterLogout = await httpJson(baseUrl, '/api/auth/session', { cookie: cookiePair });
    assert.equal(sessionAfterLogout.status, 401, 'Old cookie must fail after server session deletion');

    console.log('9. Test verified user OTP passwordless login + cookie issue...');
    const loginSend = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: testEmail, purpose: 'login' }
    });
    assert.equal(loginSend.status, 200);
    const loginMail = deliveredMailQueue.pop();
    assert.match(loginMail.otp, /^\d{6}$/);

    const loginVerify = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: loginMail.otp, purpose: 'login' }
    });
    assert.equal(loginVerify.status, 200);
    assert.equal(loginVerify.data.user.email, testEmail.toLowerCase());
    assert.ok(loginVerify.setCookie.includes('kavron_session='));

    console.log('10. Test expired OTP (5-minute expiration) rejection...');
    db.prepare('UPDATE otp_challenges SET last_sent_at = last_sent_at - 70000').run();
    db.prepare('UPDATE otp_rate_limits SET window_start = window_start - 70000 WHERE rate_key LIKE ?').run('cooldown:%');
    const expSend = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: testEmail, purpose: 'login' }
    });
    assert.equal(expSend.status, 200);
    const expMail = deliveredMailQueue.pop();
    db.prepare(`UPDATE otp_challenges SET expires_at = ? WHERE LOWER(email) = ? AND status = 'pending'`).run(Date.now() - 1000, testEmail.toLowerCase());

    const expVerify = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: expMail.otp, purpose: 'login' }
    });
    assert.equal(expVerify.status, 401);
    assert.equal(expVerify.data.expired, true);

    console.log('11. Test max 5 incorrect attempt lockout...');
    db.prepare('UPDATE otp_challenges SET last_sent_at = last_sent_at - 70000').run();
    db.prepare('UPDATE otp_rate_limits SET window_start = window_start - 70000 WHERE rate_key LIKE ?').run('cooldown:%');
    const lockSend = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: testEmail, purpose: 'login' }
    });
    assert.equal(lockSend.status, 200);
    const lockMail = deliveredMailQueue.pop();
    const badGuess = lockMail.otp === '999999' ? '888888' : '999999';
    for (let i = 1; i <= 4; i++) {
      const r = await httpJson(baseUrl, '/api/auth/verify-otp', {
        method: 'POST',
        body: { email: testEmail, otp: badGuess, purpose: 'login' }
      });
      assert.equal(r.status, 401);
    }
    const fifthAttempt = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: badGuess, purpose: 'login' }
    });
    assert.equal(fifthAttempt.status, 429);
    assert.equal(fifthAttempt.data.blocked, true);

    const sixthCorrectAttempt = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: lockMail.otp, purpose: 'login' }
    });
    assert.notEqual(sixthCorrectAttempt.status, 200, 'Even correct OTP must NOT work after 5 failed attempts');

    console.log('12. Test per-email rate limit (>5 sends in window)...');
    const rateEmail = `ratelimit_${Date.now()}@gmail.com`;
    for (let s = 1; s <= 5; s++) {
      db.prepare('UPDATE otp_challenges SET last_sent_at = last_sent_at - 70000 WHERE LOWER(email) = ?').run(rateEmail);
      db.prepare('UPDATE otp_rate_limits SET window_start = window_start - 70000 WHERE rate_key = ?').run(`cooldown:register:${rateEmail}`);
      const okSend = await httpJson(baseUrl, '/api/auth/send-otp', {
        method: 'POST',
        body: { email: rateEmail, purpose: 'register' }
      });
      assert.equal(okSend.status, 200, `Send #${s} within quota must succeed`);
      deliveredMailQueue.pop();
    }
    db.prepare('UPDATE otp_challenges SET last_sent_at = last_sent_at - 70000 WHERE LOWER(email) = ?').run(rateEmail);
    db.prepare('UPDATE otp_rate_limits SET window_start = window_start - 70000 WHERE rate_key = ?').run(`cooldown:register:${rateEmail}`);
    const sixthSend = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: rateEmail, purpose: 'register' }
    });
    assert.equal(sixthSend.status, 429, '6th OTP send inside 15-minute email quota must be rate-limited');

    console.log('13. Test unverified user rejection on password & OTP login + anti-enumeration...');
    db.prepare('UPDATE users SET is_verified = 0 WHERE LOWER(email) = ?').run(testEmail.toLowerCase());
    const unverifiedPassLogin = await httpJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: testEmail, password: 'StrongPassword#2026' }
    });
    assert.equal(unverifiedPassLogin.status, 403);

    const ghostEmail = `nonexistent_${Date.now()}@gmail.com`;
    const enumCheck = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: ghostEmail, purpose: 'login' }
    });
    assert.equal(enumCheck.status, 200, 'Login OTP must return generic 200 to avoid email enumeration');
    assert.equal(deliveredMailQueue.length, 0, 'Unregistered/ineligible email must NOT receive an OTP');

    console.log('14. Test email delivery failure safe handling...');
    shouldFailDelivery = true;
    const failTarget = `deliveryfail_${Date.now()}@gmail.com`;
    const failRes = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: failTarget, purpose: 'register' }
    });
    shouldFailDelivery = false;
    assert.equal(failRes.status, 502);
    assert.equal(JSON.stringify(failRes.data).match(/\b\d{6}\b/), null, 'Failed delivery response must never contain OTP');
    const pendingAfterFail = db.prepare(`SELECT id FROM otp_challenges WHERE LOWER(email) = ? AND status = 'pending'`).get(failTarget);
    assert.equal(pendingAfterFail, undefined, 'Undelivered challenge must NOT remain pending');

    console.log('15. Test legacy unsafe endpoint disabled (410) & Admin OTP audit redacted...');
    const legacyRes = await httpJson(baseUrl, '/api/auth/otp-session', {
      method: 'POST',
      body: { identifier: BUSINESS_CONFIG.adminEmail }
    });
    assert.equal(legacyRes.status, 410);

    const sendAdminOtp = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'karthikhruth@gmail.com', purpose: 'login' }
    });
    assert.equal(sendAdminOtp.status, 200);
    const adminMail = deliveredMailQueue.pop();
    const adminLogin = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: 'karthikhruth@gmail.com', otp: adminMail.otp, purpose: 'login' }
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'ADMIN');
    const auditRes = await httpJson(baseUrl, '/api/admin/otp-audit', { token: adminLogin.data.token });
    assert.equal(auditRes.status, 200);
    const auditJson = JSON.stringify(auditRes.data);
    assert.equal(auditJson.includes('otp_hash'), false);
    assert.equal(auditJson.includes('verification_token'), false);
    assert.equal(auditJson.includes(loginMail.otp), false);

    console.log('16. Test cross-container serverless challengeToken & worker registration (simulating /tmp DB reset)...');
    db.prepare(`DELETE FROM otp_rate_limits WHERE rate_key LIKE 'send:ip:%'`).run();
    const workerEmail = `worker_serverless_${Date.now()}@gmail.com`;
    const workerSend = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: workerEmail, userName: 'poojith s', purpose: 'register' }
    });
    assert.equal(workerSend.status, 200);
    assert.ok(workerSend.data.challengeToken, 'Must issue signed challengeToken for serverless resilience');
    const workerMail = deliveredMailQueue.pop();
    assert.match(workerMail.otp, /^\d{6}$/);

    // Wipe DB row to simulate hitting a different Vercel serverless instance (/tmp/kavron.db empty)
    db.prepare(`DELETE FROM otp_challenges WHERE LOWER(email) = ?`).run(workerEmail);

    const crossVerify = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: {
        email: workerEmail,
        otp: workerMail.otp,
        purpose: 'register',
        challengeToken: workerSend.data.challengeToken
      }
    });
    assert.equal(crossVerify.status, 200, 'Signed challengeToken MUST verify OTP across stateless containers');
    assert.ok(crossVerify.data.verificationToken);

    // Wipe DB row again before register step to prove signed verificationToken works across containers too
    db.prepare(`DELETE FROM otp_challenges WHERE LOWER(email) = ?`).run(workerEmail);

    const crossWorkerReg = await httpJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'poojith s',
        email: workerEmail,
        phone: '+91 9177164536',
        password: 'StrongPassword#2026',
        verificationToken: crossVerify.data.verificationToken,
        role: 'worker',
        workerDepartment: 'Frontend Developer'
      }
    });
    assert.equal(crossWorkerReg.status, 201, 'Cross-container worker registration must succeed cleanly');
    assert.equal(crossWorkerReg.data.pendingApproval, true);

    console.log('17. Test cross-container serverless signed sessions (Admin OTP + Client Password survive /tmp DB reset while Logout revokes)...');
    db.prepare('DELETE FROM sessions').run();
    const adminCrossSession = await httpJson(baseUrl, '/api/auth/session', { token: adminLogin.data.token });
    assert.equal(adminCrossSession.status, 200, 'Signed Admin session token MUST survive container /tmp DB reset');
    assert.equal(adminCrossSession.data.user.role, 'ADMIN');

    const adminCrossOrders = await httpJson(baseUrl, '/api/orders', { token: adminLogin.data.token });
    assert.equal(adminCrossOrders.status, 200, 'Admin /api/orders MUST succeed on another container');

    const adminCrossUsers = await httpJson(baseUrl, '/api/admin/users', { token: adminLogin.data.token });
    assert.equal(adminCrossUsers.status, 200, 'Admin /api/admin/users MUST succeed on another container');

    const adminLogout = await httpJson(baseUrl, '/api/auth/logout', { method: 'POST', token: adminLogin.data.token });
    assert.equal(adminLogout.status, 200);
    const adminAfterLogout = await httpJson(baseUrl, '/api/auth/session', { token: adminLogin.data.token });
    assert.equal(adminAfterLogout.status, 401, 'Signed session token MUST be rejected after logout');

    console.log('18. Test Forgot Password via Email OTP (send-otp -> verify-otp -> reset-password -> old fails / new succeeds)...');
    db.prepare(`DELETE FROM otp_rate_limits`).run();
    const resetSend = await httpJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: testEmail, purpose: 'password_reset' }
    });
    assert.equal(resetSend.status, 200);
    assert.ok(resetSend.data.challengeToken);
    const resetMail = deliveredMailQueue[deliveredMailQueue.length - 1];
    const resetOtpMatch = String(resetMail.text || '').match(/\b(\d{6})\b/);
    assert.ok(resetOtpMatch, 'Password reset email must contain 6-digit OTP');

    const resetVerify = await httpJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: resetOtpMatch[1], purpose: 'password_reset', challengeToken: resetSend.data.challengeToken }
    });
    assert.equal(resetVerify.status, 200);
    assert.ok(resetVerify.data.verificationToken);

    const resetApply = await httpJson(baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: { email: testEmail, verificationToken: resetVerify.data.verificationToken, newPassword: 'BrandNewPassword#99' }
    });
    assert.equal(resetApply.status, 200);

    const reuseReset = await httpJson(baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: { email: testEmail, verificationToken: resetVerify.data.verificationToken, newPassword: 'AnotherPassword#99' }
    });
    assert.equal(reuseReset.status, 403, 'Single-use password_reset verificationToken must be rejected on reuse');

    const oldPassLogin = await httpJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: testEmail, password: 'StrongPassword#2026' }
    });
    assert.equal(oldPassLogin.status, 401, 'Old password must fail after OTP reset');

    const newPassLogin = await httpJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: testEmail, password: 'BrandNewPassword#99' }
    });
    assert.equal(newPassLogin.status, 200, 'New password must sign in cleanly after OTP reset');

    console.log('\n✅ ALL 18 OTP, CROSS-CONTAINER SERVERLESS, PASSWORD RESET & SESSION SECURITY SCENARIOS PASSED SUCCESSFULLY!');
  } finally {
    await new Promise((r) => server.close(r));
    cleanupTestDb();
  }
}

runTests().catch((err) => {
  console.error('❌ OTP AUTH VERIFICATION FAILED:', err);
  cleanupTestDb();
  process.exit(1);
});
