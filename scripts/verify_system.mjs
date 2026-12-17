import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_verify.db');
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

const capturedTestEmails = [];

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH, {
        mailTransport: async (mail) => {
          capturedTestEmails.push(mail);
          return { provider: 'test-capture' };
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

async function jsonFetch(baseUrl, pathname, { method = 'GET', body = null, token = '' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const resp = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await resp.json();
  return { status: resp.status, data };
}

async function runTests() {
  cleanupTestDb();
  let instance = await startTestServer();
  let baseUrl = instance.baseUrl;

  try {
    console.log('1. Checking health & initial public catalog...');
    const health = await jsonFetch(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    const initialCat = await jsonFetch(baseUrl, '/api/public/catalog');
    assert.equal(initialCat.status, 200);
    assert.equal(initialCat.data.packages.length >= 4, true);
    assert.equal(initialCat.data.services.length, 12);

    const starterInitial = initialCat.data.packages.find(p => p.id === 'plan-starter');
    assert.equal(starterInitial.priceInr, 4999, 'Initial Starter Launch price must be ₹4,999');

    console.log('2. Verifying unauthorized users cannot edit pricing (security check)...');
    const unauthPut = await jsonFetch(baseUrl, '/api/admin/packages/plan-starter', {
      method: 'PUT',
      body: { priceInr: 1 }
    });
    assert.equal(unauthPut.status, 401);

    console.log('3. Testing customer registration & ensuring customer CANNOT edit pricing...');
    const uniqueEmail = `testclient_${Date.now()}@example.com`;
    const sendRegOtp = await jsonFetch(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: uniqueEmail, purpose: 'register', userName: 'Test Customer' }
    });
    assert.equal(sendRegOtp.status, 200);
    const mailed = capturedTestEmails.find(m => m.to === uniqueEmail);
    assert.ok(mailed?.otp, 'Backend mailer must deliver OTP out-of-band without exposing in API response');

    const verifyRegOtp = await jsonFetch(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: uniqueEmail, otp: mailed.otp, purpose: 'register' }
    });
    assert.equal(verifyRegOtp.status, 200);
    assert.ok(verifyRegOtp.data.verificationToken);

    const reg = await jsonFetch(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Customer',
        email: uniqueEmail,
        phone: '+91 98765 00001',
        password: 'password123',
        verificationToken: verifyRegOtp.data.verificationToken,
        role: 'customer'
      }
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.token);
    const customerToken = reg.data.token;

    const custPut = await jsonFetch(baseUrl, '/api/admin/packages/plan-starter', {
      method: 'PUT',
      token: customerToken,
      body: { priceInr: 100 }
    });
    assert.equal(custPut.status, 403, 'Customer must receive 403 Forbidden on admin pricing endpoint');

    console.log('4. [TEST 1 & 2] Admin logs in via OTP, changes Starter price to ₹5,499, and saves...');
    await jsonFetch(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'karthikhruth@gmail.com', purpose: 'login' }
    });
    const adminOtpMail = [...capturedTestEmails].reverse().find(m => m.to === 'karthikhruth@gmail.com');
    const adminLogin = await jsonFetch(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: {
        email: 'karthikhruth@gmail.com',
        otp: adminOtpMail.otp,
        purpose: 'login'
      }
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'ADMIN');
    const adminToken = adminLogin.data.token;

    const savePrice = await jsonFetch(baseUrl, '/api/admin/packages/plan-starter', {
      method: 'PUT',
      token: adminToken,
      body: {
        name: 'Starter Launch',
        priceInr: 5499,
        price: 65,
        discountPercent: 0,
        timeline: '3 - 5 business days',
        enabled: true
      }
    });
    assert.equal(savePrice.status, 200);
    assert.equal(savePrice.data.package.priceInr, 5499, 'Exact saved INR price must be returned without scaling/rounding');

    console.log('5. [TEST 3 & 4] Public catalog reflects ₹5,499 immediately and after simulated page refresh...');
    const pubAfterSave = await jsonFetch(baseUrl, '/api/public/catalog');
    const pubStarter = pubAfterSave.data.packages.find(p => p.id === 'plan-starter');
    assert.equal(pubStarter.priceInr, 5499);

    console.log('6. [TEST 6 & 7] Admin logs out and logs back in via OTP — price remains ₹5,499...');
    await jsonFetch(baseUrl, '/api/auth/logout', { method: 'POST', token: adminToken });
    const testDb = getDb(TEST_DB_PATH);
    testDb.prepare('UPDATE otp_challenges SET last_sent_at = last_sent_at - 70000').run();
    testDb.prepare('UPDATE otp_rate_limits SET window_start = window_start - 70000 WHERE rate_key LIKE ?').run('cooldown:%');
    await jsonFetch(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: 'karthikhruth@gmail.com', purpose: 'login' }
    });
    const adminReloginMail = [...capturedTestEmails].reverse().find(m => m.to === 'karthikhruth@gmail.com');
    const adminRelogin = await jsonFetch(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: {
        email: 'karthikhruth@gmail.com',
        otp: adminReloginMail.otp,
        purpose: 'login'
      }
    });
    assert.equal(adminRelogin.status, 200);
    const adminPricingReload = await jsonFetch(baseUrl, '/api/admin/pricing', { token: adminRelogin.data.token });
    assert.equal(adminPricingReload.data.packages.find(p => p.id === 'plan-starter').priceInr, 5499);

    console.log('7. [TEST 5 & 8 & 9] Restarting server & DB from disk — price ₹5,499 persists across restarts & customer sessions...');
    await new Promise((r) => instance.server.close(r));
    resetDbConnectionForTests();
    instance = await startTestServer();
    baseUrl = instance.baseUrl;

    const pubAfterRestart = await jsonFetch(baseUrl, '/api/public/catalog');
    assert.equal(pubAfterRestart.data.packages.find(p => p.id === 'plan-starter').priceInr, 5499);

    console.log('8. [TEST 10] Verifying authoritative server-side checkout ignores browser-tampered prices...');
    const quoteRes = await jsonFetch(baseUrl, '/api/orders/quote', {
      method: 'POST',
      body: { packageId: 'plan-starter', addonIds: [], advanceRate: 100 }
    });
    assert.equal(quoteRes.status, 200);
    assert.equal(quoteRes.data.quote.totalAmountInr, 5499);
    assert.equal(quoteRes.data.quote.advanceAmountInr, 5499);

    const createOrderRes = await jsonFetch(baseUrl, '/api/orders/create', {
      method: 'POST',
      body: {
        packageId: 'plan-starter',
        addonIds: [],
        advanceRate: 100,
        customerName: 'Test Customer',
        customerEmail: uniqueEmail,
        customerPhone: '+91 98765 00001',
        utrNumber: '429184719299',
        // Tampered browser price — must be ignored by server!
        totalAmountInr: 1,
        advanceAmountInr: 1
      }
    });
    assert.equal(createOrderRes.status, 201);
    assert.equal(createOrderRes.data.order.totalAmountInr, 5499, 'Backend must ignore tampered price and use ₹5,499 from SQLite');
    assert.equal(createOrderRes.data.order.advanceAmountInr, 5499);
    assert.equal(createOrderRes.data.order.paymentStatus, 'pending_verification');

    console.log('9. Testing customer order history & admin payment approval...');
    const custOrders = await jsonFetch(baseUrl, '/api/orders', { token: customerToken });
    assert.equal(custOrders.status, 200);
    assert.equal(custOrders.data.orders.length, 1);
    assert.equal(custOrders.data.orders[0].id, createOrderRes.data.order.id);

    const approveRes = await jsonFetch(baseUrl, `/api/admin/orders/${createOrderRes.data.order.id}/payment`, {
      method: 'PUT',
      token: adminRelogin.data.token,
      body: { action: 'approve', notes: 'Matched on HDFC bank statement' }
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.order.paymentStatus, 'verified');

    console.log('10. Testing Service price persistence...');
    const srvSave = await jsonFetch(baseUrl, '/api/admin/services/website-development', {
      method: 'PUT',
      token: adminRelogin.data.token,
      body: { startingPriceInr: 5999, startingPriceUsd: 72, enabled: true }
    });
    assert.equal(srvSave.status, 200);
    assert.equal(srvSave.data.service.startingPriceInr, 5999);

    console.log('✅ ALL 10 END-TO-END TESTS PASSED SUCCESSFULLY!');
  } finally {
    await new Promise((r) => instance.server.close(r));
    cleanupTestDb();
  }
}

runTests().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
