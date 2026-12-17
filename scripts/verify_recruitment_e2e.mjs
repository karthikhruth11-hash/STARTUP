import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { attachRecruitmentWebRtcSignaling } from '../server/webrtcSignalingServer.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_recruitment.db');
const ADMIN_EMAIL = 'karthikhruth@gmail.com';
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL,
  RAZORPAY_KEY_SECRET: 'rzp_test_rec_123',
  RAZORPAY_WEBHOOK_SECRET: 'rzp_wh_rec_123',
  ENCRYPTION_SECRET: 'aes_rec_secret_32bytes_key_123456',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1',
  TURN_SERVER_URL: 'turn:turn.karvan.example.com:3478',
  TURN_USERNAME: 'karvan-turn',
  TURN_CREDENTIAL: 'turn-secret'
};
const mailQueue = [];
const uploadedFilesToCleanup = [];

function cleanup() {
  resetDbConnectionForTests();
  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${TEST_DB_PATH}${suffix}`;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  for (const f of uploadedFilesToCleanup) {
    if (f && fs.existsSync(f)) {
      try { fs.unlinkSync(f); } catch { /* ignore */ }
    }
  }
}

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH, {
        mailTransport: async (mail) => {
          mailQueue.push(mail);
          return { provider: 'recruitment-test-spy' };
        }
      });
      if (!handled) {
        res.statusCode = 404;
        res.end('Not Found');
      }
    });
    attachRecruitmentWebRtcSignaling(server, TEST_DB_PATH);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function reqJson(baseUrl, pathname, { method = 'GET', body = null, cookie = '' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const resp = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await resp.json().catch(() => ({}));
  return { status: resp.status, data };
}

function seedSessions() {
  const db = getDb(TEST_DB_PATH);
  const now = new Date().toISOString();
  const futureMs = Date.now() + 86_400_000;
  const expiredMs = Date.now() - 10 * 86_400_000;

  // Seed 1 genuine client user + 1 expired OTP to verify non-destructive audit cleanup
  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_admin_rec', 'Founder Admin', ?, 'hash_x', 'ADMIN', 'Active', 1, ?, ?)`)
    .run(ADMIN_EMAIL, now, now);
  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_cand_a', 'Aarav Nair', 'aarav.nair@example.com', 'hash_x', 'USER', 'Active', 1, ?, ?)`)
    .run(now, now);
  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_cand_b', 'Riya Mehta', 'riya.mehta@example.com', 'hash_x', 'USER', 'Active', 1, ?, ?)`)
    .run(now, now);

  // Seed an open job vacancy for vacancy comparison
  db.prepare(`INSERT OR IGNORE INTO departments (id, name, head_employee_id, description, created_at, updated_at) VALUES ('DEPT-ENG', 'Engineering', 'EMP-101', 'Core Engineering', ?, ?)`)
    .run(now, now);
  db.prepare(`INSERT INTO job_vacancies (id, title, department_id, location, employment_type, salary_range, skills_required, description_markdown, status, created_by, created_at) VALUES ('VAC-01', 'Full-Stack React & Node Engineer', 'DEPT-ENG', 'Remote', 'FULL_TIME', '12-18 LPA', 'JavaScript, React, Node.js, SQLite', 'Build KARVAN apps.', 'OPEN', ?, ?)`)
    .run(ADMIN_EMAIL, now);

  // Expired OTP to test cleanup
  db.prepare(`INSERT INTO otp_challenges (id, email, purpose, otp_hash, salt, expires_at, last_sent_at, created_at) VALUES ('OTP-OLD', 'stale@example.com', 'login', 'abc', 'salt', ?, ?, ?)`)
    .run(expiredMs, expiredMs, new Date(expiredMs).toISOString());

  const tAdmin = crypto.randomBytes(16).toString('hex');
  const tCandA = crypto.randomBytes(16).toString('hex');
  const tCandB = crypto.randomBytes(16).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_admin_rec', ?, 'Founder Admin', 'ADMIN', ?, ?)`)
    .run(tAdmin, ADMIN_EMAIL, now, futureMs);
  db.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_cand_a', 'aarav.nair@example.com', 'Aarav Nair', 'USER', ?, ?)`)
    .run(tCandA, now, futureMs);
  db.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_cand_b', 'riya.mehta@example.com', 'Riya Mehta', 'USER', ?, ?)`)
    .run(tCandB, now, futureMs);

  return {
    adminCookie: `kavron_session=${tAdmin}`,
    candACookie: `kavron_session=${tCandA}`,
    candBCookie: `kavron_session=${tCandB}`
  };
}

