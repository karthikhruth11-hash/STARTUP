import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { handleApiRequest } from '../server/apiHandler.js';
import { getDb, resetDbConnectionForTests } from '../server/db.js';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'test_automation.db');
const ADMIN_EMAIL = 'karthikhruth@gmail.com';
const TEST_ENV = {
  ...process.env,
  ADMIN_EMAIL,
  ENCRYPTION_SECRET: 'aes_auto_secret_32bytes_key_1234',
  DISABLE_RATE_LIMIT_FOR_TESTS: '1'
};
const mailQueue = [];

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
          return { provider: 'auto-test-spy' };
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
  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at) VALUES ('usr_adm', 'Admin', ?, 'h', 'ADMIN', 'Active', 1, ?)`)
    .run(ADMIN_EMAIL, now);
  db.prepare(`INSERT INTO users (id, name, email, password_hash, role, status, is_verified, created_at) VALUES ('usr_usr', 'Visitor', 'visitor@example.com', 'h', 'USER', 'Active', 1, ?)`)
    .run(now);
  const admTok = crypto.randomBytes(16).toString('hex');
  const usrTok = crypto.randomBytes(16).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, email, role, name, expires_at, created_at) VALUES (?, 'usr_adm', ?, 'ADMIN', 'Admin', ?, ?)`).run(admTok, ADMIN_EMAIL, future, now);
  db.prepare(`INSERT INTO sessions (token, user_id, email, role, name, expires_at, created_at) VALUES (?, 'usr_usr', 'visitor@example.com', 'USER', 'Visitor', ?, ?)`).run(usrTok, future, now);
  const adminCookie = `kavron_session=${admTok}`;
  const userCookie = `kavron_session=${usrTok}`;

  try {
    // 1. Public Live Pulse
    const pulse = await reqJson(baseUrl, '/api/automation/live-pulse');
    assert.equal(pulse.status, 200);
    assert.equal(pulse.data.ok, true);
    assert.equal(pulse.data.activeRulesCount, 7);

    // 2. 24/7 AI Concierge explains platform, AI features, pricing & careers (deterministic fallback contract)
    const c1 = await reqJson(baseUrl, '/api/public/ai-concierge', {
      method: 'POST',
      body: { message: 'Explain your AI features, mobile apps and website pricing', threadId: 'thr_1', customerName: 'Rohan', customerEmail: 'rohan@example.com', skipLlm: true }
    });
    assert.equal(c1.status, 200);
    assert.equal(c1.data.responded, true);
    assert.ok(c1.data.reply.includes('KARVAN'));
    assert.ok(!c1.data.reply.includes('**'), 'AI Concierge reply must not leak raw markdown asterisks');
    assert.ok(!c1.data.reply.includes('AUTO_WHEN_OFFLINE'), 'AI Concierge reply must not leak internal mode strings');
    assert.ok(Array.isArray(c1.data.steps) && c1.data.steps.length >= 3, 'AI Concierge must return structured step-by-step explanations');
    assert.ok(c1.data.mlAnalysis.mlScore >= 40);

    const c2 = await reqJson(baseUrl, '/api/public/ai-concierge', {
      method: 'POST',
      body: { message: 'How can I apply for software jobs and attend interview?', threadId: 'thr_2', skipLlm: true }
    });
    assert.equal(c2.status, 200);
    assert.equal(c2.data.detectedIntent, 'CAREERS_AND_RECRUITMENT');

    // 3. New Enquiry automatically triggers ML Scorer & AI roadmap email
    const enq = await reqJson(baseUrl, '/api/enquiries', {
      method: 'POST',
      body: {
        name: 'Maya Kapoor',
        email: 'maya@example.com',
        phone: '+91 9876543210',
        company: 'FinEdge AI',
        projectTypes: ['AI & ML Chatbot', 'SaaS Dashboard'],
        budget: '₹30,000',
        timeline: 'ASAP this week',
        description: 'We need an urgent AI RAG agent + React dashboard with UPI payment gateway.'
      }
    });
    assert.equal(enq.status, 201);
    assert.equal(enq.data.mlAnalysis.priorityTier, 'HOT');
    assert.ok(mailQueue.some((m) => m.to === 'maya@example.com' && m.subject.includes('KARVAN AI Architect')));

    // 4. Non-admin blocked from /api/admin/automation/*
    const blocked = await reqJson(baseUrl, '/api/admin/automation/hub', { cookie: userCookie });
    assert.equal(blocked.status, 403);

    // 5. Admin Hub + Rule Toggle + Full Sweep
    const hubRes = await reqJson(baseUrl, '/api/admin/automation/hub', { cookie: adminCookie });
    assert.equal(hubRes.status, 200);
    assert.equal(hubRes.data.rules.length, 7);
    assert.ok(hubRes.data.mlLeads.length >= 2);
    assert.ok(hubRes.data.conciergeLogs.length >= 2);

    const toggleRes = await reqJson(baseUrl, '/api/admin/automation/toggle', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        founderAvailability: 'ALWAYS_AI_CO_PILOT',
        ruleId: 'AUTO_DB_HEALTH_OPTIMIZER',
        intervalSeconds: 120,
        ollamaBaseUrl: 'http://localhost:11434',
        ollamaModel: 'qwen2.5:3b',
        ollamaApiKey: 'test_ollama_secret_key_9876'
      }
    });
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.data.settings.founder_availability, 'ALWAYS_AI_CO_PILOT');
    assert.equal(toggleRes.data.ollama.hasApiKey, true);
    assert.equal(toggleRes.data.ollama.maskedApiKey.endsWith('9876'), true);
    assert.equal(JSON.stringify(toggleRes.data).includes('test_ollama_secret_key_9876'), false, 'Raw Ollama API key must never be serialized to Admin API responses');

    const sweepRes = await reqJson(baseUrl, '/api/admin/automation/tick', {
      method: 'POST',
      cookie: adminCookie,
      body: {}
    });
    assert.equal(sweepRes.status, 200);
    assert.equal(sweepRes.data.tickResult.executedCount, 7);

    console.log('\nALL 6 AI/ML, OLLAMA VAULT & 24/7 CONCIERGE E2E TESTS PASSED CLEANLY!');
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    cleanup();
  }
}

run().catch((err) => {
  console.error('AUTOMATION E2E TEST FAILED:', err);
  cleanup();
  process.exit(1);
});
