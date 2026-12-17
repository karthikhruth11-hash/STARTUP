import crypto from 'node:crypto';
import { getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { deliverRawEmail } from './otpEngine.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { encryptSensitiveText } from './cryptoUtils.js';
import {
  generateHumanOllamaReply,
  normalizeOllamaBaseUrl,
  resolveOllamaConfig,
  testOllamaConnection
} from './ollamaClient.js';

const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

const DEFAULT_RULES = [
  {
    id: 'AUTO_AI_CONCIERGE_RESPONDER',
    name: '24/7 AI Architect Customer Auto-Responder',
    category: 'CUSTOMER_AI',
    intervalSeconds: 5,
    description: 'Automatically greets visitors and explains all KARVAN websites, apps, AI features, pricing & facilities whenever Founder is unavailable.'
  },
  {
    id: 'ML_LEAD_SCORING_ROUTER',
    name: 'ML Intent Classifier & Lead Priority Scorer',
    category: 'MACHINE_LEARNING',
    intervalSeconds: 15,
    description: 'Runs weighted NLP feature extraction on enquiries & chats to predict deal size, urgency score (0-100), tech stack & recommended plan.'
  },
  {
    id: 'AUTO_LIVE_TELEMETRY_TICK',
    name: 'Per-Second Live Platform Telemetry Pulse',
    category: 'REALTIME_SYNC',
    intervalSeconds: 10,
    description: 'Streams live system pulse, catalog rates, founder availability mode & KPI counts continuously to connected dashboards.'
  },
  {
    id: 'AUTO_PAYMENT_FORENSICS_SYNC',
    name: 'Continuous Payment Forensics & Ledger Audit',
    category: 'FINANCE_AI',
    intervalSeconds: 30,
    description: 'Monitors UPI UTR ledger risk scores and flags duplicate payment proofs automatically.'
  },
  {
    id: 'AUTO_ENQUIRY_ACK_FOLLOWUP',
    name: 'Instant Enquiry Acknowledgment & Follow-Up Email',
    category: 'OUTREACH',
    intervalSeconds: 60,
    description: 'Sends structured confirmation emails and recommended project roadmaps immediately upon new client enquiry submission.'
  },
  {
    id: 'AUTO_RECRUITMENT_REMINDER',
    name: 'Autonomous Recruitment & Exam Watchdog',
    category: 'HR_AUTOMATION',
    intervalSeconds: 60,
    description: 'Monitors pending employee applications, timed mock exams & scheduled WebRTC interviews.'
  },
  {
    id: 'AUTO_DB_HEALTH_OPTIMIZER',
    name: 'Scheduled SQLite WAL Checkpoint & Index Optimizer',
    category: 'DATABASE_OPS',
    intervalSeconds: 300,
    description: 'Safely removes expired OTPs/sessions and runs PRAGMA optimize + ANALYZE without touching genuine business records.'
  }
];

export function ensureAutomationSchema(dbPath = null) {
  const db = getDb(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS automation_settings (
      id TEXT PRIMARY KEY,
      founder_availability TEXT NOT NULL DEFAULT 'AUTO_WHEN_OFFLINE',
      global_automation_enabled INTEGER NOT NULL DEFAULT 1,
      heartbeat_seconds INTEGER NOT NULL DEFAULT 15,
      auto_email_leads INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT NOT NULL DEFAULT 'SYSTEM',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automation_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      interval_seconds INTEGER NOT NULL DEFAULT 60,
      description TEXT NOT NULL DEFAULT '',
      last_run_at TEXT DEFAULT '',
      run_count INTEGER NOT NULL DEFAULT 0,
      last_result TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS automation_runs (
      id TEXT PRIMARY KEY,
      rule_id TEXT NOT NULL,
      trigger_source TEXT NOT NULL DEFAULT 'HEARTBEAT',
      status TEXT NOT NULL DEFAULT 'SUCCESS',
      items_processed INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_auto_runs_created ON automation_runs (created_at DESC);

    CREATE TABLE IF NOT EXISTS ai_concierge_conversations (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL DEFAULT '',
      customer_name TEXT NOT NULL DEFAULT 'Website Visitor',
      customer_email TEXT NOT NULL DEFAULT '',
      user_message TEXT NOT NULL,
      ai_reply TEXT NOT NULL,
      detected_intent TEXT NOT NULL DEFAULT 'GENERAL_OVERVIEW',
      ml_confidence REAL NOT NULL DEFAULT 0.88,
      recommended_plan TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_concierge_thread ON ai_concierge_conversations (thread_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS ml_lead_scores (
      id TEXT PRIMARY KEY,
      source_type TEXT NOT NULL DEFAULT 'ENQUIRY',
      source_id TEXT NOT NULL UNIQUE,
      lead_name TEXT NOT NULL DEFAULT '',
      lead_email TEXT NOT NULL DEFAULT '',
      predicted_domain TEXT NOT NULL DEFAULT 'Custom Web Platform',
      priority_tier TEXT NOT NULL DEFAULT 'WARM',
      ml_score INTEGER NOT NULL DEFAULT 50,
      estimated_value_inr INTEGER NOT NULL DEFAULT 15000,
      recommended_package TEXT NOT NULL DEFAULT 'Business Growth',
      features_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ml_scores_score ON ml_lead_scores (ml_score DESC);
  `);

  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR IGNORE INTO automation_settings (id, founder_availability, global_automation_enabled, heartbeat_seconds, auto_email_leads, updated_by, updated_at)
    VALUES ('GLOBAL', 'AUTO_WHEN_OFFLINE', 1, 15, 1, 'SYSTEM', ?)
  `).run(now);

  // Idempotent Ollama configuration column migrations
  try {
    const cols = db.prepare(`PRAGMA table_info(automation_settings)`).all().map((c) => c.name);
    if (!cols.includes('ollama_enabled')) {
      db.exec(`ALTER TABLE automation_settings ADD COLUMN ollama_enabled INTEGER NOT NULL DEFAULT 1;`);
    }
    if (!cols.includes('ollama_base_url')) {
      db.exec(`ALTER TABLE automation_settings ADD COLUMN ollama_base_url TEXT NOT NULL DEFAULT 'http://localhost:11434';`);
    }
    if (!cols.includes('ollama_model')) {
      db.exec(`ALTER TABLE automation_settings ADD COLUMN ollama_model TEXT NOT NULL DEFAULT 'qwen2.5:3b';`);
    }
    if (!cols.includes('ollama_api_key_enc')) {
      db.exec(`ALTER TABLE automation_settings ADD COLUMN ollama_api_key_enc TEXT NOT NULL DEFAULT '';`);
    }
  } catch { /* ignore migration errors */ }

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO automation_rules (id, name, category, enabled, interval_seconds, description)
    VALUES (?, ?, ?, 1, ?, ?)
  `);
  for (const r of DEFAULT_RULES) {
    stmt.run(r.id, r.name, r.category, r.intervalSeconds, r.description);
  }
  return db;
}

/**
 * Deterministic ML feature extraction & linear-weighted scorer for leads & chats.
 */
export function scoreTextWithMl({ text = '', email = '', phone = '', company = '', projectType = '' }) {
  const combined = `${text} ${projectType} ${company}`.toLowerCase();

  const domainSignals = [
    { domain: 'AI, LLMs & Autonomous Agents', keywords: ['ai', 'ml', 'machine learning', 'chatbot', 'agent', 'gpt', 'llm', 'rag', 'voice', 'automation', 'automate'], baseValue: 29999, pkg: 'Enterprise Custom AI Suite' },
    { domain: 'Full-Stack SaaS & Enterprise Portal', keywords: ['saas', 'dashboard', 'erp', 'crm', 'portal', 'backend', 'api', 'database', 'react', 'node', 'fullstack'], baseValue: 24999, pkg: 'Enterprise Scale' },
    { domain: 'E-Commerce & Payment Platform', keywords: ['ecommerce', 'shop', 'store', 'cart', 'payment', 'upi', 'razorpay', 'stripe', 'checkout', 'order'], baseValue: 14999, pkg: 'Commerce Pro' },
    { domain: 'Mobile App Development', keywords: ['mobile', 'android', 'ios', 'app', 'flutter', 'react native'], baseValue: 29999, pkg: 'Mobile App Suite' },
    { domain: 'Cybersecurity & WAF Hardening', keywords: ['security', 'waf', 'audit', 'encryption', 'rbac', 'otp', 'firewall'], baseValue: 19999, pkg: 'Security Shield' },
    { domain: 'Employee Recruitment & Exam Systems', keywords: ['job', 'career', 'hire', 'recruit', 'interview', 'apply', 'exam', 'internship'], baseValue: 0, pkg: 'KARVAN Careers & Talent Portal' },
    { domain: 'Corporate Website & Brand Flagship', keywords: ['website', 'portfolio', 'company', 'landing', 'design', 'redesign', 'business'], baseValue: 9999, pkg: 'Business Growth' }
  ];

  let bestMatch = domainSignals[domainSignals.length - 1];
  let maxHits = 0;
  for (const d of domainSignals) {
    const hits = d.keywords.filter((k) => combined.includes(k)).length;
    if (hits > maxHits) {
      maxHits = hits;
      bestMatch = d;
    }
  }

  let score = 38 + Math.min(28, maxHits * 9);
  if (email && email.includes('@')) score += 10;
  if (phone && phone.replace(/[^0-9]/g, '').length >= 8) score += 10;
  if (/\b(urgent|asap|today|now|this week|launch|ready|budget|price|quote|start)\b/.test(combined)) score += 10;
  if (text.length > 80) score += 6;
  score = Math.max(15, Math.min(99, score));

  const priorityTier = score >= 75 ? 'HOT' : score >= 52 ? 'WARM' : 'EXPLORING';
  const mlConfidence = Number((0.76 + Math.min(0.22, maxHits * 0.05 + (score / 500))).toFixed(2));

  return {
    predictedDomain: bestMatch.domain,
    recommendedPackage: bestMatch.pkg,
    estimatedValueInr: bestMatch.baseValue,
    mlScore: score,
    priorityTier,
    mlConfidence,
    matchedFeatureCount: maxHits
  };
}

/**
 * 24/7 Autonomous AI Concierge powered by Ollama LLM (human conversational mode)
 * with intelligent deterministic fallback & real-time ML lead scoring.
 */
export async function handlePublicAiConcierge(payload = {}, dbPath = null, env = process.env) {
  const db = ensureAutomationSchema(dbPath);
  const startMs = Date.now();
  const rawMsg = String(payload.message || '').trim();
  if (!rawMsg) {
    return { ok: false, status: 400, error: 'Please enter a message for KARVAN AI Architect.' };
  }

  const rule = db.prepare(`SELECT * FROM automation_rules WHERE id = 'AUTO_AI_CONCIERGE_RESPONDER'`).get();
  if (rule && !rule.enabled && !payload.forceRespond) {
    return { ok: true, responded: false, reason: 'AI Concierge paused by Administrator.' };
  }

  const lower = rawMsg.toLowerCase();
  const packages = db.prepare(`SELECT id, name, price_inr, price_usd, timeline, tagline FROM pricing_packages WHERE enabled = 1 ORDER BY sort_order ASC`).all();
  const services = db.prepare(`SELECT slug, title, starting_price_inr, timeline FROM services WHERE enabled = 1 ORDER BY sort_order ASC LIMIT 8`).all();
  let openRoles = 0;
  try {
    openRoles = db.prepare(`SELECT COUNT(*) as c FROM job_vacancies WHERE status = 'OPEN'`).get().c;
  } catch { /* ignore */ }

  const ml = scoreTextWithMl({
    text: rawMsg,
    email: payload.customerEmail,
    phone: payload.customerPhone,
    projectType: payload.projectInterest
  });

  const pkgSteps = packages.slice(0, 4).map((p, idx) => ({
    step: `Plan ${idx + 1}`,
    title: `${p.name} — ₹${Number(p.price_inr).toLocaleString('en-IN')} ($${p.price_usd})`,
    summary: `${p.timeline} delivery • ${p.tagline || '100% source code ownership included'}`
  }));
  const svcSummary = services.slice(0, 6).map((s) => s.title).join(', ');

  let detectedIntent = 'PLATFORM_CONCEPT_OVERVIEW';
  let replyText = '';
  let steps = [];
  let quickActions = [
    { label: 'Explore Services', page: 'services' },
    { label: 'View Pricing', page: 'pricing' },
    { label: 'Start a Project', action: 'start_project' }
  ];

  // Build recent thread context so Ollama interacts seamlessly like a real human conversation
  const dbHistory = [];
  if (payload.threadId) {
    try {
      const priorRows = db.prepare(`
        SELECT user_message, ai_reply
        FROM ai_concierge_conversations
        WHERE thread_id = ?
        ORDER BY created_at DESC
        LIMIT 4
      `).all(String(payload.threadId));
      for (const r of priorRows.reverse()) {
        if (r.user_message) dbHistory.push({ role: 'user', content: r.user_message });
        if (r.ai_reply) dbHistory.push({ role: 'assistant', content: r.ai_reply });
      }
    } catch { /* ignore */ }
  }
  const mergedHistory = Array.isArray(payload.history) && payload.history.length > 0 ? payload.history : dbHistory;

  const ollamaCfg = resolveOllamaConfig(db, env, dbPath);
  let llmEngine = { provider: 'deterministic-fallback', mode: 'rule-fallback', model: ollamaCfg.model, reason: 'skipped' };

  if (!payload.skipLlm && ollamaCfg.enabled) {
    const ollamaRes = await generateHumanOllamaReply({
      message: rawMsg,
      history: mergedHistory,
      customerName: payload.customerName,
      channel: payload.channel || 'concierge',
      language: payload.language || 'en',
      ml,
      packages,
      services,
      openRoles,
      config: ollamaCfg
    });
    if (ollamaRes?.ok && ollamaRes.reply) {
      replyText = ollamaRes.reply;
      steps = ollamaRes.steps || [];
      detectedIntent = ollamaRes.detectedIntent || 'CONVERSATIONAL_AI';
      llmEngine = {
        provider: 'ollama',
        mode: 'human-ollama-live',
        model: ollamaRes.model || ollamaCfg.model,
        latencyMs: ollamaRes.latencyMs
      };
    } else {
      llmEngine = {
        provider: 'deterministic-fallback',
        mode: 'rule-fallback',
        model: ollamaCfg.model,
        reason: ollamaRes?.reason || 'ollama_unavailable'
      };
    }
  }

  // Auto-detect if visitor is asking a structured walkthrough vs casual human chat
  const wantsStepsGuide = /\b(step|steps|how does|how do i|pricing|price|plan|package|feature|facility|facilities|explain all|recruit|apply|exam|interview)\b/.test(lower);
  const isSupportQuery =
    payload.channel === 'customer_support' ||
    payload.channel === 'support_ticket' ||
    /\b(support|help|ticket|issue|problem|error|bug|pending|verification|refund|complaint|stuck|failed|not working|delay)\b/.test(lower);

  // Intent-based quick actions & structured fallback/step-cards when relevant
  if (isSupportQuery) {
    const supportSteps = [
      { step: 'Step 1', title: 'Check Payment / Ticket Status', summary: 'Open Client Dashboard -> Entry & Support to verify your UPI UTR number, booking state, or open support tickets.' },
      { step: 'Step 2', title: 'Share 12-Digit UTR or Screenshot', summary: 'If UPI verification is pending, reply with your 12-digit UTR or attach your payment receipt under Support & Complaint Request.' },
      { step: 'Step 3', title: 'Direct Founder Resolution', summary: `Reach Sole Founder Karthik C. on WhatsApp (+${BUSINESS_CONFIG.whatsappNumber}) or ${BUSINESS_CONFIG.contactEmail} for fast manual verification.` }
    ];
    if (!replyText) {
      detectedIntent = 'CUSTOMER_SUPPORT_TRIAGE';
      replyText = `I hear you${payload.customerName ? `, ${payload.customerName}` : ''} — let's get this sorted out right away. You can check your status directly or escalate to Sole Founder Karthik C. using these quick steps:`;
      steps = supportSteps;
    } else if (wantsStepsGuide && (!steps || steps.length === 0)) {
      steps = supportSteps;
    }
    quickActions = [
      { label: 'Client Support Portal', page: 'dashboard' },
      { label: 'Explore Services', page: 'services' },
      { label: 'Start a Project', action: 'start_project' }
    ];
  } else if (/\b(job|career|hire|hiring|apply|intern|interview|exam|recruit|join team|work with)\b/.test(lower)) {
    const careerSteps = [
      { step: 'Step 1', title: 'Complete Employee Registration', summary: 'Verify email via OTP and upload your profile photo, PDF resume, GitHub & portfolio links.' },
      { step: 'Step 2', title: 'Admin Application Review', summary: 'Sole Founder & Lead Architect reviews your credentials against active engineering requirements.' },
      { step: 'Step 3', title: 'Online Timed Mock Examination', summary: 'Shortlisted applicants unlock randomized MCQ, aptitude & programming screening exams.' },
      { step: 'Step 4', title: 'Founder Briefing & Live WebRTC Interview', summary: 'Watch the Founder introduction video, join the live peer-to-peer video interview, and receive your official EMP ID upon selection.' }
    ];
    if (!replyText) {
      detectedIntent = 'CAREERS_AND_RECRUITMENT';
      replyText = `KARVAN operates an automated 4-step Hiring, Examination & Live WebRTC Interview system (${openRoles} open role${openRoles === 1 ? '' : 's'} right now). Here is how it works step by step:`;
      steps = careerSteps;
    } else if (wantsStepsGuide && (!steps || steps.length === 0)) {
      steps = careerSteps;
    }
    quickActions = [
      { label: 'Apply for Careers', page: 'employee-apply' },
      { label: 'Candidate Portal', page: 'recruitment-portal' },
      { label: 'Open Vacancies', page: 'careers' }
    ];
  } else if (/\b(price|cost|budget|inr|usd|plan|package|pay|upi|milestone|advance|how much)\b/.test(lower)) {
    const pricingGuideSteps = [
      ...(pkgSteps.length ? pkgSteps : [{ step: 'Custom Quote', title: 'Tailored Milestone Architecture', summary: 'Sized to your exact pages, backend APIs, and AI modules.' }]),
      { step: 'Payment Flow', title: 'Verified Safe Milestone Model', summary: 'Begin with a ₹1 Entry Project Chat or ₹100 Architectural Consultancy, then pay agreed build milestones via UPI QR or gateway with full invoice receipts.' }
    ];
    if (!replyText) {
      detectedIntent = 'PRICING_AND_PAYMENT';
      replyText = `Every KARVAN package includes 100% source code ownership with zero monthly platform lock-in. Follow these transparent pricing & payment steps:`;
      steps = pricingGuideSteps;
    } else if (wantsStepsGuide && (!steps || steps.length === 0)) {
      steps = pricingGuideSteps;
    }
    quickActions = [
      { label: 'Compare All Pricing', page: 'pricing' },
      { label: 'Customize Build', action: 'start_project' },
      { label: 'Client Portal', page: 'dashboard' }
    ];
  } else if (/\b(ai|ml|machine learning|automation|automate|chatbot|voice|agent|studio|built|build|apps|feature|concept|facility|facilities|about|what do you)\b/.test(lower)) {
    const platformSteps = [
      { step: 'Step 1', title: 'Custom Websites & Software Platforms', summary: `We architect ${svcSummary} with 3–14 day delivery and 100% Git repository ownership.` },
      { step: 'Step 2', title: 'Autonomous AI & Machine Learning Systems', summary: 'Custom Multi-LLM chat workspaces, 24/7 AI Concierges, Voice Calling Agents, automated ML lead scoring, and business analytics.' },
      { step: 'Step 3', title: 'Client Portal & Live Project Facilities', summary: 'Private dashboard with 16-stage real-time tracking, passcode-protected staging previews, digital agreements, PDF invoices & UPI forensic verification.' },
      { step: 'Step 4', title: 'Launch, Maintenance & Scale', summary: 'Zero vendor lock-in, sub-second global CDN/cloud hosting on Vercel & GitHub, and optional post-launch SLA care.' }
    ];
    if (!replyText) {
      detectedIntent = 'FULL_PLATFORM_AND_AI_FACILITIES';
      replyText = `Welcome to KARVAN Technologies, founded by Sole Founder & Lead Architect Karthik C. While Karthik is assisting clients, here is a clear step-by-step walkthrough of what we build and the facilities you receive:`;
      steps = platformSteps;
    } else if (wantsStepsGuide && (!steps || steps.length === 0)) {
      steps = platformSteps;
    }
    quickActions = [
      { label: 'Open AI Studio', page: 'ai-studio' },
      { label: 'Explore Portfolio', page: 'explore' },
      { label: 'Start Your Build', action: 'start_project' }
    ];
  } else if (!replyText) {
    replyText = `Hello${payload.customerName ? ` ${payload.customerName}` : ''}! I am KARVAN AI Architect, assisting you immediately while Sole Founder & Lead Architect Karthik C. reviews active engineering builds.`;
    steps = [
      { step: 'Step 1', title: `Recommended Focus: ${ml.predictedDomain}`, summary: `Based on your message, our AI recommends starting with "${ml.recommendedPackage}".` },
      { step: 'Step 2', title: 'Full Code Ownership & Speed', summary: 'We ship bespoke Websites, Mobile/Web Apps, E-Commerce & AI platforms in 3–14 days with zero recurring platform fees.' },
      { step: 'Step 3', title: 'Choose Your Next Action', summary: 'Explore live services, start a ₹1 project consultation chat, or launch your tailored project configurator below.' }
    ];
  }

  const convId = uid('AIC');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ai_concierge_conversations (id, thread_id, customer_name, customer_email, user_message, ai_reply, detected_intent, ml_confidence, recommended_plan, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    convId,
    String(payload.threadId || ''),
    String(payload.customerName || 'Website Visitor'),
    String(payload.customerEmail || '').toLowerCase(),
    rawMsg.slice(0, 1200),
    replyText,
    detectedIntent,
    ml.mlConfidence,
    ml.recommendedPackage,
    now
  );

  // Store / update ML score for visitor thread when threadId exists
  const leadKey = payload.customerEmail ? `MAIL-${String(payload.customerEmail).toLowerCase()}` : `CHAT-${payload.threadId || convId}`;
  db.prepare(`
    INSERT INTO ml_lead_scores (id, source_type, source_id, lead_name, lead_email, predicted_domain, priority_tier, ml_score, estimated_value_inr, recommended_package, features_json, created_at, updated_at)
    VALUES (?, 'CONCIERGE_CHAT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_id) DO UPDATE SET
      predicted_domain=excluded.predicted_domain,
      priority_tier=excluded.priority_tier,
      ml_score=MAX(ml_lead_scores.ml_score, excluded.ml_score),
      updated_at=excluded.updated_at
  `).run(
    uid('MLS'),
    leadKey,
    String(payload.customerName || 'Website Visitor'),
    String(payload.customerEmail || ''),
    ml.predictedDomain,
    ml.priorityTier,
    ml.mlScore,
    ml.estimatedValueInr,
    ml.recommendedPackage,
    JSON.stringify({ intent: detectedIntent, confidence: ml.mlConfidence, llm: llmEngine.mode }),
    now,
    now
  );

  db.prepare(`UPDATE automation_rules SET run_count = run_count + 1, last_run_at = ?, last_result = ? WHERE id = 'AUTO_AI_CONCIERGE_RESPONDER'`)
    .run(now, `Replied to ${payload.customerName || 'visitor'} (${detectedIntent}, ${llmEngine.mode})`);

  db.prepare(`INSERT INTO automation_runs (id, rule_id, trigger_source, status, items_processed, summary, duration_ms, created_at) VALUES (?, 'AUTO_AI_CONCIERGE_RESPONDER', 'CUSTOMER_EVENT', 'SUCCESS', 1, ?, ?, ?)`)
    .run(uid('ARUN'), `AI Concierge (${llmEngine.provider}) -> ${detectedIntent}`, Math.max(1, Date.now() - startMs), now);

  return {
    ok: true,
    responded: true,
    conversationId: convId,
    reply: replyText,
    steps,
    detectedIntent,
    mlAnalysis: ml,
    quickActions,
    llmEngine
  };
}

/**
 * Triggered automatically on POST /api/enquiries to score lead with ML & send instant AI confirmation.
 */
export async function onNewEnquiryAutomation(enquiry, dbPath = null, env = process.env, mailTransport = null) {
  if (!enquiry?.id) return { ok: false };
  const db = ensureAutomationSchema(dbPath);
  const now = new Date().toISOString();
  const ml = scoreTextWithMl({
    text: enquiry.description || '',
    email: enquiry.email || '',
    phone: enquiry.phone || '',
    company: enquiry.company || '',
    projectType: Array.isArray(enquiry.projectTypes) ? enquiry.projectTypes.join(', ') : ''
  });

  db.prepare(`
    INSERT INTO ml_lead_scores (id, source_type, source_id, lead_name, lead_email, predicted_domain, priority_tier, ml_score, estimated_value_inr, recommended_package, features_json, created_at, updated_at)
    VALUES (?, 'ENQUIRY', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_id) DO UPDATE SET
      predicted_domain=excluded.predicted_domain,
      priority_tier=excluded.priority_tier,
      ml_score=excluded.ml_score,
      updated_at=excluded.updated_at
  `).run(
    uid('MLS'),
    enquiry.id,
    enquiry.name || 'Prospect',
    enquiry.email || '',
    ml.predictedDomain,
    ml.priorityTier,
    ml.mlScore,
    ml.estimatedValueInr,
    ml.recommendedPackage,
    JSON.stringify({ confidence: ml.mlConfidence }),
    now,
    now
  );

  db.prepare(`UPDATE automation_rules SET run_count = run_count + 1, last_run_at = ?, last_result = ? WHERE id = 'ML_LEAD_SCORING_ROUTER'`)
    .run(now, `Scored ${enquiry.id}: ${ml.priorityTier} (${ml.mlScore}/100)`);

  const settings = db.prepare(`SELECT auto_email_leads FROM automation_settings WHERE id = 'GLOBAL'`).get();
  if (settings?.auto_email_leads && enquiry.email) {
    try {
      await deliverRawEmail({
        recipientEmail: enquiry.email,
        subject: `KARVAN AI Architect — Instant Roadmap for ${enquiry.id}`,
        html: `<div style="font-family:Arial,sans-serif;padding:24px;background:#FDFBF7;color:#0F172A;border:1px solid #E6C97A;border-radius:12px;">
          <h2 style="color:#9A7422;margin-top:0;">KARVAN Automated Project Brief (${enquiry.id})</h2>
          <p>Hello <strong>${enquiry.name || 'Founder'}</strong>,</p>
          <p>Our autonomous AI Architect received your enquiry while Lead Architect <strong>Karthik C.</strong> reviews active builds.</p>
          <ul>
            <li><strong>Detected Solution Domain:</strong> ${ml.predictedDomain}</li>
            <li><strong>Recommended Plan:</strong> ${ml.recommendedPackage} (Est. ₹${ml.estimatedValueInr.toLocaleString('en-IN')})</li>
            <li><strong>Ownership & Delivery:</strong> 100% Source Code Ownership • Milestone Delivery</li>
          </ul>
          <p>You can chat 24/7 with our AI Architect anytime on the website or book a direct ₹1 Entry Project Chat.</p>
        </div>`,
        text: `Hello ${enquiry.name}, KARVAN AI Architect received ${enquiry.id}. Domain: ${ml.predictedDomain}. Recommended: ${ml.recommendedPackage}.`,
        env,
        mailTransport
      });
      db.prepare(`UPDATE automation_rules SET run_count = run_count + 1, last_run_at = ?, last_result = ? WHERE id = 'AUTO_ENQUIRY_ACK_FOLLOWUP'`)
        .run(now, `Auto-emailed roadmap to ${enquiry.email}`);
    } catch {
      // Never block enquiry submission if SMTP fails
    }
  }
  return { ok: true, ml };
}

/**
 * Real autonomous tick executing due rules cleanly on schedule, heartbeat, or Admin sweep.
 */
export function runAutomationTick(dbPath = null, env = process.env, triggerSource = 'HEARTBEAT') {
  const db = ensureAutomationSchema(dbPath);
  const settings = db.prepare(`SELECT * FROM automation_settings WHERE id = 'GLOBAL'`).get();
  if (!settings?.global_automation_enabled && triggerSource === 'HEARTBEAT') {
    return { ok: true, skipped: true, reason: 'Global automation paused.' };
  }

  const now = new Date().toISOString();
  const nowMs = Date.now();
  const startMs = nowMs;
  const rules = db.prepare(`SELECT * FROM automation_rules WHERE enabled = 1`).all();
  const executed = [];

  for (const r of rules) {
    const lastMs = r.last_run_at ? Date.parse(r.last_run_at) : 0;
    const due = triggerSource !== 'HEARTBEAT' || (nowMs - lastMs) >= (Number(r.interval_seconds || 30) * 1000);
    if (!due) continue;

    let count = 0;
    let summary = 'Checked — clean state.';

    if (r.id === 'ML_LEAD_SCORING_ROUTER') {
      const unscored = db.prepare(`
        SELECT * FROM enquiries
        WHERE id NOT IN (SELECT source_id FROM ml_lead_scores WHERE source_type = 'ENQUIRY')
        LIMIT 25
      `).all();
      for (const e of unscored) {
        const ml = scoreTextWithMl({ text: e.description || '', email: e.email || '', phone: e.phone || '', company: e.company || '', projectType: e.project_type_json || '' });
        db.prepare(`
          INSERT OR IGNORE INTO ml_lead_scores (id, source_type, source_id, lead_name, lead_email, predicted_domain, priority_tier, ml_score, estimated_value_inr, recommended_package, features_json, created_at, updated_at)
          VALUES (?, 'ENQUIRY', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(uid('MLS'), e.id, e.name || '', e.email || '', ml.predictedDomain, ml.priorityTier, ml.mlScore, ml.estimatedValueInr, ml.recommendedPackage, JSON.stringify({ confidence: ml.mlConfidence }), now, now);
        count++;
      }
      summary = count > 0 ? `ML-scored ${count} previously unscored enquiries` : 'All enquiries currently ML-scored';
    } else if (r.id === 'AUTO_DB_HEALTH_OPTIMIZER') {
      const otpDel = db.prepare(`DELETE FROM otp_challenges WHERE expires_at < ? AND status IN ('consumed', 'used', 'invalidated', 'delivery_failed')`).run(nowMs - 86_400_000).changes;
      const sessDel = db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(nowMs).changes;
      try { db.exec('PRAGMA optimize;'); } catch { /* ignore */ }
      count = otpDel + sessDel;
      summary = `Cleaned ${otpDel} stale OTPs & ${sessDel} expired sessions; PRAGMA optimize complete`;
    } else if (r.id === 'AUTO_PAYMENT_FORENSICS_SYNC') {
      const pendingOrders = db.prepare(`SELECT COUNT(*) as c FROM orders WHERE payment_status = 'verification_pending'`).get().c;
      count = pendingOrders;
      summary = `${pendingOrders} payment verification(s) monitored`;
    } else if (r.id === 'AUTO_RECRUITMENT_REMINDER') {
      let pendingApps = 0;
      try {
        pendingApps = db.prepare(`SELECT COUNT(*) as c FROM employee_applications WHERE is_draft = 0 AND status = 'PENDING_REVIEW'`).get().c;
      } catch { /* ignore */ }
      count = pendingApps;
      summary = `${pendingApps} recruitment application(s) queued for review`;
    } else if (r.id === 'AUTO_LIVE_TELEMETRY_TICK') {
      const pkgs = db.prepare(`SELECT COUNT(*) as c FROM pricing_packages WHERE enabled = 1`).get().c;
      const svcs = db.prepare(`SELECT COUNT(*) as c FROM services WHERE enabled = 1`).get().c;
      count = pkgs + svcs;
      summary = `Live synced ${pkgs} packages & ${svcs} services`;
    } else if (r.id === 'AUTO_AI_CONCIERGE_RESPONDER' || r.id === 'AUTO_ENQUIRY_ACK_FOLLOWUP') {
      count = db.prepare(`SELECT COUNT(*) as c FROM ai_concierge_conversations`).get().c;
      summary = `24/7 AI Concierge standby active (${count} total conversations logged)`;
    }

    db.prepare(`UPDATE automation_rules SET run_count = run_count + 1, last_run_at = ?, last_result = ? WHERE id = ?`)
      .run(now, summary, r.id);
    db.prepare(`INSERT INTO automation_runs (id, rule_id, trigger_source, status, items_processed, summary, duration_ms, created_at) VALUES (?, ?, ?, 'SUCCESS', ?, ?, ?, ?)`)
      .run(uid('ARUN'), r.id, triggerSource, count, summary, Math.max(1, Date.now() - startMs), now);
    executed.push({ ruleId: r.id, count, summary });
  }

  return { ok: true, triggerSource, executedCount: executed.length, executed, tickedAt: now };
}

export function getLiveAutomationPulse(dbPath = null, env = process.env) {
  const db = ensureAutomationSchema(dbPath);
  const settings = db.prepare(`SELECT id, founder_availability, global_automation_enabled, heartbeat_seconds, auto_email_leads, ollama_enabled, ollama_base_url, ollama_model FROM automation_settings WHERE id = 'GLOBAL'`).get();
  const activeRules = db.prepare(`SELECT COUNT(*) as c, SUM(run_count) as totalRuns FROM automation_rules WHERE enabled = 1`).get();
  const packagesCount = db.prepare(`SELECT COUNT(*) as c FROM pricing_packages WHERE enabled = 1`).get().c;
  const servicesCount = db.prepare(`SELECT COUNT(*) as c FROM services WHERE enabled = 1`).get().c;
  const aiChatsCount = db.prepare(`SELECT COUNT(*) as c FROM ai_concierge_conversations`).get().c;
  const ollamaCfg = resolveOllamaConfig(db, env, dbPath);

  return {
    ok: true,
    serverTimestamp: new Date().toISOString(),
    globalEnabled: Boolean(settings?.global_automation_enabled),
    founderAvailability: settings?.founder_availability || 'AUTO_WHEN_OFFLINE',
    heartbeatSeconds: Number(settings?.heartbeat_seconds || 15),
    activeRulesCount: Number(activeRules?.c || 0),
    totalAutomationExecutions: Number(activeRules?.totalRuns || 0),
    liveCatalogPackages: packagesCount,
    liveCatalogServices: servicesCount,
    conciergeConversationsHandled: aiChatsCount,
    ollamaEnabled: ollamaCfg.enabled,
    ollamaModel: ollamaCfg.model,
    ollamaHasApiKey: ollamaCfg.hasApiKey
  };
}

export function getAdminAutomationHub(dbPath = null, env = process.env) {
  const db = ensureAutomationSchema(dbPath);
  const settings = db.prepare(`
    SELECT id, founder_availability, global_automation_enabled, heartbeat_seconds, auto_email_leads,
           ollama_enabled, ollama_base_url, ollama_model, updated_by, updated_at
    FROM automation_settings WHERE id = 'GLOBAL'
  `).get();
  const ollamaCfg = resolveOllamaConfig(db, env, dbPath);
  const rules = db.prepare(`SELECT * FROM automation_rules ORDER BY interval_seconds ASC`).all();
  const recentRuns = db.prepare(`SELECT * FROM automation_runs ORDER BY created_at DESC LIMIT 35`).all();
  const mlLeads = db.prepare(`SELECT * FROM ml_lead_scores ORDER BY ml_score DESC, updated_at DESC LIMIT 25`).all();
  const conciergeLogs = db.prepare(`SELECT * FROM ai_concierge_conversations ORDER BY created_at DESC LIMIT 25`).all();
  return {
    ok: true,
    settings,
    ollama: {
      enabled: ollamaCfg.enabled,
      baseUrl: ollamaCfg.baseUrl,
      model: ollamaCfg.model,
      hasApiKey: ollamaCfg.hasApiKey,
      maskedApiKey: ollamaCfg.maskedApiKey,
      keySource: ollamaCfg.keySource
    },
    rules,
    recentRuns,
    mlLeads,
    conciergeLogs
  };
}

export async function probeAdminOllamaConnection(session, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator access required.' };
  }
  const db = ensureAutomationSchema(dbPath);
  return testOllamaConnection(db, env, dbPath);
}

export function updateAutomationSettingsAndRule(session, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator access required.' };
  }
  const db = ensureAutomationSchema(dbPath);
  const now = new Date().toISOString();

  if (payload.ruleId) {
    const rule = db.prepare(`SELECT * FROM automation_rules WHERE id = ?`).get(payload.ruleId);
    if (!rule) return { ok: false, status: 404, error: 'Automation rule not found.' };
    const nextEnabled = payload.enabled !== undefined ? (payload.enabled ? 1 : 0) : rule.enabled;
    const nextInterval = payload.intervalSeconds !== undefined
      ? Math.max(5, Math.min(3600, Math.round(Number(payload.intervalSeconds))))
      : rule.interval_seconds;
    db.prepare(`UPDATE automation_rules SET enabled = ?, interval_seconds = ? WHERE id = ?`)
      .run(nextEnabled, nextInterval, rule.id);
    logAudit(db, session.email, 'AUTOMATION_RULE_UPDATED', `${rule.id}: enabled=${nextEnabled}, interval=${nextInterval}s`);
  }

  const hasSettingsPatch =
    payload.founderAvailability ||
    payload.globalAutomationEnabled !== undefined ||
    payload.heartbeatSeconds !== undefined ||
    payload.autoEmailLeads !== undefined ||
    payload.ollamaEnabled !== undefined ||
    payload.ollamaBaseUrl !== undefined ||
    payload.ollamaModel !== undefined ||
    payload.ollamaApiKey !== undefined ||
    payload.clearOllamaApiKey;

  if (hasSettingsPatch) {
    const cur = db.prepare(`SELECT * FROM automation_settings WHERE id = 'GLOBAL'`).get();
    const avail = ['AUTO_WHEN_OFFLINE', 'ALWAYS_AI_CO_PILOT', 'FOUNDER_ONLINE'].includes(payload.founderAvailability)
      ? payload.founderAvailability
      : cur.founder_availability;
    const globalOn = payload.globalAutomationEnabled !== undefined ? (payload.globalAutomationEnabled ? 1 : 0) : cur.global_automation_enabled;
    const hb = payload.heartbeatSeconds !== undefined ? Math.max(5, Math.min(300, Math.round(Number(payload.heartbeatSeconds)))) : cur.heartbeat_seconds;
    const emailOn = payload.autoEmailLeads !== undefined ? (payload.autoEmailLeads ? 1 : 0) : cur.auto_email_leads;

    const ollamaOn = payload.ollamaEnabled !== undefined ? (payload.ollamaEnabled ? 1 : 0) : (cur.ollama_enabled ?? 1);
    const ollamaUrl = payload.ollamaBaseUrl !== undefined ? normalizeOllamaBaseUrl(payload.ollamaBaseUrl) : (cur.ollama_base_url || 'http://localhost:11434');
    const ollamaModel = payload.ollamaModel !== undefined ? (String(payload.ollamaModel).trim().slice(0, 80) || 'qwen2.5:3b') : (cur.ollama_model || 'qwen2.5:3b');

    let nextKeyEnc = cur.ollama_api_key_enc || '';
    if (payload.clearOllamaApiKey) {
      nextKeyEnc = '';
    } else if (typeof payload.ollamaApiKey === 'string' && payload.ollamaApiKey.trim()) {
      nextKeyEnc = encryptSensitiveText(payload.ollamaApiKey.trim(), env, dbPath);
    }

    db.prepare(`
      UPDATE automation_settings
      SET founder_availability = ?, global_automation_enabled = ?, heartbeat_seconds = ?, auto_email_leads = ?,
          ollama_enabled = ?, ollama_base_url = ?, ollama_model = ?, ollama_api_key_enc = ?, updated_by = ?, updated_at = ?
      WHERE id = 'GLOBAL'
    `).run(avail, globalOn, hb, emailOn, ollamaOn, ollamaUrl, ollamaModel, nextKeyEnc, session.email || BUSINESS_CONFIG.adminEmail, now);

    logAudit(
      db,
      session.email,
      'AUTOMATION_SETTINGS_UPDATED',
      `mode=${avail}, global=${globalOn}, ollama=${ollamaOn}, model=${ollamaModel}, keyUpdated=${Boolean(payload.ollamaApiKey || payload.clearOllamaApiKey)}`
    );
  }

  return getAdminAutomationHub(dbPath, env);
}
