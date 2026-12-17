import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_payment_security.db');
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL: 'karthikhruth@gmail.com',
  RAZORPAY_KEY_SECRET: 'rzp_sec_fraud_test_123',
  RAZORPAY_WEBHOOK_SECRET: 'rzp_wh_fraud_test_123',
  ENCRYPTION_SECRET: 'aes_test_secret_pay_sec_32bytes!!',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1'
};
const mailQueue = [];

function cleanup() {
  resetDbConnectionForTests();
  for (const s of ['', '-wal', '-shm']) {
    const p = `${TEST_DB_PATH}${s}`;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

function makeFakePngDataUrl(extraTagText = '', padSize = 1800) {
  // Real PNG signature + padded clean bytes + optional metadata chunk text
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const tag = Buffer.from(extraTagText, 'latin1');
  const pad = Buffer.alloc(Math.max(0, padSize - sig.length - tag.length), 0x41);
  return `data:image/png;base64,${Buffer.concat([sig, tag, pad]).toString('base64')}`;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH, {
        mailTransport: async (m) => {
          mailQueue.push(m);
          return { provider: 'paysec-spy' };
        }
      });
      if (!handled) {
        res.statusCode = 404;
        res.end('Not Found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const a = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${a.port}` });
    });
  });
}

async function reqJson(baseUrl, pathname, { method = 'GET', body = null, cookie = '', headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (cookie) h.Cookie = cookie;
  const r = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: h,
    body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
  });
  const setCookie = r.headers.get('set-cookie') || '';
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data, setCookie };
}

function cookiePair(sc) {
  return sc ? sc.split(';')[0].trim() : '';
}

async function loginAdmin(baseUrl) {
  await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email: 'karthikhruth@gmail.com', purpose: 'login' } });
  const otp = mailQueue.pop().otp;
  const ver = await reqJson(baseUrl, '/api/auth/verify-otp', { method: 'POST', body: { email: 'karthikhruth@gmail.com', otp, purpose: 'login' } });
  return { cookie: cookiePair(ver.setCookie), user: ver.data.user };
}

async function registerClient(baseUrl, email, name) {
  await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email, purpose: 'register', userName: name } });
  const otp = mailQueue.pop().otp;
  const ver = await reqJson(baseUrl, '/api/auth/verify-otp', { method: 'POST', body: { email, otp, purpose: 'register' } });
  const reg = await reqJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { name, email, phone: '+91 9000011223', password: 'ClientPass#123', verificationToken: ver.data.verificationToken }
  });
  return { cookie: cookiePair(reg.setCookie), user: reg.data.user };
}

async function createQuotedProject(baseUrl, adminCookie, clientCookie, name) {
  const enq = await reqJson(baseUrl, '/api/lifecycle/enquiries', {
    method: 'POST',
    cookie: clientCookie,
    body: {
      clientName: name,
      projectName: `${name} SaaS`,
      projectCategory: 'SaaS Platform',
      projectDescription: 'Payment security test project'
    }
  });
  const rev = await reqJson(baseUrl, `/api/admin/lifecycle/enquiries/${enq.data.enquiry.id}/review`, {
    method: 'PUT',
    cookie: adminCookie,
    body: { action: 'ACCEPT', totalPriceInr: 25000, advancePercent: 100 }
  });
  return rev.data.project.id;
}

