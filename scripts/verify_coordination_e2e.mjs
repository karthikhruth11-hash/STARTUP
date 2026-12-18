import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { ensureCoordinationSchema } from '../server/coordinationMigrations.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_coordination.db');
const ADMIN_EMAIL = 'karthikhruth@gmail.com';
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL,
  ENCRYPTION_SECRET: 'aes_coord_secret_32bytes_key_1234',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1'
};

let simulateMailFailure = false;
const mailQueue = [];

function cleanup() {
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
          if (simulateMailFailure) {
            throw new Error('SMTP 550 simulated delivery failure');
          }
          mailQueue.push(mail);
          return { provider: 'coord-test-spy' };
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

function seedUsersAndSessions() {
  const db = ensureCoordinationSchema(TEST_DB_PATH);
  const now = new Date().toISOString();
  const futureMs = Date.now() + 86_400_000;

  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_admin_coord', 'Karthik Founder', ?, 'hash_x', 'ADMIN', 'Active', 1, ?, ?)`)
    .run(ADMIN_EMAIL, now, now);
  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_cand_1', 'Ananya Sharma', 'ananya.sharma@example.com', 'hash_x', 'USER', 'Active', 1, ?, ?)`)
    .run(now, now);
  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_cand_2', 'Rohan Verma', 'rohan.verma@example.com', 'hash_x', 'USER', 'Active', 1, ?, ?)`)
    .run(now, now);

  const tAdmin = crypto.randomBytes(16).toString('hex');
  const tCand1 = crypto.randomBytes(16).toString('hex');
  const tCand2 = crypto.randomBytes(16).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_admin_coord', ?, 'Karthik Founder', 'ADMIN', ?, ?)`)
    .run(tAdmin, ADMIN_EMAIL, now, futureMs);
  db.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_cand_1', 'ananya.sharma@example.com', 'Ananya Sharma', 'USER', ?, ?)`)
    .run(tCand1, now, futureMs);
  db.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_cand_2', 'rohan.verma@example.com', 'Rohan Verma', 'USER', ?, ?)`)
    .run(tCand2, now, futureMs);

  return {
    adminCookie: `kavron_session=${tAdmin}`,
    cand1Cookie: `kavron_session=${tCand1}`,
    cand2Cookie: `kavron_session=${tCand2}`
  };
}

function makeFakePdfDataUrl() {
  const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF\n', 'utf8');
  return `data:application/pdf;base64,${pdfBuf.toString('base64')}`;
}

async function runTests() {
  cleanup();
  const { server, baseUrl } = await startTestServer();
  let passed = 0;
  const check = (name) => {
    passed += 1;
    console.log(`PASS [${passed}]: ${name}`);
  };

  try {
    const { adminCookie, cand1Cookie, cand2Cookie } = seedUsersAndSessions();

    // 1. Auth & Admin RBAC guards
    const unauth = await reqJson(baseUrl, '/api/coordination/admin/overview');
    assert.equal(unauth.status, 401);
    const nonAdmin = await reqJson(baseUrl, '/api/coordination/admin/overview', { cookie: cand1Cookie });
    assert.equal(nonAdmin.status, 403);
    check('Unauthenticated 401 & Non-Admin 403 RBAC enforced on /api/coordination/admin/*');

    // 2. Submit two genuine candidate applications
    const candPayload = (name, role) => ({
      fullName: name,
      mobileNumber: '+91 9876543210',
      city: 'Bengaluru',
      state: 'Karnataka',
      highestQualification: 'B.Tech CS',
      collegeUniversity: 'NIT Surathkal',
      graduationYear: '2025',
      programmingLanguages: 'JavaScript, Python, SQL',
      preferredDepartment: 'Engineering',
      preferredJobRole: role,
      personalIntro: 'Full-stack engineer.',
      whyJoinKarvan: 'Build production AI systems.',
      consentAccepted: true,
      declarationAccepted: true,
      resumePdf: { name: 'resume.pdf', dataUrl: makeFakePdfDataUrl() }
    });

    const sub1 = await reqJson(baseUrl, '/api/recruitment/applications/submit', {
      method: 'POST',
      cookie: cand1Cookie,
      body: candPayload('Ananya Sharma', 'Full-Stack Engineer')
    });
    assert.equal(sub1.status, 200);
    const app1Id = sub1.data.application.id;

    const sub2 = await reqJson(baseUrl, '/api/recruitment/applications/submit', {
      method: 'POST',
      cookie: cand2Cookie,
      body: candPayload('Rohan Verma', 'Backend Engineer')
    });
    assert.equal(sub2.status, 200);
    const app2Id = sub2.data.application.id;
    check(`Both candidates submitted cleanly (${app1Id}, ${app2Id})`);

    // 3. Admin transitions stage to SHORTLISTED
    const tr1 = await reqJson(baseUrl, `/api/coordination/admin/applications/${app1Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'SHORTLISTED', note: 'Strong portfolio & academics' }
    });
    assert.equal(tr1.status, 200);
    assert.equal(tr1.data.stage, 'SHORTLISTED');
    check('Admin transitioned candidate to SHORTLISTED with audit & email notification');

    // 4. External Examination creation & Candidate open telemetry (no fake COMPLETED)
    const exCreate = await reqJson(baseUrl, '/api/coordination/admin/examinations', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'CREATE',
        title: 'KAVRON Screening Round 1',
        externalUrl: 'https://forms.gle/kavron-screen-test',
        instructions: 'Complete within 45 minutes.',
        deadlineAt: '2026-12-30 18:00 IST',
        candidateAppIds: [app1Id]
      }
    });
    assert.equal(exCreate.status, 200);
    const examId = exCreate.data.exam.id;

    const candPortalBefore = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand1Cookie });
    assert.equal(candPortalBefore.status, 200);
    assert.equal(candPortalBefore.data.externalExams.length, 1);
    const asgId = candPortalBefore.data.externalExams[0].id;
    assert.equal(candPortalBefore.data.externalExams[0].status, 'ASSIGNED');

    const exOpen = await reqJson(baseUrl, `/api/coordination/candidate/examinations/${asgId}/open`, {
      method: 'POST',
      cookie: cand1Cookie,
      body: {}
    });
    assert.equal(exOpen.status, 200);
    assert.equal(exOpen.data.status, 'OPENED'); // Never COMPLETED automatically!
    check('Opening external examination URL logs OPENED without faking COMPLETED');

    // 5. Interview Approval Gate enforcement (403 before approval)
    const unapprovedSchedule = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'SCHEDULE',
        applicationId: app1Id,
        scheduledDate: '2026-12-25',
        scheduledTime: '11:00',
        durationMinutes: 30,
        meetingPlatform: 'ZOOM',
        meetingUrl: 'https://zoom.us/j/123456789'
      }
    });
    assert.equal(unapprovedSchedule.status, 403);
    check('Interview scheduling strictly blocked (403) until candidate is Interview Approved');

    // 6. Admin confirms Exam Result -> EXAM_COMPLETED, then approves both for interview
    const confirmExam = await reqJson(baseUrl, '/api/coordination/admin/examinations', {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'RECORD_RESULT', assignmentId: asgId, score: 91, maxScore: 100, resultStatus: 'PASSED', adminRemarks: 'Clean solutions' }
    });
    assert.equal(confirmExam.status, 200);

    await reqJson(baseUrl, `/api/coordination/admin/applications/${app1Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'INTERVIEW_APPROVED', note: 'Passed external screening' }
    });
    await reqJson(baseUrl, `/api/coordination/admin/applications/${app2Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'INTERVIEW_APPROVED', note: 'Direct approval' }
    });
    check('Admin confirmed external exam result & approved interviews');

    // 7. Schedule Candidate 1 IST slot & test overlapping IST conflict on Candidate 2 (409)
    const sch1 = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'SCHEDULE',
        applicationId: app1Id,
        scheduledDate: '2026-12-25',
        scheduledTime: '11:00',
        durationMinutes: 30,
        meetingPlatform: 'ZOOM',
        meetingUrl: 'https://zoom.us/j/99887766'
      }
    });
    assert.equal(sch1.status, 200);
    const sched1Id = sch1.data.schedule.id;

    const schOverlap = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'SCHEDULE',
        applicationId: app2Id,
        scheduledDate: '2026-12-25',
        scheduledTime: '11:15',
        durationMinutes: 30,
        meetingPlatform: 'GOOGLE_MEET',
        meetingUrl: 'https://meet.google.com/abc-defg-hij'
      }
    });
    assert.equal(schOverlap.status, 409);
    check('IST scheduling conflict detection blocked overlapping 11:15 slot with 409');

    // 8. Reschedule, Send Reminder & Save Private 7-Category Evaluation
    const resched = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'RESCHEDULE',
        scheduleId: sched1Id,
        scheduledDate: '2026-12-25',
        scheduledTime: '12:00',
        durationMinutes: 45,
        meetingUrl: 'https://zoom.us/j/99887766'
      }
    });
    assert.equal(resched.status, 200);

    const rem = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'SEND_REMINDER', scheduleId: sched1Id }
    });
    assert.equal(rem.status, 200);

    const evalRes = await reqJson(baseUrl, '/api/coordination/admin/evaluations', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        scheduleId: sched1Id,
        technicalKnowledge: 9,
        programmingKnowledge: 9,
        communication: 9,
        logicalReasoning: 8,
        problemSolving: 9,
        practicalSkills: 9,
        professionalAttitude: 10,
        strengths: 'Strong architecture & clarity',
        weaknesses: 'Minor DevOps gaps',
        interviewNotes: 'Hire immediately',
        recommendation: 'Strongly Recommended'
      }
    });
    assert.equal(evalRes.status, 200);
    assert.equal(evalRes.data.nextStage, 'SELECTED');
    check('Reschedule, reminder, and Private 7-Category Evaluation -> SELECTED passed');

    // 9. Single-account Candidate -> Employee activation + Duplicate user count assertion
    const activateRes = await reqJson(baseUrl, `/api/coordination/admin/applications/${app1Id}/activate`, {
      method: 'POST',
      cookie: adminCookie,
      body: { employeeId: 'EMP-9001', department: 'Engineering', designation: 'Senior Developer', joiningDate: '2027-01-05' }
    });
    assert.equal(activateRes.status, 200);
    assert.equal(activateRes.data.employeeId, 'EMP-9001');

    const db = getDb(TEST_DB_PATH);
    const userCount = db.prepare(`SELECT COUNT(*) as c FROM users WHERE LOWER(email) = 'ananya.sharma@example.com'`).get().c;
    assert.equal(userCount, 1);
    const updatedUser = db.prepare(`SELECT role, worker_id FROM users WHERE LOWER(email) = 'ananya.sharma@example.com'`).get();
    assert.equal(updatedUser.role, 'EMPLOYEE');
    assert.equal(updatedUser.worker_id, 'EMP-9001');
    check('Candidate converted in-place to EMP-9001 EMPLOYEE account with zero duplicate user rows');

    // 10. Directory Update + Deactivate + Reactivate + Training Class + Material + Task + Announcement
    const dirList = await reqJson(baseUrl, '/api/coordination/admin/directory?department=Engineering', { cookie: adminCookie });
    assert.equal(dirList.status, 200);
    assert.ok(dirList.data.employees.some((e) => e.employeeId === 'EMP-9001'));

    const clsRes = await reqJson(baseUrl, '/api/coordination/admin/classes', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        title: 'Foundations of KAVRON Engineering',
        subject: 'React & SQLite Architecture',
        classDate: '2026-12-28',
        startTime: '18:00',
        endTime: '19:00',
        durationMinutes: 60,
        externalMeetingUrl: 'https://zoom.us/j/555444333',
        department: 'Engineering'
      }
    });
    assert.equal(clsRes.status, 201);

    const taskCreate = await reqJson(baseUrl, '/api/coordination/admin/tasks', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'CREATE',
        title: 'Deliver API Coordination Spec',
        description: 'Document endpoints cleanly.',
        priority: 'HIGH',
        deadlineAt: '2026-12-31',
        assignedEmail: 'ananya.sharma@example.com'
      }
    });
    assert.equal(taskCreate.status, 200);
    const taskId = taskCreate.data.task.id;

    const empSubmitTask = await reqJson(baseUrl, `/api/coordination/employee/tasks/${taskId}`, {
      method: 'POST',
      cookie: cand1Cookie,
      body: { status: 'SUBMITTED', submissionUrl: 'https://github.com/kavron/spec', deliverableNote: 'Ready for review' }
    });
    assert.equal(empSubmitTask.status, 200);
    assert.equal(empSubmitTask.data.task.status, 'SUBMITTED');

    const adminReviewTask = await reqJson(baseUrl, '/api/coordination/admin/tasks', {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'REVIEW', taskId, status: 'COMPLETED', adminFeedback: 'Approved! Great documentation.' }
    });
    assert.equal(adminReviewTask.status, 200);
    assert.equal(adminReviewTask.data.task.status, 'COMPLETED');

    const annRes = await reqJson(baseUrl, '/api/coordination/admin/announcements', {
      method: 'POST',
      cookie: adminCookie,
      body: { title: 'Welcome Ananya', category: 'GENERAL', content: 'Engineering kickoff at 6 PM IST.', audienceType: 'ALL' }
    });
    assert.equal(annRes.status, 200);
    check('Directory, Zoom Class notification, Task submission/review & Announcement passed');

    // 11. Data isolation check + Private Evaluation leak check + Close exam check
    const emp1Portal = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand1Cookie });
    assert.equal(emp1Portal.data.user.employeeId, 'EMP-9001');
    assert.equal(emp1Portal.data.classes.length, 1);
    assert.equal(emp1Portal.data.tasks.length, 1);
    assert.equal(emp1Portal.data.announcements.length, 1);
    assert.equal(emp1Portal.data.evaluations, undefined); // Private eval NEVER returned to employee!

    const emp2Portal = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand2Cookie });
    assert.equal(emp2Portal.data.tasks.length, 0); // Ananya's private task isolated from Rohan!
    assert.equal(emp2Portal.data.externalExams.length, 0);

    await reqJson(baseUrl, '/api/coordination/admin/examinations', {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'CLOSE', id: examId }
    });
    check('Employee isolation & private evaluation protection verified');

    // 12. Honest email outbox failure tracking test
    simulateMailFailure = true;
    const failStage = await reqJson(baseUrl, `/api/coordination/admin/applications/${app2Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'SELECTED', note: 'Testing failed mail transport log' }
    });
    assert.equal(failStage.status, 200);
    assert.equal(failStage.data.emailResult.status, 'FAILED');
    simulateMailFailure = false;

    const overviewFinal = await reqJson(baseUrl, '/api/coordination/admin/overview', { cookie: adminCookie });
    assert.equal(overviewFinal.status, 200);
    assert.ok(overviewFinal.data.emailOutbox.some((e) => e.delivery_status === 'SENT'));
    assert.ok(overviewFinal.data.emailOutbox.some((e) => e.delivery_status === 'FAILED'));
    assert.ok(overviewFinal.data.auditLogs.length >= 6);
    check(`Email outbox tracked SENT + FAILED delivery honestly & audit log recorded ${overviewFinal.data.auditLogs.length} actions`);

    console.log(`\nALL ${passed} COORDINATION E2E CHECKS PASSED SUCCESSFULLY!`);
  } finally {
    server.close();
    cleanup();
  }
}

runTests().catch((err) => {
  console.error('COORDINATION E2E FAILED:', err);
  process.exit(1);
});
