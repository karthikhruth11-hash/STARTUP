import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { resetDbConnectionForTests } from '../server/db.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_ai_studio_verify.db');
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL: 'karthikhruth@gmail.com',
  RAZORPAY_KEY_SECRET: 'rzp_test_secret_ai_123'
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
          return { provider: 'ai-studio-test-spy' };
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

async function loginAdminViaOtp(baseUrl) {
  const sendRes = await reqJson(baseUrl, '/api/auth/send-otp', {
    method: 'POST',
    body: { email: 'karthikhruth@gmail.com', purpose: 'login' }
  });
  assert.equal(sendRes.status, 200, 'Admin OTP send failed');
  const otp = mailQueue.pop().otp;
  const verifyRes = await reqJson(baseUrl, '/api/auth/verify-otp', {
    method: 'POST',
    body: { email: 'karthikhruth@gmail.com', otp, purpose: 'login' }
  });
  assert.equal(verifyRes.status, 200, 'Admin OTP verify failed');
  return { cookie: cookiePair(verifyRes.setCookie), user: verifyRes.data.user };
}

async function registerClientViaOtp(baseUrl, email, name) {
  const sendRes = await reqJson(baseUrl, '/api/auth/send-otp', {
    method: 'POST',
    body: { email, purpose: 'register', userName: name }
  });
  assert.equal(sendRes.status, 200, `OTP send failed for ${email}`);
  const otp = mailQueue.pop().otp;
  const verifyRes = await reqJson(baseUrl, '/api/auth/verify-otp', {
    method: 'POST',
    body: { email, otp, purpose: 'register' }
  });
  assert.equal(verifyRes.status, 200, `OTP verify failed for ${email}`);
  const regRes = await reqJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { name, email, phone: '+91 98490 22334', password: 'ClientPass#99', verificationToken: verifyRes.data.verificationToken }
  });
  assert.equal(regRes.status, 201, `Register failed for ${email}`);
  return { cookie: cookiePair(regRes.setCookie), user: regRes.data.user };
}

async function loginExistingViaOtp(baseUrl, email) {
  const sendRes = await reqJson(baseUrl, '/api/auth/send-otp', {
    method: 'POST',
    body: { email, purpose: 'login' }
  });
  assert.equal(sendRes.status, 200, `OTP login send failed for ${email}`);
  const otp = mailQueue.pop().otp;
  const verifyRes = await reqJson(baseUrl, '/api/auth/verify-otp', {
    method: 'POST',
    body: { email, otp, purpose: 'login' }
  });
  assert.equal(verifyRes.status, 200, `OTP login verify failed for ${email}`);
  return { cookie: cookiePair(verifyRes.setCookie), user: verifyRes.data.user };
}