async function run() {
  cleanup();
  const { server, baseUrl } = await startServer();

  try {
    const admin = await loginAdmin(baseUrl);
    const clientA = await registerClient(baseUrl, 'client.sec.a@gmail.com', 'Client Alpha');
    const clientB = await registerClient(baseUrl, 'client.sec.b@gmail.com', 'Client Beta');

    const proj1 = await createQuotedProject(baseUrl, admin.cookie, clientA.cookie, 'Client Alpha');
    const proj2 = await createQuotedProject(baseUrl, admin.cookie, clientB.cookie, 'Client Beta');

    const createOrder = async (projId, cookie) => {
      const r = await reqJson(baseUrl, `/api/lifecycle/projects/${projId}/create-payment-order`, {
        method: 'POST',
        cookie,
        body: { paymentType: 'ADVANCE_10', gateway: 'razorpay' }
      });
      assert.equal(r.status, 201);
      return r.data.payment;
    };

    const pay1 = await createOrder(proj1, clientA.cookie);
    const todayIso = new Date().toISOString().split('T')[0];

    // -------------------------------------------------------------------------
    // TEST 16: Genuine-looking screenshot WITHOUT matching gateway transaction
    // -> MUST stay UNDER_REVIEW, NEVER unlocked or VERIFIED!
    // -------------------------------------------------------------------------
    const cleanPng1 = makeFakePngDataUrl('clean_upi_receipt_1', 2000);
    const cleanShotNoGateway = await reqJson(baseUrl, `/api/payment-security/${pay1.id}/evidence`, {
      method: 'POST',
      cookie: clientA.cookie,
      body: {
        utrNumber: 'UTR7770001112',
        payerName: 'Client Alpha',
        payeeMerchantName: BUSINESS_CONFIG.upiPayeeName,
        upiId: BUSINESS_CONFIG.upiId,
        amountInr: 25000,
        transactionDate: todayIso,
        paymentStatus: 'SUCCESS',
        appDetails: 'Google Pay',
        screenshot: { name: 'gpay1.png', type: 'image/png', dataUrl: cleanPng1 }
      }
    });
    assert.equal(cleanShotNoGateway.status, 200);
    assert.equal(cleanShotNoGateway.data.verificationLevel, 'UNDER_REVIEW', 'Screenshot alone NEVER marks VERIFIED');

    // Confirm project balance is still ₹0!
    let proj1State = await reqJson(baseUrl, `/api/lifecycle/projects/${proj1}`, { cookie: clientA.cookie });
    assert.equal(proj1State.data.project.collectedAmountInr, 0);

    // -------------------------------------------------------------------------
    // TEST 11: Delayed / missing gateway confirmation keeps UNDER_REVIEW
    // -------------------------------------------------------------------------
    const delayedCheck = await reqJson(baseUrl, `/api/admin/payment-security/${pay1.id}/reconcile-gateway`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { gatewayPayload: null }
    });
    assert.equal(delayedCheck.data.verificationLevel, 'UNDER_REVIEW');

    // -------------------------------------------------------------------------
    // TEST 10: Pending / Authorized transaction -> UNDER_REVIEW, locked
    // -------------------------------------------------------------------------
    const pendingCheck = await reqJson(baseUrl, `/api/admin/payment-security/${pay1.id}/reconcile-gateway`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        gatewayPayload: {
          gatewayPaymentId: 'pay_pend_01',
          orderId: pay1.gatewayOrderId,
          amountInr: 25000,
          currency: 'INR',
          status: 'authorized',
          merchantAccount: BUSINESS_CONFIG.upiId
        }
      }
    });
    assert.equal(pendingCheck.data.verificationLevel, 'UNDER_REVIEW');

    // -------------------------------------------------------------------------
    // TEST 9 & 13 & 5: Failed status, wrong amount, wrong merchant rejected
    // -------------------------------------------------------------------------
    const failedGw = await reqJson(baseUrl, `/api/admin/payment-security/${pay1.id}/reconcile-gateway`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        gatewayPayload: {
          gatewayPaymentId: 'pay_fail_01',
          orderId: pay1.gatewayOrderId,
          amountInr: 25000,
          currency: 'INR',
          status: 'failed',
          merchantAccount: BUSINESS_CONFIG.upiId
        }
      }
    });
    assert.equal(failedGw.data.verificationLevel, 'REJECTED');

    const wrongMerchantGw = await reqJson(baseUrl, `/api/admin/payment-security/${pay1.id}/reconcile-gateway`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        gatewayPayload: {
          gatewayPaymentId: 'pay_badmerch_01',
          orderId: pay1.gatewayOrderId,
          amountInr: 25000,
          currency: 'INR',
          status: 'captured',
          merchantAccount: 'evilmerchant@badbank'
        }
      }
    });
    assert.equal(wrongMerchantGw.data.verificationLevel, 'REJECTED');

    const wrongAmtWebhookBody = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_wh_short', order_id: pay1.gatewayOrderId, amount: 50000, currency: 'INR' } } } // ₹500 instead of ₹25,000!
    });
    const wrongAmtSig = crypto.createHmac('sha256', TEST_ENV.RAZORPAY_WEBHOOK_SECRET).update(wrongAmtWebhookBody).digest('hex');
    const wrongAmtWh = await reqJson(baseUrl, '/api/lifecycle/payments/webhook', {
      method: 'POST',
      body: wrongAmtWebhookBody,
      headers: { 'X-Razorpay-Signature': wrongAmtSig }
    });
    assert.equal(wrongAmtWh.status, 422);

    // -------------------------------------------------------------------------
    // TEST 1 & 12: Genuine successful UPI payment (even if third-party payer name differs)
    // -------------------------------------------------------------------------
    const genuineGw = await reqJson(baseUrl, `/api/admin/payment-security/${pay1.id}/reconcile-gateway`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        gatewayPayload: {
          gatewayPaymentId: 'pay_genuine_upi_001',
          orderId: pay1.gatewayOrderId,
          amountInr: 25000,
          currency: 'INR',
          status: 'captured',
          utrNumber: 'UTR7770001112',
          payerName: 'Ramesh Family Account',
          merchantAccount: BUSINESS_CONFIG.upiId,
          createdAtIso: new Date().toISOString()
        }
      }
    });
    assert.equal(genuineGw.data.verificationLevel, 'VERIFIED');
    assert.ok(genuineGw.data.indicators.some((i) => i.code === 'DIFFERENT_PAYER_NAME'), 'Payer name mismatch preserved as indicator, genuine payment accepted');

    proj1State = await reqJson(baseUrl, `/api/lifecycle/projects/${proj1}`, { cookie: clientA.cookie });
    assert.equal(proj1State.data.project.collectedAmountInr, 25000);

    // -------------------------------------------------------------------------
    // TEST 2, 3, 4, 5, 6, 7, 14, 15: Fraud Evidence Forensics & Duplicates on Project 2
    // -------------------------------------------------------------------------
    const pay2 = await createOrder(proj2, clientB.cookie);

    // Malware / active script payload blocked (400)
    const maliciousUpload = await reqJson(baseUrl, `/api/payment-security/${pay2.id}/evidence`, {
      method: 'POST',
      cookie: clientB.cookie,
      body: {
        utrNumber: 'UTR8880001112',
        screenshot: {
          name: 'evil.svg',
          type: 'image/svg+xml',
          dataUrl: `data:image/svg+xml;base64,${Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64')}`
        }
      }
    });
    assert.equal(maliciousUpload.status, 400);

    // Test 2: Photoshop-edited screenshot -> REJECTED + high risk score
    const photoshopPng = makeFakePngDataUrl('Adobe Photoshop CC 2025', 2100);
    const editedShot = await reqJson(baseUrl, `/api/payment-security/${pay2.id}/evidence`, {
      method: 'POST',
      cookie: clientB.cookie,
      body: {
        utrNumber: 'UTR8880002221',
        upiId: BUSINESS_CONFIG.upiId,
        amountInr: 25000,
        transactionDate: todayIso,
        screenshot: { name: 'ps_edit.png', type: 'image/png', dataUrl: photoshopPng }
      }
    });
    assert.equal(editedShot.data.verificationLevel, 'REJECTED');
    assert.ok(editedShot.data.fraudIndicators.some((f) => f.code === 'EDITED_SCREENSHOT_METADATA'));

    // Test 3 & 4 & 14: Manipulated amount (₹1,000), wrong UPI ID, wrong merchant & old date
    const badMetaShot = await reqJson(baseUrl, `/api/payment-security/${pay2.id}/evidence`, {
      method: 'POST',
      cookie: clientB.cookie,
      body: {
        utrNumber: 'UTR8880003331',
        payeeMerchantName: 'Fake Merchant',
        upiId: 'scammer@fakeupi',
        amountInr: 1000,
        transactionDate: '2020-01-01',
        screenshot: { name: 'badmeta.png', type: 'image/png', dataUrl: makeFakePngDataUrl('badmeta_uniq', 2200) }
      }
    });
    assert.equal(badMetaShot.data.verificationLevel, 'REJECTED');
    const codes = badMetaShot.data.fraudIndicators.map((f) => f.code);
    assert.ok(codes.includes('AMOUNT_MISMATCH'));
    assert.ok(codes.includes('WRONG_UPI_ID'));
    assert.ok(codes.includes('INCORRECT_MERCHANT_DETAILS'));
    assert.ok(codes.includes('INCORRECT_TRANSACTION_DATE'));

    // Test 6 & 7: Reused cleanPng1 from Project 1 & Duplicate UTR from Project 1
    const reuseAndDup = await reqJson(baseUrl, `/api/payment-security/${pay2.id}/evidence`, {
      method: 'POST',
      cookie: clientB.cookie,
      body: {
        utrNumber: 'UTR7770001112', // already credited on proj1!
        upiId: BUSINESS_CONFIG.upiId,
        amountInr: 25000,
        transactionDate: todayIso,
        screenshot: { name: 'reused.png', type: 'image/png', dataUrl: cleanPng1 }
      }
    });
    assert.equal(reuseAndDup.data.verificationLevel, 'REJECTED');
    assert.ok(reuseAndDup.data.duplicateFlags.some((d) => d.code === 'REUSED_SCREENSHOT'));
    assert.ok(reuseAndDup.data.duplicateFlags.some((d) => d.code === 'UTR_ALREADY_CREDITED_ELSEWHERE'));

    // Test 15: Cropped small image with missing info -> incomplete indicator, stays UNDER_REVIEW / never verified
    const tinyCroppedShot = await reqJson(baseUrl, `/api/payment-security/${pay2.id}/evidence`, {
      method: 'POST',
      cookie: clientB.cookie,
      body: {
        utrNumber: 'UTR8880004449',
        screenshot: { name: 'crop.png', type: 'image/png', dataUrl: makeFakePngDataUrl('tiny', 300) }
      }
    });
    assert.equal(tinyCroppedShot.data.verificationLevel, 'UNDER_REVIEW');
    assert.ok(tinyCroppedShot.data.fraudIndicators.some((f) => f.code === 'INCOMPLETE_SCREENSHOT_INFO'));

    // -------------------------------------------------------------------------
    // TEST 17: Genuine gateway webhook succeeds WITH NO SCREENSHOT UPLOADED
    // + TEST 8: Replayed webhook does not double-credit
    // -------------------------------------------------------------------------
    const proj3 = await createQuotedProject(baseUrl, admin.cookie, clientB.cookie, 'Client Beta');
    const pay3 = await createOrder(proj3, clientB.cookie); // zero screenshot uploaded!

    const whBody3 = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_noshot_unique_03', order_id: pay3.gatewayOrderId, amount: 2500000, currency: 'INR' } } }
    });
    const whSig3 = crypto.createHmac('sha256', TEST_ENV.RAZORPAY_WEBHOOK_SECRET).update(whBody3).digest('hex');

    const whOk = await reqJson(baseUrl, '/api/lifecycle/payments/webhook', {
      method: 'POST',
      body: whBody3,
      headers: { 'X-Razorpay-Signature': whSig3 }
    });
    assert.equal(whOk.status, 200);

    // Replay same webhook
    const whReplay = await reqJson(baseUrl, '/api/lifecycle/payments/webhook', {
      method: 'POST',
      body: whBody3,
      headers: { 'X-Razorpay-Signature': whSig3 }
    });
    assert.equal(whReplay.status, 200);

    const proj3State = await reqJson(baseUrl, `/api/lifecycle/projects/${proj3}`, { cookie: clientB.cookie });
    assert.equal(proj3State.data.project.collectedAmountInr, 25000, 'Genuine gateway payment succeeds WITHOUT needing a screenshot');

    // -------------------------------------------------------------------------
    // TEST 18: Admin Payment Security Dashboard, Mandatory Reason, Manual Audit & Reversal
    // -------------------------------------------------------------------------
    // Missing reason rejected (400)
    assert.equal(
      (await reqJson(baseUrl, `/api/admin/payment-security/${pay2.id}/decision`, {
        method: 'POST',
        cookie: admin.cookie,
        body: { action: 'ESCALATE', reason: '' }
      })).status,
      400
    );

    // Approving without authoritativeConfirmed rejected (400)
    assert.equal(
      (await reqJson(baseUrl, `/api/admin/payment-security/${pay2.id}/decision`, {
        method: 'POST',
        cookie: admin.cookie,
        body: { action: 'APPROVE_AUTHORITATIVE', reason: 'Confirmed on HDFC netbanking', authoritativeConfirmed: false }
      })).status,
      400
    );

    // Valid Authoritative Admin approval on pay2 with unique UTR
    const manualApprove = await reqJson(baseUrl, `/api/admin/payment-security/${pay2.id}/decision`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        action: 'APPROVE_AUTHORITATIVE',
        reason: 'Matched HDFC statement ref HDFCN9988776655',
        transactionRef: 'HDFCN9988776655',
        authoritativeConfirmed: true
      }
    });
    assert.equal(manualApprove.status, 200);
    assert.equal(manualApprove.data.verificationSource, 'ADMIN_BANK_RECONCILIATION');

    // Chargeback reversal adjusts balance back cleanly without deleting ledger history
    const cbRes = await reqJson(baseUrl, `/api/admin/payment-security/${pay2.id}/decision`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { action: 'CHARGEBACK', reason: 'Issuer chargeback dispute filed' }
    });
    assert.equal(cbRes.status, 200);
    const proj2AfterCb = await reqJson(baseUrl, `/api/lifecycle/projects/${proj2}`, { cookie: clientB.cookie });
    assert.equal(proj2AfterCb.data.project.collectedAmountInr, 0);

    const secCenter = await reqJson(baseUrl, '/api/admin/payment-security/records', { cookie: admin.cookie });
    assert.equal(secCenter.status, 200);
    const pay2Record = secCenter.data.records.find((r) => r.paymentId === pay2.id);
    assert.ok(pay2Record.ledger.length >= 2, 'Immutable ledger preserves full history across rejections, approvals, and chargebacks');

    // Client cannot access Admin Payment Security Center (403)
    assert.equal((await reqJson(baseUrl, '/api/admin/payment-security/records', { cookie: clientA.cookie })).status, 403);

    console.log('✅ ALL 17+ MODULE 13 PAYMENT FRAUD DETECTION, EVIDENCE FORENSICS, DUPLICATE & LEDGER SCENARIOS PASSED!');
  } finally {
    await new Promise((r) => server.close(r));
    cleanup();
  }
}

run().catch((err) => {
  console.error('Module 13 Payment Security Verification FAILED:', err);
  process.exit(1);
});