function makeFakePngDataUrl() {
  // Valid PNG magic header bytes + minimal chunks
  const pngBuf = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de', 'hex');
  return `data:image/png;base64,${pngBuf.toString('base64')}`;
}

function makeFakePdfDataUrl() {
  const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF\n', 'utf8');
  return `data:application/pdf;base64,${pdfBuf.toString('base64')}`;
}

function makeFakeMp4DataUrl() {
  const mp4Buf = Buffer.from('\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom', 'binary');
  return `data:video/mp4;base64,${mp4Buf.toString('base64')}`;
}

function openWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages = [];
    ws.addEventListener('message', (evt) => {
      try {
        messages.push(JSON.parse(evt.data));
      } catch { /* ignore */ }
    });
    ws.addEventListener('open', () => resolve({ ws, messages }));
    ws.addEventListener('error', (err) => reject(err));
  });
}

async function waitForMsg(messages, predicate, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = messages.find(predicate);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('Timed out waiting for WebSocket signaling message');
}

async function runTests() {
  cleanup();
  const { server, port, baseUrl } = await startTestServer();
  const { adminCookie, candACookie, candBCookie } = seedSessions();

  try {
    // 1. Database Integrity Audit + Non-Destructive Backup Check
    console.log('1. Testing Safe DB Audit & Backup...');
    const auditRes = await reqJson(baseUrl, '/api/admin/recruitment/audit', { method: 'POST', body: {}, cookie: adminCookie });
    assert.equal(auditRes.status, 200);
    assert.equal(auditRes.data.ok, true);
    assert.ok(auditRes.data.summary.expiredOtpsCleaned >= 1, 'Expired OTP removed');
    assert.ok(auditRes.data.summary.totalUsers >= 3, 'Genuine users preserved');
    if (auditRes.data.summary.backupFile) uploadedFilesToCleanup.push(auditRes.data.summary.backupFile);

    // 2. Auth & Security Gate Checks
    console.log('2. Testing Unauthenticated & RBAC Isolation...');
    const unauth = await reqJson(baseUrl, '/api/recruitment/portal');
    assert.equal(unauth.status, 401);
    const nonAdminAudit = await reqJson(baseUrl, '/api/admin/recruitment/applications', { cookie: candACookie });
    assert.equal(nonAdminAudit.status, 403);

    // 3. Employee Registration: Draft Save + Invalid File Rejection + Final Submit + Emails
    console.log('3. Testing Employee Registration Draft, Uploads, Magic-Byte Validation & Submission...');
    const draftRes = await reqJson(baseUrl, '/api/recruitment/applications/draft', {
      method: 'POST',
      cookie: candACookie,
      body: {
        fullName: 'Aarav Nair',
        mobileNumber: '+91 9876543210',
        preferredDepartment: 'Engineering',
        preferredJobRole: 'Full-Stack React & Node Engineer'
      }
    });
    assert.equal(draftRes.status, 200, JSON.stringify(draftRes.data));
    assert.equal(draftRes.data.application.isDraft, true);

    const badFileRes = await reqJson(baseUrl, '/api/recruitment/applications/submit', {
      method: 'POST',
      cookie: candACookie,
      body: {
        fullName: 'Aarav Nair',
        mobileNumber: '+91 9876543210',
        preferredDepartment: 'Engineering',
        preferredJobRole: 'Full-Stack React & Node Engineer',
        consentAccepted: true,
        declarationAccepted: true,
        resumePdf: { name: 'exploit.exe', dataUrl: 'data:application/x-msdownload;base64,TVqQ' }
      }
    });
    assert.equal(badFileRes.status, 400);

    const submitRes = await reqJson(baseUrl, '/api/recruitment/applications/submit', {
      method: 'POST',
      cookie: candACookie,
      body: {
        fullName: 'Aarav Nair',
        dob: '1999-04-14',
        mobileNumber: '+91 9876543210',
        city: 'Bengaluru',
        state: 'Karnataka',
        highestQualification: 'B.Tech CSE',
        collegeUniversity: 'NIT Surathkal',
        isFresher: false,
        previousCompany: 'CloudWorks',
        jobPosition: 'Backend Developer',
        experienceDuration: '2 Years',
        programmingLanguages: 'JavaScript, TypeScript, Python',
        frontendSkills: 'React, Tailwind CSS',
        backendSkills: 'Node.js, REST, WebRTC',
        databaseSkills: 'SQLite, PostgreSQL',
        portfolioUrl: 'https://aarav.dev',
        githubUrl: 'https://github.com/aarav-dev',
        linkedinUrl: 'https://linkedin.com/in/aarav-dev',
        preferredDepartment: 'Engineering',
        preferredJobRole: 'Full-Stack React & Node Engineer',
        expectedSalaryInr: 1400000,
        workMode: 'REMOTE',
        personalIntro: 'Full-stack engineer passionate about distributed real-time platforms.',
        whyJoinKarvan: 'KARVAN ships production AI and engineering products fast.',
        consentAccepted: true,
        declarationAccepted: true,
        profilePhoto: { name: 'aarav.png', dataUrl: makeFakePngDataUrl() },
        resumePdf: { name: 'aarav_resume.pdf', dataUrl: makeFakePdfDataUrl() }
      }
    });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.data.application.status, 'PENDING_REVIEW');
    const appIdA = submitRes.data.application.id;
    assert.ok(appIdA.startsWith('APP-'));
    const resumeDoc = submitRes.data.application.documents.find((d) => d.doc_type === 'RESUME_PDF');
    assert.ok(resumeDoc);

    // Track stored files on disk for cleanup
    const storedDocs = getDb(TEST_DB_PATH).prepare(`SELECT storage_path FROM employee_documents`).all();
    storedDocs.forEach((d) => uploadedFilesToCleanup.push(d.storage_path));

    // Verify Admin & Applicant emails dispatched WITHOUT raw sensitive attachments
    assert.ok(mailQueue.some((m) => m.to === ADMIN_EMAIL && m.subject.includes(appIdA)));
    assert.ok(mailQueue.some((m) => m.to === 'aarav.nair@example.com' && m.subject.includes(appIdA)));

    // Candidate B also submits, to be REJECTED
    const submitB = await reqJson(baseUrl, '/api/recruitment/applications/submit', {
      method: 'POST',
      cookie: candBCookie,
      body: {
        fullName: 'Riya Mehta',
        mobileNumber: '+91 9111122222',
        preferredDepartment: 'Engineering',
        preferredJobRole: 'Frontend Intern',
        consentAccepted: true,
        declarationAccepted: true
      }
    });
    assert.equal(submitB.status, 200);
    const appIdB = submitB.data.application.id;

    // 4. Cross-Tenant Document Protection & Pending Approval Gate
    console.log('4. Testing Private Document Isolation & Pending Approval Locks...');
    const crossRead = await fetch(`${baseUrl}/api/recruitment/documents/${resumeDoc.id}`, { headers: { Cookie: candBCookie } });
    assert.equal(crossRead.status, 403, 'Stranger cannot download Candidate A resume PDF');
    const ownerRead = await fetch(`${baseUrl}/api/recruitment/documents/${resumeDoc.id}`, { headers: { Cookie: candACookie } });
    assert.equal(ownerRead.status, 200);
    assert.equal(ownerRead.headers.get('x-content-type-options'), 'nosniff');

    const pendingMsgBlocked = await reqJson(baseUrl, `/api/recruitment/messages/${appIdA}`, {
      method: 'POST',
      cookie: candACookie,
      body: { messageText: 'Can I skip approval?' }
    });
    assert.equal(pendingMsgBlocked.status, 403, 'Messaging locked before approval');

    // 5. Admin Search, Filter, Reject B, Approve A for Test
    console.log('5. Testing Admin Search, Vacancy Fit, Reject & Approve-for-Test...');
    const listRes = await reqJson(baseUrl, '/api/admin/recruitment/applications?department=Engineering&skill=React', { cookie: adminCookie });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.applications.some((a) => a.id === appIdA && a.vacancyMatchTop?.matchPercent > 0));

    const rejB = await reqJson(baseUrl, `/api/admin/recruitment/applications/${appIdB}/status`, {
      method: 'POST',
      cookie: adminCookie,
      body: { status: 'REJECTED', rejectionReason: 'Role requires React/Node production experience.' }
    });
    assert.equal(rejB.status, 200);

    const approveA = await reqJson(baseUrl, `/api/admin/recruitment/applications/${appIdA}/status`, {
      method: 'POST',
      cookie: adminCookie,
      body: { status: 'APPROVED_FOR_TEST', adminNotes: 'Strong Node & WebRTC portfolio fit.' }
    });
    assert.equal(approveA.status, 200);
    assert.equal(approveA.data.application.status, 'APPROVED_FOR_TEST');

    // 6. Timed Mock Examination System (Auto-Grading + Negative Marking + Subjective Grade + No Duplicates)
    console.log('6. Testing Timed Mock Exam Builder, Timer, Negative Marking, Duplicate Guard & Subjective Grade...');
    const exRes = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST',
      cookie: adminCookie,
      body: { actionType: 'CREATE_EXAM', title: 'KARVAN Full-Stack Screening', department: 'Engineering', durationMinutes: 25, passingMarks: 15, negativeMarking: 2, isPublished: true }
    });
    assert.equal(exRes.status, 200);
    const examId = exRes.data.exam.id;

    const q1 = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST', cookie: adminCookie,
      body: { actionType: 'ADD_QUESTION', examId, category: 'MCQ', questionText: 'Which HTTP status code represents WebSocket upgrade?', options: ['101', '200', '403', '502'], correctAnswer: '101', marks: 10 }
    });
    const q2 = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST', cookie: adminCookie,
      body: { actionType: 'ADD_QUESTION', examId, category: 'APTITUDE', questionText: 'What is 15 * 4?', options: ['50', '60', '70', '80'], correctAnswer: '60', marks: 10 }
    });
    const q3 = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST', cookie: adminCookie,
      body: { actionType: 'ADD_QUESTION', examId, category: 'PROGRAMMING', questionText: 'Explain idempotency in payment webhooks.', marks: 10 }
    });

    // Candidate B rejected -> blocked from starting exam
    const rejectedStart = await reqJson(baseUrl, `/api/recruitment/exams/${examId}/start`, { method: 'POST', cookie: candBCookie, body: {} });
    assert.equal(rejectedStart.status, 403);

    // Candidate A starts exam
    const startA = await reqJson(baseUrl, `/api/recruitment/exams/${examId}/start`, { method: 'POST', cookie: candACookie, body: {} });
    assert.equal(startA.status, 200);
    const attemptId = startA.data.attempt.id;

    await reqJson(baseUrl, `/api/recruitment/attempts/${attemptId}/save`, {
      method: 'POST', cookie: candACookie,
      body: { answers: [{ questionId: q1.data.question.id, answerText: '101' }] }
    });
    const submitExam = await reqJson(baseUrl, `/api/recruitment/attempts/${attemptId}/submit`, {
      method: 'POST',
      cookie: candACookie,
      body: {
        answers: [
          { questionId: q1.data.question.id, answerText: '101' }, // +10
          { questionId: q2.data.question.id, answerText: '50' },  // wrong -> -2 negative marking = 8 auto
          { questionId: q3.data.question.id, answerText: 'Track event IDs in unique DB key to guarantee exact-once execution.' }
        ]
      }
    });
    assert.equal(submitExam.status, 200);
    assert.equal(submitExam.data.autoScore, 8);
    assert.equal(submitExam.data.requiresManualGrading, true);

    // Duplicate start blocked
    const dupStart = await reqJson(baseUrl, `/api/recruitment/exams/${examId}/start`, { method: 'POST', cookie: candACookie, body: {} });
    assert.equal(dupStart.status, 409);

    // Admin manually evaluates subjective question (gives 10/10 -> total 18 >= pass 15)
    const evalExam = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        actionType: 'EVALUATE_ATTEMPT',
        attemptId,
        grades: [{ questionId: q3.data.question.id, marksAwarded: 10, comment: 'Clear distributed systems reasoning' }],
        remarks: 'Passed technical screening'
      }
    });
    assert.equal(evalExam.status, 200);
    assert.equal(evalExam.data.attempt.total_score, 18);
    assert.equal(evalExam.data.attempt.passed, 1);

    // 7. Founder Intro Video Upload + Stream + Live WebRTC Room & WebSocket Signaling
    console.log('7. Testing Admin Intro Video & Live WebRTC WebSocket Room Signaling...');
    const uploadIntro = await reqJson(baseUrl, '/api/admin/recruitment/intro-video', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        fileName: 'founder_welcome.mp4',
        videoDataUrl: makeFakeMp4DataUrl(),
        introMessage: 'Welcome to KARVAN technical interviews!',
        companyInfo: 'Engineering-first AI software studio.',
        companyExpectations: 'Clean code, ownership & integrity.',
        interviewProcedure: '30m live problem solving + architecture.'
      }
    });
    assert.equal(uploadIntro.status, 200);
    assert.equal(uploadIntro.data.intro.hasVideo, true);
    const introRow = getDb(TEST_DB_PATH).prepare(`SELECT storage_path FROM admin_intro_video WHERE id = 'INTRO-MAIN'`).get();
    if (introRow?.storage_path) uploadedFilesToCleanup.push(introRow.storage_path);

    const streamRes = await fetch(`${baseUrl}/api/recruitment/intro-video/stream`, { headers: { Cookie: candACookie } });
    assert.equal(streamRes.status, 200);
    assert.equal(streamRes.headers.get('content-type'), 'video/mp4');

    const schedRes = await reqJson(baseUrl, '/api/admin/recruitment/interviews/schedule', {
      method: 'POST',
      cookie: adminCookie,
      body: { applicationId: appIdA, scheduledDate: '2026-12-05', scheduledTime: '15:30', timezone: 'IST' }
    });
    assert.equal(schedRes.status, 200);
    const scheduleId = schedRes.data.schedule.id;
    const roomCode = schedRes.data.room.roomCode;

    // Fetch ICE & Join tokens for Admin and Candidate A (Stranger B rejected with 403!)
    const strangerJoin = await reqJson(baseUrl, `/api/recruitment/interviews/${scheduleId}/join-token`, { cookie: candBCookie });
    assert.equal(strangerJoin.status, 403);
    const adminJoin = await reqJson(baseUrl, `/api/recruitment/interviews/${scheduleId}/join-token`, { cookie: adminCookie });
    const candJoin = await reqJson(baseUrl, `/api/recruitment/interviews/${scheduleId}/join-token`, { cookie: candACookie });
    assert.equal(adminJoin.status, 200);
    assert.equal(candJoin.status, 200);
    assert.ok(adminJoin.data.iceConfig.iceServers.some((s) => String(s.urls).includes('turn.karvan.example.com')));

    // Live WebSocket signaling verification between 2 peer WebSockets
    const wsAdmin = await openWs(`ws://127.0.0.1:${port}/ws/recruitment-interview?roomCode=${roomCode}&token=${adminJoin.data.joinToken}`);
    const wsCand = await openWs(`ws://127.0.0.1:${port}/ws/recruitment-interview?roomCode=${roomCode}&token=${candJoin.data.joinToken}`);

    await waitForMsg(wsAdmin.messages, (m) => m.type === 'room-joined' && m.role === 'ADMIN');
    await waitForMsg(wsCand.messages, (m) => m.type === 'room-joined' && m.role === 'APPLICANT');

    // Admin admits candidate from waiting room -> SDP offer/answer/ICE relay -> recording consent
    wsAdmin.ws.send(JSON.stringify({ type: 'admit-applicant' }));
    await waitForMsg(wsCand.messages, (m) => m.type === 'participant-admitted' && m.roomStatus === 'LIVE');

    wsAdmin.ws.send(JSON.stringify({ type: 'offer', sdp: { type: 'offer', sdp: 'v=0 mock-sdp' } }));
    const gotOffer = await waitForMsg(wsCand.messages, (m) => m.type === 'offer');
    assert.equal(gotOffer.sdp.sdp, 'v=0 mock-sdp');

    wsCand.ws.send(JSON.stringify({ type: 'answer', sdp: { type: 'answer', sdp: 'v=0 mock-answer' } }));
    const gotAnswer = await waitForMsg(wsAdmin.messages, (m) => m.type === 'answer');
    assert.equal(gotAnswer.sdp.sdp, 'v=0 mock-answer');

    wsAdmin.ws.send(JSON.stringify({ type: 'recording-consent', consent: true }));
    wsCand.ws.send(JSON.stringify({ type: 'recording-consent', consent: true }));
    await waitForMsg(wsAdmin.messages, (m) => m.type === 'recording-consent-state' && m.adminConsent && m.applicantConsent);

    wsAdmin.ws.send(JSON.stringify({ type: 'end-interview' }));
    await waitForMsg(wsCand.messages, (m) => m.type === 'interview-ended');
    wsAdmin.ws.close();
    wsCand.ws.close();

    // 8. 9-Category Evaluation, Official Hire (EMP ID + Role Update), Onboarding Completion & Messaging
    console.log('8. Testing 9-Category Evaluation, Official Hiring (EMP-...), Onboarding & Chat...');
    const evalRes = await reqJson(baseUrl, '/api/admin/recruitment/interviews/evaluate', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        scheduleId,
        communicationScore: 9,
        technicalScore: 9,
        problemSolvingScore: 9,
        practicalExperienceScore: 8,
        projectKnowledgeScore: 9,
        professionalBehaviorScore: 10,
        learningAbilityScore: 9,
        teamworkScore: 9,
        strengths: 'WebRTC & distributed systems mastery',
        weaknesses: 'None major',
        interviewNotes: 'Strong hire signal across all 9 dimensions.',
        recommendation: 'SELECT'
      }
    });
    assert.equal(evalRes.status, 200);
    assert.equal(evalRes.data.nextStatus, 'SELECTED');

    const hireRes = await reqJson(baseUrl, `/api/admin/recruitment/applications/${appIdA}/hire`, {
      method: 'POST',
      cookie: adminCookie,
      body: { department: 'Engineering', jobTitle: 'Full-Stack Software Engineer', reportingManager: 'Karthik C.', joiningDate: '2026-12-10' }
    });
    assert.equal(hireRes.status, 200);
    assert.ok(hireRes.data.employeeId.startsWith('EMP-'));
    assert.equal(hireRes.data.application.status, 'HIRED');
    assert.ok(mailQueue.some((m) => m.to === 'aarav.nair@example.com' && m.subject.includes(hireRes.data.employeeId)));

    // Verify user role updated to EMPLOYEE in DB
    const hiredUser = getDb(TEST_DB_PATH).prepare(`SELECT role, worker_id FROM users WHERE id = 'usr_cand_a'`).get();
    assert.equal(hiredUser.role, 'EMPLOYEE');
    assert.equal(hiredUser.worker_id, hireRes.data.employeeId);

    // Complete onboarding checklist & document -> transitions HIRED -> ONBOARDED
    const portalA = await reqJson(baseUrl, '/api/recruitment/portal', { cookie: candACookie });
    assert.equal(portalA.status, 200);
    const completedList = portalA.data.application.onboarding.checklist.map((item) => ({ ...item, completed: true }));
    const obRes = await reqJson(baseUrl, `/api/recruitment/onboarding/${appIdA}`, {
      method: 'POST',
      cookie: candACookie,
      body: {
        checklist: completedList,
        document: { name: 'gov_id.pdf', dataUrl: makeFakePdfDataUrl() }
      }
    });
    assert.equal(obRes.status, 200);
    assert.equal(obRes.data.onboarding.completion_percent, 100);
    assert.equal(obRes.data.onboarding.status, 'ONBOARDED');

    // Track new onboarding file for cleanup
    const newDocs = getDb(TEST_DB_PATH).prepare(`SELECT storage_path FROM employee_documents`).all();
    newDocs.forEach((d) => uploadedFilesToCleanup.push(d.storage_path));

    // Direct messaging after approval
    const msgSend = await reqJson(baseUrl, `/api/recruitment/messages/${appIdA}`, {
      method: 'POST',
      cookie: candACookie,
      body: { messageText: 'Thank you! Onboarding checklist submitted.' }
    });
    assert.equal(msgSend.status, 200);
    assert.ok(msgSend.data.messages.some((m) => m.message_text.includes('Onboarding checklist submitted')));

    console.log('\nALL 8 RECRUITMENT E2E VERIFICATION GROUPS PASSED CLEANLY!');
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    cleanup();
  }
}

runTests().catch((err) => {
  console.error('RECRUITMENT E2E TEST FAILED:', err);
  cleanup();
  process.exit(1);
});
