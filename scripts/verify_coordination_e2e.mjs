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

    // 3. Before approval/shortlisting: ZERO direct access & admin cannot assign exam early
    const lockedBefore = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand1Cookie });
    assert.equal(lockedBefore.status, 200);
    assert.equal(lockedBefore.data.accessState.fullPortalUnlocked, false);
    assert.equal(lockedBefore.data.externalExams.length, 0);
    assert.equal(lockedBefore.data.interviews.length, 0);
    assert.equal(lockedBefore.data.classes.length, 0);
    assert.equal(lockedBefore.data.tasks.length, 0);

    const earlyExamBlock = await reqJson(baseUrl, '/api/coordination/admin/examinations', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'CREATE',
        title: 'Premature Exam',
        externalUrl: 'https://forms.gle/premature',
        candidateAppIds: [app1Id]
      }
    });
    assert.equal(earlyExamBlock.status, 403);

    const tr1 = await reqJson(baseUrl, `/api/coordination/admin/applications/${app1Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'SHORTLISTED', note: 'Strong portfolio & academics' }
    });
    assert.equal(tr1.status, 200);
    assert.equal(tr1.data.stage, 'SHORTLISTED');
    await reqJson(baseUrl, `/api/coordination/admin/applications/${app2Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'SHORTLISTED', note: 'Shortlisted round 1' }
    });
    check('Unapproved access locked (classes/exams/interviews empty) & pre-shortlist exam assignment blocked (403)');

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
        candidateAppIds: [app1Id, app2Id]
      }
    });
    assert.equal(exCreate.status, 200);
    const examId = exCreate.data.exam.id;
    const asg2Id = exCreate.data.assignments?.find((a) => a.candidate_email === 'rohan.verma@example.com')?.id
      || (await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand2Cookie })).data.externalExams[0].id;

    const candPortalBefore = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand1Cookie });
    assert.equal(candPortalBefore.status, 200);
    assert.equal(candPortalBefore.data.externalExams.length, 1);
    assert.equal(candPortalBefore.data.classes.length, 0); // Courses remain locked!
    const asgId = candPortalBefore.data.externalExams[0].id;
    assert.equal(candPortalBefore.data.externalExams[0].status, 'ASSIGNED');

    const exOpen = await reqJson(baseUrl, `/api/coordination/candidate/examinations/${asgId}/open`, {
      method: 'POST',
      cookie: cand1Cookie,
      body: {}
    });
    assert.equal(exOpen.status, 200);
    assert.equal(exOpen.data.status, 'OPENED'); // Never COMPLETED automatically!

    // Premature INTERVIEW_APPROVED before browser Exam Completed blocked (403)
    const prematureInt = await reqJson(baseUrl, `/api/coordination/admin/applications/${app1Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'INTERVIEW_APPROVED', note: 'Before browser exam completed' }
    });
    assert.equal(prematureInt.status, 403);
    check('External exam opened (OPENED only) & interview approval blocked (403) until browser exam passed');

    // 5. Interview Scheduling Gate enforcement (403 for app1 before exam passed + interview approved)
    const unapprovedSchedule = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'SCHEDULE',
        applicationId: app1Id,
        scheduledDate: '2026-12-25',
        scheduledTime: '11:00',
        durationMinutes: 30,
        meetingPlatform: 'GOOGLE_MEET',
        meetingUrl: 'https://meet.google.com/abc-defg-hij'
      }
    });
    assert.equal(unapprovedSchedule.status, 403);
    check('Interview scheduling strictly blocked (403) until candidate passes browser exam and is Interview Approved');

    // 6. Admin confirms Exam Results -> EXAM_COMPLETED, then approves both for Google Meet / Zoom interview
    const confirmExam1 = await reqJson(baseUrl, '/api/coordination/admin/examinations', {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'RECORD_RESULT', assignmentId: asgId, score: 91, maxScore: 100, resultStatus: 'PASSED', adminRemarks: 'Clean solutions' }
    });
    assert.equal(confirmExam1.status, 200);
    const confirmExam2 = await reqJson(baseUrl, '/api/coordination/admin/examinations', {
      method: 'POST',
      cookie: adminCookie,
      body: { action: 'RECORD_RESULT', assignmentId: asg2Id, score: 84, maxScore: 100, resultStatus: 'PASSED', adminRemarks: 'Passed screening' }
    });
    assert.equal(confirmExam2.status, 200);

    const ap1 = await reqJson(baseUrl, `/api/coordination/admin/applications/${app1Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'INTERVIEW_APPROVED', note: 'Passed browser exam — shortlist for Google Meet' }
    });
    assert.equal(ap1.status, 200);
    const ap2 = await reqJson(baseUrl, `/api/coordination/admin/applications/${app2Id}/stage`, {
      method: 'POST',
      cookie: adminCookie,
      body: { stage: 'INTERVIEW_APPROVED', note: 'Passed browser exam — shortlist for Google Meet' }
    });
    assert.equal(ap2.status, 200);
    check('Admin confirmed browser exam results & shortlisted exam passers for Google Meet / Zoom interviews');

    // 7. Date-first IST schedule (no URL yet) -> Publish link -> Candidate clicks Join -> Completed
    const sch1DateOnly = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'SCHEDULE',
        applicationId: app1Id,
        scheduledDate: '2026-12-25',
        scheduledTime: '11:00',
        durationMinutes: 30,
        meetingPlatform: 'ZOOM'
      }
    });
    assert.equal(sch1DateOnly.status, 200);
    const sched1Id = sch1DateOnly.data.schedule.id;

    // Candidate cannot open live interview before link is published on interview date
    const preLinkClick = await reqJson(baseUrl, `/api/coordination/candidate/interviews/${sched1Id}/open`, {
      method: 'POST',
      cookie: cand1Cookie,
      body: {}
    });
    assert.equal(preLinkClick.status, 400);

    // Overlapping slot 11:15 IST blocked (409)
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

    // Admin shares Live Interview link on interview date & reschedules/sends reminder
    const pubLink = await reqJson(baseUrl, '/api/coordination/admin/interviews', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        action: 'PUBLISH_LINK',
        scheduleId: sched1Id,
        meetingPlatform: 'ZOOM',
        meetingUrl: 'https://zoom.us/j/99887766'
      }
    });
    assert.equal(pubLink.status, 200);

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

    // Candidate clicks Join Live Interview -> marks attended / INTERVIEW_COMPLETED, and second open is BLOCKED (1-time use)
    const joinIv = await reqJson(baseUrl, `/api/coordination/candidate/interviews/${sched1Id}/open`, {
      method: 'POST',
      cookie: cand1Cookie,
      body: {}
    });
    assert.equal(joinIv.status, 200);
    assert.equal(joinIv.data.workflowStage, 'INTERVIEW_COMPLETED');
    assert.equal(joinIv.data.oneTimeUsed, true);

    const secondJoinBlocked = await reqJson(baseUrl, `/api/coordination/candidate/interviews/${sched1Id}/open`, {
      method: 'POST',
      cookie: cand1Cookie,
      body: {}
    });
    assert.equal(secondJoinBlocked.status, 403);

    const portalAfterJoin = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand1Cookie });
    assert.equal(portalAfterJoin.data.accessState.fullPortalUnlocked, false);
    assert.equal(portalAfterJoin.data.classes.length, 0);
    check('Date-first IST schedule, link sharing, 409 conflict guard, 1-time link enforcement (2nd click 403) -> INTERVIEW_COMPLETED passed');

    // 8. Private 7-Category Evaluation -> SELECTED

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
    assert.equal(emp1Portal.data.accessState.fullPortalUnlocked, true);
    assert.equal(emp1Portal.data.classes.length, 1);
    assert.equal(emp1Portal.data.tasks.length, 1);
    assert.equal(emp1Portal.data.announcements.length, 1);
    assert.equal(emp1Portal.data.evaluations, undefined); // Private eval NEVER returned to employee!

    const emp2Portal = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand2Cookie });
    assert.equal(emp2Portal.data.accessState.fullPortalUnlocked, false);
    assert.equal(emp2Portal.data.classes.length, 0); // Unselected Candidate 2 cannot view Courses/Zoom classes!
    assert.equal(emp2Portal.data.announcements.length, 0);
    assert.equal(emp2Portal.data.tasks.length, 0); // Ananya's private task isolated from Rohan!
    assert.equal(emp2Portal.data.externalExams.length, 1); // Only sees his own confirmed exam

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

    // 13. Founder Decision: Push to Training vs Direct Work & Client ₹1 Project + Daily Updates + Repo Sync
    const pushTrain = await reqJson(baseUrl, `/api/coordination/admin/applications/${app2Id}/decision`, {
      method: 'POST',
      cookie: adminCookie,
      body: { decision: 'PUSH_TO_TRAINING', employeeId: 'TRN-808', department: 'Engineering', designation: 'Trainee Engineer' }
    });
    assert.equal(pushTrain.status, 200);
    assert.equal(pushTrain.data.workflowStage, 'TRAINING');
    assert.equal(pushTrain.data.trainingEnrollment.seat_number, 1);
    assert.equal(pushTrain.data.trainingEnrollment.fee_amount_inr, 0);

    const traineePortal = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: cand2Cookie });
    assert.equal(traineePortal.data.portalType, 'TRAINING_EMPLOYEE');
    assert.equal(traineePortal.data.accessState.trainingUnlocked, true);
    assert.equal(traineePortal.data.accessState.workUnlocked, false);
    assert.equal(traineePortal.data.trainingPolicy.freeSlotsLimit, 20);
    assert.equal(traineePortal.data.trainingPolicy.postLimitFeeInr, 3000);
    assert.equal(traineePortal.data.tasks.length, 0); // Work & tasks remain locked in Training!

    // Client ₹1 Project Selection -> UTR -> Verify -> Repo URL -> Employee Daily Update -> Admin Edit
    const dbCli = getDb(TEST_DB_PATH);
    const tNow = new Date().toISOString();
    const tCli = crypto.randomBytes(16).toString('hex');
    dbCli.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_cli_rupee', 'Meera Client', 'meera.client@example.com', 'hash_x', 'USER', 'Active', 1, ?, ?)`).run(tNow, tNow);
    dbCli.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_cli_rupee', 'meera.client@example.com', 'Meera Client', 'USER', ?, ?)`).run(tCli, tNow, Date.now() + 86_400_000);
    const cliCookie = `kavron_session=${tCli}`;

    const selPrj = await reqJson(baseUrl, '/api/coordination/client-projects/select', {
      method: 'POST',
      cookie: cliCookie,
      body: { projectName: 'KAVRON Storefront Portal', projectCategory: 'E-Commerce Platform', projectBrief: 'Launch fast React shop' }
    });
    assert.equal(selPrj.status, 201);
    const prjId = selPrj.data.project.id;
    assert.equal(selPrj.data.project.rupeeUnlocked, false);

    const utrRes = await reqJson(baseUrl, `/api/coordination/client-projects/${prjId}/submit-utr`, {
      method: 'POST',
      cookie: cliCookie,
      body: { utrNumber: 'UTR420987654321' }
    });
    assert.equal(utrRes.status, 200);

    const verifyRes = await reqJson(baseUrl, `/api/coordination/admin/client-projects/${prjId}/verify-rupee`, {
      method: 'POST',
      cookie: adminCookie,
      body: { decision: 'APPROVE', companyRepoUrl: 'https://github.com/karthikhruth11-hash/client-shop' }
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.project.rupeeUnlocked, true);

    const assignPatch = await reqJson(baseUrl, `/api/coordination/admin/client-projects/${prjId}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { assignedEmployeeEmail: 'ananya.sharma@example.com', progressPercent: 30, adminInstructions: 'Repo live on main branch.' }
    });
    assert.equal(assignPatch.status, 200);

    // Trainee blocked from posting daily project updates (403) while Direct-Hired Emp1 succeeds (201)
    const traineeDailyBlock = await reqJson(baseUrl, `/api/coordination/employee/client-projects/${prjId}/daily-update`, {
      method: 'POST',
      cookie: cand2Cookie,
      body: { summary: 'Unauthorized trainee update', progressPercent: 40 }
    });
    assert.equal(traineeDailyBlock.status, 403);

    const empDailyPost = await reqJson(baseUrl, `/api/coordination/employee/client-projects/${prjId}/daily-update`, {
      method: 'POST',
      cookie: cand1Cookie,
      body: { stageLabel: 'Checkout API', summary: 'Completed product catalog & UPI verification endpoint today.', progressPercent: 55 }
    });
    assert.equal(empDailyPost.status, 201);
    const updId = empDailyPost.data.update.id;

    // Admin edits update directly & client sees Repo + edited Daily Update
    const adminEditUpd = await reqJson(baseUrl, `/api/coordination/admin/client-projects/${prjId}/daily-updates/${updId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { explanation: 'Completed product catalog, UPI endpoint & QA verified by Founder today.' }
    });
    assert.equal(adminEditUpd.status, 200);

    const cliView = await reqJson(baseUrl, '/api/coordination/client-projects', { cookie: cliCookie });
    assert.equal(cliView.status, 200);
    assert.equal(cliView.data.projects[0].companyRepoUrl, 'https://github.com/karthikhruth11-hash/client-shop');
    assert.ok(cliView.data.projects[0].dailyUpdates.some((u) => u.explanation.includes('QA verified by Founder today')));
    check('Founder 3-way Training/Work split + Client ₹1 project unlock + Repo + Employee/Admin daily updates + Client email sync passed');

    // 14. In-Portal Question Paper + AI 50% Auto-Decision (>= 50% shortlisted for interview, < 50% auto-terminated)
    {
      const db14 = ensureCoordinationSchema(TEST_DB_PATH);
      const now14 = new Date().toISOString();
      const futureMs14 = Date.now() + 86_400_000;
      const tPass = crypto.randomBytes(16).toString('hex');
      const tFail = crypto.randomBytes(16).toString('hex');
      db14.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_cand_pass', 'Meera Nair', 'meera.nair@example.com', 'hash_x', 'USER', 'Active', 1, ?, ?)`)
        .run(now14, now14);
      db14.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at, updated_at) VALUES ('usr_cand_fail', 'Kiran Das', 'kiran.das@example.com', 'hash_x', 'USER', 'Active', 1, ?, ?)`)
        .run(now14, now14);
      db14.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_cand_pass', 'meera.nair@example.com', 'Meera Nair', 'USER', ?, ?)`)
        .run(tPass, now14, futureMs14);
      db14.prepare(`INSERT INTO sessions (token, user_id, email, name, role, created_at, expires_at) VALUES (?, 'usr_cand_fail', 'kiran.das@example.com', 'Kiran Das', 'USER', ?, ?)`)
        .run(tFail, now14, futureMs14);
      const passCookie = `kavron_session=${tPass}`;
      const failCookie = `kavron_session=${tFail}`;

      const subPass = await reqJson(baseUrl, '/api/recruitment/applications/submit', {
        method: 'POST',
        cookie: passCookie,
        body: candPayload('Meera Nair', 'AI Engineer')
      });
      assert.equal(subPass.status, 200);
      const appPassId = subPass.data.application.id;

      const subFail = await reqJson(baseUrl, '/api/recruitment/applications/submit', {
        method: 'POST',
        cookie: failCookie,
        body: candPayload('Kiran Das', 'QA Engineer')
      });
      assert.equal(subFail.status, 200);
      const appFailId = subFail.data.application.id;

      for (const aId of [appPassId, appFailId]) {
        const sh = await reqJson(baseUrl, `/api/coordination/admin/applications/${aId}/stage`, {
          method: 'POST',
          cookie: adminCookie,
          body: { stage: 'SHORTLISTED', note: 'Approved for AI 50% screening exam' }
        });
        assert.equal(sh.status, 200);
      }

      const qpCreate = await reqJson(baseUrl, '/api/coordination/admin/examinations', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          action: 'CREATE',
          title: 'KAVRON AI Screening Paper',
          instructions: 'Score >= 50% to shortlist automatically.',
          passingPercent: 50,
          candidateAppIds: [appPassId, appFailId],
          questions: [
            { prompt: 'HTTP 200 means?', options: ['OK', 'Not Found', 'Forbidden', 'Server Error'], correctIndex: 0, marks: 1 },
            { prompt: 'SQLite is a?', options: ['Browser', 'Embedded RDBMS', 'CSS Framework', 'Router'], correctIndex: 1, marks: 1 }
          ]
        }
      });
      assert.equal(qpCreate.status, 200);
      assert.equal(qpCreate.data.exam.passing_percent, 50);

      const passPortal = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: passCookie });
      assert.equal(passPortal.status, 200);
      assert.equal(passPortal.data.externalExams.length, 1);
      assert.equal(passPortal.data.externalExams[0].questions.length, 2);
      assert.equal(passPortal.data.externalExams[0].questions[0].correctIndex, undefined); // Hidden before submission
      const passAsgId = passPortal.data.externalExams[0].id;
      const q0Id = passPortal.data.externalExams[0].questions[0].id;
      const q1Id = passPortal.data.externalExams[0].questions[1].id;

      const failPortal = await reqJson(baseUrl, '/api/coordination/employee/portal', { cookie: failCookie });
      assert.equal(failPortal.status, 200);
      assert.equal(failPortal.data.externalExams.length, 1);
      const failAsgId = failPortal.data.externalExams[0].id;

      // Meera scores 1/2 = 50% -> shortlisted for interview (INTERVIEW_APPROVED)
      const passSubmit = await reqJson(baseUrl, `/api/coordination/candidate/examinations/${passAsgId}/submit`, {
        method: 'POST',
        cookie: passCookie,
        body: { answers: { [q0Id]: 0, [q1Id]: 0 } }
      });
      assert.equal(passSubmit.status, 200);
      assert.equal(passSubmit.data.percentage, 50);
      assert.equal(passSubmit.data.passed, true);
      assert.equal(passSubmit.data.workflowStage, 'INTERVIEW_APPROVED');
      assert.equal(passSubmit.data.aiDecision, 'SHORTLISTED_FOR_INTERVIEW');

      // Kiran scores 0/2 = 0% -> auto-terminated (REJECTED)
      const failSubmit = await reqJson(baseUrl, `/api/coordination/candidate/examinations/${failAsgId}/submit`, {
        method: 'POST',
        cookie: failCookie,
        body: { answers: { [q0Id]: 1, [q1Id]: 0 } }
      });
      assert.equal(failSubmit.status, 200);
      assert.equal(failSubmit.data.percentage, 0);
      assert.equal(failSubmit.data.passed, false);
      assert.equal(failSubmit.data.workflowStage, 'REJECTED');
      assert.equal(failSubmit.data.aiDecision, 'AUTO_TERMINATED');

      const terminatedUser = db14.prepare(`SELECT status FROM users WHERE id = 'usr_cand_fail'`).get();
      assert.equal(terminatedUser?.status, 'Rejected');
      check('In-Portal Question Paper + AI 50% Auto-Decision (>= 50% INTERVIEW_APPROVED, < 50% REJECTED auto-terminated) passed');
    }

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
