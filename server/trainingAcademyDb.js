import crypto from 'node:crypto';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { getDb, hashPassword, isAuthorizedAdminSession, logAudit, verifyPassword } from './db.js';
import { resolveOllamaConfig } from './ollamaClient.js';
import { ensureRecruitmentSchema } from './recruitmentMigrations.js';
import { getEmployeeExamsWorkspace } from './recruitmentDb.js';
import { computeSequentialAccessGate } from './accessGate.js';

const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

export function ensureTrainingAcademySchema(dbPath = null) {
  const db = getDb(dbPath);
  ensureRecruitmentSchema(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS training_settings (
      id TEXT PRIMARY KEY,
      free_slots_limit INTEGER NOT NULL DEFAULT 20,
      post_limit_fee_inr INTEGER NOT NULL DEFAULT 3000,
      fee_collection_enabled INTEGER NOT NULL DEFAULT 1,
      batch_label TEXT NOT NULL DEFAULT 'Founding Batch (First 20 Members Free ₹0 • After 20: ₹3,000/mo)',
      updated_by TEXT NOT NULL DEFAULT 'SYSTEM',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_skill_assessments (
      id TEXT PRIMARY KEY,
      user_id TEXT DEFAULT '',
      employee_email TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      application_id TEXT DEFAULT '',
      schedule_id TEXT DEFAULT '',
      profile_verified INTEGER NOT NULL DEFAULT 0,
      interview_completed INTEGER NOT NULL DEFAULT 0,
      skills_json TEXT NOT NULL DEFAULT '[]',
      language_scores_json TEXT NOT NULL DEFAULT '{}',
      basics_score INTEGER NOT NULL DEFAULT 0,
      overall_readiness_score INTEGER NOT NULL DEFAULT 0,
      ai_summary TEXT NOT NULL DEFAULT '',
      ai_recommended_track TEXT NOT NULL DEFAULT 'BASICS_TRAINING',
      ai_engine_mode TEXT NOT NULL DEFAULT 'ai-diagnostic',
      admin_decision TEXT NOT NULL DEFAULT 'PENDING_DECISION',
      admin_decision_notes TEXT NOT NULL DEFAULT '',
      decided_by TEXT DEFAULT '',
      decided_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_skill_assess_email ON employee_skill_assessments (LOWER(employee_email), updated_at DESC);

    CREATE TABLE IF NOT EXISTS training_enrollments (
      id TEXT PRIMARY KEY,
      user_id TEXT DEFAULT '',
      employee_email TEXT NOT NULL UNIQUE,
      employee_name TEXT NOT NULL,
      employee_id TEXT DEFAULT '',
      assessment_id TEXT DEFAULT '',
      seat_number INTEGER NOT NULL,
      assigned_track TEXT NOT NULL DEFAULT 'BASICS_TRAINING',
      fee_tier TEXT NOT NULL DEFAULT 'FREE_FIRST_10',
      fee_amount_inr INTEGER NOT NULL DEFAULT 0,
      fee_status TEXT NOT NULL DEFAULT 'FREE_WAIVED',
      enrolled_by TEXT DEFAULT 'ADMIN',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_train_enroll_seat ON training_enrollments (seat_number ASC);

    CREATE TABLE IF NOT EXISTS training_classes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      track_level TEXT NOT NULL DEFAULT 'ALL',
      instructor_name TEXT NOT NULL,
      instructor_email TEXT NOT NULL,
      topic TEXT NOT NULL DEFAULT '',
      language_focus TEXT NOT NULL DEFAULT 'Full-Stack & AI',
      scheduled_at TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      room_code TEXT NOT NULL UNIQUE,
      host_join_token TEXT NOT NULL,
      student_join_token TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SCHEDULED',
      max_participants INTEGER NOT NULL DEFAULT 50,
      whiteboard_notes TEXT NOT NULL DEFAULT '',
      started_at TEXT,
      ended_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_train_classes_status ON training_classes (status, scheduled_at ASC);

    CREATE TABLE IF NOT EXISTS training_sources (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      track_level TEXT NOT NULL DEFAULT 'BASICS_TRAINING',
      category TEXT NOT NULL DEFAULT 'Study Guide',
      language_tag TEXT NOT NULL DEFAULT 'General',
      resource_url TEXT NOT NULL DEFAULT '',
      content_markdown TEXT NOT NULL DEFAULT '',
      attachment_name TEXT DEFAULT '',
      attachment_data TEXT DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_train_sources_track ON training_sources (track_level, created_at DESC);

    CREATE TABLE IF NOT EXISTS training_source_progress (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL,
      employee_email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      notes TEXT DEFAULT '',
      completed_at TEXT NOT NULL,
      UNIQUE(source_id, employee_email)
    );

    CREATE TABLE IF NOT EXISTS training_attendance (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL,
      user_id TEXT DEFAULT '',
      employee_email TEXT NOT NULL,
      employee_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'EMPLOYEE',
      joined_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      mic_status INTEGER NOT NULL DEFAULT 1,
      hand_raised INTEGER NOT NULL DEFAULT 0,
      UNIQUE(class_id, employee_email)
    );

    CREATE TABLE IF NOT EXISTS rtc_signal_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL,
      sender_peer_id TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL DEFAULT '',
      target_peer_id TEXT NOT NULL DEFAULT '',
      signal_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rtc_room_id ON rtc_signal_queue (room_code, id ASC);
  `);

  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR IGNORE INTO training_settings (id, free_slots_limit, post_limit_fee_inr, fee_collection_enabled, batch_label, updated_by, updated_at)
    VALUES ('GLOBAL', 20, 3000, 1, 'Founding Batch (First 20 Members Free ₹0 • After 20: ₹3,000/mo)', 'SYSTEM', ?)
  `).run(now);
  // Upgrade legacy initial default (10 / 0) to Founder rule: First 20 Free ₹0, After 20 ₹3000/mo
  db.prepare(`
    UPDATE training_settings
    SET free_slots_limit = 20,
        post_limit_fee_inr = 3000,
        fee_collection_enabled = 1,
        batch_label = 'Founding Batch (First 20 Members Free ₹0 • After 20: ₹3,000/mo)',
        updated_at = ?
    WHERE id = 'GLOBAL' AND free_slots_limit = 10 AND post_limit_fee_inr = 0 AND fee_collection_enabled = 0 AND updated_by = 'SYSTEM'
  `).run(now);

  const alterStmts = [
    `ALTER TABLE training_classes ADD COLUMN course_name TEXT DEFAULT 'KARVAN Engineering Track'`,
    `ALTER TABLE training_classes ADD COLUMN subject TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN description TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN class_date TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN start_time TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN end_time TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN meeting_platform TEXT NOT NULL DEFAULT 'KAVRON_WEBRTC'`,
    `ALTER TABLE training_classes ADD COLUMN external_meeting_url TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN recording_url TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN assigned_emails_json TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE training_classes ADD COLUMN syllabus_section TEXT DEFAULT ''`,
    `ALTER TABLE training_classes ADD COLUMN is_published INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE training_sources ADD COLUMN syllabus_section TEXT DEFAULT 'Module 1'`,
    `ALTER TABLE training_sources ADD COLUMN assigned_emails_json TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE training_sources ADD COLUMN is_published INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE employee_skill_assessments ADD COLUMN strengths_json TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE employee_skill_assessments ADD COLUMN weaknesses_json TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE employee_skill_assessments ADD COLUMN learning_path TEXT DEFAULT ''`,
    `ALTER TABLE employee_skill_assessments ADD COLUMN ai_available INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE employee_skill_assessments ADD COLUMN ai_error TEXT DEFAULT ''`
  ];
  for (const sql of alterStmts) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }

  return db;
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function getTrainingPolicySummary(dbPath = null) {
  const db = ensureTrainingAcademySchema(dbPath);
  const settings = db.prepare(`SELECT * FROM training_settings WHERE id = 'GLOBAL'`).get();
  const enrolledCount = Number(db.prepare(`SELECT COUNT(*) as c FROM training_enrollments`).get()?.c || 0);
  const freeSeatsUsed = Number(db.prepare(`SELECT COUNT(*) as c FROM training_enrollments WHERE fee_tier IN ('FREE_FIRST_20', 'FREE_FIRST_10')`).get()?.c || 0);
  const freeLimit = Number(settings?.free_slots_limit || 20);
  const freeSeatsRemaining = Math.max(0, freeLimit - freeSeatsUsed);

  return {
    freeSlotsLimit: freeLimit,
    freeSeatsUsed,
    freeSeatsRemaining,
    totalEnrolled: enrolledCount,
    postLimitFeeInr: Number(settings?.post_limit_fee_inr ?? 3000),
    feeCollectionEnabled: Boolean(settings?.fee_collection_enabled ?? 1),
    batchLabel: settings?.batch_label || 'Founding Batch (First 20 Members Free ₹0 • After 20: ₹3,000/mo)',
    currentNewJoinerFeeInr: freeSeatsRemaining > 0
      ? 0
      : (settings?.fee_collection_enabled ? Number(settings?.post_limit_fee_inr ?? 3000) : 0),
    updatedAt: settings?.updated_at || ''
  };
}

export function updateTrainingSettings(session, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const cur = db.prepare(`SELECT * FROM training_settings WHERE id = 'GLOBAL'`).get();
  const now = new Date().toISOString();

  const freeSlotsLimit = payload.freeSlotsLimit !== undefined
    ? Math.max(10, Math.min(500, Math.round(Number(payload.freeSlotsLimit) || 10)))
    : Number(cur?.free_slots_limit || 10);
  const postLimitFeeInr = payload.postLimitFeeInr !== undefined
    ? Math.max(0, Math.round(Number(payload.postLimitFeeInr) || 0))
    : Number(cur?.post_limit_fee_inr || 0);
  const feeCollectionEnabled = payload.feeCollectionEnabled !== undefined
    ? (payload.feeCollectionEnabled ? 1 : 0)
    : Number(cur?.fee_collection_enabled || 0);
  const batchLabel = payload.batchLabel !== undefined
    ? String(payload.batchLabel || '').trim().slice(0, 120) || cur.batch_label
    : cur.batch_label;

  db.prepare(`
    UPDATE training_settings
    SET free_slots_limit = ?, post_limit_fee_inr = ?, fee_collection_enabled = ?, batch_label = ?, updated_by = ?, updated_at = ?
    WHERE id = 'GLOBAL'
  `).run(freeSlotsLimit, postLimitFeeInr, feeCollectionEnabled, batchLabel, session.email, now);

  logAudit(db, session.email, 'TRAINING_SETTINGS_UPDATED', `freeSlots=${freeSlotsLimit}, postFee=${postLimitFeeInr}, enabled=${feeCollectionEnabled}`);
  return { ok: true, policy: getTrainingPolicySummary(dbPath) };
}

/**
 * Gathers all verified profile, interview, skill, exam & user info for an employee/applicant.
 */
function collectCandidateSignals(db, targetEmail) {
  const cleanEmail = String(targetEmail || '').trim().toLowerCase();
  const user = db.prepare(`SELECT id, name, email, phone, role, status, is_verified, worker_id FROM users WHERE LOWER(email) = ?`).get(cleanEmail) || null;
  const app = db.prepare(`SELECT * FROM employee_applications WHERE LOWER(applicant_email) = ? OR LOWER(verified_email) = ? ORDER BY updated_at DESC LIMIT 1`).get(cleanEmail, cleanEmail) || null;
  const emp = db.prepare(`SELECT * FROM employees WHERE LOWER(email) = ?`).get(cleanEmail) || null;

  let skills = [];
  if (app) {
    const appSkills = db.prepare(`SELECT * FROM employee_skills WHERE application_id = ?`).get(app.id);
    if (appSkills) {
      for (const col of ['programming_languages', 'frontend_skills', 'backend_skills', 'database_skills', 'ai_ml_skills', 'cybersecurity_skills', 'cloud_skills', 'other_skills']) {
        const rawVal = appSkills[col];
        if (!rawVal) continue;
        if (String(rawVal).trim().startsWith('[')) {
          skills.push(...safeJsonParse(rawVal, []));
        } else {
          skills.push(...String(rawVal).split(',').map((x) => x.trim()).filter(Boolean));
        }
      }
    }
  }
  if (emp) {
    skills.push(...safeJsonParse(emp.skills_json, []));
  }
  skills = Array.from(new Set(skills.map((s) => String(s || '').trim()).filter(Boolean)));

  const examAttempt = app
    ? db.prepare(`SELECT * FROM examination_attempts WHERE application_id = ? ORDER BY submitted_at DESC LIMIT 1`).get(app.id)
    : null;
  const interview = app
    ? db.prepare(`SELECT * FROM interview_schedules WHERE application_id = ? ORDER BY updated_at DESC LIMIT 1`).get(app.id)
    : null;
  const evalRow = interview
    ? db.prepare(`SELECT * FROM interview_evaluations WHERE schedule_id = ? ORDER BY created_at DESC LIMIT 1`).get(interview.id)
    : null;

  return { user, app, emp, skills, examAttempt, interview, evalRow };
}

function buildHeuristicLanguageScores({ skills = [], evalRow = null, examAttempt = null, overrides = {} }) {
  const skillJoined = skills.join(' ').toLowerCase();
  const baseComm = evalRow ? Math.min(100, Number(evalRow.communication_score || 6) * 10) : 65;
  const baseTech = evalRow ? Math.min(100, Number(evalRow.technical_score || 6) * 10) : (examAttempt ? Math.min(100, Math.round(Number(examAttempt.total_score || 55))) : 55);
  const learn = evalRow ? Math.min(100, Number(evalRow.learning_ability_score || 7) * 10) : 70;
  const prob = evalRow ? Math.min(100, Number(evalRow.problem_solving_score || 6) * 10) : baseTech;

  const scoreFor = (keywords, weightBoost = 12) => {
    const hits = keywords.filter((k) => skillJoined.includes(k)).length;
    return Math.max(25, Math.min(98, Math.round(baseTech * 0.68 + hits * weightBoost)));
  };

  const jsScore = scoreFor(['javascript', 'js', 'typescript', 'react', 'node', 'next']);
  const pyScore = scoreFor(['python', 'django', 'flask', 'fastapi', 'ml']);
  const webScore = scoreFor(['html', 'css', 'tailwind', 'frontend', 'react', 'web', 'ui']);
  const dbScore = scoreFor(['sql', 'sqlite', 'postgres', 'mysql', 'mongodb', 'database']);
  const cScore = scoreFor(['c ', 'c,', 'clang', 'embedded', 'pointers', 'c/c++']);
  const javaScore = scoreFor(['java', 'spring', 'jvm']);
  const commScore = Math.max(35, Math.min(98, Math.round(baseComm * 0.8 + learn * 0.2)));

  const defaults = {
    'Programming Fundamentals': Math.round((jsScore + pyScore + cScore) / 3),
    'C Programming': cScore,
    'Python': pyScore,
    'Java': javaScore,
    'Web Development': webScore,
    'Database Fundamentals': dbScore,
    'Communication Skills': commScore,
    'Problem-Solving Skills': Math.max(30, Math.min(98, prob)),
    'Technical Knowledge': Math.max(30, Math.min(98, Math.round((webScore + dbScore + baseTech) / 3))),
    'JavaScript / TypeScript': jsScore
  };

  const merged = { ...defaults };
  if (overrides && typeof overrides === 'object') {
    for (const [k, v] of Object.entries(overrides)) {
      const n = Number(v);
      if (Number.isFinite(n)) merged[k] = Math.max(0, Math.min(100, Math.round(n)));
    }
  }
  return merged;
}

/**
 * Verifies employee profile + interview state and evaluates the 9 required enterprise skill domains.
 * In strict AI mode (`assessmentMode === 'ai'`), requires a working AI provider (Ollama) and reports an honest error if unavailable.
 * Supports explicit `manual` instructor assessment without fabricating AI results.
 */
export async function assessEmployeeSkillsWithAi(session, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const email = String(payload.employeeEmail || '').trim().toLowerCase();
  if (!email) return { ok: false, status: 400, error: 'employeeEmail is required.' };

  const signals = collectCandidateSignals(db, email);
  const employeeName = String(payload.employeeName || signals.app?.full_name || signals.emp?.name || signals.user?.name || email).trim();
  const profileVerified = payload.profileVerified !== undefined
    ? (payload.profileVerified ? 1 : 0)
    : ((signals.app || signals.emp || signals.user?.is_verified) ? 1 : 0);
  const interviewCompleted = payload.interviewCompleted !== undefined
    ? (payload.interviewCompleted ? 1 : 0)
    : ((signals.evalRow || ['INTERVIEW_COMPLETED', 'SELECTED', 'HIRED', 'ONBOARDED'].includes(signals.app?.status) || signals.emp) ? 1 : 0);

  const manualSkills = Array.isArray(payload.skills) ? payload.skills.map((s) => String(s).trim()).filter(Boolean) : [];
  const allSkills = Array.from(new Set([...signals.skills, ...manualSkills]));

  const requestedMode = String(payload.assessmentMode || (payload.skipLlm ? 'heuristic' : 'ai')).toLowerCase();
  const langScores = buildHeuristicLanguageScores({
    skills: allSkills,
    evalRow: signals.evalRow,
    examAttempt: signals.examAttempt,
    overrides: payload.languageScores
  });

  const langValues = Object.values(langScores);
  const avgLang = langValues.length ? langValues.reduce((a, b) => a + b, 0) / langValues.length : 50;
  const basicsScore = payload.basicsScore !== undefined && String(payload.basicsScore).trim() !== ''
    ? Math.max(0, Math.min(100, Math.round(Number(payload.basicsScore))))
    : Math.round(((langScores['Programming Fundamentals'] || 55) + (langScores['Web Development'] || 55) + (langScores['Database Fundamentals'] || 55)) / 3);
  const overallReadinessScore = Math.round(avgLang * 0.6 + basicsScore * 0.4);

  const aiRecommendedTrack = payload.recommendedTrack
    ? String(payload.recommendedTrack).toUpperCase()
    : overallReadinessScore >= 78 && basicsScore >= 75
      ? 'ADVANCED_PROJECT_TRAINING'
      : overallReadinessScore >= 58 && basicsScore >= 55
        ? 'INTERMEDIATE_TRAINING'
        : 'BASICS_TRAINING';

  const strengths = Array.isArray(payload.strengths) && payload.strengths.length > 0
    ? payload.strengths
    : Object.entries(langScores).filter(([, s]) => Number(s) >= 70).map(([k, s]) => `${k} (${s}%)`);
  const weaknesses = Array.isArray(payload.weaknesses) && payload.weaknesses.length > 0
    ? payload.weaknesses
    : Object.entries(langScores).filter(([, s]) => Number(s) < 60).map(([k, s]) => `${k} (${s}%)`);
  const defaultLearningPath = aiRecommendedTrack === 'ADVANCED_PROJECT_TRAINING'
    ? '1. Production System Design -> 2. Live Client Delivery & Code Reviews -> 3. AI & Cloud Scalability'
    : aiRecommendedTrack === 'INTERMEDIATE_TRAINING'
      ? '1. Backend APIs & SQL Optimization -> 2. React State Architecture -> 3. Mini Production Sprint'
      : '1. Programming Fundamentals & C/Python Logic -> 2. HTML/CSS/JS & SQL Basics -> 3. Guided Lab Assignments';
  const learningPath = String(payload.learningPath || defaultLearningPath).trim();

  let aiSummary = `${employeeName} scored ${basicsScore}/100 in core fundamentals (${overallReadinessScore}/100 overall). Recommended track: ${aiRecommendedTrack.replace(/_/g, ' ')}.`;
  let aiEngineMode = requestedMode === 'manual' ? 'manual-instructor-assessment' : 'structured-baseline-diagnostic';
  let aiAvailable = 0;
  let aiError = '';

  const ollamaCfg = resolveOllamaConfig(db, env, dbPath);
  if (!payload.skipLlm && requestedMode !== 'manual') {
    if (!ollamaCfg.enabled) {
      aiError = 'AI service is not configured or disabled in Admin Automation Hub (Ollama URL offline).';
      if (requestedMode === 'ai') {
        return {
          ok: false,
          status: 503,
          aiAvailable: false,
          error: `${aiError} Switch to Manual Assessment mode to record verified scores without fabricating AI output.`
        };
      }
    } else {
      const t0 = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7500);
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (ollamaCfg.apiKey) headers.Authorization = `Bearer ${ollamaCfg.apiKey}`;
        const prompt = [
          `Evaluate employee ${employeeName} for KARVAN Training Academy after profile check & interview.`,
          `Skills: ${allSkills.join(', ') || 'General'}.`,
          `Domain Scores (0-100): ${Object.entries(langScores).map(([k, v]) => `${k}=${v}`).join(', ')}.`,
          `Interview Notes: ${payload.interviewNotes || signals.evalRow?.interview_notes || 'N/A'}.`,
          `Summarize strengths, weaknesses, and recommended track (BASICS_TRAINING, INTERMEDIATE_TRAINING, or ADVANCED_PROJECT_TRAINING) in 3 crisp sentences without markdown.`
        ].join('\n');

        const resp = await fetch(`${ollamaCfg.baseUrl}/api/chat`, {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            model: ollamaCfg.model === 'qwen2.5:3b' ? 'qwen2.5:0.5b' : ollamaCfg.model,
            stream: false,
            options: { temperature: 0.4, num_predict: 160 },
            messages: [{ role: 'user', content: prompt }]
          })
        });
        if (resp.ok) {
          const j = await resp.json().catch(() => null);
          const content = String(j?.message?.content || '').replace(/\*\*/g, '').trim();
          if (content.length > 20) {
            aiSummary = content;
            aiEngineMode = `ollama-live (${Date.now() - t0}ms)`;
            aiAvailable = 1;
          }
        } else {
          aiError = `AI provider returned HTTP ${resp.status}.`;
        }
      } catch (err) {
        aiError = `AI provider unreachable at ${ollamaCfg.baseUrl}: ${err?.message || 'timeout'}.`;
      } finally {
        clearTimeout(timer);
      }

      if (!aiAvailable && requestedMode === 'ai') {
        return {
          ok: false,
          status: 503,
          aiAvailable: false,
          error: `${aiError} Use Manual Instructor Assessment below to enter real evaluated scores honestly.`
        };
      }
    }
  }

  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT id FROM employee_skill_assessments WHERE LOWER(employee_email) = ?`).get(email);
  const id = existing?.id || uid('ASSESS');

  if (existing) {
    db.prepare(`
      UPDATE employee_skill_assessments
      SET user_id = ?, employee_name = ?, application_id = ?, schedule_id = ?,
          profile_verified = ?, interview_completed = ?, skills_json = ?, language_scores_json = ?,
          basics_score = ?, overall_readiness_score = ?, ai_summary = ?, ai_recommended_track = ?,
          ai_engine_mode = ?, strengths_json = ?, weaknesses_json = ?, learning_path = ?,
          ai_available = ?, ai_error = ?, updated_at = ?
      WHERE id = ?
    `).run(
      signals.user?.id || '', employeeName, signals.app?.id || '', signals.interview?.id || '',
      profileVerified, interviewCompleted, JSON.stringify(allSkills), JSON.stringify(langScores),
      basicsScore, overallReadinessScore, aiSummary, aiRecommendedTrack, aiEngineMode,
      JSON.stringify(strengths), JSON.stringify(weaknesses), learningPath, aiAvailable, aiError, now, id
    );
  } else {
    db.prepare(`
      INSERT INTO employee_skill_assessments (
        id, user_id, employee_email, employee_name, application_id, schedule_id,
        profile_verified, interview_completed, skills_json, language_scores_json,
        basics_score, overall_readiness_score, ai_summary, ai_recommended_track,
        ai_engine_mode, strengths_json, weaknesses_json, learning_path, ai_available, ai_error,
        admin_decision, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_DECISION', ?, ?)
    `).run(
      id, signals.user?.id || '', email, employeeName, signals.app?.id || '', signals.interview?.id || '',
      profileVerified, interviewCompleted, JSON.stringify(allSkills), JSON.stringify(langScores),
      basicsScore, overallReadinessScore, aiSummary, aiRecommendedTrack, aiEngineMode,
      JSON.stringify(strengths), JSON.stringify(weaknesses), learningPath, aiAvailable, aiError, now, now
    );
  }

  logAudit(db, session.email, 'EMPLOYEE_SKILL_ASSESSED', `${email}: basics=${basicsScore}, readiness=${overallReadinessScore}, mode=${aiEngineMode}`);
  const row = db.prepare(`SELECT * FROM employee_skill_assessments WHERE id = ?`).get(id);
  return { ok: true, assessment: serializeAssessment(row) };
}

/**
 * Admin verifies profile + interview completion and finalizes training track decision.
 * Automatically assigns First 10 Free Founding Seats (₹0 fee guaranteed).
 */
export function adminDecideEmployeeTraining(session, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const email = String(payload.employeeEmail || '').trim().toLowerCase();
  if (!email) return { ok: false, status: 400, error: 'employeeEmail is required.' };

  const decision = String(payload.decision || '').trim().toUpperCase();
  const validDecisions = new Set([
    'APPROVED_BASICS_TRAINING',
    'APPROVED_INTERMEDIATE_TRAINING',
    'APPROVED_ADVANCED_TRAINING',
    'REJECTED'
  ]);
  if (!validDecisions.has(decision)) {
    return { ok: false, status: 400, error: 'Valid decision required (APPROVED_BASICS_TRAINING, APPROVED_INTERMEDIATE_TRAINING, APPROVED_ADVANCED_TRAINING, REJECTED).' };
  }

  const assessment = db.prepare(`SELECT * FROM employee_skill_assessments WHERE LOWER(employee_email) = ?`).get(email);
  if (!assessment) {
    return { ok: false, status: 404, error: 'Run Profile & AI Skill Assessment before making training decision.' };
  }

  const requireVerified = payload.verifyProfileNow ? true : Boolean(assessment.profile_verified);
  const requireInterview = payload.markInterviewCompletedNow ? true : Boolean(assessment.interview_completed);
  if (decision !== 'REJECTED' && (!requireVerified || !requireInterview)) {
    return { ok: false, status: 400, error: 'Verify employee profile AND complete live interview before starting training classes.' };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE employee_skill_assessments
    SET profile_verified = ?, interview_completed = ?, admin_decision = ?, admin_decision_notes = ?, decided_by = ?, decided_at = ?, updated_at = ?
    WHERE id = ?
  `).run(
    requireVerified ? 1 : 0,
    requireInterview ? 1 : 0,
    decision,
    String(payload.notes || '').trim(),
    session.email,
    now,
    now,
    assessment.id
  );

  let enrollment = null;
  if (decision !== 'REJECTED') {
    const trackMap = {
      APPROVED_BASICS_TRAINING: 'BASICS_TRAINING',
      APPROVED_INTERMEDIATE_TRAINING: 'INTERMEDIATE_TRAINING',
      APPROVED_ADVANCED_TRAINING: 'ADVANCED_PROJECT_TRAINING'
    };
    const assignedTrack = trackMap[decision];

    const existingEnroll = db.prepare(`SELECT * FROM training_enrollments WHERE LOWER(employee_email) = ?`).get(email);
    const settings = db.prepare(`SELECT * FROM training_settings WHERE id = 'GLOBAL'`).get();
    const freeLimit = Number(settings?.free_slots_limit || 20);

    if (existingEnroll) {
      db.prepare(`
        UPDATE training_enrollments
        SET assigned_track = ?, assessment_id = ?, updated_at = ?
        WHERE id = ?
      `).run(assignedTrack, assessment.id, now, existingEnroll.id);
      enrollment = db.prepare(`SELECT * FROM training_enrollments WHERE id = ?`).get(existingEnroll.id);
    } else {
      const nextSeat = Number(db.prepare(`SELECT COALESCE(MAX(seat_number), 0) as m FROM training_enrollments`).get()?.m || 0) + 1;
      const isFreeFounding = nextSeat <= freeLimit;
      const feeTier = isFreeFounding ? 'FREE_FIRST_20' : (settings?.fee_collection_enabled && Number(settings?.post_limit_fee_inr || 0) > 0 ? 'PAID_BATCH' : 'FREE_NO_FEE_SET');
      const feeAmountInr = isFreeFounding ? 0 : (settings?.fee_collection_enabled ? Number(settings?.post_limit_fee_inr || 0) : 0);
      const feeStatus = isFreeFounding ? 'FREE_WAIVED' : (feeAmountInr > 0 ? 'MONTHLY_3000_DUE' : 'FREE_WAIVED');

      const empRow = db.prepare(`SELECT id, worker_id FROM users WHERE LOWER(email) = ?`).get(email);
      const enrollId = uid('TRN');
      db.prepare(`
        INSERT INTO training_enrollments (
          id, user_id, employee_email, employee_name, employee_id, assessment_id,
          seat_number, assigned_track, fee_tier, fee_amount_inr, fee_status, enrolled_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        enrollId,
        assessment.user_id || empRow?.id || '',
        email,
        assessment.employee_name,
        empRow?.worker_id || '',
        assessment.id,
        nextSeat,
        assignedTrack,
        feeTier,
        feeAmountInr,
        feeStatus,
        session.email,
        now,
        now
      );
      enrollment = db.prepare(`SELECT * FROM training_enrollments WHERE id = ?`).get(enrollId);
    }
  }

  logAudit(db, session.email, 'EMPLOYEE_TRAINING_DECISION', `${email} -> ${decision} (seat=${enrollment?.seat_number || 'N/A'}, fee=${enrollment?.fee_amount_inr ?? 0})`);
  return {
    ok: true,
    assessment: serializeAssessment(db.prepare(`SELECT * FROM employee_skill_assessments WHERE id = ?`).get(assessment.id)),
    enrollment,
    policy: getTrainingPolicySummary(dbPath)
  };
}

function serializeAssessment(row) {
  if (!row) return null;
  return {
    ...row,
    profileVerified: Boolean(row.profile_verified),
    interviewCompleted: Boolean(row.interview_completed),
    aiAvailable: Boolean(row.ai_available),
    skills: safeJsonParse(row.skills_json, []),
    languageScores: safeJsonParse(row.language_scores_json, {}),
    strengths: safeJsonParse(row.strengths_json, []),
    weaknesses: safeJsonParse(row.weaknesses_json, [])
  };
}

function normalizeEmailList(raw) {
  const arr = Array.isArray(raw) ? raw : String(raw || '').split(/[\s,;]+/);
  return Array.from(new Set(arr.map((e) => String(e || '').trim().toLowerCase()).filter((e) => e.includes('@'))));
}

function serializeTrainingClass(row) {
  if (!row) return null;
  return {
    ...row,
    isPublished: row.is_published !== 0,
    assignedEmails: safeJsonParse(row.assigned_emails_json, [])
  };
}

function serializeTrainingSource(row) {
  if (!row) return null;
  return {
    ...row,
    isPublished: row.is_published !== 0,
    assignedEmails: safeJsonParse(row.assigned_emails_json, [])
  };
}

export function createTrainingClass(session, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Only Administrator can schedule live training classes.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const title = String(payload.title || '').trim();
  if (title.length < 3) return { ok: false, status: 400, error: 'Class title is required.' };

  const id = uid('CLS');
  const roomCode = `CLASS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const hostToken = crypto.randomBytes(16).toString('hex');
  const studentToken = crypto.randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const status = payload.startImmediately ? 'LIVE' : 'SCHEDULED';
  const assignedEmails = normalizeEmailList(payload.assignedEmails);
  const scheduledIso = payload.classDate && payload.startTime
    ? `${payload.classDate}T${payload.startTime}:00`
    : String(payload.scheduledAt || now).trim();

  db.prepare(`
    INSERT INTO training_classes (
      id, title, track_level, instructor_name, instructor_email, topic, language_focus,
      scheduled_at, duration_minutes, room_code, host_join_token, student_join_token,
      status, whiteboard_notes, started_at, created_at,
      course_name, subject, description, class_date, start_time, end_time,
      meeting_platform, external_meeting_url, recording_url, assigned_emails_json,
      syllabus_section, is_published
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    title,
    String(payload.trackLevel || 'BASICS_TRAINING').toUpperCase(),
    String(payload.instructorName || BUSINESS_CONFIG.founderName).trim() || BUSINESS_CONFIG.founderName,
    session.email,
    String(payload.topic || payload.subject || '').trim(),
    String(payload.languageFocus || payload.subject || 'Full-Stack & AI').trim(),
    scheduledIso,
    Math.max(15, Math.min(360, Number(payload.durationMinutes) || 60)),
    roomCode,
    hostToken,
    studentToken,
    status,
    String(payload.whiteboardNotes || payload.description || '').trim(),
    status === 'LIVE' ? now : '',
    now,
    String(payload.courseName || 'KARVAN Engineering Track').trim(),
    String(payload.subject || payload.topic || '').trim(),
    String(payload.description || '').trim(),
    String(payload.classDate || now.slice(0, 10)).trim(),
    String(payload.startTime || '10:00').trim(),
    String(payload.endTime || '11:00').trim(),
    String(payload.meetingPlatform || 'KAVRON_WEBRTC').toUpperCase(),
    String(payload.externalMeetingUrl || '').trim(),
    String(payload.recordingUrl || '').trim(),
    JSON.stringify(assignedEmails),
    String(payload.syllabusSection || '').trim(),
    payload.isPublished === false ? 0 : 1
  );

  logAudit(db, session.email, 'TRAINING_CLASS_CREATED', `${id} (${roomCode}) status=${status}`);
  return { ok: true, trainingClass: serializeTrainingClass(db.prepare(`SELECT * FROM training_classes WHERE id = ?`).get(id)) };
}

export function updateTrainingClassStatus(session, classId, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Only Administrator can control training class lifecycle.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const cls = db.prepare(`SELECT * FROM training_classes WHERE id = ?`).get(classId);
  if (!cls) return { ok: false, status: 404, error: 'Training class not found.' };

  const nextStatus = String(payload.status || cls.status).toUpperCase();
  if (!['SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED'].includes(nextStatus)) {
    return { ok: false, status: 400, error: 'Invalid class status.' };
  }
  const now = new Date().toISOString();
  const assignedEmails = payload.assignedEmails !== undefined ? JSON.stringify(normalizeEmailList(payload.assignedEmails)) : cls.assigned_emails_json;
  db.prepare(`
    UPDATE training_classes
    SET title = COALESCE(?, title),
        track_level = COALESCE(?, track_level),
        course_name = COALESCE(?, course_name),
        subject = COALESCE(?, subject),
        instructor_name = COALESCE(?, instructor_name),
        description = COALESCE(?, description),
        class_date = COALESCE(?, class_date),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        duration_minutes = COALESCE(?, duration_minutes),
        meeting_platform = COALESCE(?, meeting_platform),
        external_meeting_url = COALESCE(?, external_meeting_url),
        recording_url = COALESCE(?, recording_url),
        assigned_emails_json = ?,
        syllabus_section = COALESCE(?, syllabus_section),
        is_published = COALESCE(?, is_published),
        status = ?,
        whiteboard_notes = COALESCE(?, whiteboard_notes),
        started_at = CASE WHEN ? = 'LIVE' AND (started_at IS NULL OR started_at = '') THEN ? ELSE started_at END,
        ended_at = CASE WHEN ? IN ('ENDED', 'CANCELLED') THEN ? ELSE ended_at END
    WHERE id = ?
  `).run(
    payload.title !== undefined ? String(payload.title).trim() : null,
    payload.trackLevel !== undefined ? String(payload.trackLevel).toUpperCase() : null,
    payload.courseName !== undefined ? String(payload.courseName).trim() : null,
    payload.subject !== undefined ? String(payload.subject).trim() : null,
    payload.instructorName !== undefined ? String(payload.instructorName).trim() : null,
    payload.description !== undefined ? String(payload.description).trim() : null,
    payload.classDate !== undefined ? String(payload.classDate).trim() : null,
    payload.startTime !== undefined ? String(payload.startTime).trim() : null,
    payload.endTime !== undefined ? String(payload.endTime).trim() : null,
    payload.durationMinutes !== undefined ? Math.max(15, Math.min(360, Number(payload.durationMinutes))) : null,
    payload.meetingPlatform !== undefined ? String(payload.meetingPlatform).toUpperCase() : null,
    payload.externalMeetingUrl !== undefined ? String(payload.externalMeetingUrl).trim() : null,
    payload.recordingUrl !== undefined ? String(payload.recordingUrl).trim() : null,
    assignedEmails,
    payload.syllabusSection !== undefined ? String(payload.syllabusSection).trim() : null,
    payload.isPublished !== undefined ? (payload.isPublished ? 1 : 0) : null,
    nextStatus,
    payload.whiteboardNotes !== undefined ? String(payload.whiteboardNotes) : null,
    nextStatus,
    now,
    nextStatus,
    now,
    classId
  );
  return { ok: true, trainingClass: serializeTrainingClass(db.prepare(`SELECT * FROM training_classes WHERE id = ?`).get(classId)) };
}

export function createTrainingSource(session, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Only Administrator can publish training study sources.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const title = String(payload.title || '').trim();
  if (title.length < 3) return { ok: false, status: 400, error: 'Study source title is required.' };

  const id = uid('SRC');
  const now = new Date().toISOString();
  const assignedEmails = normalizeEmailList(payload.assignedEmails);
  db.prepare(`
    INSERT INTO training_sources (
      id, title, track_level, category, language_tag, resource_url, content_markdown,
      attachment_name, attachment_data, syllabus_section, assigned_emails_json, is_published, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    title,
    String(payload.trackLevel || 'BASICS_TRAINING').toUpperCase(),
    String(payload.category || 'Study Guide').trim(),
    String(payload.languageTag || 'General').trim(),
    String(payload.resourceUrl || '').trim(),
    String(payload.contentMarkdown || '').trim(),
    String(payload.attachmentName || '').trim(),
    String(payload.attachmentData || '').trim().slice(0, 4 * 1024 * 1024),
    String(payload.syllabusSection || 'Module 1').trim(),
    JSON.stringify(assignedEmails),
    payload.isPublished === false ? 0 : 1,
    session.email,
    now
  );
  logAudit(db, session.email, 'TRAINING_SOURCE_PUBLISHED', `${id}: ${title}`);
  return { ok: true, source: serializeTrainingSource(db.prepare(`SELECT * FROM training_sources WHERE id = ?`).get(id)) };
}

export function updateTrainingSource(session, sourceId, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator access required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const existing = db.prepare(`SELECT * FROM training_sources WHERE id = ?`).get(sourceId);
  if (!existing) return { ok: false, status: 404, error: 'Study source not found.' };

  db.prepare(`
    UPDATE training_sources
    SET title = COALESCE(?, title),
        track_level = COALESCE(?, track_level),
        category = COALESCE(?, category),
        language_tag = COALESCE(?, language_tag),
        resource_url = COALESCE(?, resource_url),
        content_markdown = COALESCE(?, content_markdown),
        syllabus_section = COALESCE(?, syllabus_section),
        assigned_emails_json = COALESCE(?, assigned_emails_json),
        is_published = COALESCE(?, is_published)
    WHERE id = ?
  `).run(
    payload.title !== undefined ? String(payload.title).trim() : null,
    payload.trackLevel !== undefined ? String(payload.trackLevel).toUpperCase() : null,
    payload.category !== undefined ? String(payload.category).trim() : null,
    payload.languageTag !== undefined ? String(payload.languageTag).trim() : null,
    payload.resourceUrl !== undefined ? String(payload.resourceUrl).trim() : null,
    payload.contentMarkdown !== undefined ? String(payload.contentMarkdown).trim() : null,
    payload.syllabusSection !== undefined ? String(payload.syllabusSection).trim() : null,
    payload.assignedEmails !== undefined ? JSON.stringify(normalizeEmailList(payload.assignedEmails)) : null,
    payload.isPublished !== undefined ? (payload.isPublished ? 1 : 0) : null,
    sourceId
  );
  return { ok: true, source: serializeTrainingSource(db.prepare(`SELECT * FROM training_sources WHERE id = ?`).get(sourceId)) };
}

export function deleteTrainingSource(session, sourceId, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator access required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  db.prepare(`DELETE FROM training_sources WHERE id = ?`).run(sourceId);
  return { ok: true };
}

export function markTrainingSourceProgress(session, sourceId, payload = {}, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureTrainingAcademySchema(dbPath);
  const src = db.prepare(`SELECT id FROM training_sources WHERE id = ?`).get(sourceId);
  if (!src) return { ok: false, status: 404, error: 'Study source not found.' };

  const now = new Date().toISOString();
  const status = payload.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'COMPLETED';
  db.prepare(`
    INSERT INTO training_source_progress (id, source_id, employee_email, status, notes, completed_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_id, employee_email) DO UPDATE SET
      status = excluded.status,
      notes = excluded.notes,
      completed_at = excluded.completed_at
  `).run(uid('SPRG'), sourceId, session.email.toLowerCase(), status, String(payload.notes || '').trim(), now);

  return { ok: true };
}

export function getAdminTrainingOverview(session, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator access required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const policy = getTrainingPolicySummary(dbPath);
  const assessments = db.prepare(`SELECT * FROM employee_skill_assessments ORDER BY updated_at DESC`).all().map(serializeAssessment);
  const enrollments = db.prepare(`SELECT * FROM training_enrollments ORDER BY seat_number ASC`).all();
  const classes = db.prepare(`SELECT * FROM training_classes ORDER BY created_at DESC`).all().map(serializeTrainingClass);
  const sources = db.prepare(`SELECT * FROM training_sources ORDER BY created_at DESC`).all().map(serializeTrainingSource);
  const attendanceLogs = db.prepare(`SELECT * FROM training_attendance ORDER BY last_seen_at DESC LIMIT 120`).all();

  const candidates = [];
  const seen = new Set();
  for (const emp of db.prepare(`SELECT id, name, email, skills_json FROM employees ORDER BY created_at DESC`).all()) {
    const em = String(emp.email || '').toLowerCase();
    if (!em || seen.has(em)) continue;
    seen.add(em);
    candidates.push({ email: em, name: emp.name, source: 'EMPLOYEE', skills: safeJsonParse(emp.skills_json, []) });
  }
  for (const usr of db.prepare(`SELECT id, name, email, department, status, worker_id FROM users WHERE role = 'EMPLOYEE' OR worker_id IS NOT NULL ORDER BY created_at DESC`).all()) {
    const em = String(usr.email || '').toLowerCase();
    if (!em || seen.has(em)) continue;
    seen.add(em);
    candidates.push({ email: em, name: usr.name, source: `USER (${usr.status})`, skills: [] });
  }
  for (const app of db.prepare(`SELECT id, full_name, applicant_email, verified_email, status FROM employee_applications WHERE is_draft = 0 ORDER BY updated_at DESC`).all()) {
    const em = String(app.applicant_email || app.verified_email || '').toLowerCase();
    if (!em || seen.has(em)) continue;
    seen.add(em);
    candidates.push({ email: em, name: app.full_name, source: `APPLICANT (${app.status})`, skills: [] });
  }

  return { ok: true, policy, assessments, enrollments, classes, sources, attendanceLogs, candidates };
}

export function getEmployeeTrainingPortal(session, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureTrainingAcademySchema(dbPath);
  const email = String(session.email).toLowerCase();
  const policy = getTrainingPolicySummary(dbPath);
  const assessment = serializeAssessment(
    db.prepare(`SELECT * FROM employee_skill_assessments WHERE LOWER(employee_email) = ?`).get(email)
  );
  const enrollment = db.prepare(`SELECT * FROM training_enrollments WHERE LOWER(employee_email) = ?`).get(email) || null;
  const trackFilter = enrollment?.assigned_track || null;

  const classes = db.prepare(`
    SELECT id, title, track_level, instructor_name, topic, language_focus, scheduled_at, duration_minutes,
           room_code, status, whiteboard_notes, started_at, ended_at,
           course_name, subject, description, class_date, start_time, end_time,
           meeting_platform, external_meeting_url, recording_url, assigned_emails_json, syllabus_section, is_published
    FROM training_classes
    ORDER BY CASE WHEN status = 'LIVE' THEN 0 WHEN status = 'SCHEDULED' THEN 1 ELSE 2 END, scheduled_at ASC
  `).all().map(serializeTrainingClass).filter((c) => {
    if (!c.isPublished || c.status === 'CANCELLED') return false;
    if (c.assignedEmails.length > 0) return c.assignedEmails.includes(email);
    return c.track_level === 'ALL' || !trackFilter || c.track_level === trackFilter;
  });

  const sources = db.prepare(`SELECT * FROM training_sources ORDER BY created_at DESC`).all()
    .map(serializeTrainingSource)
    .filter((s) => {
      if (!s.isPublished) return false;
      if (s.assignedEmails.length > 0) return s.assignedEmails.includes(email);
      return s.track_level === 'ALL' || !trackFilter || s.track_level === trackFilter;
    });

  const progressRows = db.prepare(`SELECT source_id, status, notes, completed_at FROM training_source_progress WHERE LOWER(employee_email) = ?`).all(email);
  const progressMap = Object.fromEntries(progressRows.map((p) => [p.source_id, p]));
  const attendance = db.prepare(`
    SELECT a.*, c.title as class_title, c.course_name, c.scheduled_at, c.status as class_status
    FROM training_attendance a
    LEFT JOIN training_classes c ON c.id = a.class_id
    WHERE LOWER(a.employee_email) = ?
    ORDER BY a.joined_at DESC
  `).all(email);

  return {
    ok: true,
    policy,
    assessment,
    enrollment,
    classes,
    sources: sources.map((s) => ({ ...s, progress: progressMap[s.id] || null })),
    attendance
  };
}

/**
 * Comprehensive DB-backed Employee Portal Overview powering all 7 Enterprise Employee Dashboard tabs.
 */
export function getEmployeeEnterprisePortalOverview(session, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureTrainingAcademySchema(dbPath);
  const email = String(session.email).toLowerCase();

  const userRow = db.prepare(`SELECT id, name, email, phone, company, role, worker_id, department, status, is_verified, extra_json, created_at FROM users WHERE LOWER(email) = ?`).get(email) || null;
  const empRow = db.prepare(`SELECT * FROM employees WHERE LOWER(email) = ?`).get(email) || null;
  const profileRow = db.prepare(`SELECT * FROM employee_profiles WHERE LOWER(email) = ?`).get(email) || null;
  let appRow = null;
  try {
    appRow = db.prepare(`SELECT id, status, workflow_stage, interview_approved, preferred_department, preferred_job_role, city, state, portfolio_url, github_url, linkedin_url FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(email) || null;
  } catch {
    appRow = db.prepare(`SELECT id, status, preferred_department, preferred_job_role, city, state, portfolio_url, github_url, linkedin_url FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(email) || null;
  }
  const extra = safeJsonParse(userRow?.extra_json, {});
  const isAdmin = isAuthorizedAdminSession(session, env);
  const accessState = computeSequentialAccessGate({ userRow, appRow, isAdmin });

  const trainingRaw = accessState.fullPortalUnlocked ? getEmployeeTrainingPortal(session, dbPath) : { ok: true, classes: [], sources: [], attendance: [], assessment: null, enrollment: null };
  const training = trainingRaw;
  const examData = accessState.fullPortalUnlocked ? getEmployeeExamsWorkspace(session, dbPath) : { exams: [], attempts: [], results: [] };
  const notifications = db.prepare(`SELECT * FROM employee_notifications WHERE LOWER(recipient_email) = ? ORDER BY created_at DESC LIMIT 25`).all(email);

  const sources = training.sources || [];
  const completedLessons = sources.filter((s) => s.progress?.status === 'COMPLETED').length;
  const trainingPercent = sources.length > 0 ? Math.round((completedLessons / sources.length) * 100) : (training.enrollment ? 15 : 0);

  const activeOrSchedClasses = (training.classes || []).filter((c) => c.status === 'LIVE' || c.status === 'SCHEDULED');
  const attendedCount = (training.attendance || []).length;
  const totalClassCount = Math.max((training.classes || []).length, attendedCount);
  const attendancePercent = totalClassCount > 0 ? Math.min(100, Math.round((attendedCount / totalClassCount) * 100)) : 100;

  const evaluatedResults = examData.results || [];
  const avgExamPercentage = evaluatedResults.length > 0
    ? Number((evaluatedResults.reduce((s, r) => s + Number(r.percentage || 0), 0) / evaluatedResults.length).toFixed(1))
    : 0;

  const profile = {
    id: profileRow?.id || empRow?.id || userRow?.worker_id || session.user_id,
    employeeId: profileRow?.id || userRow?.worker_id || empRow?.id || session.user_id,
    name: empRow?.name || userRow?.name || session.name,
    email,
    phone: empRow?.phone || userRow?.phone || '',
    department: profileRow?.department || userRow?.department || appRow?.preferred_department || 'Engineering',
    designation: profileRow?.job_title || extra.designation || appRow?.preferred_job_role || 'Software Engineer',
    qualification: extra.qualification || empRow?.qualifications || '',
    experienceYears: Number(empRow?.experience_years || 1),
    experienceLevel: extra.experienceLevel || '',
    skills: Array.from(new Set([...(safeJsonParse(empRow?.skills_json, [])), ...(Array.isArray(extra.skills) ? extra.skills : [])])),
    location: extra.location || [appRow?.city, appRow?.state].filter(Boolean).join(', '),
    bio: extra.bio || '',
    profilePhotoDataUrl: extra.profilePhotoDataUrl || '',
    isVerified: Boolean(userRow?.is_verified ?? 1),
    accountStatus: userRow?.status || empRow?.status || (isAuthorizedAdminSession(session, env) ? 'Active' : 'Active'),
    reportingManager: profileRow?.reporting_manager || BUSINESS_CONFIG.founderName,
    joinedAt: userRow?.created_at || empRow?.created_at || ''
  };

  return {
    ok: true,
    accessState,
    profile,
    stats: {
      trainingCompletionPercent: trainingPercent,
      completedLessons,
      pendingLessons: Math.max(0, sources.length - completedLessons),
      totalMaterials: sources.length,
      upcomingExamsCount: (examData.exams || []).filter((ex) => !(examData.attempts || []).some((a) => a.exam_id === ex.id && a.status !== 'IN_PROGRESS')).length,
      completedExamsCount: (examData.attempts || []).filter((a) => a.status !== 'IN_PROGRESS').length,
      upcomingClassesCount: activeOrSchedClasses.length,
      attendedClassesCount: attendedCount,
      attendancePercent,
      avgExamPercentage
    },
    training,
    exams: examData.exams || [],
    attempts: examData.attempts || [],
    results: evaluatedResults,
    notifications
  };
}

export function updateEmployeeAccountSettings(session, payload = {}, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureTrainingAcademySchema(dbPath);
  const email = String(session.email).toLowerCase();
  const userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(email);
  if (!userRow) return { ok: false, status: 404, error: 'Employee user record not found.' };

  const extra = safeJsonParse(userRow.extra_json, {});
  const nextName = payload.name !== undefined ? String(payload.name).trim() : userRow.name;
  if (!nextName || nextName.length < 2) return { ok: false, status: 400, error: 'Valid full name is required.' };
  const nextPhone = payload.phone !== undefined ? String(payload.phone).trim() : userRow.phone;

  if (payload.location !== undefined) extra.location = String(payload.location).trim();
  if (payload.bio !== undefined) extra.bio = String(payload.bio).trim().slice(0, 800);
  if (payload.designation !== undefined) extra.designation = String(payload.designation).trim().slice(0, 120);
  if (payload.qualification !== undefined) extra.qualification = String(payload.qualification).trim().slice(0, 120);
  if (payload.skills !== undefined) {
    extra.skills = Array.isArray(payload.skills)
      ? payload.skills.map((s) => String(s).trim()).filter(Boolean)
      : String(payload.skills || '').split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  }
  if (payload.profilePhotoDataUrl !== undefined) {
    const rawPhoto = String(payload.profilePhotoDataUrl || '').trim();
    if (rawPhoto && !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(rawPhoto)) {
      return { ok: false, status: 400, error: 'Profile picture must be a PNG, JPEG, or WEBP image.' };
    }
    if (rawPhoto.length > 3 * 1024 * 1024) {
      return { ok: false, status: 400, error: 'Profile picture exceeds 2 MB limit.' };
    }
    extra.profilePhotoDataUrl = rawPhoto;
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET name = ?, phone = ?, extra_json = ?, updated_at = ? WHERE id = ?`)
    .run(nextName, nextPhone, JSON.stringify(extra), now, userRow.id);
  db.prepare(`UPDATE sessions SET name = ? WHERE LOWER(email) = ?`).run(nextName, email);

  const empRow = db.prepare(`SELECT id FROM employees WHERE LOWER(email) = ?`).get(email);
  if (empRow) {
    db.prepare(`UPDATE employees SET name = ?, phone = ?, skills_json = ?, updated_at = ? WHERE id = ?`)
      .run(nextName, nextPhone, JSON.stringify(extra.skills || []), now, empRow.id);
  }

  logAudit(db, email, 'EMPLOYEE_PROFILE_UPDATED', 'Updated personal settings & skills');
  return getEmployeeEnterprisePortalOverview(session, dbPath, env);
}

export function changeEmployeePassword(session, payload = {}, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureTrainingAcademySchema(dbPath);
  const email = String(session.email).toLowerCase();
  const userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(email);
  if (!userRow) return { ok: false, status: 404, error: 'Account record not found.' };

  const currentPw = String(payload.currentPassword || '');
  const newPw = String(payload.newPassword || '');
  if (newPw.length < 6) {
    return { ok: false, status: 400, error: 'New password must be at least 6 characters long.' };
  }
  if (userRow.password_hash && !verifyPassword(currentPw, userRow.password_hash)) {
    return { ok: false, status: 401, error: 'Current password is incorrect.' };
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(hashPassword(newPw), now, userRow.id);
  logAudit(db, email, 'EMPLOYEE_PASSWORD_CHANGED', 'Changed account password');
  return { ok: true, message: 'Password updated securely.' };
}

/**
 * Comprehensive Admin Employee Management Overview: real DB KPIs + unified searchable directory + performance/attendance.
 */
export function getAdminEmployeesOverview(session, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);

  const users = db.prepare(`SELECT * FROM users ORDER BY created_at DESC`).all();
  const emps = db.prepare(`SELECT * FROM employees`).all();
  const profiles = db.prepare(`SELECT * FROM employee_profiles`).all();
  const apps = db.prepare(`SELECT * FROM employee_applications WHERE is_draft = 0`).all();
  const enrollments = db.prepare(`SELECT * FROM training_enrollments`).all();
  const assessments = db.prepare(`SELECT * FROM employee_skill_assessments`).all().map(serializeAssessment);
  const exams = db.prepare(`SELECT * FROM examinations`).all();
  const attempts = db.prepare(`SELECT * FROM examination_attempts`).all();
  const results = db.prepare(`SELECT * FROM examination_results`).all();
  const classes = db.prepare(`SELECT * FROM training_classes`).all().map(serializeTrainingClass);
  const attendance = db.prepare(`SELECT * FROM training_attendance`).all();
  const sources = db.prepare(`SELECT * FROM training_sources`).all().map(serializeTrainingSource);

  const empMap = new Map(emps.map((e) => [String(e.email || '').toLowerCase(), e]));
  const profMap = new Map(profiles.map((p) => [String(p.email || '').toLowerCase(), p]));
  const appMap = new Map(apps.map((a) => [String(a.applicant_email || '').toLowerCase(), a]));
  const enrollMap = new Map(enrollments.map((en) => [String(en.employee_email || '').toLowerCase(), en]));
  const assessMap = new Map(assessments.map((as) => [String(as.employee_email || '').toLowerCase(), as]));

  const directory = [];
  const seenEmails = new Set();

  for (const u of users) {
    const email = String(u.email || '').toLowerCase();
    const extra = safeJsonParse(u.extra_json, {});
    const isStaffOrEmp = Boolean(
      u.role === 'EMPLOYEE' || u.worker_id || extra.staffWorker || empMap.has(email) || profMap.has(email) || appMap.has(email)
    );
    if (!isStaffOrEmp || email === String(env.ADMIN_EMAIL || BUSINESS_CONFIG.adminEmail).toLowerCase()) continue;
    seenEmails.add(email);

    const emp = empMap.get(email);
    const prof = profMap.get(email);
    const app = appMap.get(email);
    const enr = enrollMap.get(email);
    const asmt = assessMap.get(email);
    const empAttempts = attempts.filter((a) => String(a.applicant_email || '').toLowerCase() === email);
    const empResults = results.filter((r) => empAttempts.some((a) => a.id === r.attempt_id));
    const avgScore = empResults.length
      ? Number((empResults.reduce((s, r) => s + Number(r.percentage || 0), 0) / empResults.length).toFixed(1))
      : null;
    const empAttendance = attendance.filter((a) => String(a.employee_email || '').toLowerCase() === email).length;

    directory.push({
      userId: u.id,
      employeeId: prof?.id || u.worker_id || emp?.id || app?.id || 'UNASSIGNED',
      name: prof?.full_name || emp?.name || u.name,
      email,
      phone: u.phone || emp?.phone || app?.mobile_number || '',
      department: prof?.department || u.department || app?.preferred_department || 'Engineering',
      designation: prof?.job_title || extra.designation || app?.preferred_job_role || 'Staff Engineer',
      qualification: extra.qualification || emp?.qualifications || '',
      experienceLevel: extra.experienceLevel || `${emp?.experience_years || 1} Years`,
      skills: Array.from(new Set([...(Array.isArray(extra.skills) ? extra.skills : []), ...(safeJsonParse(emp?.skills_json, []))])),
      status: u.status,
      role: u.role,
      isVerified: Boolean(u.is_verified),
      applicationStatus: app?.status || null,
      assignedTrack: enr?.assigned_track || null,
      seatNumber: enr?.seat_number || null,
      feeTier: enr?.fee_tier || null,
      overallReadiness: asmt?.overall_readiness_score ?? null,
      examAttemptsCount: empAttempts.length,
      avgExamPercentage: avgScore,
      attendedClassesCount: empAttendance,
      createdAt: u.created_at
    });
  }

  for (const app of apps) {
    const email = String(app.applicant_email || '').toLowerCase();
    if (!email || seenEmails.has(email)) continue;
    seenEmails.add(email);
    const prof = profMap.get(email);
    const enr = enrollMap.get(email);
    directory.push({
      userId: app.user_id || '',
      employeeId: prof?.id || app.id,
      name: app.full_name,
      email,
      phone: app.mobile_number || '',
      department: prof?.department || app.preferred_department || 'Engineering',
      designation: prof?.job_title || app.preferred_job_role || 'Candidate',
      qualification: '',
      experienceLevel: '',
      skills: [],
      status: app.status === 'REJECTED' ? 'Rejected' : ['HIRED', 'ONBOARDED'].includes(app.status) ? 'Active' : 'Pending Approval',
      role: ['HIRED', 'ONBOARDED'].includes(app.status) ? 'EMPLOYEE' : 'CLIENT',
      isVerified: Boolean(app.verified_email),
      applicationStatus: app.status,
      assignedTrack: enr?.assigned_track || null,
      seatNumber: enr?.seat_number || null,
      feeTier: enr?.fee_tier || null,
      overallReadiness: assessMap.get(email)?.overall_readiness_score ?? null,
      examAttemptsCount: attempts.filter((a) => String(a.applicant_email || '').toLowerCase() === email).length,
      avgExamPercentage: null,
      attendedClassesCount: attendance.filter((a) => String(a.employee_email || '').toLowerCase() === email).length,
      createdAt: app.created_at
    });
  }

  const pendingRegistrations = directory.filter((d) => d.status === 'Pending Approval' || d.applicationStatus === 'PENDING_REVIEW').length;
  const approvedEmployees = directory.filter((d) => d.status === 'Active' || d.role === 'EMPLOYEE').length;
  const rejectedRegistrations = directory.filter((d) => d.status === 'Rejected' || d.applicationStatus === 'REJECTED').length;
  const activeEmployees = directory.filter((d) => d.status === 'Active').length;
  const avgEmployeePerformance = results.length
    ? Number((results.reduce((s, r) => s + Number(r.percentage || 0), 0) / results.length).toFixed(1))
    : 0;

  return {
    ok: true,
    stats: {
      totalEmployees: directory.length,
      pendingRegistrations,
      approvedEmployees,
      rejectedRegistrations,
      activeEmployees,
      totalExams: exams.length,
      upcomingExams: exams.filter((e) => e.is_published).length,
      completedExams: attempts.filter((a) => a.status !== 'IN_PROGRESS').length,
      scheduledClasses: classes.filter((c) => c.status === 'SCHEDULED' || c.status === 'LIVE').length,
      activeTrainingPrograms: new Set(enrollments.map((e) => e.assigned_track)).size,
      avgEmployeePerformance
    },
    directory,
    exams,
    classes,
    sources,
    results,
    attendance
  };
}

export function adminManageEmployeeAccount(session, userIdOrEmail, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const action = String(payload.action || '').toUpperCase();
  const target = String(userIdOrEmail || '').trim();
  const userRow = db.prepare(`SELECT * FROM users WHERE id = ? OR LOWER(email) = LOWER(?)`).get(target, target);
  if (!userRow) return { ok: false, status: 404, error: 'Employee user record not found.' };

  const now = new Date().toISOString();
  const email = userRow.email.toLowerCase();

  if (action === 'APPROVE' || action === 'ACTIVATE') {
    const empId = String(payload.employeeId || userRow.worker_id || `EMP-${crypto.randomInt(1000, 9999)}`).toUpperCase();
    const dept = String(payload.department || userRow.department || 'Engineering');
    const extra = safeJsonParse(userRow.extra_json, {});
    if (payload.designation) extra.designation = String(payload.designation).trim();
    db.prepare(`UPDATE users SET status = 'Active', role = 'EMPLOYEE', worker_id = ?, department = ?, extra_json = ?, updated_at = ? WHERE id = ?`)
      .run(empId, dept, JSON.stringify(extra), now, userRow.id);
    db.prepare(`
      INSERT INTO employees (id, user_id, name, email, phone, skills_json, qualifications, availability_status, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', 'Active', ?, ?)
      ON CONFLICT(email) DO UPDATE SET id=excluded.id, status='Active', updated_at=excluded.updated_at
    `).run(empId, userRow.id, userRow.name, email, userRow.phone || '', JSON.stringify(extra.skills || []), String(extra.qualification || dept), now, now);
    db.prepare(`UPDATE sessions SET role = 'EMPLOYEE' WHERE LOWER(email) = ?`).run(email);
    logAudit(db, session.email, `ADMIN_EMPLOYEE_${action}`, `${email} (${empId})`);
  } else if (action === 'REJECT' || action === 'DEACTIVATE') {
    const nextStatus = action === 'REJECT' ? 'Rejected' : 'Suspended';
    db.prepare(`UPDATE users SET status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, now, userRow.id);
    db.prepare(`UPDATE employees SET status = ?, updated_at = ? WHERE LOWER(email) = ?`).run(nextStatus, now, email);
    db.prepare(`DELETE FROM sessions WHERE LOWER(email) = ?`).run(email);
    logAudit(db, session.email, `ADMIN_EMPLOYEE_${action}`, `${email} -> ${nextStatus}`);
  } else if (action === 'ASSIGN_TRACK') {
    const track = String(payload.trackLevel || 'BASICS_TRAINING').toUpperCase();
    const existingEnroll = db.prepare(`SELECT * FROM training_enrollments WHERE LOWER(employee_email) = ?`).get(email);
    if (existingEnroll) {
      db.prepare(`UPDATE training_enrollments SET assigned_track = ?, updated_at = ? WHERE id = ?`).run(track, now, existingEnroll.id);
    } else {
      const settings = db.prepare(`SELECT * FROM training_settings WHERE id = 'GLOBAL'`).get();
      const freeLimit = Number(settings?.free_slots_limit || 20);
      const nextSeat = Number(db.prepare(`SELECT COALESCE(MAX(seat_number), 0) as m FROM training_enrollments`).get()?.m || 0) + 1;
      const isFree = nextSeat <= freeLimit;
      const paidFee = settings?.fee_collection_enabled ? Number(settings?.post_limit_fee_inr || 3000) : 0;
      db.prepare(`
        INSERT INTO training_enrollments (
          id, user_id, employee_email, employee_name, employee_id, seat_number, assigned_track,
          fee_tier, fee_amount_inr, fee_status, enrolled_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uid('TRN'), userRow.id, email, userRow.name, userRow.worker_id || '', nextSeat, track,
        isFree ? 'FREE_FIRST_20' : (paidFee > 0 ? 'PAID_BATCH' : 'FREE_NO_FEE_SET'),
        isFree ? 0 : paidFee,
        isFree ? 'FREE_WAIVED' : (paidFee > 0 ? 'MONTHLY_3000_DUE' : 'FREE_WAIVED'),
        session.email, now, now
      );
    }
    logAudit(db, session.email, 'ADMIN_ASSIGN_TRAINING_TRACK', `${email} -> ${track}`);
  } else {
    return { ok: false, status: 400, error: 'Unsupported employee account action.' };
  }

  return { ok: true };
}

export function getClassroomJoinInfo(session, classId, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureTrainingAcademySchema(dbPath);
  const cls = db.prepare(`SELECT * FROM training_classes WHERE id = ? OR room_code = ?`).get(classId, classId);
  if (!cls) return { ok: false, status: 404, error: 'Training classroom not found.' };
  if (cls.status === 'ENDED') return { ok: false, status: 400, error: 'This training class has already ended.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const email = String(session.email).toLowerCase();

  if (!isAdmin) {
    const enroll = db.prepare(`SELECT * FROM training_enrollments WHERE LOWER(employee_email) = ?`).get(email);
    const roleUpper = String(session.role || '').toUpperCase();
    if (!enroll && roleUpper !== 'EMPLOYEE') {
      return { ok: false, status: 403, error: 'Only verified employees approved for training can join this classroom.' };
    }
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO training_attendance (id, class_id, user_id, employee_email, employee_name, role, joined_at, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(class_id, employee_email) DO UPDATE SET last_seen_at = excluded.last_seen_at
  `).run(uid('ATT'), cls.id, session.user_id || '', email, session.name || email, isAdmin ? 'HOST' : 'TRAINEE', now, now);

  const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  if (env.TURN_SERVER_URL) {
    iceServers.push({
      urls: env.TURN_SERVER_URL,
      username: env.TURN_USERNAME || '',
      credential: env.TURN_CREDENTIAL || ''
    });
  }

  return {
    ok: true,
    classId: cls.id,
    title: cls.title,
    topic: cls.topic,
    trackLevel: cls.track_level,
    roomCode: cls.room_code,
    role: isAdmin ? 'ADMIN' : 'TRAINEE',
    displayName: isAdmin ? `${BUSINESS_CONFIG.founderName} (Host / Instructor)` : (session.name || email),
    joinToken: isAdmin ? cls.host_join_token : cls.student_join_token,
    whiteboardNotes: cls.whiteboard_notes || '',
    iceConfig: { iceServers }
  };
}

/**
 * Hybrid HTTP WebRTC signaling fallback (works on Vercel HTTPS & anywhere WebSockets fail).
 */
export function postRtcSignal({ roomCode, token, senderPeerId, targetPeerId = '', signalType, payload = {} }, dbPath = null) {
  const db = ensureTrainingAcademySchema(dbPath);
  const rc = String(roomCode || '').trim();
  const tok = String(token || '').trim();
  if (!rc || !tok || !senderPeerId || !signalType) {
    return { ok: false, status: 400, error: 'Missing roomCode, token, senderPeerId, or signalType.' };
  }

  // Authorize against either interview_rooms OR training_classes
  let senderRole = null;
  let senderName = '';
  const ivRoom = db.prepare(`SELECT * FROM interview_rooms WHERE room_code = ?`).get(rc);
  if (ivRoom && ivRoom.status !== 'ENDED') {
    if (tok === ivRoom.admin_join_token) senderRole = 'ADMIN';
    else if (tok === ivRoom.applicant_join_token) senderRole = 'APPLICANT';
  }
  if (!senderRole) {
    const trRoom = db.prepare(`SELECT * FROM training_classes WHERE room_code = ?`).get(rc);
    if (trRoom && trRoom.status !== 'ENDED') {
      if (tok === trRoom.host_join_token) senderRole = 'ADMIN';
      else if (tok === trRoom.student_join_token) senderRole = 'TRAINEE';
    }
  }
  if (!senderRole) return { ok: false, status: 403, error: 'Unauthorized room token.' };

  if (payload?.senderName) senderName = String(payload.senderName).slice(0, 60);
  const nowMs = Date.now();
  // Prune old signals older than 10 minutes
  try {
    db.prepare(`DELETE FROM rtc_signal_queue WHERE created_at < ?`).run(nowMs - 600_000);
  } catch { /* ignore */ }

  const info = db.prepare(`
    INSERT INTO rtc_signal_queue (room_code, sender_peer_id, sender_role, sender_name, target_peer_id, signal_type, payload_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(rc, String(senderPeerId), senderRole, senderName, String(targetPeerId || ''), String(signalType), JSON.stringify(payload || {}), nowMs);

  return { ok: true, id: Number(info.lastInsertRowid), senderRole };
}

export function pollRtcSignals({ roomCode, token, sinceId = 0, peerId = '' }, dbPath = null) {
  const db = ensureTrainingAcademySchema(dbPath);
  const rc = String(roomCode || '').trim();
  const tok = String(token || '').trim();
  if (!rc || !tok) return { ok: false, status: 400, error: 'Missing roomCode or token.' };

  let authorized = false;
  const ivRoom = db.prepare(`SELECT * FROM interview_rooms WHERE room_code = ?`).get(rc);
  if (ivRoom && (tok === ivRoom.admin_join_token || tok === ivRoom.applicant_join_token)) authorized = true;
  if (!authorized) {
    const trRoom = db.prepare(`SELECT * FROM training_classes WHERE room_code = ?`).get(rc);
    if (trRoom && (tok === trRoom.host_join_token || tok === trRoom.student_join_token)) authorized = true;
  }
  if (!authorized) return { ok: false, status: 403, error: 'Unauthorized room token.' };

  const rows = db.prepare(`
    SELECT id, sender_peer_id, sender_role, sender_name, target_peer_id, signal_type, payload_json, created_at
    FROM rtc_signal_queue
    WHERE room_code = ? AND id > ?
    ORDER BY id ASC
    LIMIT 100
  `).all(rc, Number(sinceId) || 0);

  const signals = rows
    .filter((r) => r.sender_peer_id !== peerId && (!r.target_peer_id || r.target_peer_id === peerId))
    .map((r) => ({
      id: r.id,
      fromPeerId: r.sender_peer_id,
      fromRole: r.sender_role,
      senderName: r.sender_name,
      targetPeerId: r.target_peer_id,
      type: r.signal_type,
      ...safeJsonParse(r.payload_json, {})
    }));

  const lastId = rows.length > 0 ? rows[rows.length - 1].id : Number(sinceId) || 0;
  return { ok: true, lastId, signals };
}
