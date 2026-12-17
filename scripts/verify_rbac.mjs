import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_rbac_verify.db');
let currentEnv = { ...process.env, ADMIN_EMAIL: 'karthikhruth@gmail.com' };
let mailOutbox = [];

function cleanupTestDb() {
  resetDbConnectionForTests();
  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${TEST_DB_PATH}${suffix}`;
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }
}

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const handled = await handleApiRequest(req, res, currentEnv, TEST_DB_PATH, {
        mailTransport: async (mail) => {
          mailOutbox.push(mail);
          return { provider: 'rbac-test-spy' };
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

async function reqJson(baseUrl, pathname, { method = 'GET', body = null, token = '', cookie = '' } = {}) {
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

function cookiePair(setCookieHeader) {
  return setCookieHeader ? setCookieHeader.split(';')[0].trim() : '';
}

function clearCooldown(db) {
  db.prepare('UPDATE otp_challenges SET last_sent_at = last_sent_at - 70000').run();
  db.prepare('UPDATE otp_rate_limits SET window_start = window_start - 70000 WHERE rate_key LIKE ?').run('cooldown:%');
}

async function runTests() {
  cleanupTestDb();
  const { server, baseUrl } = await startTestServer();
  const db = getDb(TEST_DB_PATH);

  try {
    // =========================================================================
    // ADMIN TESTING
    // =========================================================================
    console.log('1. Admin Testing: Password-only bypass is strictly blocked (must verify Gmail OTP)...');
    const adminPassBypass = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: 'karthikhruth@gmail.com', password: BUSINESS_CONFIG.adminPassword }
    });
    assert.equal(adminPassBypass.status, 403);
    assert.equal(adminPassBypass.data.requiresOtp, true);

    console.log('2. Admin Testing: Case-insensitive OTP verification assigns ADMIN & /admin...');
    await reqJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'KarthikHruth@GMAIL.COM', purpose: 'login' }
    });
    const adminMail1 = mailOutbox.pop();
    assert.ok(adminMail1?.otp);

    const adminVerify = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: 'KarthikHruth@GMAIL.COM', otp: adminMail1.otp, purpose: 'login' }
    });
    assert.equal(adminVerify.status, 200);
    assert.equal(adminVerify.data.user.role, 'ADMIN');
    assert.equal(adminVerify.data.redirectTo, '/admin');
    const adminCookie = cookiePair(adminVerify.setCookie);
    assert.ok(adminCookie.startsWith('kavron_session='));

    console.log('3. Admin Testing: Confirm Admin API access & session refresh persistence...');
    const sessionAdmin = await reqJson(baseUrl, '/api/auth/session', { cookie: adminCookie });
    assert.equal(sessionAdmin.status, 200);
    assert.equal(sessionAdmin.data.user.role, 'ADMIN');

    const adminUsersList = await reqJson(baseUrl, '/api/admin/users', { cookie: adminCookie });
    assert.equal(adminUsersList.status, 200);
    assert.ok(Array.isArray(adminUsersList.data.users));

    console.log('4. Admin Testing: Logout invalidates session; re-login via OTP restores ADMIN...');
    await reqJson(baseUrl, '/api/auth/logout', { method: 'POST', cookie: adminCookie });
    assert.equal((await reqJson(baseUrl, '/api/admin/users', { cookie: adminCookie })).status, 401);

    clearCooldown(db);
    await reqJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'karthikhruth@gmail.com', purpose: 'login' }
    });
    const adminMail2 = mailOutbox.pop();
    const adminRelogin = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: 'karthikhruth@gmail.com', otp: adminMail2.otp, purpose: 'login' }
    });
    assert.equal(adminRelogin.status, 200);
    assert.equal(adminRelogin.data.user.role, 'ADMIN');

    // =========================================================================
    // EXCLUSIVE ADMIN INVARIANT (SECONDARY EMAIL & MISSING/INVALID ENV)
    // =========================================================================
    console.log('5. Exclusive Admin Check: Secondary email (karthikhruth11@gmail.com) gets USER only...');
    const secEmail = 'karthikhruth11@gmail.com';
    await reqJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: secEmail, purpose: 'register', userName: 'Secondary TestUser' }
    });
    const secRegOtp = mailOutbox.pop();
    const secVer = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: secEmail, otp: secRegOtp.otp, purpose: 'register' }
    });
    const secReg = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Secondary TestUser',
        email: secEmail,
        phone: '+91 98490 77889',
        password: 'UserPass#123',
        verificationToken: secVer.data.verificationToken
      }
    });
    assert.equal(secReg.status, 201);
    assert.equal(secReg.data.user.role, 'CLIENT', 'Only karthikhruth@gmail.com may ever receive ADMIN');
    assert.equal((await reqJson(baseUrl, '/api/admin/users', { token: secReg.data.token })).status, 403);

    console.log('6. Missing/Invalid ADMIN_EMAIL fails securely without granting admin privileges...');
    const savedEnv = currentEnv;
    currentEnv = { ...process.env, ADMIN_EMAIL: '' };
    const missingAdminRes = await reqJson(baseUrl, '/api/admin/users', { token: adminRelogin.data.token });
    assert.equal(missingAdminRes.status, 403, 'Missing ADMIN_EMAIL must fail closed with 403');
    currentEnv = savedEnv;

    // =========================================================================
    // NORMAL USER TESTING & PRIVILEGE ESCALATION BLOCKING
    // =========================================================================
    console.log('7. Normal User Testing: Cannot self-select ADMIN during registration (403)...');
    const userEmail = `normal.user.${Date.now()}@gmail.com`;
    await reqJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: userEmail, purpose: 'register', userName: 'Normal Client' }
    });
    const uMail = mailOutbox.pop();
    const uVer = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: userEmail, otp: uMail.otp, purpose: 'register' }
    });

    const escReg = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Normal Client',
        email: userEmail,
        phone: '+91 98490 55443',
        password: 'SafeUser#2026',
        role: 'ADMIN',
        verificationToken: uVer.data.verificationToken
      }
    });
    assert.equal(escReg.status, 403);

    console.log('8. Normal User Testing: Standard registration -> strictly USER & /dashboard...');
    const uReg = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Normal Client',
        email: userEmail,
        phone: '+91 98490 55443',
        password: 'SafeUser#2026',
        verificationToken: uVer.data.verificationToken
      }
    });
    assert.equal(uReg.status, 201);
    assert.equal(uReg.data.user.role, 'CLIENT');
    assert.equal(uReg.data.redirectTo, '/dashboard');
    const userCookie = cookiePair(uReg.setCookie);

    console.log('9. Normal User Testing: Blocked from ALL admin APIs (403)...');
    assert.equal((await reqJson(baseUrl, '/api/admin/users', { cookie: userCookie })).status, 403);
    assert.equal((await reqJson(baseUrl, '/api/admin/pricing', { cookie: userCookie })).status, 403);
    assert.equal((await reqJson(baseUrl, '/api/admin/packages/plan-starter', { method: 'PUT', cookie: userCookie, body: { priceInr: 1 } })).status, 403);
    assert.equal((await reqJson(baseUrl, `/api/admin/users/${secReg.data.user.id}`, { method: 'DELETE', cookie: userCookie })).status, 403);
    assert.equal((await reqJson(baseUrl, `/api/admin/users/${uReg.data.user.id}/role`, { method: 'PUT', cookie: userCookie, body: { role: 'ADMIN' } })).status, 403);

    console.log('10. Normal User Testing: Self profile works, role change rejected (403), other user IDOR rejected (403)...');
    const ownProfile = await reqJson(baseUrl, '/api/user/profile', { cookie: userCookie });
    assert.equal(ownProfile.status, 200);
    assert.equal(ownProfile.data.user.role, 'CLIENT');

    const updateOwnOk = await reqJson(baseUrl, '/api/user/profile', {
      method: 'PUT',
      cookie: userCookie,
      body: { name: 'Normal Client Updated', company: 'Acme Labs' }
    });
    assert.equal(updateOwnOk.status, 200);
    assert.equal(updateOwnOk.data.user.name, 'Normal Client Updated');
    assert.equal(updateOwnOk.data.user.role, 'CLIENT');

    const escProfile = await reqJson(baseUrl, '/api/user/profile', {
      method: 'PUT',
      cookie: userCookie,
      body: { role: 'ADMIN' }
    });
    assert.equal(escProfile.status, 403);

    const idorProfile = await reqJson(baseUrl, `/api/user/profile?email=${encodeURIComponent(secEmail)}`, { cookie: userCookie });
    assert.equal(idorProfile.status, 403);

    const idorOrders = await reqJson(baseUrl, `/api/orders?email=${encodeURIComponent(secEmail)}`, { cookie: userCookie });
    assert.equal(idorOrders.status, 403);

    console.log('11. Tampered SQLite session row for USER -> revoked & rejected with 401/403...');
    db.prepare(`UPDATE sessions SET role = 'ADMIN' WHERE LOWER(email) = ?`).run(userEmail.toLowerCase());
    const tamperedResp = await reqJson(baseUrl, '/api/admin/users', { cookie: userCookie });
    assert.equal(tamperedResp.status === 401 || tamperedResp.status === 403, true);

    console.log('12. Normal User Logout & Re-login via OTP retains USER role...');
    await reqJson(baseUrl, '/api/auth/logout', { method: 'POST', cookie: userCookie });
    clearCooldown(db);
    await reqJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: userEmail, purpose: 'login' }
    });
    const uLoginMail = mailOutbox.pop();
    const uRelogin = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: userEmail, otp: uLoginMail.otp, purpose: 'login' }
    });
    assert.equal(uRelogin.status, 200);
    assert.equal(uRelogin.data.user.role, 'CLIENT');
    assert.equal(uRelogin.data.redirectTo, '/dashboard');

    console.log('\n✅ ALL 12 RBAC & EXCLUSIVE ADMIN SECURITY SCENARIOS PASSED SUCCESSFULLY!');
  } finally {
    await new Promise((r) => server.close(r));
    cleanupTestDb();
  }
}

runTests().catch((err) => {
  console.error('❌ RBAC VERIFICATION FAILED:', err);
  cleanupTestDb();
  process.exit(1);
});
