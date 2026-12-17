import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_lifecycle_verify.db');
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL: 'karthikhruth@gmail.com',
  RAZORPAY_KEY_SECRET: 'rzp_test_secret_123456'
};
const mailQueue = [];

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
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH, {
        mailTransport: async (mail) => {
          mailQueue.push(mail);
          return { provider: 'lifecycle-test-spy' };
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

async function runTests() {
  cleanupTestDb();
  const { server, baseUrl } = await startTestServer();
  const db = getDb(TEST_DB_PATH);

  try {
    // -------------------------------------------------------------------------
    // MODULE 1: Authenticate Admin (karthikhruth@gmail.com) via OTP & Register Client
    // -------------------------------------------------------------------------
    console.log('1. Admin OTP Sign-In + Client OTP Registration...');
    await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email: 'karthikhruth@gmail.com', purpose: 'login' } });
    const adminOtp = mailQueue.pop().otp;
    const adminVerify = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: 'karthikhruth@gmail.com', otp: adminOtp, purpose: 'login' }
    });
    assert.equal(adminVerify.status, 200);
    assert.equal(adminVerify.data.user.role, 'ADMIN');
    const adminCookie = cookiePair(adminVerify.setCookie);

    const clientEmail = `client.${Date.now()}@gmail.com`;
    await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email: clientEmail, purpose: 'register', userName: 'Ananya Verma' } });
    const cOtp = mailQueue.pop().otp;
    const cOtpVerify = await reqJson(baseUrl, '/api/auth/verify-otp', { method: 'POST', body: { email: clientEmail, otp: cOtp, purpose: 'register' } });
    const clientReg = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Ananya Verma', email: clientEmail, phone: '+91 98490 22334', password: 'ClientPass#99', verificationToken: cOtpVerify.data.verificationToken }
    });
    assert.equal(clientReg.status, 201);
    assert.equal(clientReg.data.user.role, 'CLIENT');
    const clientCookie = cookiePair(clientReg.setCookie);

    // -------------------------------------------------------------------------
    // MODULE 2: Form 1 Project Enquiry Submission & Unsafe Attachment Blocking
    // -------------------------------------------------------------------------
    console.log('2. Module 2: Unsafe attachment blocked & valid Form 1 Enquiry saved as PENDING_REVIEW...');
    const unsafeEnq = await reqJson(baseUrl, '/api/lifecycle/enquiries', {
      method: 'POST',
      cookie: clientCookie,
      body: {
        projectName: 'Malicious Test',
        projectCategory: 'Web Application',
        projectDescription: 'Testing upload validation',
        attachments: [{ name: 'xss.html', type: 'text/html', dataUrl: 'data:text/html,hi' }]
      }
    });
    assert.equal(unsafeEnq.status, 400);

    const validEnq = await reqJson(baseUrl, '/api/lifecycle/enquiries', {
      method: 'POST',
      cookie: clientCookie,
      body: {
        clientName: 'Ananya Verma',
        companyName: 'Verma Retail',
        whatsappPhone: '+91 98490 22334',
        country: 'India',
        city: 'Hyderabad',
        projectName: 'Verma Commerce Hub',
        projectCategory: 'E-commerce Website',
        projectDescription: 'Full-stack e-commerce store with Razorpay checkout and inventory dashboard.',
        mainPurpose: 'Online retail sales',
        targetAudience: 'Indian shoppers',
        problemSolved: 'Manual WhatsApp ordering bottlenecks',
        mainFeatures: 'Catalog, Cart, Razorpay, Admin Dashboard',
        expectedPages: '12 modules',
        needsAdminDashboard: true,
        needsAuth: true,
        needsPayment: true,
        needsDatabase: true,
        expectedBudget: '₹50,000',
        priority: 'High',
        attachments: [{ name: 'brief.png', type: 'image/png', size: 120, dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }]
      }
    });
    assert.equal(validEnq.status, 201);
    assert.equal(validEnq.data.enquiry.status, 'PENDING_REVIEW');
    const enqId = validEnq.data.enquiry.id;

    // -------------------------------------------------------------------------
    // MODULE 3: Admin Review, Feasibility Evaluation & 10% Quotation
    // -------------------------------------------------------------------------
    console.log('3. Module 3: Admin approves enquiry with ₹50,000 quote (₹5,000 advance / ₹45,000 balance / 30% ₹15,000 employee share)...');
    const reviewRes = await reqJson(baseUrl, `/api/admin/lifecycle/enquiries/${enqId}/review`, {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        action: 'ACCEPT',
        technicalFeasibility: 'High Feasibility',
        requiredSkills: ['React', 'Node.js', 'MongoDB', 'Payment Integration'],
        complexity: 'Medium',
        estimatedDays: 21,
        totalPriceInr: 50000,
        advancePercent: 10,
        estimatedDeliveryDate: '2026-12-20',
        scope: 'Full-stack E-commerce build with Razorpay & Inventory Admin',
        includedRevisions: 2
      }
    });
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.data.enquiry.status, 'ACCEPTED');
    const project = reviewRes.data.project;
    assert.equal(project.totalPriceInr, 50000);
    assert.equal(project.advanceAmountInr, 5000);
    assert.equal(project.remainingAmountInr, 45000);
    assert.equal(project.employeeShareInr, 15000, 'Employee share must be 30% of ₹50,000 = ₹15,000, NOT 30% of advance');
    assert.equal(project.companyShareInr, 35000);
    const projectId = project.id;

    // -------------------------------------------------------------------------
    // MODULE 4 & 5: Form 2 Locked Before Payment + Razorpay HMAC Signature Verification
    // -------------------------------------------------------------------------
    console.log('4. Modules 4 & 5: Form 2 blocked before advance payment (403); unlocked after verified HMAC payment...');
    const lockedSpecAttempt = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/specifications`, {
      method: 'POST',
      cookie: clientCookie,
      body: { preferredWebsiteName: 'Verma Store', confirmedByClient: true }
    });
    assert.equal(lockedSpecAttempt.status, 403, 'Form 2 MUST be locked before verified 10% advance');

    const payOrder = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/create-payment-order`, {
      method: 'POST',
      cookie: clientCookie,
      body: { paymentType: 'ADVANCE_10', gateway: 'razorpay', idempotencyKey: `idem-${projectId}` }
    });
    assert.equal(payOrder.status, 201);
    assert.equal(payOrder.data.payment.amountInr, 5000);

    // Duplicate payment order protection with same idempotencyKey returns existing order cleanly
    const dupPayOrder = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/create-payment-order`, {
      method: 'POST',
      cookie: clientCookie,
      body: { paymentType: 'ADVANCE_10', gateway: 'razorpay', idempotencyKey: `idem-${projectId}` }
    });
    assert.equal(dupPayOrder.data.duplicateBlocked, true);

    const rzpOrderId = payOrder.data.payment.gatewayOrderId;
    const rzpPaymentId = 'pay_live_99887766';

    // Forged signature rejected
    const badSigVerify = await reqJson(baseUrl, '/api/lifecycle/payments/verify-razorpay', {
      method: 'POST',
      cookie: clientCookie,
      body: { razorpay_order_id: rzpOrderId, razorpay_payment_id: rzpPaymentId, razorpay_signature: 'deadbeef0000' }
    });
    assert.equal(badSigVerify.status, 400);

    // Valid server HMAC signature succeeds and unlocks Form 2
    const validSig = crypto.createHmac('sha256', TEST_ENV.RAZORPAY_KEY_SECRET).update(`${rzpOrderId}|${rzpPaymentId}`).digest('hex');
    const goodSigVerify = await reqJson(baseUrl, '/api/lifecycle/payments/verify-razorpay', {
      method: 'POST',
      cookie: clientCookie,
      body: { razorpay_order_id: rzpOrderId, razorpay_payment_id: rzpPaymentId, razorpay_signature: validSig }
    });
    assert.equal(goodSigVerify.status, 200);
    assert.equal(goodSigVerify.data.payment.status, 'VERIFIED');
    assert.equal(goodSigVerify.data.project.status, 'ADVANCE_VERIFIED_NEEDS_SPECS');
    assert.equal(goodSigVerify.data.project.collectedAmountInr, 5000);

    console.log('5. Module 5: Client submits Form 2 Detailed Specifications & Admin marks READY_FOR_ASSIGNMENT...');
    const specRes = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/specifications`, {
      method: 'POST',
      cookie: clientCookie,
      body: {
        preferredWebsiteName: 'Verma Luxury Retail',
        designStyle: 'Premium Corporate',
        pages: ['Home', 'Products', 'Contact', 'Checkout'],
        functional: { paymentIntegration: true, adminDashboard: true, userAuthentication: true },
        techStack: ['React', 'Node.js', 'MongoDB', 'Payment Integration'],
        detailedExplanation: 'Clean modern e-commerce storefront with fast checkout.',
        confirmedByClient: true
      }
    });
    assert.equal(specRes.status, 200);
    assert.equal(specRes.data.project.status, 'SPECS_SUBMITTED');

    const readyRes = await reqJson(baseUrl, `/api/admin/lifecycle/projects/${projectId}/specifications`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { action: 'APPROVE' }
    });
    assert.equal(readyRes.status, 200);
    assert.equal(readyRes.data.project.status, 'READY_FOR_ASSIGNMENT');

    // -------------------------------------------------------------------------
    // MODULE 7 & 8: Employee Profiles & Deterministic Skill-Match Ranking
    // -------------------------------------------------------------------------
    console.log('6. Modules 7 & 8: Admin adds 2 employees -> Deterministic Skill Matching ranks higher-skilled employee #1...');
    const empAEmail = `emp.alpha.${Date.now()}@gmail.com`;
    const empBEmail = `emp.beta.${Date.now()}@gmail.com`;

    const empARes = await reqJson(baseUrl, '/api/admin/lifecycle/employees', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Alpha Engineer',
        email: empAEmail,
        phone: '+91 98000 11111',
        education: 'B.Tech AI',
        experienceYears: 5,
        skills: ['React', 'Node.js', 'MongoDB', 'Payment Integration', 'Cybersecurity'],
        availabilityStatus: 'AVAILABLE',
        performanceRating: 4.9
      }
    });
    assert.equal(empARes.status, 201);

    const empBRes = await reqJson(baseUrl, '/api/admin/lifecycle/employees', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Beta Designer',
        email: empBEmail,
        phone: '+91 98000 22222',
        education: 'B.Des',
        experienceYears: 2,
        skills: ['HTML', 'CSS', 'UI/UX Design'],
        availabilityStatus: 'AVAILABLE',
        performanceRating: 4.5
      }
    });
    assert.equal(empBRes.status, 201);

    const matchRes = await reqJson(baseUrl, `/api/admin/lifecycle/projects/${projectId}/employee-matches`, { cookie: adminCookie });
    assert.equal(matchRes.status, 200);
    assert.equal(matchRes.data.matches[0].employee.id, empARes.data.employee.id, 'Alpha Engineer must rank #1 via deterministic skill calculation');
    assert.ok(matchRes.data.matches[0].matchPercent > matchRes.data.matches[1].matchPercent);

    const assignRes = await reqJson(baseUrl, `/api/admin/lifecycle/projects/${projectId}/assign`, {
      method: 'POST',
      cookie: adminCookie,
      body: {
        employeeId: empARes.data.employee.id,
        adminInstructions: 'Build modular React storefront and Node API with Razorpay webhooks.',
        initialTasks: ['Design Catalog API', 'Build Checkout UI']
      }
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.project.status, 'ASSIGNED');

    // -------------------------------------------------------------------------
    // MODULE 1, 6, 9, 10, 17: Employee OTP Sign-In & STRICT Privacy Wall
    // -------------------------------------------------------------------------
    console.log('7. Modules 6, 9, 10 & 17: Employee logs in via OTP -> STRICTLY blocked from client-admin chat, raw enquiries, and client PII...');
    await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email: empAEmail, purpose: 'login' } });
    const empAOtp = mailQueue.pop().otp;
    const empAVerify = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: empAEmail, otp: empAOtp, purpose: 'login' }
    });
    assert.equal(empAVerify.status, 200);
    assert.equal(empAVerify.data.user.role, 'EMPLOYEE');
    assert.equal(empAVerify.data.redirectTo, '/employee');
    const empACookie = cookiePair(empAVerify.setCookie);

    // Client sends private message to Admin
    const clientMsg = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/CLIENT_ADMIN`, {
      method: 'POST',
      cookie: clientCookie,
      body: { body: 'Hi Karthik, confidential note regarding pricing & my personal phone.' }
    });
    assert.equal(clientMsg.status, 201);

    // Employee MUST receive 403 on CLIENT_ADMIN chat, raw enquiries, admin routes, and unassigned project check!
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/CLIENT_ADMIN`, { cookie: empACookie })).status, 403);
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/enquiries`, { cookie: empACookie })).status, 403);
    assert.equal((await reqJson(baseUrl, `/api/admin/lifecycle/analytics`, { cookie: empACookie })).status, 403);

    // Employee project payload MUST redact client email, phone, company margin, and total price!
    const empProjectRes = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}`, { cookie: empACookie });
    assert.equal(empProjectRes.status, 200);
    assert.equal(empProjectRes.data.project.clientEmail, undefined);
    assert.equal(empProjectRes.data.project.companyShareInr, undefined);
    assert.equal(empProjectRes.data.project.employeeShareInr, 15000);

    // Employee B (unassigned) cannot view Project A
    await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email: empBEmail, purpose: 'login' } });
    const empBOtp = mailQueue.pop().otp;
    const empBVerify = await reqJson(baseUrl, '/api/auth/verify-otp', { method: 'POST', body: { email: empBEmail, otp: empBOtp, purpose: 'login' } });
    const empBCookie = cookiePair(empBVerify.setCookie);
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}`, { cookie: empBCookie })).status, 403);

    // Private Admin <-> Employee chat works cleanly, and Client is blocked (403) from ADMIN_EMPLOYEE chat!
    const empMsg = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/ADMIN_EMPLOYEE`, {
      method: 'POST',
      cookie: empACookie,
      body: { body: 'Catalog API ready for staging verification.' }
    });
    assert.equal(empMsg.status, 201);
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/ADMIN_EMPLOYEE`, { cookie: clientCookie })).status, 403);

    // -------------------------------------------------------------------------
    // MODULE 9, 12, 13, 14, 15, 16: Work Submit -> Revision Quote -> Final Delivery -> Client Approve -> 30% Payout -> Analytics
    // -------------------------------------------------------------------------
    console.log('8. Modules 9 & 12: Employee submits deliverables + Client submits Revision & Admin quotes extra scope...');
    const workSub = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/progress`, {
      method: 'PUT',
      cookie: empACookie,
      body: {
        employeeStatus: 'Completed', // Server enforces Employee CANNOT bypass Admin review -> routes to WAITING_ADMIN_REVIEW
        progressPercent: 95,
        deliverables: {
          notes: 'All modules tested cleanly.',
          deploymentUrl: 'https://staging.vermacommerce.example',
          files: [{ name: 'handover.txt', type: 'text/plain', size: 16, dataUrl: 'data:text/plain;base64,dGVzdA==' }]
        }
      }
    });
    assert.equal(workSub.status, 200);
    assert.equal(workSub.data.project.status, 'WAITING_ADMIN_REVIEW', 'Employee cannot directly finalize Completed');

    const revRes = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/revisions`, {
      method: 'POST',
      cookie: clientCookie,
      body: { requestedChange: 'Add Multi-vendor Warehouse Module', explanation: 'Out of initial single-vendor scope', priority: 'High' }
    });
    assert.equal(revRes.status, 201);
    const revQuote = await reqJson(baseUrl, `/api/admin/lifecycle/revisions/${revRes.data.revision.id}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { action: 'QUOTATION_REQUIRED', additionalPriceInr: 10000 }
    });
    assert.equal(revQuote.status, 200);
    assert.equal(revQuote.data.revision.additional_price_inr, 10000);

    console.log('9. Modules 13 & 14: Admin approves delivery -> Client approves & rates -> Admin records ₹15,000 (30%) payout...');
    const deliverRes = await reqJson(baseUrl, `/api/admin/lifecycle/projects/${projectId}/manage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'APPROVE_AND_DELIVER', deploymentUrl: 'https://vermacommerce.example', credentialsHandover: 'Admin credentials delivered safely.' }
    });
    assert.equal(deliverRes.status, 200);
    assert.equal(deliverRes.data.project.status, 'DELIVERED_PENDING_CLIENT');

    const clientApprove = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/client-approve`, {
      method: 'POST',
      cookie: clientCookie,
      body: { rating: 5, feedback: 'Outstanding quality and smooth process!' }
    });
    assert.equal(clientApprove.status, 200);
    assert.equal(clientApprove.data.project.status, 'COMPLETED');
    assert.equal(clientApprove.data.project.progressPercent, 100);

    // Unconfirmed payout without transaction reference rejected (400)
    const unconfPayout = await reqJson(baseUrl, `/api/admin/lifecycle/payouts/${projectId}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { confirmed: false, transactionReference: '' }
    });
    assert.equal(unconfPayout.status, 400);

    // Confirmed payout succeeds with 30% share (₹15,000)
    const confPayout = await reqJson(baseUrl, `/api/admin/lifecycle/payouts/${projectId}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { confirmed: true, transactionReference: 'UPI-EMP-77889911', paymentMethod: 'UPI' }
    });
    assert.equal(confPayout.status, 201);
    assert.equal(confPayout.data.payout.payout_amount_inr, 15000);

    // Employee sees own payout (₹15,000); Client blocked (403)
    const empPayouts = await reqJson(baseUrl, '/api/lifecycle/payouts', { cookie: empACookie });
    assert.equal(empPayouts.status, 200);
    assert.equal(empPayouts.data.payouts.length, 1);
    assert.equal((await reqJson(baseUrl, '/api/lifecycle/payouts', { cookie: clientCookie })).status, 403);

    console.log('10. Modules 15 & 16: Real SQLite Business Analytics & Notifications verified...');
    const analytics = await reqJson(baseUrl, '/api/admin/lifecycle/analytics', { cookie: adminCookie });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.metrics.totalEnquiries, 1);
    assert.equal(analytics.data.metrics.completedProjects, 1);
    assert.equal(analytics.data.metrics.totalProjectValueInr, 50000);
    assert.equal(analytics.data.metrics.advancePaymentsReceivedInr, 5000);
    assert.equal(analytics.data.metrics.employeePayoutsPaidInr, 15000);
    assert.equal(analytics.data.metrics.companyShareInr, 35000);

    const clientNotifs = await reqJson(baseUrl, '/api/notifications', { cookie: clientCookie });
    assert.equal(clientNotifs.status, 200);
    assert.ok(clientNotifs.data.notifications.length >= 2);
    assert.ok(db.prepare('SELECT COUNT(*) as c FROM audit_logs').get().c > 0);

    console.log('\n✅ ALL 10 END-TO-END 17-MODULE LIFECYCLE & PRIVACY TESTS PASSED SUCCESSFULLY!');
  } finally {
    await new Promise((r) => server.close(r));
    cleanupTestDb();
  }
}

runTests().catch((err) => {
  console.error('❌ LIFECYCLE VERIFICATION FAILED:', err);
  cleanupTestDb();
  process.exit(1);
});
