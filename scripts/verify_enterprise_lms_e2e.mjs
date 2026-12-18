import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { resetDbConnectionForTests } from '../server/db.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_enterprise_lms.db');
const ADMIN_EMAIL = 'karthikhruth@gmail.com';
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL,
  ENCRYPTION_SECRET: 'enterprise_lms_test_secret_32bytes',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1',
  OLLAMA_BASE_URL: 'http://127.0.0.1:1'
};

let mailQueue = [];

function cleanup() {
  resetDbConnectionForTests();
  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${TEST_DB_PATH}${suffix}`;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH, {
        mailTransport: async (mail) => {
          mailQueue.push(mail);
          return { provider: 'test-spy' };
        }
      });
      if (!handled) {
        res.statusCode = 404;
        res.end('Not Found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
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
  const data = await resp.json().catch(() => ({}));
  return { status: resp.status, data };
}

async function run() {
  cleanup();
  const { server, baseUrl } = await startServer();

  try {
    console.log('1. Testing Admin Gmail OTP login...');
    const admSend = await reqJson(baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: ADMIN_EMAIL, purpose: 'login' }
    });
    assert.equal(admSend.status, 200);
    const admOtp = mailQueue.pop().otp;
    const admVerify = await reqJson(baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: ADMIN_EMAIL, otp: admOtp, purpose: 'login', challengeToken: admSend.data.challengeToken }
    });
    assert.equal(admVerify.status, 200);
    assert.equal(admVerify.data.user.role, 'ADMIN');
    const adminToken = admVerify.data.token;

    console.log('2. Testing Employee Registration, Duplicate Guards, Approval & Password Login...');
    const empEmail = `ent.emp.${Date.now()}@gmail.com`;
    const otherEmail = `other.emp.${Date.now()}@gmail.com`;

    for (const target of [
      { email: empEmail, name: 'Ananya Sharma', empId: 'KAV-EMP-501' },
      { email: otherEmail, name: 'Vikram Patel', empId: 'KAV-EMP-502' }
    ]) {
      const s = await reqJson(baseUrl, '/api/auth/send-otp', { method: 'POST', body: { email: target.email, userName: target.name, purpose: 'register' } });
      assert.equal(s.status, 200);
      const otp = mailQueue.pop().otp;
      const v = await reqJson(baseUrl, '/api/auth/verify-otp', { method: 'POST', body: { email: target.email, otp, purpose: 'register', challengeToken: s.data.challengeToken } });
      assert.equal(v.status, 200);

      const r = await reqJson(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: target.name,
          email: target.email,
          phone: '+91 98490 55555',
          password: 'InitPassword#2026',
          verificationToken: v.data.verificationToken,
          role: 'worker',
          workerDepartment: 'Engineering',
          designation: 'Backend Engineer',
          qualification: 'B.Tech CSE',
          employeeId: target.empId,
          skills: 'C, Python, Java, React, SQL'
        }
      });
      assert.equal(r.status, 201);
      assert.equal(r.data.pendingApproval, true);
    }

    // Pending worker cannot login before admin approval
    const blockedLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: empEmail, password: 'InitPassword#2026' }
    });
    assert.equal(blockedLogin.status, 403);

    // Admin overview & approval
    const admEmpOv = await reqJson(baseUrl, '/api/admin/employees-overview', { token: adminToken });
    assert.equal(admEmpOv.status, 200);
    const empRecord = admEmpOv.data.directory.find((d) => d.email === empEmail);
    const otherRecord = admEmpOv.data.directory.find((d) => d.email === otherEmail);
    assert.ok(empRecord && otherRecord);

    const approveRes = await reqJson(baseUrl, `/api/admin/employees/${encodeURIComponent(empRecord.userId)}/account-action`, {
      method: 'POST',
      token: adminToken,
      body: { action: 'APPROVE', department: 'Engineering', designation: 'Senior Backend Engineer' }
    });
    assert.equal(approveRes.status, 200);
    const approveOther = await reqJson(baseUrl, `/api/admin/employees/${encodeURIComponent(otherRecord.userId)}/account-action`, {
      method: 'POST',
      token: adminToken,
      body: { action: 'APPROVE', department: 'Design' }
    });
    assert.equal(approveOther.status, 200);

    // Approved employee password login
    const empLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: empEmail, password: 'InitPassword#2026' }
    });
    assert.equal(empLogin.status, 200);
    assert.equal(empLogin.data.user.role, 'EMPLOYEE');
    let empToken = empLogin.data.token;

    const otherLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: otherEmail, password: 'InitPassword#2026' }
    });
    const otherToken = otherLogin.data.token;

    console.log('3. Testing Employee Profile Update, Password Change & Re-Login...');
    const updProf = await reqJson(baseUrl, '/api/employee/account', {
      method: 'PUT',
      token: empToken,
      body: { name: 'Ananya Sharma K.', phone: '+91 98490 66666', skills: 'C, Python, Java, React, SQL, Docker', bio: 'Systems builder' }
    });
    assert.equal(updProf.status, 200);
    assert.equal(updProf.data.profile.name, 'Ananya Sharma K.');

    const chgPw = await reqJson(baseUrl, '/api/employee/change-password', {
      method: 'POST',
      token: empToken,
      body: { currentPassword: 'InitPassword#2026', newPassword: 'RotatedPass#2026' }
    });
    assert.equal(chgPw.status, 200);

    await reqJson(baseUrl, '/api/auth/logout', { method: 'POST', token: empToken });
    const postLogoutCheck = await reqJson(baseUrl, '/api/employee/portal-overview', { token: empToken });
    assert.equal(postLogoutCheck.status, 401);

    const relogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: empEmail, password: 'RotatedPass#2026' }
    });
    assert.equal(relogin.status, 200);
    empToken = relogin.data.token;

    console.log('4. Testing Honest AI Service Check + Manual 9-Domain Assessment & Track Assignment...');
    const unavailAi = await reqJson(baseUrl, '/api/admin/training/assess', {
      method: 'POST',
      token: adminToken,
      body: { employeeEmail: empEmail, assessmentMode: 'ai', profileVerified: true, interviewCompleted: true }
    });
    assert.equal(unavailAi.status, 503, 'Unavailable AI MUST return honest 503 rather than fabricating results');

    const manualAssess = await reqJson(baseUrl, '/api/admin/training/assess', {
      method: 'POST',
      token: adminToken,
      body: {
        employeeEmail: empEmail,
        assessmentMode: 'manual',
        profileVerified: true,
        interviewCompleted: true,
        languageScores: {
          'Programming Fundamentals': 85,
          'C Programming': 78,
          'Python': 88,
          'Java': 75,
          'Web Development': 90,
          'Database Fundamentals': 84,
          'Communication Skills': 82,
          'Problem-Solving Skills': 86,
          'Technical Knowledge': 85
        }
      }
    });
    assert.equal(manualAssess.status, 200);
    assert.equal(manualAssess.data.assessment.ai_engine_mode, 'manual-instructor-assessment');

    const decide = await reqJson(baseUrl, '/api/admin/training/decide', {
      method: 'POST',
      token: adminToken,
      body: { employeeEmail: empEmail, decision: 'APPROVED_ADVANCED_TRAINING' }
    });
    assert.equal(decide.status, 200);
    assert.equal(decide.data.enrollment.fee_amount_inr, 0);

    console.log('5. Testing Examination Create, Edit, Assign, MSQ/TrueFalse/ShortAnswer Auto-Grade & Report...');
    const createEx = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST',
      token: adminToken,
      body: {
        actionType: 'CREATE_EXAM',
        title: 'Enterprise Systems Assessment',
        subject: 'Distributed Systems',
        department: 'Engineering',
        durationMinutes: 45,
        totalMarks: 30,
        passingMarks: 20,
        passingPercentage: 65,
        assignedEmails: [empEmail],
        isPublished: true
      }
    });
    assert.equal(createEx.status, 200);
    const examId = createEx.data.exam.id;

    const editEx = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST',
      token: adminToken,
      body: { actionType: 'EDIT_EXAM', examId, title: 'Enterprise Systems Assessment v2', difficulty: 'HARD' }
    });
    assert.equal(editEx.status, 200);
    assert.equal(editEx.data.exam.difficulty, 'HARD');

    const qMsq = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST', token: adminToken,
      body: { actionType: 'ADD_QUESTION', examId, category: 'MSQ', questionText: 'Pick ACID properties:', options: ['Atomicity', 'Latency', 'Durability', 'Entropy'], correctAnswer: 'Atomicity, Durability', marks: 10 }
    });
    const qTf = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST', token: adminToken,
      body: { actionType: 'ADD_QUESTION', examId, category: 'TRUE_FALSE', questionText: 'HTTPS uses TLS encryption.', correctAnswer: 'True', marks: 10 }
    });
    const qShort = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST', token: adminToken,
      body: { actionType: 'ADD_QUESTION', examId, category: 'SHORT_ANSWER', questionText: 'Define connection pooling.', marks: 10 }
    });

    // Unassigned other employee MUST be blocked
    const unassignedStart = await reqJson(baseUrl, `/api/recruitment/exams/${examId}/start`, {
      method: 'POST', token: otherToken, body: {}
    });
    assert.equal(unassignedStart.status, 403);

    // Assigned employee starts exam and correct answers are NOT leaked
    const empStart = await reqJson(baseUrl, `/api/recruitment/exams/${examId}/start`, {
      method: 'POST', token: empToken, body: {}
    });
    assert.equal(empStart.status, 200);
    assert.equal(JSON.stringify(empStart.data.questions).includes('Durability'), true);
    assert.equal(empStart.data.questions.every((q) => q.correctAnswer === undefined && q.correct_answer === undefined), true);

    const attId = empStart.data.attempt.id;
    const subRes = await reqJson(baseUrl, `/api/recruitment/attempts/${attId}/submit`, {
      method: 'POST',
      token: empToken,
      body: {
        answers: [
          { questionId: qMsq.data.question.id, answerText: JSON.stringify(['Durability', 'Atomicity']) },
          { questionId: qTf.data.question.id, answerText: 'True' },
          { questionId: qShort.data.question.id, answerText: 'Reusing warm DB sockets across requests.' }
        ]
      }
    });
    assert.equal(subRes.status, 200);
    assert.equal(subRes.data.autoScore, 20, 'MSQ (reversed order) + TRUE_FALSE must auto-grade to 20');
    assert.equal(subRes.data.requiresManualGrading, true);

    const gradeShort = await reqJson(baseUrl, '/api/admin/recruitment/exams', {
      method: 'POST',
      token: adminToken,
      body: {
        actionType: 'EVALUATE_ATTEMPT',
        attemptId: attId,
        grades: [{ questionId: qShort.data.question.id, marksAwarded: 9, comment: 'Clear and concise.' }],
        remarks: 'Strong performance.'
      }
    });
    assert.equal(gradeShort.status, 200);
    assert.equal(gradeShort.data.attempt.total_score, 29);

    const rep = await reqJson(baseUrl, `/api/recruitment/attempts/${attId}/report`, { token: empToken });
    assert.equal(rep.status, 200);
    assert.equal(rep.data.result.score, 29);

    console.log('6. Testing Live Class Platforms, Study Materials Permissions & Unified Employee Overview...');
    const clsCreate = await reqJson(baseUrl, '/api/admin/training/classes', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Distributed SQL Live Workshop',
        courseName: 'Advanced Architecture',
        subject: 'SQLite & Postgres',
        trackLevel: 'ADVANCED_PROJECT_TRAINING',
        classDate: '2026-12-20',
        startTime: '18:00',
        endTime: '19:30',
        durationMinutes: 90,
        meetingPlatform: 'ZOOM_URL',
        externalMeetingUrl: 'https://zoom.us/j/123456789',
        assignedEmails: [empEmail],
        syllabusSection: 'Module 4: Databases',
        startImmediately: true
      }
    });
    assert.equal(clsCreate.status, 201);
    const clsId = clsCreate.data.trainingClass.id;

    const srcCreate = await reqJson(baseUrl, '/api/admin/training/sources', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Database Indexing PDF',
        trackLevel: 'ADVANCED_PROJECT_TRAINING',
        category: 'PDF Document',
        syllabusSection: 'Module 4: Databases',
        assignedEmails: [empEmail],
        contentMarkdown: 'Read sections 1 to 4 carefully.'
      }
    });
    assert.equal(srcCreate.status, 201);

    // Employee sees the class & material; unassigned employee does NOT
    const empOverview = await reqJson(baseUrl, '/api/employee/portal-overview', { token: empToken });
    assert.equal(empOverview.status, 200);
    assert.equal(empOverview.data.profile.name, 'Ananya Sharma K.');
    assert.equal(empOverview.data.exams.length, 1);
    assert.equal(empOverview.data.results.length, 1);
    assert.equal(empOverview.data.training.classes.length, 1);
    assert.equal(empOverview.data.training.sources.length, 1);

    const otherOverview = await reqJson(baseUrl, '/api/employee/portal-overview', { token: otherToken });
    assert.equal(otherOverview.status, 200);
    assert.equal(otherOverview.data.exams.length, 0);
    assert.equal(otherOverview.data.training.classes.length, 0);
    assert.equal(otherOverview.data.training.sources.length, 0);

    // Employee marks material complete & logs class join
    await reqJson(baseUrl, `/api/training/sources/${srcCreate.data.source.id}/progress`, {
      method: 'POST', token: empToken, body: { status: 'COMPLETED' }
    });
    const joinRes = await reqJson(baseUrl, `/api/training/classes/${clsId}/join`, { token: empToken });
    assert.equal(joinRes.status, 200);

    const finalAdminOv = await reqJson(baseUrl, '/api/admin/employees-overview', { token: adminToken });
    assert.equal(finalAdminOv.status, 200);
    assert.ok(finalAdminOv.data.stats.totalEmployees >= 2);
    assert.ok(finalAdminOv.data.stats.avgEmployeePerformance > 90);

    console.log('\n✅ ALL 6 ENTERPRISE LMS, EMPLOYEE PORTAL, EXAMS, ACADEMY & PERMISSION TESTS PASSED CLEANLY!');
  } finally {
    await new Promise((r) => server.close(r));
    cleanup();
  }
}

run().catch((err) => {
  console.error('❌ ENTERPRISE LMS E2E FAILED:', err);
  cleanup();
  process.exit(1);
});
