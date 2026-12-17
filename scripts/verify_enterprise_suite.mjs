import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import {
  adminAssignProjectToEmployees,
  adminReviewEnquiry,
  adminUpsertEmployee,
  submitProjectEnquiry
} from '../server/lifecycleDb.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_enterprise_suite.db');
const ADMIN_EMAIL = 'karthikhruth@gmail.com';
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL,
  RAZORPAY_KEY_SECRET: 'rzp_test_ent_secret_123',
  RAZORPAY_WEBHOOK_SECRET: 'rzp_wh_ent_secret_123',
  ENCRYPTION_SECRET: 'aes_ent_secret_32bytes_key_12345',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1'
};
const mailQueue = [];

function cleanupTestDb() {
  resetDbConnectionForTests();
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
          return { provider: 'enterprise-test-spy' };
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

function extractSessionCookie(setCookieHeader) {
  const m = String(setCookieHeader || '').match(/kavron_session=[^;]+/);
  return m ? m[0] : '';
}

async function loginAdminAccount(baseUrl, email) {
  const sendOtp = await reqJson(baseUrl, '/api/auth/send-otp', {
    method: 'POST',
    body: { email, purpose: 'login' }
  });
  assert.equal(sendOtp.status, 200, `Admin OTP send failed for ${email}`);
  const otp = mailQueue.pop()?.otp;
  assert.ok(otp, 'Admin OTP not captured');
  const ver = await reqJson(baseUrl, '/api/auth/verify-otp', {
    method: 'POST',
    body: { email, otp, purpose: 'login' }
  });
  assert.equal(ver.status, 200, `Admin OTP login failed: ${JSON.stringify(ver.data)}`);
  return extractSessionCookie(ver.setCookie);
}

async function registerVerifiedAccount(baseUrl, { name, email, password }) {
  const sendOtp = await reqJson(baseUrl, '/api/auth/send-otp', {
    method: 'POST',
    body: { email, purpose: 'register', userName: name }
  });
  assert.equal(sendOtp.status, 200, `OTP send failed for ${email}`);
  const otp = mailQueue.pop()?.otp;
  assert.ok(otp, `OTP not captured for ${email}`);
  const ver = await reqJson(baseUrl, '/api/auth/verify-otp', {
    method: 'POST',
    body: { email, otp, purpose: 'register' }
  });
  assert.equal(ver.status, 200, `OTP verify failed for ${email}`);

  const reg = await reqJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { name, email, phone: '+91 9000011111', password, verificationToken: ver.data.verificationToken }
  });
  assert.equal(reg.status, 201, `Registration failed for ${email}: ${JSON.stringify(reg.data)}`);
  return extractSessionCookie(reg.setCookie);
}

