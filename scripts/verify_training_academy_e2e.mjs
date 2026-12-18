import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';
import { attachRecruitmentWebRtcSignaling } from '../server/webrtcSignalingServer.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_training_academy.db');
const ADMIN_EMAIL = 'karthikhruth@gmail.com';
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL,
  ENCRYPTION_SECRET: 'aes_train_secret_32bytes_123456',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1'
};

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
      const handled = await handleApiRequest(req, res, TEST_ENV, TEST_DB_PATH);
      if (!handled) {
        res.statusCode = 404;
        res.end('Not Found');
      }
    });
    attachRecruitmentWebRtcSignaling(server, TEST_DB_PATH);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port, baseUrl: `http://127.0.0.1:${server.address().port}` });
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
  return { status: resp.status, data: await resp.json().catch(() => ({})) };
}

async function run() {
  cleanup();
  const { server, baseUrl } = await startServer();
  const db = getDb(TEST_DB_PATH);
  const now = new Date().toISOString();
  const future = Date.now() + 86_400_000;

  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at) VALUES ('usr_adm', 'Karthik Admin', ?, 'h', 'ADMIN', 'Active', 1, ?)`).run(ADMIN_EMAIL, now);
  const admTok = crypto.randomBytes(16).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, email, role, name, expires_at, created_at) VALUES (?, 'usr_adm', ?, 'ADMIN', 'Karthik Admin', ?, ?)`).run(admTok, ADMIN_EMAIL, future, now);
  const adminCookie = `kavron_session=${admTok}`;

  const empCookies = [];
  for (let i = 1; i <= 22; i++) {
    const uid = `usr_emp_${i}`;
    const email = `trainee${i}@example.com`;
    const name = `Trainee ${i}`;
    db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, worker_id, created_at) VALUES (?, ?, ?, 'h', 'EMPLOYEE', 'Active', 1, ?, ?)`).run(uid, name, email, `KAV-WRK-${100 + i}`, now);
    const tok = crypto.randomBytes(16).toString('hex');
    db.prepare(`INSERT INTO sessions (token, user_id, email, role, name, expires_at, created_at) VALUES (?, ?, ?, 'EMPLOYEE', ?, ?, ?)`).run(tok, uid, email, name, future, now);
    empCookies.push({ email, name, cookie: `kavron_session=${tok}` });
  }

  try {
    // 1. RBAC protection: employee cannot call admin training endpoints
    const rbac = await reqJson(baseUrl, '/api/admin/training/overview', { cookie: empCookies[0].cookie });
    assert.equal(rbac.status, 403);

    // 2. Profile + Interview gate check
    const unverifiedAssess = await reqJson(baseUrl, '/api/admin/training/assess', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        employeeEmail: empCookies[0].email,
        employeeName: empCookies[0].name,
        profileVerified: true,
        interviewCompleted: false,
        skills: ['HTML', 'CSS'],
        skipLlm: true
      }
    });
    assert.equal(unverifiedAssess.status, 200);
    assert.equal(unverifiedAssess.data.assessment.interviewCompleted, false);

    const blockedDecision = await reqJson(baseUrl, '/api/admin/training/decide', {
      method: 'POST',
      cookie: adminCookie,
      body: { employeeEmail: empCookies[0].email, decision: 'APPROVED_BASICS_TRAINING' }
    });
    assert.equal(blockedDecision.status, 400, 'Must block training enrollment if live interview not completed');

    // 3. Complete AI Skill + Language Assessment after profile & interview, then enroll seats 1..20 FREE (₹0)
    for (let i = 0; i < 20; i++) {
      const emp = empCookies[i];
      const assess = await reqJson(baseUrl, '/api/admin/training/assess', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          employeeEmail: emp.email,
          employeeName: emp.name,
          profileVerified: true,
          interviewCompleted: true,
          skills: i === 0 ? ['HTML', 'CSS'] : ['JavaScript', 'React', 'Python', 'SQL'],
          skipLlm: true
        }
      });
      assert.equal(assess.status, 200);
      assert.ok(assess.data.assessment.languageScores['JavaScript / TypeScript'] >= 25);

      const dec = await reqJson(baseUrl, '/api/admin/training/decide', {
        method: 'POST',
        cookie: adminCookie,
        body: { employeeEmail: emp.email, decision: 'APPROVED_BASICS_TRAINING' }
      });
      assert.equal(dec.status, 200);
      assert.equal(dec.data.enrollment.seat_number, i + 1);
      assert.equal(dec.data.enrollment.fee_tier, 'FREE_FIRST_20');
      assert.equal(dec.data.enrollment.fee_amount_inr, 0, 'First 20 founding members MUST pay 0 rupees');
    }

    // 4. Seat #21 automatically charges ₹3,000/month by default; Admin can adjust batch fee (e.g. ₹4999) for Seat #22
    await reqJson(baseUrl, '/api/admin/training/assess', {
      method: 'POST',
      cookie: adminCookie,
      body: { employeeEmail: empCookies[20].email, profileVerified: true, interviewCompleted: true, skills: ['JavaScript'], skipLlm: true }
    });
    const seat21 = await reqJson(baseUrl, '/api/admin/training/decide', {
      method: 'POST',
      cookie: adminCookie,
      body: { employeeEmail: empCookies[20].email, decision: 'APPROVED_BASICS_TRAINING' }
    });
    assert.equal(seat21.status, 200);
    assert.equal(seat21.data.enrollment.seat_number, 21);
    assert.equal(seat21.data.enrollment.fee_tier, 'PAID_BATCH');
    assert.equal(seat21.data.enrollment.fee_amount_inr, 3000);

    const setFee = await reqJson(baseUrl, '/api/admin/training/settings', {
      method: 'POST',
      cookie: adminCookie,
      body: { freeSlotsLimit: 20, postLimitFeeInr: 4999, feeCollectionEnabled: true }
    });
    assert.equal(setFee.status, 200);
    assert.equal(setFee.data.policy.currentNewJoinerFeeInr, 4999);

    await reqJson(baseUrl, '/api/admin/training/assess', {
      method: 'POST',
      cookie: adminCookie,
      body: { employeeEmail: empCookies[21].email, profileVerified: true, interviewCompleted: true, skills: ['JavaScript', 'AI'], skipLlm: true }
    });
    const seat22 = await reqJson(baseUrl, '/api/admin/training/decide', {
      method: 'POST',
      cookie: adminCookie,
      body: { employeeEmail: empCookies[21].email, decision: 'APPROVED_ADVANCED_TRAINING' }
    });
    assert.equal(seat22.status, 200);
    assert.equal(seat22.data.enrollment.seat_number, 22);
    assert.equal(seat22.data.enrollment.fee_tier, 'PAID_BATCH');
    assert.equal(seat22.data.enrollment.fee_amount_inr, 4999);

    // 5. Admin launches Live Class & publishes Study Source -> Employee Portal sees Free Seat #1, joins classroom & marks source done
    const clsRes = await reqJson(baseUrl, '/api/admin/training/classes', {
      method: 'POST',
      cookie: adminCookie,
      body: { title: 'Day 1: Web & JS Basics Live', trackLevel: 'BASICS_TRAINING', startImmediately: true, whiteboardNotes: 'Welcome to Basics Training!' }
    });
    assert.equal(clsRes.status, 201);
    const classId = clsRes.data.trainingClass.id;

    const srcRes = await reqJson(baseUrl, '/api/admin/training/sources', {
      method: 'POST',
      cookie: adminCookie,
      body: { title: 'JavaScript Fundamentals Notes', trackLevel: 'BASICS_TRAINING', category: 'Study Guide', resourceUrl: 'https://developer.mozilla.org/' }
    });
    assert.equal(srcRes.status, 201);

    const empPortal = await reqJson(baseUrl, '/api/training/portal', { cookie: empCookies[0].cookie });
    assert.equal(empPortal.status, 200);
    assert.equal(empPortal.data.enrollment.seat_number, 1);
    assert.equal(empPortal.data.enrollment.fee_amount_inr, 0);
    assert.equal(empPortal.data.classes.length, 1);
    assert.equal(empPortal.data.sources.length, 1);

    const progRes = await reqJson(baseUrl, `/api/training/sources/${srcRes.data.source.id}/progress`, {
      method: 'POST',
      cookie: empCookies[0].cookie,
      body: { status: 'COMPLETED' }
    });
    assert.equal(progRes.status, 200);

    // 6. Join classroom & verify Hybrid HTTPS RTC Signaling Relay between Instructor & Trainee
    const hostJoin = await reqJson(baseUrl, `/api/training/classes/${classId}/join`, { cookie: adminCookie });
    const stuJoin = await reqJson(baseUrl, `/api/training/classes/${classId}/join`, { cookie: empCookies[0].cookie });
    assert.equal(hostJoin.status, 200);
    assert.equal(stuJoin.status, 200);
    assert.equal(hostJoin.data.role, 'ADMIN');
    assert.equal(stuJoin.data.role, 'TRAINEE');

    const sigPost = await reqJson(baseUrl, '/api/rtc/signal', {
      method: 'POST',
      body: {
        roomCode: hostJoin.data.roomCode,
        token: hostJoin.data.joinToken,
        senderPeerId: 'host-1',
        targetPeerId: 'stu-1',
        signalType: 'offer',
        payload: { sdp: { type: 'offer', sdp: 'v=0...' } }
      }
    });
    assert.equal(sigPost.status, 200);

    const sigPoll = await reqJson(
      baseUrl,
      `/api/rtc/signal?roomCode=${encodeURIComponent(stuJoin.data.roomCode)}&token=${encodeURIComponent(stuJoin.data.joinToken)}&sinceId=0&peerId=stu-1`
    );
    assert.equal(sigPoll.status, 200);
    assert.equal(sigPoll.data.signals.length, 1);
    assert.equal(sigPoll.data.signals[0].type, 'offer');

    console.log('\nALL 6 TRAINING ACADEMY, AI ASSESSMENT, FREE-10 SEATS & LIVE RTC E2E TESTS PASSED CLEANLY!');
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    cleanup();
  }
}

run().catch((err) => {
  console.error('TRAINING ACADEMY E2E TEST FAILED:', err);
  cleanup();
  process.exit(1);
});
