import crypto from 'node:crypto';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { resolveOllamaConfig } from './ollamaClient.js';
import { ensureRecruitmentSchema } from './recruitmentMigrations.js';

const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

export function ensureTrainingAcademySchema(dbPath = null) {
  const db = getDb(dbPath);
  ensureRecruitmentSchema(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS training_settings (
      id TEXT PRIMARY KEY,
      free_slots_limit INTEGER NOT NULL DEFAULT 10,
      post_limit_fee_inr INTEGER NOT NULL DEFAULT 0,
      fee_collection_enabled INTEGER NOT NULL DEFAULT 0,
      batch_label TEXT NOT NULL DEFAULT 'Founding Batch 1 (First 10 Employees Free ₹0)',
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
    VALUES ('GLOBAL', 10, 0, 0, 'Founding Batch 1 (First 10 Employees Free ₹0)', 'SYSTEM', ?)
  `).run(now);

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
  const freeSeatsUsed = Number(db.prepare(`SELECT COUNT(*) as c FROM training_enrollments WHERE fee_tier = 'FREE_FIRST_10'`).get()?.c || 0);
  const freeLimit = Number(settings?.free_slots_limit || 10);
  const freeSeatsRemaining = Math.max(0, freeLimit - freeSeatsUsed);

  return {
    freeSlotsLimit: freeLimit,
    freeSeatsUsed,
    freeSeatsRemaining,
    totalEnrolled: enrolledCount,
    postLimitFeeInr: Number(settings?.post_limit_fee_inr || 0),
    feeCollectionEnabled: Boolean(settings?.fee_collection_enabled),
    batchLabel: settings?.batch_label || 'Founding Batch 1 (First 10 Employees Free ₹0)',
    currentNewJoinerFeeInr: freeSeatsRemaining > 0
      ? 0
      : (settings?.fee_collection_enabled ? Number(settings?.post_limit_fee_inr || 0) : 0),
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

  const scoreFor = (keywords, weightBoost = 12) => {
    const hits = keywords.filter((k) => skillJoined.includes(k)).length;
    return Math.max(25, Math.min(98, Math.round(baseTech * 0.68 + hits * weightBoost)));
  };

  const defaults = {
    'JavaScript / TypeScript': scoreFor(['javascript', 'js', 'typescript', 'react', 'node', 'next']),
    'Python': scoreFor(['python', 'django', 'flask', 'fastapi', 'ml']),
    'HTML / CSS / UI': scoreFor(['html', 'css', 'tailwind', 'frontend', 'ui']),
    'SQL / Databases': scoreFor(['sql', 'sqlite', 'postgres', 'mysql', 'mongodb', 'database']),
    'AI & Agents': scoreFor(['ai', 'ml', 'llm', 'ollama', 'rag', 'langchain']),
    'English & Communication': Math.max(35, Math.min(98, Math.round(baseComm * 0.8 + learn * 0.2)))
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
 * Verifies employee profile + interview state and evaluates all skills, languages & basics using AI (Ollama + deterministic fallback).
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

  const langScores = buildHeuristicLanguageScores({
    skills: allSkills,
    evalRow: signals.evalRow,
    examAttempt: signals.examAttempt,
    overrides: payload.languageScores
  });

  const langValues = Object.values(langScores);
  const avgLang = langValues.length ? langValues.reduce((a, b) => a + b, 0) / langValues.length : 50;
  const basicsScore = payload.basicsScore !== undefined
    ? Math.max(0, Math.min(100, Math.round(Number(payload.basicsScore))))
    : Math.round((langScores['HTML / CSS / UI'] + langScores['JavaScript / TypeScript'] + langScores['SQL / Databases']) / 3);
  const overallReadinessScore = Math.round(avgLang * 0.55 + basicsScore * 0.45);

  const aiRecommendedTrack = overallReadinessScore >= 78 && basicsScore >= 75
    ? 'ADVANCED_PROJECT_TRAINING'
    : overallReadinessScore >= 58 && basicsScore >= 55
      ? 'INTERMEDIATE_TRAINING'
      : 'BASICS_TRAINING';

  let aiSummary = `${employeeName} demonstrated ${basicsScore}/100 core fundamentals across verified skills (${allSkills.slice(0, 8).join(', ') || 'General Web Basics'}) with ${overallReadinessScore}/100 overall readiness. Recommended track: ${aiRecommendedTrack.replace(/_/g, ' ')}.`;
  let aiEngineMode = 'structured-ai-diagnostic';

  const ollamaCfg = resolveOllamaConfig(db, env, dbPath);
  if (!payload.skipLlm && ollamaCfg.enabled) {
    const t0 = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (ollamaCfg.apiKey) headers.Authorization = `Bearer ${ollamaCfg.apiKey}`;
      const prompt = [
        `Evaluate employee ${employeeName} for KARVAN Training Academy after profile check & interview.`,
        `Profile Verified: ${Boolean(profileVerified)}, Interview Completed: ${Boolean(interviewCompleted)}.`,
        `Skills: ${allSkills.join(', ') || 'None specified'}.`,
        `Language Scores (0-100): ${Object.entries(langScores).map(([k, v]) => `${k}=${v}`).join(', ')}.`,
        `Interview Notes: ${payload.interviewNotes || signals.evalRow?.interview_notes || 'N/A'}.`,
        `In 3 plain sentences (no ** markdown), summarize their basics strength, programming/communication language performance, and whether they should start in BASICS_TRAINING, INTERMEDIATE_TRAINING, or ADVANCED_PROJECT_TRAINING.`
      ].join('\n');

      const resp = await fetch(`${ollamaCfg.baseUrl}/api/chat`, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: ollamaCfg.model === 'qwen2.5:3b' ? 'qwen2.5:0.5b' : ollamaCfg.model,
          stream: false,
          options: { temperature: 0.5, num_predict: 140 },
          messages: [{ role: 'user', content: prompt }]
        })
      });
      if (resp.ok) {
        const j = await resp.json().catch(() => null);
        const content = String(j?.message?.content || '').replace(/\*\*/g, '').trim();
        if (content.length > 20) {
          aiSummary = content;
          aiEngineMode = `ollama-live (${Date.now() - t0}ms)`;
        }
      }
    } catch {
      // Keep fast deterministic summary if Ollama unavailable
    } finally {
      clearTimeout(timer);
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
          ai_engine_mode = ?, updated_at = ?
      WHERE id = ?
    `).run(
      signals.user?.id || '',
      employeeName,
      signals.app?.id || '',
      signals.interview?.id || '',
      profileVerified,
      interviewCompleted,
      JSON.stringify(allSkills),
      JSON.stringify(langScores),
      basicsScore,
      overallReadinessScore,
      aiSummary,
      aiRecommendedTrack,
      aiEngineMode,
      now,
      id
    );
  } else {
    db.prepare(`
      INSERT INTO employee_skill_assessments (
        id, user_id, employee_email, employee_name, application_id, schedule_id,
        profile_verified, interview_completed, skills_json, language_scores_json,
        basics_score, overall_readiness_score, ai_summary, ai_recommended_track,
        ai_engine_mode, admin_decision, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_DECISION', ?, ?)
    `).run(
      id,
      signals.user?.id || '',
      email,
      employeeName,
      signals.app?.id || '',
      signals.interview?.id || '',
      profileVerified,
      interviewCompleted,
      JSON.stringify(allSkills),
      JSON.stringify(langScores),
      basicsScore,
      overallReadinessScore,
      aiSummary,
      aiRecommendedTrack,
      aiEngineMode,
      now,
      now
    );
  }

  logAudit(db, session.email, 'EMPLOYEE_AI_SKILL_ASSESSED', `${email}: basics=${basicsScore}, readiness=${overallReadinessScore}, rec=${aiRecommendedTrack}`);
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
    const freeLimit = Number(settings?.free_slots_limit || 10);

    if (existingEnroll) {
      db.prepare(`
        UPDATE training_enrollments
        SET assigned_track = ?, assessment_id = ?, updated_at = ?
        WHERE id = ?
      `).run(assignedTrack, assessment.id, now, existingEnroll.id);
      enrollment = db.prepare(`SELECT * FROM training_enrollments WHERE id = ?`).get(existingEnroll.id);
    } else {
      const nextSeat = Number(db.prepare(`SELECT COALESCE(MAX(seat_number), 0) as m FROM training_enrollments`).get()?.m || 0) + 1;
      const isFreeFirst10 = nextSeat <= freeLimit;
      const feeTier = isFreeFirst10 ? 'FREE_FIRST_10' : (settings?.fee_collection_enabled && Number(settings?.post_limit_fee_inr || 0) > 0 ? 'PAID_BATCH' : 'FREE_NO_FEE_SET');
      const feeAmountInr = isFreeFirst10 ? 0 : (settings?.fee_collection_enabled ? Number(settings?.post_limit_fee_inr || 0) : 0);
      const feeStatus = isFreeFirst10 ? 'FREE_WAIVED' : (feeAmountInr > 0 ? 'FEE_CONFIGURED_BY_ADMIN' : 'FREE_WAIVED');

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
    skills: safeJsonParse(row.skills_json, []),
    languageScores: safeJsonParse(row.language_scores_json, {})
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

  db.prepare(`
    INSERT INTO training_classes (
      id, title, track_level, instructor_name, instructor_email, topic, language_focus,
      scheduled_at, duration_minutes, room_code, host_join_token, student_join_token,
      status, whiteboard_notes, started_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    title,
    String(payload.trackLevel || 'BASICS_TRAINING').toUpperCase(),
    BUSINESS_CONFIG.founderName,
    session.email,
    String(payload.topic || '').trim(),
    String(payload.languageFocus || 'Full-Stack & AI').trim(),
    String(payload.scheduledAt || now).trim(),
    Math.max(15, Math.min(240, Number(payload.durationMinutes) || 60)),
    roomCode,
    hostToken,
    studentToken,
    status,
    String(payload.whiteboardNotes || '').trim(),
    status === 'LIVE' ? now : '',
    now
  );

  logAudit(db, session.email, 'TRAINING_CLASS_CREATED', `${id} (${roomCode}) status=${status}`);
  return { ok: true, trainingClass: db.prepare(`SELECT * FROM training_classes WHERE id = ?`).get(id) };
}

export function updateTrainingClassStatus(session, classId, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Only Administrator can control training class lifecycle.' };
  }
  const db = ensureTrainingAcademySchema(dbPath);
  const cls = db.prepare(`SELECT * FROM training_classes WHERE id = ?`).get(classId);
  if (!cls) return { ok: false, status: 404, error: 'Training class not found.' };

  const nextStatus = String(payload.status || cls.status).toUpperCase();
  if (!['SCHEDULED', 'LIVE', 'ENDED'].includes(nextStatus)) {
    return { ok: false, status: 400, error: 'Invalid class status.' };
  }
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE training_classes
    SET status = ?,
        whiteboard_notes = COALESCE(?, whiteboard_notes),
        started_at = CASE WHEN ? = 'LIVE' AND (started_at IS NULL OR started_at = '') THEN ? ELSE started_at END,
        ended_at = CASE WHEN ? = 'ENDED' THEN ? ELSE ended_at END
    WHERE id = ?
  `).run(
    nextStatus,
    payload.whiteboardNotes !== undefined ? String(payload.whiteboardNotes) : null,
    nextStatus,
    now,
    nextStatus,
    now,
    classId
  );
  return { ok: true, trainingClass: db.prepare(`SELECT * FROM training_classes WHERE id = ?`).get(classId) };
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
  db.prepare(`
    INSERT INTO training_sources (
      id, title, track_level, category, language_tag, resource_url, content_markdown,
      attachment_name, attachment_data, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    title,
    String(payload.trackLevel || 'BASICS_TRAINING').toUpperCase(),
    String(payload.category || 'Study Guide').trim(),
    String(payload.languageTag || 'General').trim(),
    String(payload.resourceUrl || '').trim(),
    String(payload.contentMarkdown || '').trim(),
    String(payload.attachmentName || '').trim(),
    String(payload.attachmentData || '').trim().slice(0, 2 * 1024 * 1024),
    session.email,
    now
  );
  logAudit(db, session.email, 'TRAINING_SOURCE_PUBLISHED', `${id}: ${title}`);
  return { ok: true, source: db.prepare(`SELECT * FROM training_sources WHERE id = ?`).get(id) };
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
  const classes = db.prepare(`SELECT * FROM training_classes ORDER BY created_at DESC`).all();
  const sources = db.prepare(`SELECT * FROM training_sources ORDER BY created_at DESC`).all();

  // Combine verified employees + interviewed/approved applicants for one-click AI evaluation
  const candidates = [];
  const seen = new Set();
  for (const emp of db.prepare(`SELECT id, name, email, skills_json FROM employees ORDER BY created_at DESC`).all()) {
    const em = String(emp.email || '').toLowerCase();
    if (!em || seen.has(em)) continue;
    seen.add(em);
    candidates.push({ email: em, name: emp.name, source: 'EMPLOYEE', skills: safeJsonParse(emp.skills_json, []) });
  }
  for (const app of db.prepare(`SELECT id, full_name, applicant_email, verified_email, status FROM employee_applications WHERE is_draft = 0 ORDER BY updated_at DESC`).all()) {
    const em = String(app.applicant_email || app.verified_email || '').toLowerCase();
    if (!em || seen.has(em)) continue;
    seen.add(em);
    candidates.push({ email: em, name: app.full_name, source: `APPLICANT (${app.status})`, skills: [] });
  }

  return { ok: true, policy, assessments, enrollments, classes, sources, candidates };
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

  const classes = db.prepare(`SELECT id, title, track_level, instructor_name, topic, language_focus, scheduled_at, duration_minutes, room_code, status, whiteboard_notes, started_at, ended_at FROM training_classes WHERE status != 'ENDED' ORDER BY CASE WHEN status = 'LIVE' THEN 0 ELSE 1 END, scheduled_at ASC`).all()
    .filter((c) => c.track_level === 'ALL' || !trackFilter || c.track_level === trackFilter);

  const sources = db.prepare(`SELECT * FROM training_sources ORDER BY created_at DESC`).all()
    .filter((s) => s.track_level === 'ALL' || !trackFilter || s.track_level === trackFilter);

  const progressRows = db.prepare(`SELECT source_id, status, notes, completed_at FROM training_source_progress WHERE LOWER(employee_email) = ?`).all(email);
  const progressMap = Object.fromEntries(progressRows.map((p) => [p.source_id, p]));

  return {
    ok: true,
    policy,
    assessment,
    enrollment,
    classes,
    sources: sources.map((s) => ({ ...s, progress: progressMap[s.id] || null }))
  };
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
