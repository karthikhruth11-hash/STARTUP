import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { verifyAndRestoreBackup } from '../server/backupService.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_platform_v2_verify.db');
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL: 'karthikhruth@gmail.com',
  RAZORPAY_KEY_SECRET: 'rzp_test_secret_v2_987',
  RAZORPAY_WEBHOOK_SECRET: 'rzp_wh_secret_v2_987',
  ENCRYPTION_SECRET: 'aes_test_secret_v2_32bytes_key!!',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1'
};
const mailQueue = [];

function cleanupTestDb() {
  resetDbConnectionForTests();
  const backupDir = path.join(path.dirname(TEST_DB_PATH), 'backups');
  if (fs.existsSync(backupDir)) {
    for (const f of fs.readdirSync(backupDir)) {
      if (f.includes('kavron-backup-')) fs.unlinkSync(path.join(backupDir, f));
    }
  }
  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${TEST_DB_PATH}${suffix}`;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH, {
        mailTransport: async (mail) => {
          mailQueue.push(mail);
          return { provider: 'v2-test-spy' };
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

async function reqJson(baseUrl, pathname, { method = 'GET', body = null, cookie = '', headers = {} } = {}) {
  const reqHeaders = { 'Content-Type': 'application/json', ...headers };
  if (cookie) reqHeaders.Cookie = cookie;
  const resp = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: reqHeaders,
    body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
  });
  const setCookie = resp.headers.get('set-cookie') || '';
  const data = await resp.json().catch(() => ({}));
  return { status: resp.status, data, setCookie };
}

function cookiePair(setCookie) {
  return setCookie ? setCookie.split(';')[0].trim() : '';
}

async function loginAdmin(baseUrl) {
  await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email: 'karthikhruth@gmail.com', purpose: 'login' } });
  const otp = mailQueue.pop().otp;
  const ver = await reqJson(baseUrl, '/api/auth/verify-otp', {
    method: 'POST',
    body: { email: 'karthikhruth@gmail.com', otp, purpose: 'login' }
  });
  assert.equal(ver.status, 200);
  return { cookie: cookiePair(ver.setCookie), user: ver.data.user };
}

async function registerClient(baseUrl, email, name) {
  await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email, purpose: 'register', userName: name } });
  const otp = mailQueue.pop().otp;
  const ver = await reqJson(baseUrl, '/api/auth/verify-otp', { method: 'POST', body: { email, otp, purpose: 'register' } });
  const reg = await reqJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { name, email, phone: '+91 9000011111', password: 'ClientPassword#99', verificationToken: ver.data.verificationToken }
  });
  assert.equal(reg.status, 201);
  return { cookie: cookiePair(reg.setCookie), user: reg.data.user };
}

async function loginExisting(baseUrl, email) {
  await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email, purpose: 'login' } });
  const otp = mailQueue.pop().otp;
  const ver = await reqJson(baseUrl, '/api/auth/verify-otp', { method: 'POST', body: { email, otp, purpose: 'login' } });
  assert.equal(ver.status, 200);
  return { cookie: cookiePair(ver.setCookie), user: ver.data.user };
}

function signRazorpay(orderId, paymentId, secret) {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

async function run() {
  cleanupTestDb();
  const { server, baseUrl } = await startTestServer();
  let checks = 0;

  try {
    // 1. Unauthenticated blocking (Test 7)
    assert.equal((await reqJson(baseUrl, '/api/lifecycle/projects')).status, 401);
    assert.equal((await reqJson(baseUrl, '/api/consultancy/bookings')).status, 401);
    assert.equal((await reqJson(baseUrl, '/api/support/tickets')).status, 401);
    assert.equal((await reqJson(baseUrl, '/api/admin/system/backups')).status, 401);
    checks++;

    // 2. Setup Admin, Client A, Client B, Employee A, Employee B
    const admin = await loginAdmin(baseUrl);
    const clientA = await registerClient(baseUrl, 'client.a.v2@gmail.com', 'Client Alpha');
    const clientB = await registerClient(baseUrl, 'client.b.v2@gmail.com', 'Client Beta');

    const empACreate = await reqJson(baseUrl, '/api/admin/lifecycle/employees', {
      method: 'POST',
      cookie: admin.cookie,
      body: { name: 'Emp Alpha', email: 'emp.a.v2@gmail.com', skills: ['React', 'Node.js'], status: 'Active' }
    });
    assert.equal(empACreate.status, 201);
    const empAId = empACreate.data.employee.id;
    const empA = await loginExisting(baseUrl, 'emp.a.v2@gmail.com');

    const empBCreate = await reqJson(baseUrl, '/api/admin/lifecycle/employees', {
      method: 'POST',
      cookie: admin.cookie,
      body: { name: 'Emp Beta', email: 'emp.b.v2@gmail.com', skills: ['Python'], status: 'Active' }
    });
    assert.equal(empBCreate.status, 201);
    const empB = await loginExisting(baseUrl, 'emp.b.v2@gmail.com');
    checks++;

    // 3. Configurable Entry Options (₹1 Chat vs ₹100 Consultancy) & Fake Payment Blocking (Test 8)
    const entryCfg = await reqJson(baseUrl, '/api/lifecycle/entry-options');
    assert.equal(entryCfg.data.config.standardChatFeeInr, 1);
    assert.equal(entryCfg.data.config.advancedConsultancyFeeInr, 100);

    const chatBooking = await reqJson(baseUrl, '/api/consultancy/book', {
      method: 'POST',
      cookie: clientA.cookie,
      body: { optionType: 'STANDARD_CHAT', gateway: 'razorpay' }
    });
    assert.equal(chatBooking.status, 201);
    assert.equal(chatBooking.data.booking.feeInr, 1);
    const chatId = chatBooking.data.booking.id;

    // Forged/missing gateway signature MUST NOT unlock chat
    const fakePay = await reqJson(baseUrl, '/api/consultancy/verify-payment', {
      method: 'POST',
      cookie: clientA.cookie,
      body: { bookingId: chatId, paid: true }
    });
    assert.equal(fakePay.status, 400);
    assert.equal(
      (await reqJson(baseUrl, `/api/lifecycle/projects/${chatId}/messages/CLIENT_ADMIN`, { cookie: clientA.cookie })).status,
      403
    );

    // Server-verified HMAC unlocks ₹1 chat strictly for Client A & Admin
    const chatPaySig = signRazorpay(chatBooking.data.booking.gatewayOrderId, 'pay_chat_001', TEST_ENV.RAZORPAY_KEY_SECRET);
    const verChat = await reqJson(baseUrl, '/api/consultancy/verify-payment', {
      method: 'POST',
      cookie: clientA.cookie,
      body: { bookingId: chatId, razorpay_payment_id: 'pay_chat_001', razorpay_signature: chatPaySig }
    });
    assert.equal(verChat.status, 200);
    assert.equal(verChat.data.booking.chatUnlocked, true);

    const chatSend = await reqJson(baseUrl, `/api/lifecycle/projects/${chatId}/messages/CLIENT_ADMIN`, {
      method: 'POST',
      cookie: clientA.cookie,
      body: { body: 'Hello from Client A paid ₹1 consultation chat!' }
    });
    assert.equal(chatSend.status, 201);
    // Client B blocked from Client A's consultation chat
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${chatId}/messages/CLIENT_ADMIN`, { cookie: clientB.cookie })).status, 403);
    checks++;

    // 4. ₹100 Advanced Consultancy -> Unlock Intake -> Enquiry -> Milestone Quote (0% upfront, NO mandatory 10%)
    const advCon = await reqJson(baseUrl, '/api/consultancy/book', {
      method: 'POST',
      cookie: clientA.cookie,
      body: { optionType: 'ADVANCED_CONSULTANCY', gateway: 'razorpay' }
    });
    assert.equal(advCon.status, 201);
    assert.equal(advCon.data.booking.feeInr, 100);
    const conId = advCon.data.booking.id;

    // Locked before verification
    assert.equal(
      (await reqJson(baseUrl, `/api/consultancy/${conId}/requirements`, {
        method: 'POST',
        cookie: clientA.cookie,
        body: { projectTitle: 'SaaS Platform', requirements: 'Multi-tenant build' }
      })).status,
      403
    );

    const conSig = signRazorpay(advCon.data.booking.gatewayOrderId, 'pay_con_100', TEST_ENV.RAZORPAY_KEY_SECRET);
    await reqJson(baseUrl, '/api/consultancy/verify-payment', {
      method: 'POST',
      cookie: clientA.cookie,
      body: { bookingId: conId, razorpay_payment_id: 'pay_con_100', razorpay_signature: conSig }
    });

    const reqSubmit = await reqJson(baseUrl, `/api/consultancy/${conId}/requirements`, {
      method: 'POST',
      cookie: clientA.cookie,
      body: {
        projectTitle: 'Karvan Enterprise Portal',
        category: 'SaaS Platform',
        requirements: 'Real-time multi-tenant SaaS dashboard.',
        budget: '₹1,00,000',
        deadline: '2026-12-30'
      }
    });
    assert.equal(reqSubmit.status, 200);
    const enqId = reqSubmit.data.enquiryId;
    checks++;

    // 5. Quote with 0% initial advance & custom milestone schedule + 35% custom employee share
    const quoteRes = await reqJson(baseUrl, `/api/admin/lifecycle/enquiries/${enqId}/review`, {
      method: 'PUT',
      cookie: admin.cookie,
      body: {
        action: 'ACCEPT',
        totalPriceInr: 100000,
        advancePercent: 0,
        employeeSharePercent: 35,
        requireClientApproval: true,
        paymentSchedule: [
          { stageCode: 'MILESTONE_50', title: '50% Progress Report Milestone', percentage: 40 },
          { stageCode: 'PRE_HANDOVER_80', title: 'Pre-Handover Milestone (80% threshold)', percentage: 40 },
          { stageCode: 'FINAL_20', title: 'Post-Handover Completion (20%)', percentage: 20 }
        ]
      }
    });
    assert.equal(quoteRes.status, 200);
    const projectId = quoteRes.data.project.id;
    assert.equal(quoteRes.data.project.advanceAmountInr, 0);
    assert.equal(quoteRes.data.project.quotationStatus, 'PENDING_CLIENT');
    assert.equal(quoteRes.data.project.employeeSharePercent, 35);
    assert.equal(quoteRes.data.project.employeeShareInr, 35000);
    assert.equal(quoteRes.data.project.paymentSchedule.length, 3);

    // Client approves quotation -> Form 2 unlocks immediately without 10% payment!
    const approveQuote = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/quotation-response`, {
      method: 'POST',
      cookie: clientA.cookie,
      body: { decision: 'APPROVE' }
    });
    assert.equal(approveQuote.status, 200);

    const specRes = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/specifications`, {
      method: 'POST',
      cookie: clientA.cookie,
      body: {
        preferredWebsiteName: 'Karvan Enterprise',
        confirmedByClient: true,
        attachments: [{ name: 'arch.png', type: 'image/png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }]
      }
    });
    assert.equal(specRes.status, 200, 'Specs must unlock cleanly without forced 10% deposit');
    checks++;

    // 6. Strict Isolation Checks (Tests 1-6)
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}`, { cookie: clientB.cookie })).status, 403);
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/CLIENT_ADMIN`, { cookie: clientB.cookie })).status, 403);
    await reqJson(baseUrl, `/api/admin/lifecycle/projects/${projectId}/assign`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { employeeId: empAId, adminInstructions: 'Private build instructions' }
    });
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}`, { cookie: empB.cookie })).status, 403);
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/CLIENT_ADMIN`, { cookie: empA.cookie })).status, 403);
    assert.equal((await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/ADMIN_EMPLOYEE`, { cookie: clientA.cookie })).status, 403);
    assert.equal((await reqJson(baseUrl, '/api/admin/system/backups', { cookie: empA.cookie })).status, 403);
    checks++;

    // 7. Milestone Payment + Replayed Webhook Protection (Test 9)
    const firstMsId = quoteRes.data.project.paymentSchedule[0].id;
    const msOrder = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/create-payment-order`, {
      method: 'POST',
      cookie: clientA.cookie,
      body: { paymentType: 'MILESTONE', milestoneId: firstMsId, gateway: 'razorpay' }
    });
    assert.equal(msOrder.status, 201);
    assert.equal(msOrder.data.payment.amountInr, 40000);

    const whBody = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_wh_40k', order_id: msOrder.data.payment.gatewayOrderId } } }
    });
    const whSig = crypto.createHmac('sha256', TEST_ENV.RAZORPAY_WEBHOOK_SECRET).update(whBody).digest('hex');

    const wh1 = await reqJson(baseUrl, '/api/lifecycle/payments/webhook', {
      method: 'POST',
      body: whBody,
      headers: { 'X-Razorpay-Signature': whSig }
    });
    assert.equal(wh1.status, 200);

    // Replay same webhook -> must NOT duplicate credit
    const wh2 = await reqJson(baseUrl, '/api/lifecycle/payments/webhook', {
      method: 'POST',
      body: whBody,
      headers: { 'X-Razorpay-Signature': whSig }
    });
    assert.equal(wh2.status, 200);
    const projAfterWh = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}`, { cookie: clientA.cookie });
    assert.equal(projAfterWh.data.project.collectedAmountInr, 40000);
    checks++;

    // 8. 50% Milestone Auto-Report & Evidence
    const prog50 = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/progress-report`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        progressPercent: 50,
        stageLabel: '50% completed',
        explanation: 'Core API & Tenant Dashboard implemented.',
        previewUrl: 'https://preview.example.com/karvan-v2',
        approvedByAdmin: true
      }
    });
    assert.equal(prog50.status, 201);
    assert.equal(prog50.data.milestone50Triggered, true);

    const clientNotifs = await reqJson(baseUrl, '/api/notifications', { cookie: clientA.cookie });
    assert.ok(clientNotifs.data.notifications.some((n) => n.eventType === 'MILESTONE_50_REPORT'));
    checks++;

    // 9. GitHub Repo Submission Authorization (Test 10) + Review + Honest Transfer Guard
    const unauthRepo = await reqJson(baseUrl, `/api/employee/projects/${projectId}/repo-submit`, {
      method: 'POST',
      cookie: empB.cookie,
      body: { repoUrl: 'https://github.com/octocat/Hello-World', branch: 'master' }
    });
    assert.equal(unauthRepo.status, 403);

    const badRepoUrl = await reqJson(baseUrl, `/api/employee/projects/${projectId}/repo-submit`, {
      method: 'POST',
      cookie: empA.cookie,
      body: { repoUrl: 'http://evil.local/repo.git' }
    });
    assert.equal(badRepoUrl.status, 400);

    const empRepoSub = await reqJson(baseUrl, `/api/employee/projects/${projectId}/repo-submit`, {
      method: 'POST',
      cookie: empA.cookie,
      body: { repoUrl: 'https://github.com/octocat/Hello-World', branch: 'master', submissionVersion: 'v1.0.0' }
    });
    assert.equal(empRepoSub.status, 201);
    const subId = empRepoSub.data.submission.id;

    await reqJson(baseUrl, `/api/admin/lifecycle/repo-submissions/${subId}/review`, {
      method: 'PUT',
      cookie: admin.cookie,
      body: { decision: 'APPROVED', feedback: 'Clean modular architecture.', clientVisible: true }
    });

    // Without GITHUB_TOKEN/GITHUB_COMPANY_ORG configured, transfer refuses to fake success (returns 503 PENDING_CONFIG)
    const noTokenTransfer = await reqJson(baseUrl, `/api/admin/lifecycle/repo-submissions/${subId}/transfer`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {}
    });
    assert.equal(noTokenTransfer.status, 503);
    assert.equal(noTokenTransfer.data.transferStatus, 'PENDING_CONFIG');
    checks++;

    // 10. Employee Payout Request (Encrypted UPI) -> Client Blocked -> Admin Approval -> Hidden from Client
    const payoutReq = await reqJson(baseUrl, '/api/employee/payout-requests', {
      method: 'POST',
      cookie: empA.cookie,
      body: {
        projectId,
        milestoneStage: 'REPO_APPROVED',
        requestedAmountInr: 10500,
        payoutMethod: 'UPI',
        upiOrAccountDetails: 'empalphapay@okhdfcbank'
      }
    });
    assert.equal(payoutReq.status, 201);
    const payoutReqId = payoutReq.data.request.id;

    // Verify encrypted at rest in SQLite
    const rawRow = getDb(TEST_DB_PATH).prepare('SELECT payout_details_encrypted FROM employee_payment_requests WHERE id = ?').get(payoutReqId);
    assert.ok(rawRow.payout_details_encrypted.startsWith('enc:v1:'));
    assert.ok(!rawRow.payout_details_encrypted.includes('empalphapay'));

    // Client blocked from employee payout requests
    assert.equal((await reqJson(baseUrl, '/api/employee/payout-requests', { cookie: clientA.cookie })).status, 403);

    const approvePayout = await reqJson(baseUrl, `/api/admin/lifecycle/payout-requests/${payoutReqId}/review`, {
      method: 'PUT',
      cookie: admin.cookie,
      body: { action: 'APPROVE', confirmed: true, transactionReference: 'IMPS-99228811' }
    });
    assert.equal(approvePayout.status, 200);
    assert.equal(approvePayout.data.request.status, 'APPROVED_PAID');

    // Client view never sees employee share or payouts
    const clientPrjCheck = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}`, { cookie: clientA.cookie });
    assert.equal(clientPrjCheck.data.project.payouts, undefined);
    assert.equal(clientPrjCheck.data.project.employeeShareInr, undefined);
    checks++;

    // 11. Support Ticket + Real-Time Chat Read Receipt + Unread Counts + User Suspension
    const supCreate = await reqJson(baseUrl, '/api/support/tickets', {
      method: 'POST',
      cookie: clientA.cookie,
      body: { projectId, subject: 'Custom Domain DNS', description: 'Need CNAME instructions', priority: 'High' }
    });
    assert.equal(supCreate.status, 201);
    assert.equal((await reqJson(baseUrl, '/api/support/tickets', { cookie: empA.cookie })).status, 403);

    await reqJson(baseUrl, `/api/admin/support/tickets/${supCreate.data.ticket.id}`, {
      method: 'PUT',
      cookie: admin.cookie,
      body: { status: 'RESOLVED', adminResponse: 'Added CNAME docs in your dashboard.' }
    });

    // SSE Live Stream & Read Receipt check
    const sseAbort = new AbortController();
    const sseResp = await fetch(`${baseUrl}/api/lifecycle/stream`, {
      headers: { Cookie: clientA.cookie },
      signal: sseAbort.signal
    });
    assert.equal(sseResp.status, 200);
    assert.ok((sseResp.headers.get('content-type') || '').includes('text/event-stream'));

    await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/CLIENT_ADMIN`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { body: 'Live SSE test message from Admin!' }
    });
    const unreadRes = await reqJson(baseUrl, '/api/lifecycle/messages/unread-counts', { cookie: clientA.cookie });
    assert.ok(unreadRes.data.totalUnread >= 1);

    // Reading marks messages as read (`isRead: true`)
    const clientMsgs = await reqJson(baseUrl, `/api/lifecycle/projects/${projectId}/messages/CLIENT_ADMIN`, { cookie: clientA.cookie });
    assert.equal(clientMsgs.data.messages.every((m) => m.isRead === true), true);
    sseAbort.abort();

    // Suspend Client B -> existing session rejected immediately (401)
    await reqJson(baseUrl, `/api/admin/users/${clientB.user.id}/access-status`, {
      method: 'PUT',
      cookie: admin.cookie,
      body: { status: 'Suspended', reason: 'Security policy test' }
    });
    assert.equal((await reqJson(baseUrl, '/api/lifecycle/projects', { cookie: clientB.cookie })).status, 401);
    checks++;

    // 12. Verified Hot Backup & Restore
    const bkpCreate = await reqJson(baseUrl, '/api/admin/system/backups', {
      method: 'POST',
      cookie: admin.cookie,
      body: { label: 'v2-suite' }
    });
    assert.equal(bkpCreate.status, 201);
    const bkpList = await reqJson(baseUrl, '/api/admin/system/backups', { cookie: admin.cookie });
    assert.ok(bkpList.data.backups.some((b) => b.fileName === bkpCreate.data.backup.fileName && b.checksumVerified));

    const restoreRes = verifyAndRestoreBackup({ fileName: bkpCreate.data.backup.fileName, dbPath: TEST_DB_PATH });
    assert.equal(restoreRes.ok, true);
    checks++;

    console.log(`✅ Platform V2 Full Transformation Verification Complete: ${checks}/${checks} suites PASSED!`);
  } finally {
    await new Promise((r) => server.close(r));
    cleanupTestDb();
  }
}

run().catch((err) => {
  console.error('Platform V2 Verification FAILED:', err);
  process.exit(1);
});