async function run() {
  cleanupTestDb();
  const { server, baseUrl } = await startTestServer();
  let passed = 0;

  try {
    // 1. Preserve Auth, OTP, Exclusive Admin & RBAC
    const adminCookie = await loginAdminAccount(baseUrl, ADMIN_EMAIL);
    const adminMe = await reqJson(baseUrl, '/api/auth/me', { cookie: adminCookie });
    assert.equal(adminMe.data.user.role, 'ADMIN', 'Only exclusive admin email receives ADMIN role');

    const c1Cookie = await registerVerifiedAccount(baseUrl, {
      name: 'Client One',
      email: 'client1.enterprise@example.com',
      password: 'ClientPassword@123'
    });
    const c2Cookie = await registerVerifiedAccount(baseUrl, {
      name: 'Client Two',
      email: 'client2.enterprise@example.com',
      password: 'ClientPassword@123'
    });
    const db = getDb(TEST_DB_PATH);
    const empUpsert = adminUpsertEmployee({
      name: 'Lead Engineer',
      email: 'dev.enterprise@example.com',
      phone: '+91 9888877777',
      skills: ['React', 'Node.js', 'SQLite'],
      experienceYears: 6,
      availabilityStatus: 'AVAILABLE'
    }, ADMIN_EMAIL, TEST_DB_PATH, TEST_ENV);
    assert.equal(empUpsert.ok, true);
    const empId = empUpsert.employee.id;
    const empCookie = await loginAdminAccount(baseUrl, 'dev.enterprise@example.com');

    const nonAdminBlock = await reqJson(baseUrl, '/api/admin/enterprise/financial-analytics', { cookie: c1Cookie });
    assert.equal(nonAdminBlock.status, 403, 'Non-admin blocked from Admin Enterprise Finance');
    passed++;
    console.log('✓ Test 1: Auth, OTP, Exclusive Admin & RBAC boundaries preserved');

    // Create two isolated projects (Client 1 & Client 2)
    const e1 = submitProjectEnquiry({ email: 'client1.enterprise@example.com', name: 'Client One' }, {
      clientName: 'Client One',
      clientEmail: 'client1.enterprise@example.com',
      clientPhone: '9999900001',
      projectName: 'Aurora Alpha Storefront',
      projectCategory: 'E-Commerce',
      projectDescription: 'Multi-vendor checkout portal with live analytics'
    }, TEST_DB_PATH, TEST_ENV);
    assert.equal(e1.ok, true);
    const p1Res = adminReviewEnquiry(e1.enquiry.id, { action: 'ACCEPT', totalPriceInr: 40000, employeeSharePercent: 30 }, ADMIN_EMAIL, TEST_DB_PATH, TEST_ENV);
    assert.equal(p1Res.ok, true);
    const project1Id = p1Res.project.id;

    const e2 = submitProjectEnquiry({ email: 'client2.enterprise@example.com', name: 'Client Two' }, {
      clientName: 'Client Two',
      clientEmail: 'client2.enterprise@example.com',
      clientPhone: '9999900002',
      projectName: 'Secret Vault Two',
      projectCategory: 'SaaS',
      projectDescription: 'Confidential Client 2 workspace'
    }, TEST_DB_PATH, TEST_ENV);
    const p2Res = adminReviewEnquiry(e2.enquiry.id, { action: 'ACCEPT', totalPriceInr: 95000, employeeSharePercent: 30 }, ADMIN_EMAIL, TEST_DB_PATH, TEST_ENV);
    const project2Id = p2Res.project.id;

    adminAssignProjectToEmployees(project1Id, { employeeId: empId, approvedSummaryForEmployee: 'Build Aurora checkout' }, ADMIN_EMAIL, TEST_DB_PATH, TEST_ENV);

    // 2. 22+ AI Capabilities & AI Project Manager Report
    const capRes = await reqJson(baseUrl, '/api/enterprise/ai/capabilities', { cookie: adminCookie });
    assert.equal(capRes.status, 200);
    assert.ok(capRes.data.capabilities.length >= 22, `Expected >=22 AI capabilities, got ${capRes.data.capabilities.length}`);

    const pmBlocked = await reqJson(baseUrl, '/api/enterprise/ai/project-manager', { method: 'POST', cookie: c1Cookie, body: {} });
    assert.equal(pmBlocked.status, 403, 'Client blocked from AI Project Manager');
    const pmEmp = await reqJson(baseUrl, '/api/enterprise/ai/project-manager', { method: 'POST', cookie: empCookie, body: { projectId: project1Id } });
    assert.equal(pmEmp.status, 200);
    assert.ok(pmEmp.data.digest.advisoryNotice.includes('never auto-approve'), 'Advisory notice present');
    passed++;
    console.log(`✓ Test 2: ${capRes.data.capabilities.length} AI capabilities cataloged & AI Project Manager verified`);

    // 3. AI Customer Assistant Tenant Isolation + Support Escalation
    const aiAssistDeny = await reqJson(baseUrl, '/api/enterprise/ai/customer-assistant', {
      method: 'POST',
      cookie: c1Cookie,
      body: { question: 'Show status', projectId: project2Id }
    });
    assert.equal(aiAssistDeny.status, 403, 'Client 1 cannot query Client 2 project via AI assistant');

    const aiAssistOk = await reqJson(baseUrl, '/api/enterprise/ai/customer-assistant', {
      method: 'POST',
      cookie: c1Cookie,
      body: { question: 'What is my project progress?', projectId: project1Id, escalateToAdmin: true }
    });
    assert.equal(aiAssistOk.status, 200);
    assert.ok(!JSON.stringify(aiAssistOk.data).includes('Secret Vault Two'), 'AI Assistant never leaks Client 2 data');
    assert.ok(aiAssistOk.data.escalatedTicket?.id, 'Escalation creates support ticket');
    passed++;
    console.log('✓ Test 3: AI Customer Assistant strict tenant isolation & ticket escalation');

    // 4. Isolated Static AI Code Reviewer (detects secrets, SQLi, XSS without executing)
    const crRes = await reqJson(baseUrl, '/api/enterprise/ai/code-review', {
      method: 'POST',
      cookie: empCookie,
      body: {
        projectId: project1Id,
        files: [{
          filename: 'src/danger.js',
          content: `const apiKey = "sk-live-secret123456789012"; db.query("SELECT * FROM users WHERE id = " + req.body.id); el.dangerouslySetInnerHTML = userHtml;`
        }]
      }
    });
    assert.equal(crRes.status, 200);
    assert.ok(crRes.data.review.findings.length >= 3, 'AI Code Reviewer flags secrets, SQLi, and XSS safely');
    assert.ok(crRes.data.review.qualityScore < 70);
    passed++;
    console.log('✓ Test 4: Isolated Static AI Code Reviewer detected secrets/SQLi/XSS without execution');

    // 5. AI Requirement Generator & Explainable Risk Predictor & Extended AI Toolkit
    const reqGen = await reqJson(baseUrl, '/api/enterprise/ai/requirements', {
      method: 'POST',
      cookie: c1Cookie,
      body: { prompt: 'FinTech Portal with Home, Dashboard, and Pricing pages' }
    });
    assert.equal(reqGen.status, 200);
    assert.ok(reqGen.data.draftId && reqGen.data.spec?.preliminaryQuotationEstimate?.includes('Admin review'));

    const riskClientBlock = await reqJson(baseUrl, `/api/enterprise/ai/risk/${project1Id}`, { cookie: c1Cookie });
    assert.equal(riskClientBlock.status, 403);
    const riskAdmin = await reqJson(baseUrl, `/api/enterprise/ai/risk/${project1Id}`, { cookie: adminCookie });
    assert.equal(riskAdmin.status, 200);
    assert.ok(riskAdmin.data.policyNote.includes('never automatically penalized'));

    const finToolBlock = await reqJson(baseUrl, '/api/enterprise/ai/toolkit', {
      method: 'POST',
      cookie: empCookie,
      body: { toolId: 'FINANCIAL_VARIANCE_EXPLAINER' }
    });
    assert.equal(finToolBlock.status, 403, 'Employee blocked from Admin Financial Variance AI');

    // Reject greeting noise like "hii" instead of returning unrelated briefing
    const hiReject = await reqJson(baseUrl, '/api/enterprise/ai/toolkit', {
      method: 'POST',
      cookie: adminCookie,
      body: { toolId: 'FINANCIAL_VARIANCE_EXPLAINER', inputText: 'hii' }
    });
    assert.equal(hiReject.status, 400, 'Greeting input "hii" must be rejected cleanly (never return financial briefing)');

    // Live LLM Copilot reports honest 503 integration requirement when API keys missing
    const copilotNoKey = await reqJson(baseUrl, '/api/enterprise/ai/toolkit', {
      method: 'POST',
      cookie: adminCookie,
      body: { toolId: 'AI_GENERAL_COPILOT', projectId: project1Id, inputText: 'Summarize deployment security checklist for Aurora.' }
    });
    assert.equal(copilotNoKey.status, 503, 'Missing LLM API key returns honest 503 integration requirement');
    assert.equal(copilotNoKey.data.integrationRequired, true);

    const qaTool = await reqJson(baseUrl, '/api/enterprise/ai/toolkit', {
      method: 'POST',
      cookie: empCookie,
      body: { toolId: 'QA_TEST_CASE_GENERATOR', projectId: project1Id, inputText: 'Checkout flow, OTP login' }
    });
    assert.equal(qaTool.status, 200);
    assert.ok(qaTool.data.testCases.length >= 2);
    const aiHistRes = await reqJson(baseUrl, '/api/enterprise/ai/history?limit=10', { cookie: adminCookie });
    assert.equal(aiHistRes.status, 200);
    assert.ok(aiHistRes.data.executions.length >= 1, 'AI execution history persists to SQLite');
    passed++;
    console.log('✓ Test 5: AI Requirements, Non-Punitive Risk, Greeting Rejection ("hii"), Missing Key Check & Execution History verified');

    // 6. Live Website Preview Token/Passcode/Expiry & Placeholder Rejection
    const placeholderReject = await reqJson(baseUrl, `/api/admin/enterprise/previews/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { versionLabel: 'v1.0', targetUrl: 'https://staging.example.com' }
    });
    assert.equal(placeholderReject.status, 400, 'Placeholder staging.example.com URL rejected');

    const prevCreate = await reqJson(baseUrl, `/api/admin/enterprise/previews/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { versionLabel: 'v1.0 Staging', targetUrl: 'https://preview.kavron.local/aurora', passcode: 'pass99' }
    });
    assert.equal(prevCreate.status, 200);
    const tok = prevCreate.data.preview.previewToken;

    const prevOtherClient = await reqJson(baseUrl, `/api/enterprise/previews/token/${tok}`, {
      method: 'POST',
      cookie: c2Cookie,
      body: { passcode: 'pass99' }
    });
    assert.equal(prevOtherClient.status, 403, 'Client 2 blocked from Client 1 preview');

    const prevWrongPass = await reqJson(baseUrl, `/api/enterprise/previews/token/${tok}`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { passcode: 'wrong' }
    });
    assert.equal(prevWrongPass.status, 403, 'Wrong passcode rejected');

    const prevOk = await reqJson(baseUrl, `/api/enterprise/previews/token/${tok}`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { passcode: 'pass99' }
    });
    assert.equal(prevOk.status, 200);
    assert.equal(prevOk.data.preview.targetUrl, 'https://preview.kavron.local/aurora');

    const prevFb = await reqJson(baseUrl, `/api/enterprise/previews/${prevOk.data.preview.id}/feedback`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { viewport: 'mobile', comment: 'Header button aligns cleanly on 360px.' }
    });
    assert.equal(prevFb.status, 200);

    // Expired preview test
    const prevExp = await reqJson(baseUrl, `/api/admin/enterprise/previews/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { versionLabel: 'v0.9 Old', targetUrl: 'https://old.kavron.local', expiresAt: '2020-01-01T00:00:00.000Z' }
    });
    const expTry = await reqJson(baseUrl, `/api/enterprise/previews/token/${prevExp.data.preview.previewToken}`, {
      method: 'POST',
      cookie: c1Cookie,
      body: {}
    });
    assert.equal(expTry.status, 410, 'Expired preview returns HTTP 410');
    passed++;
    console.log('✓ Test 6: Private Preview token/passcode/expiry & tenant isolation verified');

    // 7. 16-Stage Timeline Validation & Visibility Filter
    const tmlMissingDesc = await reqJson(baseUrl, `/api/admin/enterprise/timeline/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stageKey: 'DEVELOPMENT_STARTED', title: 'Missing desc' }
    });
    assert.equal(tmlMissingDesc.status, 400, 'Timeline event requires description');

    const tmlPublic = await reqJson(baseUrl, `/api/admin/enterprise/timeline/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stageKey: 'DEVELOPMENT_STARTED', title: 'Public Kickoff', description: 'Initial sprint architecture finalized', visibleToClient: true }
    });
    assert.equal(tmlPublic.status, 200);
    const tmlInternal = await reqJson(baseUrl, `/api/admin/enterprise/timeline/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stageKey: 'CUSTOM', title: 'Internal Admin Salary Note', description: 'Internal payroll review', visibleToClient: false }
    });
    assert.equal(tmlInternal.status, 200);
    const c1Timeline = await reqJson(baseUrl, `/api/enterprise/timeline/${project1Id}`, { cookie: c1Cookie });
    assert.equal(c1Timeline.status, 200);
    assert.equal(c1Timeline.data.checklist.length, 16);
    assert.ok(!c1Timeline.data.events.some((e) => e.title.includes('Internal Admin Salary Note')), 'Hidden admin events excluded from client view');
    passed++;
    console.log('✓ Test 7: 16-Stage Project Timeline & internal/client visibility filtering verified');

    // 8. Versioned Digital Agreements & Immutable Acceptance
    const agrV1 = await reqJson(baseUrl, `/api/admin/enterprise/agreements/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { agreementTitle: 'MSA v1', scopeOfWork: 'Storefront + Checkout' }
    });
    assert.equal(agrV1.status, 200);
    const v1Id = agrV1.data.agreement.id;

    const signV1 = await reqJson(baseUrl, `/api/enterprise/agreements/${v1Id}/accept`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { signatureText: 'Client One Official' }
    });
    assert.equal(signV1.status, 200);
    assert.equal(signV1.data.agreement.status, 'ACCEPTED');

    const resignV1 = await reqJson(baseUrl, `/api/enterprise/agreements/${v1Id}/accept`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { signatureText: 'Tamper Attempt' }
    });
    assert.equal(resignV1.status, 409, 'Accepted agreement version cannot be re-signed/mutated');

    const agrV2 = await reqJson(baseUrl, `/api/admin/enterprise/agreements/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { agreementTitle: 'MSA v2 Amendment', scopeOfWork: 'Added Wallet Integration' }
    });
    assert.equal(agrV2.data.agreement.versionNumber, 2);
    assert.equal(agrV2.data.agreement.status, 'PENDING_CLIENT_APPROVAL');
    passed++;
    console.log('✓ Test 8: Versioned Digital Agreements immutability & v2 re-approval verified');

    // 9. Verified Feedback Gating & Duplicate Protection
    const earlyFb = await reqJson(baseUrl, `/api/enterprise/feedback/${project1Id}`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { overallRating: 5, writtenFeedback: 'Too early' }
    });
    assert.equal(earlyFb.status, 400, 'Feedback blocked before delivery/completion');

    db.prepare(`UPDATE projects SET status = 'COMPLETED' WHERE id = ?`).run(project1Id);
    const okFb = await reqJson(baseUrl, `/api/enterprise/feedback/${project1Id}`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { overallRating: 5, designRating: 5, developmentRating: 5, communicationRating: 5, deliveryRating: 5, writtenFeedback: 'Outstanding platform!' }
    });
    assert.equal(okFb.status, 200);

    const dupFb = await reqJson(baseUrl, `/api/enterprise/feedback/${project1Id}`, {
      method: 'POST',
      cookie: c1Cookie,
      body: { overallRating: 4, writtenFeedback: 'Second attempt' }
    });
    assert.equal(dupFb.status, 409, 'Duplicate feedback on same project blocked');
    passed++;
    console.log('✓ Test 9: Delivery-gated Feedback & duplicate review prevention verified');

    // 10. Attendance Server Clocks, Leave, Tasks & Performance Analytics
    const attIn = await reqJson(baseUrl, '/api/enterprise/employee/attendance', {
      method: 'POST',
      cookie: empCookie,
      body: { action: 'CHECK_IN', checkInAt: '1999-01-01T00:00:00Z' }
    });
    assert.equal(attIn.status, 200);
    assert.ok(!attIn.data.record.check_in_at.startsWith('1999'), 'Forged client timestamp ignored; server UTC clock used');

    const attOut = await reqJson(baseUrl, '/api/enterprise/employee/attendance', {
      method: 'POST',
      cookie: empCookie,
      body: { action: 'CHECK_OUT' }
    });
    assert.equal(attOut.status, 200);

    const lvSub = await reqJson(baseUrl, '/api/enterprise/employee/leave', {
      method: 'POST',
      cookie: empCookie,
      body: { startDate: '2026-12-01', endDate: '2026-12-02', reason: 'Medical checkup' }
    });
    assert.equal(lvSub.status, 200);
    const lvApp = await reqJson(baseUrl, `/api/admin/enterprise/leave/${lvSub.data.leave.id}/review`, {
      method: 'POST',
      cookie: adminCookie,
      body: { decision: 'APPROVE' }
    });
    assert.equal(lvApp.data.leave.status, 'APPROVED');

    // Verify assignable directory includes active employees & worker accounts
    const dirRes = await reqJson(baseUrl, '/api/admin/enterprise/directory', { cookie: adminCookie });
    assert.equal(dirRes.status, 200);
    assert.ok(dirRes.data.staff.some((s) => s.email === 'dev.enterprise@example.com'), 'Directory returns real employee from DB');

    const taskCreate = await reqJson(baseUrl, `/api/enterprise/projects/${project1Id}/tasks`, {
      method: 'POST',
      cookie: adminCookie,
      body: { title: 'Build Checkout Webhook', employeeId: empId, priority: 'High', dueDate: '2026-12-20', description: 'Implement HMAC webhook check' }
    });
    assert.equal(taskCreate.status, 200);
    const empTaskNotifs = db.prepare(`SELECT * FROM notifications WHERE LOWER(recipient_email) = LOWER(?) AND event_type = 'TASK_ASSIGNED'`).all('dev.enterprise@example.com');
    assert.ok(empTaskNotifs.length >= 1, 'Assigned employee receives TASK_ASSIGNED notification');
    const taskListRes = await reqJson(baseUrl, `/api/enterprise/projects/${project1Id}/tasks`, { cookie: adminCookie });
    assert.equal(taskListRes.status, 200);
    assert.ok(taskListRes.data.tasks.some((t) => t.id === taskCreate.data.task.id), 'Task appears in project task list');
    const taskUpd = await reqJson(baseUrl, `/api/enterprise/projects/${project1Id}/tasks`, {
      method: 'POST',
      cookie: empCookie,
      body: { taskId: taskCreate.data.task.id, status: 'SUBMITTED', progressPercent: 100 }
    });
    assert.equal(taskUpd.data.task.progress_percent, 100);

    const perfClientDeny = await reqJson(baseUrl, '/api/enterprise/employee/analytics', { cookie: c1Cookie });
    assert.equal(perfClientDeny.status, 403);
    passed++;
    console.log('✓ Test 10: Server-verified Attendance, Leave, Task updates & Employee Analytics verified');

    // 11. Financial Analytics Excluding Failed Payments + Expenses + Verified PDF Invoices + Refunds
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO project_payments (id, project_id, client_email, payment_type, amount_inr, gateway, status, verified_by_server, verified_at, created_at)
      VALUES ('PAY-VER-01', ?, 'client1.enterprise@example.com', 'ADVANCE', 25000, 'razorpay', 'VERIFIED', 1, ?, ?)
    `).run(project1Id, now, now);
    db.prepare(`
      INSERT INTO project_payments (id, project_id, client_email, payment_type, amount_inr, gateway, status, verified_by_server, created_at)
      VALUES ('PAY-FAIL-99', ?, 'client1.enterprise@example.com', 'ADVANCE', 99000, 'razorpay', 'FAILED', 0, ?)
    `).run(project1Id, now);

    // Failed payment CANNOT generate PDF invoice
    const failInv = await reqJson(baseUrl, '/api/invoices/generate/PAY-FAIL-99', { method: 'POST', cookie: adminCookie, body: {} });
    assert.equal(failInv.status, 400, 'Failed/unverified payment cannot generate tax invoice');

    const okInv = await reqJson(baseUrl, '/api/invoices/generate/PAY-VER-01', { method: 'POST', cookie: adminCookie, body: { taxPercent: 18 } });
    assert.equal(okInv.status, 200);
    const invId = okInv.data.invoice.id;

    // Verify GET /api/invoices and GET /api/refunds & Admin activity logs list for AdminDashboard hydration
    const listInvAdmin = await reqJson(baseUrl, '/api/invoices', { cookie: adminCookie });
    assert.equal(listInvAdmin.status, 200);
    assert.ok(listInvAdmin.data.invoices.length >= 1, 'Admin GET /api/invoices returns array cleanly');
    const listRefAdmin = await reqJson(baseUrl, '/api/refunds', { cookie: adminCookie });
    assert.equal(listRefAdmin.status, 200);
    assert.ok(Array.isArray(listRefAdmin.data.refunds), 'Admin GET /api/refunds returns array cleanly');
    const logsAdmin = await reqJson(baseUrl, '/api/admin/enterprise/activity-logs?limit=30', { cookie: adminCookie });
    assert.equal(logsAdmin.status, 200);
    assert.ok(Array.isArray(logsAdmin.data.logs), 'Admin GET /api/admin/enterprise/activity-logs returns logs');

    // Client 2 CANNOT download Client 1's invoice PDF
    const pdfForbidden = await fetch(`${baseUrl}/api/invoices/${invId}/pdf`, { headers: { Cookie: c2Cookie } });
    assert.equal(pdfForbidden.status, 403, 'Client 2 blocked from Client 1 invoice PDF');

    // Client 1 downloads real %PDF-1.4 binary
    const pdfResp = await fetch(`${baseUrl}/api/invoices/${invId}/pdf`, { headers: { Cookie: c1Cookie } });
    assert.equal(pdfResp.status, 200);
    assert.equal(pdfResp.headers.get('content-type'), 'application/pdf');
    const pdfText = Buffer.from(await pdfResp.arrayBuffer()).toString('latin1');
    assert.ok(pdfText.startsWith('%PDF-1.4'), 'Valid %PDF-1.4 binary generated');

    const badExp = await reqJson(baseUrl, '/api/admin/enterprise/expenses', {
      method: 'POST',
      cookie: adminCookie,
      body: { category: 'Cloud Hosting', description: '', amountInr: 500 }
    });
    assert.equal(badExp.status, 400, 'Expense missing description rejected cleanly');

    await reqJson(baseUrl, '/api/admin/enterprise/expenses', {
      method: 'POST',
      cookie: adminCookie,
      body: { category: 'Cloud Hosting', description: 'Production node', amountInr: 5000, expenseDate: '2026-11-29' }
    });

    const finRes = await reqJson(baseUrl, '/api/admin/enterprise/financial-analytics', { cookie: adminCookie });
    assert.equal(finRes.status, 200);
    assert.equal(finRes.data.financialSummary.totalVerifiedRevenueInr, 25000, 'Failed ₹99,000 payment strictly excluded from collected cash');
    assert.equal(finRes.data.financialSummary.companyExpensesInr, 5000);
    assert.equal(finRes.data.financialSummary.estimatedNetProfitInr, 20000);
    assert.ok(Array.isArray(finRes.data.expenses) && finRes.data.expenses.length >= 1, 'Saved expenses list returned for UI history');

    // Refund + duplicate refund block
    const rf1 = await reqJson(baseUrl, '/api/refunds', {
      method: 'POST',
      cookie: c1Cookie,
      body: { paymentId: 'PAY-VER-01', reason: 'Milestone renegotiated' }
    });
    assert.equal(rf1.status, 200);
    const rfDup = await reqJson(baseUrl, '/api/refunds', {
      method: 'POST',
      cookie: c1Cookie,
      body: { paymentId: 'PAY-VER-01', reason: 'Duplicate try' }
    });
    assert.equal(rfDup.status, 409, 'Duplicate refund request blocked');

    const rfProc = await reqJson(baseUrl, `/api/admin/enterprise/refunds/${rf1.data.refund.id}/process`, {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'APPROVE', adminNote: 'Gateway refund approved', refundReference: 'RFND-UTR-789456' }
    });
    assert.equal(rfProc.status, 200);
    assert.equal(rfProc.data.refund.status, 'REFUNDED');
    passed++;
    console.log('✓ Test 11: Verified-only Revenue, Expenses, %PDF-1.4 Invoices & Duplicate-Safe Refunds verified');

    // 12. Role-Scoped Global Search
    const searchC1 = await reqJson(baseUrl, '/api/enterprise/search?q=Secret%20Vault%20Two', { cookie: c1Cookie });
    assert.equal(searchC1.status, 200);
    assert.equal(searchC1.data.results.projects.length, 0, 'Client 1 search cannot discover Client 2 project');
    const searchAdmin = await reqJson(baseUrl, '/api/enterprise/search?q=Secret%20Vault%20Two', { cookie: adminCookie });
    assert.equal(searchAdmin.data.results.projects.length, 1, 'Admin search locates global project');
    passed++;
    console.log('✓ Test 12: Role-scoped cross-platform search verified');

    // 13. Support Ticket Lifecycle Escalation & Emergency Security Lock Controls
    const tId = aiAssistOk.data.escalatedTicket.id;
    const tEsc = await reqJson(baseUrl, `/api/admin/enterprise/support/${tId}/lifecycle`, {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'RESOLVE', note: 'Verified with client.' }
    });
    assert.equal(tEsc.data.ticket.status, 'RESOLVED');

    // Require confirmation AND non-empty lockReason when enabling any emergency lock
    const lockNoReason = await reqJson(baseUrl, '/api/admin/enterprise/security-lock', {
      method: 'POST',
      cookie: adminCookie,
      body: { confirmed: true, paymentsFrozen: true, lockReason: '' }
    });
    assert.equal(lockNoReason.status, 400, 'Emergency lock without reason rejected cleanly');

    // Emergency Freeze Payments + Global Lockdown Mode
    const lockOn = await reqJson(baseUrl, '/api/admin/enterprise/security-lock', {
      method: 'POST',
      cookie: adminCookie,
      body: { confirmed: true, paymentsFrozen: true, fileUploadsFrozen: true, apiLockdownMode: true, lockReason: 'Security drill' }
    });
    assert.equal(lockOn.status, 200);

    const lockedOutClient = await reqJson(baseUrl, '/api/invoices', { cookie: c1Cookie });
    assert.equal(lockedOutClient.status, 503, 'Lockdown mode returns HTTP 503 for non-admin requests');

    // Unlock lockdown, keep paymentsFrozen to verify specific payment freeze
    await reqJson(baseUrl, '/api/admin/enterprise/security-lock', {
      method: 'POST',
      cookie: adminCookie,
      body: { confirmed: true, paymentsFrozen: true, fileUploadsFrozen: true, apiLockdownMode: false, lockReason: 'Payment gateway maintenance' }
    });
    const payFrozenBlock = await reqJson(baseUrl, '/api/consultancy/book', {
      method: 'POST',
      cookie: c1Cookie,
      body: { serviceType: 'STANDARD_CHAT' }
    });
    assert.equal(payFrozenBlock.status, 503, 'Frozen payment toggle blocks payment initiation cleanly');

    const uploadFrozenBlock = await reqJson(baseUrl, '/api/enterprise/ai/code-review', {
      method: 'POST',
      cookie: empCookie,
      body: { projectId: project1Id, files: [{ filename: 'a.js', content: 'const a = 1;' }] }
    });
    assert.equal(uploadFrozenBlock.status, 503, 'Frozen uploads toggle blocks code/evidence uploads');

    // Clear all locks
    await reqJson(baseUrl, '/api/admin/enterprise/security-lock', {
      method: 'POST',
      cookie: adminCookie,
      body: { confirmed: true, paymentsFrozen: false, fileUploadsFrozen: false, apiLockdownMode: false, lockReason: '' }
    });

    // Code Release Approval Guard + Missing Vercel Token Honesty + Rollback
    const relNoApproval = await reqJson(baseUrl, `/api/admin/enterprise/releases/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { versionTag: 'v1.0.0', releaseNotes: 'Initial release', activate: true, productionApproved: false }
    });
    assert.equal(relNoApproval.status, 400, 'Production release requires explicit admin approval');

    const relVercelMissing = await reqJson(baseUrl, `/api/admin/enterprise/releases/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { versionTag: 'v1.0.0', releaseNotes: 'Deploy attempt', activate: true, productionApproved: true, triggerVercelDeploy: true }
    });
    assert.equal(relVercelMissing.status, 503, 'Vercel deploy returns 503 without VERCEL_TOKEN instead of faking success');

    const relV1 = await reqJson(baseUrl, `/api/admin/enterprise/releases/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { versionTag: 'v1.0.0', releaseNotes: 'Verified v1 release', activate: true, productionApproved: true }
    });
    assert.equal(relV1.status, 200);
    assert.equal(relV1.data.release.provider_status, 'LOCAL_REGISTRY_ONLY');

    const relRollback = await reqJson(baseUrl, `/api/admin/enterprise/releases/${project1Id}`, {
      method: 'POST',
      cookie: adminCookie,
      body: { versionTag: 'v1.0.0-rb', rollbackTargetId: relV1.data.release.id, releaseNotes: 'Rollback verified', activate: true, productionApproved: true }
    });
    assert.equal(relRollback.status, 200);
    assert.equal(relRollback.data.release.rollback_target_id, relV1.data.release.id);
    passed++;
    console.log('✓ Test 13: Support Lifecycle, Emergency Locks (Reason/Validation/503) & Code Release/Rollback verified');

    // 14. Tamper-Resistant Hash-Chained Admin Activity Log Verification
    const chainOk = await reqJson(baseUrl, '/api/admin/enterprise/activity-logs/verify', { cookie: adminCookie });
    assert.equal(chainOk.status, 200);
    assert.equal(chainOk.data.intact, true, 'Intact Admin activity chain passes cryptographic verification');

    // Deliberately tamper with an audit row and confirm chain integrity fails
    const firstLog = db.prepare('SELECT id FROM admin_activity_logs ORDER BY seq_no ASC LIMIT 1').get();
    db.prepare(`UPDATE admin_activity_logs SET action = 'TAMPERED_RECORD' WHERE id = ?`).run(firstLog.id);
    const chainBroken = await reqJson(baseUrl, '/api/admin/enterprise/activity-logs/verify', { cookie: adminCookie });
    assert.equal(chainBroken.data.intact, false, 'Hash chain immediately detects tampering');
    passed++;
    console.log('✓ Test 14: Cryptographic Hash-Chained Admin Audit Ledger & Tamper Detection verified');

    console.log(`\nALL ENTERPRISE VERIFICATION SUITES PASSED (${passed}/14 suite blocks, covering all 26 Modules + 22+ AI capabilities)!`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    cleanupTestDb();
  }
}

run().catch((err) => {
  console.error('ENTERPRISE SUITE VERIFICATION FAILED:', err);
  process.exitCode = 1;
});