async function run() {
  cleanupTestDb();
  const { server, baseUrl } = await startTestServer();
  let passed = 0;

  try {
    // 1. Public Integration Status (no secret exposure)
    const statusRes = await reqJson(baseUrl, '/api/ai-studio/status');
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.data.integrations.manualAdminProcessingAvailable, true);
    passed++;

    // 2. Unauthenticated 401 checks
    const unauthReq = await reqJson(baseUrl, '/api/ai-studio/requests');
    assert.equal(unauthReq.status, 401);
    const unauthAdmin = await reqJson(baseUrl, '/api/admin/ai-studio/tools');
    assert.equal(unauthAdmin.status, 401);
    passed++;

    // 3. Log in Client, Other Client, Admin, and create Employee
    const client = await registerClientViaOtp(baseUrl, 'client.ai@gmail.com', 'AI Client');
    const otherClient = await registerClientViaOtp(baseUrl, 'other.ai@gmail.com', 'Other Client');
    const admin = await loginAdminViaOtp(baseUrl);
    assert.equal(admin.user.role, 'ADMIN');

    const empCreate = await reqJson(baseUrl, '/api/admin/lifecycle/employees', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        name: 'AI Video Specialist',
        email: 'emp.ai@gmail.com',
        phone: '+91 9876500001',
        skills: ['AI Video Generation', 'AI Prompt Engineering'],
        status: 'Active'
      }
    });
    assert.equal(empCreate.status, 201);
    const empId = empCreate.data.employee.id;
    const employee = await loginExistingViaOtp(baseUrl, 'emp.ai@gmail.com');
    assert.equal(employee.user.role, 'EMPLOYEE');
    passed++;

    // 4. Secret leak, unsafe file, & voice consent guards
    const secretLeakAttempt = await reqJson(baseUrl, '/api/ai-studio/requests', {
      method: 'POST',
      cookie: client.cookie,
      body: {
        requestType: 'TROUBLESHOOTING',
        selectedCategories: ['AI Tool Troubleshooting'],
        problemOrGoal: 'My key sk-1234567890abcdefghijklmnop stopped working',
        troubleshootingDetails: { toolName: 'OpenAI' }
      }
    });
    assert.equal(secretLeakAttempt.status, 400);

    const unsafeFileAttempt = await reqJson(baseUrl, '/api/ai-studio/requests', {
      method: 'POST',
      cookie: client.cookie,
      body: {
        selectedCategories: ['AI Image Generation'],
        problemOrGoal: 'Generate ad assets',
        attachments: [{ name: 'payload.svg', type: 'image/svg+xml', dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }]
      }
    });
    assert.equal(unsafeFileAttempt.status, 400);

    const missingVoiceConsent = await reqJson(baseUrl, '/api/ai-studio/requests', {
      method: 'POST',
      cookie: client.cookie,
      body: {
        selectedCategories: ['AI Voice & Audio'],
        requestsVoiceLikeness: true,
        voiceConsentConfirmed: false,
        problemOrGoal: 'Clone presenter voice'
      }
    });
    assert.equal(missingVoiceConsent.status, 400);
    passed++;

    // 5. Client cannot access Admin AI endpoints (403)
    const clientAdminTools = await reqJson(baseUrl, '/api/admin/ai-studio/tools', { cookie: client.cookie });
    assert.equal(clientAdminTools.status, 403);
    const clientAdminPrompts = await reqJson(baseUrl, '/api/admin/ai-studio/prompts', { cookie: client.cookie });
    assert.equal(clientAdminPrompts.status, 403);
    passed++;

    // 6. Client submits valid AI Service request
    const createReq = await reqJson(baseUrl, '/api/ai-studio/requests', {
      method: 'POST',
      cookie: client.cookie,
      body: {
        requestType: 'AI_SERVICE',
        selectedCategories: ['AI Video Generation', 'AI Prompt Engineering'],
        promptPackageTier: 'Professional Prompt Pack',
        videoSpecs: { duration: '45s', aspectRatio: '16:9', resolution: '1080p HD', outputFormat: 'MP4' },
        problemOrGoal: 'Create a commercial launch promo video + reusable prompt playbook.',
        expectedResult: '1080p MP4 ad + JSON/Markdown prompt playbook'
      }
    });
    assert.equal(createReq.status, 201);
    const aiReqId = createReq.data.request.id;
    assert.equal(createReq.data.request.status, 'PENDING_REVIEW');
    passed++;

    // 7. Admin adds verified tool & prompts (1 internal-only, 1 approvedForClientView)
    const addTool = await reqJson(baseUrl, '/api/admin/ai-studio/tools', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        name: 'Veo Studio Verified',
        category: 'AI Video Generation',
        capabilities: '1080p Commercial Video',
        verificationStatus: 'Verified'
      }
    });
    assert.equal(addTool.status, 200);
    assert.equal(addTool.data.tool.verificationStatus, 'Verified');

    const saveInternalPrompt = await reqJson(baseUrl, '/api/admin/ai-studio/prompts', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        title: 'Secret Internal Cinematography Prompt',
        category: 'AI Video Generation',
        promptText: 'INTERNAL ONLY SECRET RECIPE',
        linkedRequestId: aiReqId,
        approvedForClientView: false
      }
    });
    assert.equal(saveInternalPrompt.status, 200);

    const saveClientPrompt = await reqJson(baseUrl, '/api/admin/ai-studio/prompts', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        title: 'Client Launch Campaign Master Prompt',
        category: 'AI Prompt Engineering',
        promptText: 'Cinematic product reveal shot, studio key light, 45s pacing.',
        linkedRequestId: aiReqId,
        approvedForClientView: true
      }
    });
    assert.equal(saveClientPrompt.status, 200);

    const clientViewCheck = await reqJson(baseUrl, '/api/ai-studio/requests', { cookie: client.cookie });
    assert.equal(clientViewCheck.status, 200);
    const seenByClient = clientViewCheck.data.requests.find((r) => r.id === aiReqId);
    assert.equal(seenByClient.approvedPrompts.length, 1);
    assert.equal(seenByClient.approvedPrompts[0].title, 'Client Launch Campaign Master Prompt');
    passed++;

    // 8. Admin Quotes with Custom Payment Terms + External Tool Cost Approval Flow
    const quoteRes = await reqJson(baseUrl, `/api/admin/ai-studio/requests/${aiReqId}/review`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        action: 'QUOTE',
        feasibilityNotes: 'Feasible using Veo Studio Verified + post grading',
        selectedTools: ['Veo Studio Verified'],
        estimatedHours: 6,
        serviceChargeInr: 4000,
        externalToolCostInr: 1000,
        paymentTerms: 'PARTIAL_ADVANCE',
        advancePercent: 40,
        limitationsNotice: 'Text overlays rendered in post-production for maximum crispness.'
      }
    });
    assert.equal(quoteRes.status, 200);
    assert.equal(quoteRes.data.request.totalPriceInr, 5000);
    assert.equal(quoteRes.data.request.advanceAmountInr, 2000);

    // Block accepting quote if external costs not explicitly approved
    const unapprovedExt = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/quotation-response`, {
      method: 'POST',
      cookie: client.cookie,
      body: { decision: 'ACCEPT', approveExternalCosts: false }
    });
    assert.equal(unapprovedExt.status, 400);

    const acceptQuote = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/quotation-response`, {
      method: 'POST',
      cookie: client.cookie,
      body: { decision: 'ACCEPT', approveExternalCosts: true }
    });
    assert.equal(acceptQuote.status, 200);
    assert.equal(acceptQuote.data.request.status, 'ACCEPTED');
    passed++;

    // 9. Advance & Balance Payments + Server Verification
    const payOrder1 = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/payment-order`, {
      method: 'POST',
      cookie: client.cookie,
      body: { paymentStage: 'ADVANCE', gateway: 'upi_qr' }
    });
    assert.equal(payOrder1.status, 201);
    assert.equal(payOrder1.data.payment.amount_inr, 2000);
    const p1Id = payOrder1.data.payment.id;

    await reqJson(baseUrl, `/api/ai-studio/payments/${p1Id}/utr`, {
      method: 'POST',
      cookie: client.cookie,
      body: { utrNumber: 'UTR9988776655' }
    });
    const p1Verify = await reqJson(baseUrl, `/api/admin/ai-studio/payments/${p1Id}/verify`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { action: 'APPROVE' }
    });
    assert.equal(p1Verify.status, 200);
    assert.equal(p1Verify.data.request.status, 'ACTIVE');
    assert.equal(p1Verify.data.request.collectedAmountInr, 2000);

    const payOrder2 = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/payment-order`, {
      method: 'POST',
      cookie: client.cookie,
      body: { paymentStage: 'BALANCE', gateway: 'upi_qr' }
    });
    assert.equal(payOrder2.status, 201);
    assert.equal(payOrder2.data.payment.amount_inr, 3000);
    const p2Verify = await reqJson(baseUrl, `/api/admin/ai-studio/payments/${payOrder2.data.payment.id}/verify`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { action: 'APPROVE' }
    });
    assert.equal(p2Verify.status, 200);
    assert.equal(p2Verify.data.request.collectedAmountInr, 5000);
    passed++;

    // 10. Employee Assignment, Strict PII Isolation, & Isolated Chats
    const assignRes = await reqJson(baseUrl, `/api/admin/ai-studio/requests/${aiReqId}/assign`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { employeeId: empId, adminInstructions: 'Render at 1080p then export final MP4' }
    });
    assert.equal(assignRes.status, 200);

    const empView = await reqJson(baseUrl, '/api/ai-studio/requests', { cookie: employee.cookie });
    assert.equal(empView.status, 200);
    assert.equal(empView.data.requests.length, 1);
    assert.equal(empView.data.requests[0].clientEmail, undefined);
    assert.equal(empView.data.requests[0].totalPriceInr, undefined);

    // Chat Isolation: Employee blocked from CLIENT_ADMIN; Other client blocked from CLIENT_ADMIN; Employee allowed ADMIN_EMPLOYEE
    const empForbiddenClientChat = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/messages/CLIENT_ADMIN`, { cookie: employee.cookie });
    assert.equal(empForbiddenClientChat.status, 403);
    const otherClientForbidden = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/messages/CLIENT_ADMIN`, { cookie: otherClient.cookie });
    assert.equal(otherClientForbidden.status, 403);

    const empSendInternal = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/messages/ADMIN_EMPLOYEE`, {
      method: 'POST',
      cookie: employee.cookie,
      body: { body: 'First draft lighting check ready.' }
    });
    assert.equal(empSendInternal.status, 201);
    passed++;

    // 11. Workspace Versions -> Deliver -> Client Approves -> COMPLETED
    const empDraft = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/workspace`, {
      method: 'POST',
      cookie: employee.cookie,
      body: {
        promptDrafts: 'Internal render seed 42',
        progressPercent: 80,
        submitForReview: true,
        newVersion: { label: 'v1 Draft', notes: 'Initial cut', resolution: '1080p', outputFormat: 'MP4', files: [] }
      }
    });
    assert.equal(empDraft.status, 200);
    assert.equal(empDraft.data.request.status, 'WAITING_ADMIN_REVIEW');

    const adminDeliver = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/workspace`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        deliverToClient: true,
        newVersion: {
          label: 'Final Delivery',
          notes: 'Mastered commercial video',
          resolution: '1080p',
          outputFormat: 'PNG Preview + Master',
          isFinalApproved: true,
          files: [{ name: 'final_frame.png', type: 'image/png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }]
        }
      }
    });
    assert.equal(adminDeliver.status, 200);
    assert.equal(adminDeliver.data.request.status, 'DELIVERED_PENDING_CLIENT');

    const clientApprove = await reqJson(baseUrl, `/api/ai-studio/requests/${aiReqId}/delivery-response`, {
      method: 'POST',
      cookie: client.cookie,
      body: { decision: 'APPROVE', rating: 5, feedback: 'Looks super clean!' }
    });
    assert.equal(clientApprove.status, 200);
    assert.equal(clientApprove.data.request.status, 'COMPLETED');
    assert.equal(clientApprove.data.request.progressPercent, 100);
    passed++;

    // 12. Dedicated Troubleshooting Request + Resolution Verification Guard + Analytics
    const trbCreate = await reqJson(baseUrl, '/api/ai-studio/requests', {
      method: 'POST',
      cookie: client.cookie,
      body: {
        requestType: 'TROUBLESHOOTING',
        selectedCategories: ['AI Tool Troubleshooting'],
        problemOrGoal: 'Webhook returning HTTP 429 during batch summarization',
        troubleshootingDetails: {
          toolName: 'n8n Workflow',
          toolWebsite: 'https://n8n.io',
          errorMessage: '429 Too Many Requests',
          expectedResult: 'Queued batch execution succeeds',
          currentResult: 'Fails after 5 items',
          deviceOs: 'Windows 11 / Docker',
          urgency: 'High'
        }
      }
    });
    assert.equal(trbCreate.status, 201);
    const trbId = trbCreate.data.request.id;

    // Must reject Resolved status without verified solutionNotes
    const prematureResolve = await reqJson(baseUrl, `/api/admin/ai-studio/requests/${trbId}/troubleshooting`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { ticketStatus: 'Resolved', confirmedResolved: true, solutionNotes: '' }
    });
    assert.equal(prematureResolve.status, 400);

    const validResolve = await reqJson(baseUrl, `/api/admin/ai-studio/requests/${trbId}/troubleshooting`, {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        ticketStatus: 'Resolved',
        possibleCause: 'Concurrent burst exceeded per-minute rate limit',
        reproductionSteps: 'Trigger webhook with 20 rows simultaneously',
        troubleshootingActions: 'Added SplitInBatches (size 3) + 1200ms Wait node',
        solutionNotes: 'Added batching & exponential backoff wait node in n8n.',
        finalResult: '20/20 rows processed with 0 errors',
        confirmedResolved: true
      }
    });
    assert.equal(validResolve.status, 200);
    assert.equal(validResolve.data.request.status, 'DELIVERED_PENDING_CLIENT');

    await reqJson(baseUrl, `/api/ai-studio/requests/${trbId}/delivery-response`, {
      method: 'POST',
      cookie: client.cookie,
      body: { decision: 'APPROVE', rating: 5, feedback: 'Fixed cleanly!' }
    });

    const analyticsRes = await reqJson(baseUrl, '/api/admin/ai-studio/analytics', { cookie: admin.cookie });
    assert.equal(analyticsRes.status, 200);
    const m = analyticsRes.data.metrics;
    assert.equal(m.totalAiRequests, 2);
    assert.equal(m.completedAiProjects, 2);
    assert.equal(m.aiTroubleshootingRequests, 1);
    assert.equal(m.resolvedIssues, 1);
    assert.equal(m.aiServiceRevenueInr, 5000);
    assert.equal(m.externalAiToolCostsInr, 1000);
    assert.equal(m.netAiServiceRevenueInr, 4000);
    passed++;

    console.log(`AI Studio Verification Complete: ${passed}/${passed} checks PASSED`);
  } finally {
    await new Promise((r) => server.close(r));
    cleanupTestDb();
  }
}

run().catch((err) => {
  console.error('AI Studio Verification FAILED:', err);
  process.exit(1);
});
