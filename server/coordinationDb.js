import crypto from 'node:crypto';
import fs from 'node:fs';
import { isAuthorizedAdminSession, logAudit } from './db.js';
import { deliverRawEmail } from './otpEngine.js';
import { getApplicantPortalOverview, listAdminApplications } from './recruitmentDb.js';
import { getTrainingPolicySummary } from './trainingAcademyDb.js';
import { listDatabaseBackups } from './backupService.js';
import {
  ensureCoordinationSchema,
  inferWorkflowStageFromApp,
  STAGE_TO_LEGACY_STATUS,
  COORDINATION_WORKFLOW_STAGES,
  computeSequentialAccessGate
} from './coordinationMigrations.js';

const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch { /* invalid */ }
  return '';
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function formatIstTimestamp(dateObj = new Date()) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(dateObj) + ' IST';
}

export function recordAdminActivity(db, { adminEmail, action, targetType, targetId, previousValue = '', newValue = '' }) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO coordination_audit_log (id, administrator_email, action, target_type, target_id, previous_value, new_value, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uid('AUD'),
    String(adminEmail || 'admin').toLowerCase(),
    String(action),
    String(targetType),
    String(targetId),
    typeof previousValue === 'string' ? previousValue : JSON.stringify(previousValue ?? ''),
    typeof newValue === 'string' ? newValue : JSON.stringify(newValue ?? ''),
    now
  );
  logAudit(db, String(adminEmail || 'admin'), action, `${targetType}:${targetId} -> ${typeof newValue === 'string' ? newValue : JSON.stringify(newValue ?? '')}`);
}

export async function deliverTrackedEmail({
  db,
  to,
  subject,
  category = 'NOTIFICATION',
  html,
  text,
  relatedId = '',
  env = process.env,
  mailTransport = null
}) {
  const recipient = String(to || '').trim().toLowerCase();
  const now = new Date().toISOString();
  if (!recipient || !recipient.includes('@')) {
    return { ok: false, deliveryStatus: 'SKIPPED', error: 'Invalid recipient email' };
  }

  const delivery = await deliverRawEmail({
    recipientEmail: recipient,
    subject,
    html,
    text,
    env,
    mailTransport
  });

  const outboxId = uid('MAIL');
  db.prepare(`
    INSERT INTO email_outbox (id, recipient_email, subject, category, provider, delivery_status, error_message, related_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    outboxId,
    recipient,
    subject,
    category,
    delivery.provider || '',
    delivery.ok ? 'SENT' : 'FAILED',
    delivery.ok ? '' : String(delivery.error || 'Delivery error'),
    String(relatedId || ''),
    now
  );

  return {
    ok: Boolean(delivery.ok),
    outboxId,
    deliveryStatus: delivery.ok ? 'SENT' : 'FAILED',
    provider: delivery.provider || '',
    error: delivery.error || ''
  };
}

function addCoordNotification(db, { applicationId = '', recipientEmail, title, message, category = 'GENERAL' }) {
  const email = String(recipientEmail || '').trim().toLowerCase();
  if (!email) return;
  let resolvedAppId = applicationId;
  if (!resolvedAppId) {
    const appRow = db.prepare(`SELECT id FROM employee_applications WHERE LOWER(applicant_email) = ? LIMIT 1`).get(email);
    resolvedAppId = appRow?.id || '';
  }
  if (!resolvedAppId) return;
  db.prepare(`
    INSERT INTO employee_notifications (id, application_id, recipient_email, title, message, category, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(uid('NTF'), resolvedAppId, email, String(title), String(message), String(category), new Date().toISOString());
}

// ============================================================================
// 1. RECRUITMENT PIPELINE (10 STAGES + APPROVAL GATE)
// ============================================================================
export function listAdminCoordinationApplications(query = {}, dbPath = null) {
  const db = ensureCoordinationSchema(dbPath);
  // Sync any registered worker/employee users who registered via Staff Auth without an application row yet
  try {
    const staffUsers = db.prepare(`SELECT * FROM users WHERE role = 'EMPLOYEE' OR extra_json LIKE '%"staffWorker":true%'`).all();
    const now = new Date().toISOString();
    for (const u of staffUsers) {
      const em = String(u.email || '').trim().toLowerCase();
      if (!em) continue;
      const exists = db.prepare(`SELECT id FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(em);
      if (!exists) {
        const extra = safeJsonParse(u.extra_json, {});
        const isActive = String(u.status || '').toUpperCase() === 'ACTIVE';
        const isRejected = String(u.status || '').toUpperCase() === 'REJECTED';
        const legacySt = isRejected ? 'REJECTED' : isActive ? 'SHORTLISTED' : 'PENDING_REVIEW';
        const wfStage = isRejected ? 'REJECTED' : isActive ? 'SHORTLISTED' : 'APPLICATION_RECEIVED';
        db.prepare(`
          INSERT INTO employee_applications (
            id, user_id, applicant_email, is_draft, full_name, mobile_number, whatsapp_number,
            verified_email, preferred_department, preferred_job_role, personal_intro,
            consent_accepted, declaration_accepted, status, workflow_stage, submitted_at, created_at, updated_at
          ) VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?)
        `).run(
          uid('APP'),
          u.id,
          em,
          u.name || em.split('@')[0],
          u.phone || '',
          u.phone || '',
          u.department || 'Engineering',
          extra.designation || u.department || 'Software Engineer',
          extra.experienceLevel || '',
          legacySt,
          wfStage,
          u.created_at || now,
          u.created_at || now,
          u.updated_at || now
        );
      }
    }
  } catch { /* ignore sync edge */ }
  const res = listAdminApplications(query, dbPath);
  const apps = (res.applications || []).map((app) => {
    const email = String(app.applicantEmail || app.applicant_email || '').trim().toLowerCase();
    const fullName = app.fullName || app.full_name || (email ? email.split('@')[0] : 'Candidate');
    const workflowStage = inferWorkflowStageFromApp(app);
    const extExams = db.prepare(`
      SELECT a.*, e.title as exam_title, e.external_url, e.instructions, e.deadline_at, e.status as exam_status
      FROM external_exam_assignments a
      JOIN external_examinations e ON e.id = a.exam_id
      WHERE LOWER(a.candidate_email) = ?
      ORDER BY a.created_at DESC
    `).all(email);

    const interviews = db.prepare(`
      SELECT * FROM interview_schedules
      WHERE application_id = ?
      ORDER BY created_at DESC
    `).all(app.id);

    const evaluations = db.prepare(`
      SELECT * FROM interview_evaluations
      WHERE application_id = ?
      ORDER BY created_at DESC
    `).all(app.id);

    return {
      ...app,
      fullName,
      full_name: fullName,
      applicantEmail: email,
      applicant_email: email,
      mobileNumber: app.mobileNumber || app.mobile_number || '',
      mobile_number: app.mobileNumber || app.mobile_number || '',
      preferredDepartment: app.preferredDepartment || app.preferred_department || 'Engineering',
      preferred_department: app.preferredDepartment || app.preferred_department || 'Engineering',
      preferredJobRole: app.preferredJobRole || app.preferred_job_role || 'Candidate',
      preferred_job_role: app.preferredJobRole || app.preferred_job_role || 'Candidate',
      github_url: app.githubUrl || app.github_url || '',
      portfolio_url: app.portfolioUrl || app.portfolio_url || '',
      linkedin_url: app.linkedinUrl || app.linkedin_url || '',
      workflowStage,
      interviewApproved: Boolean(app.interviewApproved || app.interview_approved || ['INTERVIEW_APPROVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'SELECTED', 'HIRED'].includes(workflowStage)),
      externalExams: extExams,
      interviews,
      evaluations
    };
  });
  return { ok: true, applications: apps, totalCount: apps.length };
}

export async function adminTransitionCandidateStage(session, appId, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureCoordinationSchema(dbPath);
  const existing = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(appId);
  if (!existing) return { ok: false, status: 404, error: 'Application not found.' };

  const rawTarget = String(payload.workflowStage || payload.stage || payload.status || '').trim().toUpperCase();
  const stageAliases = {
    EXAM_ASSIGNED: 'EXAMINATION_ASSIGNED',
    EXAM_COMPLETED: 'EXAMINATION_COMPLETED'
  };
  const targetStage = stageAliases[rawTarget] || rawTarget;
  if (!COORDINATION_WORKFLOW_STAGES.includes(targetStage)) {
    return { ok: false, status: 400, error: `Invalid recruitment stage "${targetStage}".` };
  }

  const prevStage = inferWorkflowStageFromApp(existing);
  if (targetStage === 'INTERVIEW_APPROVED' || targetStage === 'INTERVIEW_SCHEDULED') {
    const completedExam = db.prepare(`SELECT id FROM external_exam_assignments WHERE LOWER(candidate_email) = ? AND status = 'COMPLETED' LIMIT 1`)
      .get(String(existing.applicant_email || '').toLowerCase());
    const hasExamDone = Boolean(
      completedExam ||
      ['EXAMINATION_COMPLETED', 'INTERVIEW_APPROVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'TRAINING', 'SELECTED', 'HIRED'].includes(prevStage)
    );
    if (!hasExamDone) {
      return {
        ok: false,
        status: 403,
        error: 'Candidate must write the assigned browser exam and be confirmed as passed before shortlisting for Google Meet / Zoom Interview.'
      };
    }
  }
  const legacyStatus = STAGE_TO_LEGACY_STATUS[targetStage] || existing.status;
  const now = new Date().toISOString();
  const note = String(payload.note || '').trim();
  const adminNotes = payload.adminNotes !== undefined ? String(payload.adminNotes) : existing.admin_notes;
  const rejectionReason = targetStage === 'REJECTED' ? String(payload.rejectionReason || note || 'Did not meet current selection requirements.') : existing.rejection_reason;
  const nextInterviewApproved = targetStage === 'INTERVIEW_APPROVED' || ['INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'TRAINING', 'SELECTED', 'HIRED'].includes(targetStage)
    ? 1
    : targetStage === 'REJECTED'
      ? 0
      : Number(existing.interview_approved || 0);

  db.prepare(`
    UPDATE employee_applications
    SET status = ?, workflow_stage = ?, interview_approved = ?, admin_notes = ?, rejection_reason = ?, updated_at = ?
    WHERE id = ?
  `).run(legacyStatus, targetStage, nextInterviewApproved, adminNotes, rejectionReason, now, appId);

  db.prepare(`
    INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uid('RSH'), appId, prevStage, targetStage, session.email, note || `Stage updated to ${targetStage.replace(/_/g, ' ')}`, now);

  recordAdminActivity(db, {
    adminEmail: session.email,
    action: `STAGE_${targetStage}`,
    targetType: 'APPLICATION',
    targetId: appId,
    previousValue: prevStage,
    newValue: targetStage
  });

  const friendlyStage = targetStage.replace(/_/g, ' ');
  addCoordNotification(db, {
    applicationId: appId,
    recipientEmail: existing.applicant_email,
    title: `Application Update: ${friendlyStage}`,
    message: targetStage === 'REJECTED'
      ? `Application ${appId} status: REJECTED. Reason: ${rejectionReason}`
      : `Your application ${appId} is now at stage: ${friendlyStage}. ${note}`,
    category: 'RECRUITMENT'
  });

  const emailResult = await deliverTrackedEmail({
    db,
    to: existing.applicant_email,
    subject: `[KARVAN] Application ${appId} Status Update: ${friendlyStage}`,
    category: 'RECRUITMENT_STATUS',
    relatedId: appId,
    html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Application Update: ${escapeHtml(friendlyStage)}</h2><p>Hello <strong>${escapeHtml(existing.full_name)}</strong>,</p><p>Your application <strong>${escapeHtml(appId)}</strong> has been updated to <strong>${escapeHtml(friendlyStage)}</strong>.</p>${targetStage === 'REJECTED' ? `<p>Feedback: ${escapeHtml(rejectionReason)}</p>` : note ? `<p>Note: ${escapeHtml(note)}</p>` : ''}<p style="color:#94a3b8;font-size:12px;">Sign in to your KARVAN Candidate Dashboard to view your latest timeline.</p></div>`,
    text: `Hello ${existing.full_name}, your KARVAN application ${appId} is now ${friendlyStage}. ${targetStage === 'REJECTED' ? rejectionReason : note}`,
    env,
    mailTransport
  });

  return {
    ok: true,
    stage: targetStage,
    workflowStage: targetStage,
    emailSent: emailResult.ok,
    emailStatus: emailResult.deliveryStatus,
    emailResult: { status: emailResult.deliveryStatus, ok: emailResult.ok }
  };
}

// ============================================================================
// 2. EXTERNAL EXAMINATION LINK MANAGEMENT (NO INTERNAL TEST ENGINE)
// ============================================================================
export async function adminManageExternalExams(session, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureCoordinationSchema(dbPath);
  const now = new Date().toISOString();
  const action = String(payload.action || 'CREATE').toUpperCase();

  if (action === 'CREATE' || action === 'UPDATE') {
    const title = String(payload.title || '').trim();
    const rawUrl = String(payload.externalUrl || '').trim();
    const externalUrl = rawUrl ? normalizeHttpUrl(rawUrl) : '';
    const rawQuestions = Array.isArray(payload.questions) ? payload.questions : [];
    const normalizedQuestions = rawQuestions
      .map((q, idx) => ({
        id: String(q.id || `Q${idx + 1}`),
        prompt: String(q.prompt || q.question || '').trim(),
        options: Array.isArray(q.options) ? q.options.map((o) => String(o || '').trim()).filter(Boolean) : [],
        correctIndex: Math.max(0, Number(q.correctIndex ?? 0)),
        marks: Math.max(1, Number(q.marks || 1))
      }))
      .filter((q) => q.prompt && q.options.length >= 2);
    const passingPercent = Math.max(1, Math.min(100, Number(payload.passingPercent || 50)));

    if (action === 'CREATE' && (!title || (!externalUrl && normalizedQuestions.length === 0))) {
      return { ok: false, status: 400, error: 'Examination title and either a valid https:// exam URL or at least 1 question are required.' };
    }
    if (rawUrl && !externalUrl) {
      return { ok: false, status: 400, error: 'Please provide a valid http:// or https:// examination link.' };
    }

    const examId = action === 'UPDATE' ? String(payload.examId || payload.id || '') : uid('EXL');
    if (action === 'CREATE') {
      db.prepare(`
        INSERT INTO external_examinations (id, title, instructions, external_url, deadline_at, status, questions_json, passing_percent, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        examId,
        title,
        String(payload.instructions || '').trim(),
        externalUrl,
        String(payload.deadlineAt || '').trim(),
        payload.status === 'CLOSED' ? 'CLOSED' : 'PUBLISHED',
        JSON.stringify(normalizedQuestions),
        passingPercent,
        session.email,
        now,
        now
      );
      recordAdminActivity(db, {
        adminEmail: session.email,
        action: 'EXTERNAL_EXAM_CREATED',
        targetType: 'EXTERNAL_EXAM',
        targetId: examId,
        newValue: { title, externalUrl, questionCount: normalizedQuestions.length }
      });
    } else {
      const existing = db.prepare(`SELECT * FROM external_examinations WHERE id = ?`).get(examId);
      if (!existing) return { ok: false, status: 404, error: 'External examination not found.' };
      db.prepare(`
        UPDATE external_examinations
        SET title = COALESCE(?, title),
            instructions = COALESCE(?, instructions),
            external_url = COALESCE(?, external_url),
            deadline_at = COALESCE(?, deadline_at),
            status = COALESCE(?, status),
            questions_json = COALESCE(?, questions_json),
            passing_percent = COALESCE(?, passing_percent),
            updated_at = ?
        WHERE id = ?
      `).run(
        title || null,
        payload.instructions !== undefined ? String(payload.instructions).trim() : null,
        rawUrl ? externalUrl : null,
        payload.deadlineAt !== undefined ? String(payload.deadlineAt).trim() : null,
        payload.status ? String(payload.status).toUpperCase() : null,
        payload.questions !== undefined ? JSON.stringify(normalizedQuestions) : null,
        payload.passingPercent !== undefined ? passingPercent : null,
        now,
        examId
      );
      recordAdminActivity(db, {
        adminEmail: session.email,
        action: 'EXTERNAL_EXAM_UPDATED',
        targetType: 'EXTERNAL_EXAM',
        targetId: examId,
        previousValue: { title: existing.title, url: existing.external_url, status: existing.status },
        newValue: { title: title || existing.title, url: externalUrl || existing.external_url, status: payload.status || existing.status }
      });
    }

    const appIds = Array.isArray(payload.candidateAppIds) ? payload.candidateAppIds.filter(Boolean) : [];
    const appEmails = appIds.length > 0
      ? appIds.map((aid) => db.prepare(`SELECT applicant_email FROM employee_applications WHERE id = ?`).get(String(aid))?.applicant_email).filter(Boolean)
      : [];
    const allApprovedEmails = payload.assignAllApproved
      ? [
          ...db.prepare(`SELECT applicant_email FROM employee_applications WHERE status != 'REJECTED' AND COALESCE(workflow_stage, '') NOT IN ('APPLICATION_RECEIVED', 'UNDER_REVIEW', 'REJECTED')`).all().map((r) => r.applicant_email),
          ...db.prepare(`SELECT email FROM users WHERE (role = 'EMPLOYEE' OR extra_json LIKE '%"staffWorker":true%') AND status = 'Active'`).all().map((r) => r.email)
        ]
      : [];
    const emails = Array.from(new Set(
      [
        ...(Array.isArray(payload.candidateEmails) ? payload.candidateEmails : String(payload.candidateEmails || '').split(/[\s,;]+/)),
        ...appEmails,
        ...allApprovedEmails
      ]
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => e.includes('@'))
    ));

    if (action === 'CREATE' && emails.length === 0) {
      return {
        ok: false,
        status: 400,
        error: 'Please select at least one employee or shortlisted candidate (or check "Send Directly to ALL Approved Employees & Candidates").'
      };
    }

    const examRow = db.prepare(`SELECT * FROM external_examinations WHERE id = ?`).get(examId);
    for (const email of emails) {
      const activeEmp = db.prepare(`SELECT id FROM users WHERE LOWER(email) = ? AND (role = 'EMPLOYEE' OR extra_json LIKE '%"staffWorker":true%') AND status = 'Active'`).get(email);
      const app = db.prepare(`SELECT id, full_name, workflow_stage, status FROM employee_applications WHERE LOWER(applicant_email) = ? ORDER BY updated_at DESC LIMIT 1`).get(email);
      if (app && !activeEmp) {
        const st = inferWorkflowStageFromApp(app);
        if (['APPLICATION_RECEIVED', 'UNDER_REVIEW', 'REJECTED'].includes(st)) {
          return {
            ok: false,
            status: 403,
            error: `Candidate ${app.full_name} (${app.id}) must be approved and shortlisted (SHORTLISTED) by Administrator before assigning an examination.`
          };
        }
      }
      const userRow = db.prepare(`SELECT name FROM users WHERE LOWER(email) = ?`).get(email);
      const candName = app?.full_name || userRow?.name || email;

      db.prepare(`
        INSERT INTO external_exam_assignments (id, exam_id, application_id, candidate_email, candidate_name, status, result_status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'ASSIGNED', 'PENDING', ?, ?)
        ON CONFLICT(exam_id, candidate_email) DO UPDATE SET updated_at = excluded.updated_at
      `).run(uid('EXA'), examId, app?.id || '', email, candName, now, now);

      if (app && !['INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'SELECTED', 'HIRED', 'REJECTED'].includes(inferWorkflowStageFromApp(app))) {
        db.prepare(`UPDATE employee_applications SET status = 'APPROVED_FOR_TEST', workflow_stage = 'EXAMINATION_ASSIGNED', updated_at = ? WHERE id = ?`)
          .run(now, app.id);
        db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, 'EXAMINATION_ASSIGNED', ?, ?, ?)`)
          .run(uid('RSH'), app.id, inferWorkflowStageFromApp(app), session.email, `Assigned external examination "${examRow.title}"`, now);
      }

      addCoordNotification(db, {
        applicationId: app?.id || '',
        recipientEmail: email,
        title: `Examination Assigned: ${examRow.title}`,
        message: `Open your dashboard to view instructions${examRow.deadline_at ? ` (Deadline: ${examRow.deadline_at} IST)` : ''}.`,
        category: 'EXAMINATION'
      });

      await deliverTrackedEmail({
        db,
        to: email,
        subject: `[KARVAN] Examination Assigned: ${examRow.title}`,
        category: 'EXAM_ASSIGNED',
        relatedId: examId,
        html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Examination Assigned: ${escapeHtml(examRow.title)}</h2><p>Hello <strong>${escapeHtml(candName)}</strong>,</p><p>${escapeHtml(examRow.instructions || 'Please complete your assessment using the link below.')}</p><p><strong>Deadline:</strong> ${escapeHtml(examRow.deadline_at || 'See Dashboard')} IST</p><p><a href="${escapeHtml(examRow.external_url)}" style="color:#38bdf8;">Open Examination Link</a></p></div>`,
        text: `Hello ${candName}, you are assigned the examination "${examRow.title}". Link: ${examRow.external_url} Deadline: ${examRow.deadline_at || 'Check dashboard'}`,
        env,
        mailTransport
      });
    }

    return { ok: true, exam: examRow, assignedCount: emails.length };
  }

  if (action === 'CLOSE') {
    const examId = String(payload.examId || payload.id || '');
    db.prepare(`UPDATE external_examinations SET status = 'CLOSED', updated_at = ? WHERE id = ?`).run(now, examId);
    recordAdminActivity(db, { adminEmail: session.email, action: 'EXTERNAL_EXAM_CLOSED', targetType: 'EXTERNAL_EXAM', targetId: examId, newValue: 'CLOSED' });
    return { ok: true };
  }

  if (action === 'RECORD_RESULT') {
    const assignId = String(payload.assignmentId || '');
    const row = db.prepare(`SELECT * FROM external_exam_assignments WHERE id = ?`).get(assignId);
    if (!row) return { ok: false, status: 404, error: 'Examination assignment not found.' };
    const examMeta = db.prepare(`SELECT passing_percent FROM external_examinations WHERE id = ?`).get(row.exam_id);
    const passPct = Number(examMeta?.passing_percent || 50);

    const hasNumeric = payload.score !== null && payload.score !== undefined && payload.score !== '';
    const scoreNum = hasNumeric ? Number(payload.score) : null;
    const maxNum = hasNumeric ? Math.max(1, Number(payload.maxScore || 100)) : null;
    const pct = hasNumeric ? Number(((scoreNum / maxNum) * 100).toFixed(1)) : null;

    // AI 50% Auto-Decision Rule
    const requestedStatus = String(payload.resultStatus || '').toUpperCase();
    const resultStatus = hasNumeric
      ? (pct >= passPct ? 'PASSED' : 'FAILED')
      : (['PASSED', 'FAILED', 'COMPLETED', 'REVIEW'].includes(requestedStatus) ? requestedStatus : 'COMPLETED');
    const aiDecision = resultStatus === 'PASSED' ? 'SHORTLISTED_FOR_INTERVIEW' : resultStatus === 'FAILED' ? 'AUTO_TERMINATED' : '';
    const numericSummary = hasNumeric ? `${scoreNum}/${maxNum} (${pct}%)` : '';
    const scoreSummary = String(payload.scoreSummary || numericSummary).trim();
    const adminRemarks = String(payload.adminRemarks || (aiDecision === 'SHORTLISTED_FOR_INTERVIEW'
      ? `AI Auto-Decision: Scored ${pct ?? 'passing'}% (>= ${passPct}%) — Shortlisted for Interview.`
      : aiDecision === 'AUTO_TERMINATED'
        ? `AI Auto-Decision: Scored ${pct ?? 0}% (below ${passPct}%) — Auto-terminated.`
        : '')).trim();

    db.prepare(`
      UPDATE external_exam_assignments
      SET status = 'COMPLETED', admin_confirmed_at = ?, result_status = ?, score_summary = ?,
          score_numeric = ?, max_score_numeric = ?, percentage_score = ?, ai_decision = ?,
          admin_remarks = ?, updated_by = ?, updated_at = ?
      WHERE id = ?
    `).run(now, resultStatus, scoreSummary, scoreNum, maxNum, pct, aiDecision, adminRemarks, session.email, now, assignId);

    if (row.application_id) {
      const app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(row.application_id);
      if (app && !['INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'TRAINING', 'SELECTED', 'HIRED'].includes(inferWorkflowStageFromApp(app))) {
        const nextStage = resultStatus === 'PASSED'
          ? 'INTERVIEW_APPROVED'
          : resultStatus === 'FAILED'
            ? 'REJECTED'
            : 'EXAMINATION_COMPLETED';
        const nextLegacy = STAGE_TO_LEGACY_STATUS[nextStage] || 'TEST_COMPLETED';
        const nextIntApp = nextStage === 'INTERVIEW_APPROVED' ? 1 : 0;
        db.prepare(`UPDATE employee_applications SET status = ?, workflow_stage = ?, interview_approved = ?, rejection_reason = CASE WHEN ? = 'REJECTED' THEN ? ELSE rejection_reason END, updated_at = ? WHERE id = ?`)
          .run(nextLegacy, nextStage, nextIntApp, nextStage, adminRemarks, now, row.application_id);
        db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .run(uid('RSH'), row.application_id, inferWorkflowStageFromApp(app), nextStage, session.email, `Exam result ${resultStatus} ${scoreSummary} -> ${nextStage}`, now);
      }
    }
    if (resultStatus === 'FAILED') {
      db.prepare(`UPDATE users SET status = 'Rejected', updated_at = ? WHERE LOWER(email) = ? AND role != 'ADMIN'`).run(now, row.candidate_email.toLowerCase());
    }

    addCoordNotification(db, {
      applicationId: row.application_id,
      recipientEmail: row.candidate_email,
      title: resultStatus === 'PASSED'
        ? `Passed Exam (${scoreSummary}) — Shortlisted for Interview!`
        : `Examination Result: ${resultStatus}`,
      message: `${scoreSummary ? `Score: ${scoreSummary}. ` : ''}${adminRemarks}`,
      category: 'EXAMINATION'
    });

    await deliverTrackedEmail({
      db,
      to: row.candidate_email,
      subject: resultStatus === 'PASSED'
        ? `[KARVAN] Congratulations — Passed Exam (${scoreSummary}) & Shortlisted!`
        : `[KARVAN] Examination Result (${resultStatus})`,
      category: 'EXAM_RESULT',
      relatedId: assignId,
      html: `<p>Your examination status has been evaluated: <strong>${escapeHtml(resultStatus)}</strong>${scoreSummary ? ` (${escapeHtml(scoreSummary)})` : ''}.</p><p>${escapeHtml(adminRemarks)}</p>`,
      text: `Examination Result: ${resultStatus} ${scoreSummary}. ${adminRemarks}`,
      env,
      mailTransport
    });

    recordAdminActivity(db, {
      adminEmail: session.email,
      action: 'EXTERNAL_EXAM_RESULT_RECORDED',
      targetType: 'EXAM_ASSIGNMENT',
      targetId: assignId,
      previousValue: row.result_status,
      newValue: `${resultStatus} ${scoreSummary}`
    });

    return { ok: true, aiDecision, assignment: db.prepare(`SELECT * FROM external_exam_assignments WHERE id = ?`).get(assignId) };
  }

  return { ok: false, status: 400, error: 'Unsupported external examination action.' };
}

export function listAdminExternalExams(dbPath = null) {
  const db = ensureCoordinationSchema(dbPath);
  const allAssignments = [];
  const exams = db.prepare(`SELECT * FROM external_examinations ORDER BY created_at DESC`).all().map((ex) => {
    const asgs = db.prepare(`SELECT * FROM external_exam_assignments WHERE exam_id = ? ORDER BY updated_at DESC`).all(ex.id)
      .map((a) => ({
        ...a,
        exam_title: ex.title,
        applicant_name: a.candidate_name
      }));
    allAssignments.push(...asgs);
    return { ...ex, assignments: asgs };
  });
  return { ok: true, exams, assignments: allAssignments };
}

export function candidateOpenExternalExam(session, assignmentId, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureCoordinationSchema(dbPath);
  const row = db.prepare(`SELECT a.*, e.external_url, e.status as exam_status FROM external_exam_assignments a JOIN external_examinations e ON e.id = a.exam_id WHERE a.id = ?`).get(assignmentId);
  if (!row) return { ok: false, status: 404, error: 'Examination assignment not found.' };
  if (row.candidate_email.toLowerCase() !== String(session.email).toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden.' };
  }
  if (row.exam_status === 'CLOSED') {
    return { ok: false, status: 403, error: 'This examination link has been closed by Administrator.' };
  }
  if (row.application_id) {
    const appRow = db.prepare(`SELECT id, status, workflow_stage, interview_approved FROM employee_applications WHERE id = ?`).get(row.application_id);
    const gate = computeSequentialAccessGate({ appRow });
    if (!gate.applicationApprovedForExam) {
      return { ok: false, status: 403, error: 'Examination access unlocks only after Administrator approves and shortlists your application.' };
    }
  }

  const now = new Date().toISOString();
  // IMPORTANT: Opening external URL NEVER marks COMPLETED! Only records OPENED click timestamp.
  if (row.status === 'ASSIGNED') {
    db.prepare(`UPDATE external_exam_assignments SET status = 'OPENED', opened_at = ?, updated_at = ? WHERE id = ?`).run(now, now, assignmentId);
  } else if (!row.opened_at) {
    db.prepare(`UPDATE external_exam_assignments SET opened_at = ?, updated_at = ? WHERE id = ?`).run(now, now, assignmentId);
  }

  return {
    ok: true,
    externalUrl: row.external_url,
    status: row.status === 'COMPLETED' ? 'COMPLETED' : 'OPENED',
    note: 'External examination opened. Final completion is confirmed by Administrator.'
  };
}

export async function candidateSubmitQuestionPaperExam(session, assignmentId, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureCoordinationSchema(dbPath);
  const row = db.prepare(`
    SELECT a.*, e.title, e.external_url, e.status as exam_status, e.questions_json, e.passing_percent
    FROM external_exam_assignments a
    JOIN external_examinations e ON e.id = a.exam_id
    WHERE a.id = ?
  `).get(assignmentId);

  if (!row) return { ok: false, status: 404, error: 'Examination assignment not found.' };
  if (row.candidate_email.toLowerCase() !== String(session.email).toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden.' };
  }
  if (row.exam_status === 'CLOSED') {
    return { ok: false, status: 403, error: 'This examination has been closed by Administrator.' };
  }
  if (row.status === 'COMPLETED') {
    return { ok: false, status: 409, error: 'You have already submitted this examination.' };
  }

  const questions = safeJsonParse(row.questions_json, []);
  if (!Array.isArray(questions) || questions.length === 0) {
    return { ok: false, status: 400, error: 'This examination uses an external portal link only. Open the link to complete it.' };
  }

  const answers = payload.answers && typeof payload.answers === 'object' ? payload.answers : {};
  let earnedMarks = 0;
  let totalMarks = 0;
  for (const q of questions) {
    const qMarks = Math.max(1, Number(q.marks || 1));
    totalMarks += qMarks;
    const chosen = answers[q.id];
    if (chosen !== undefined && chosen !== null && Number(chosen) === Number(q.correctIndex)) {
      earnedMarks += qMarks;
    }
  }
  const passPct = Math.max(1, Math.min(100, Number(row.passing_percent || 50)));
  const percentage = totalMarks > 0 ? Number(((earnedMarks / totalMarks) * 100).toFixed(1)) : 0;
  const passed = percentage >= passPct;
  const resultStatus = passed ? 'PASSED' : 'FAILED';
  const aiDecision = passed ? 'SHORTLISTED_FOR_INTERVIEW' : 'AUTO_TERMINATED';
  const scoreSummary = `${earnedMarks}/${totalMarks} (${percentage}%)`;
  const remarks = passed
    ? `AI Auto-Decision: Scored ${percentage}% (>= ${passPct}% threshold). Directly shortlisted for Google Meet / Zoom Interview.`
    : `AI Auto-Decision: Scored ${percentage}% (below ${passPct}% threshold). Application auto-terminated.`;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE external_exam_assignments
    SET status = 'COMPLETED',
        opened_at = COALESCE(NULLIF(opened_at, ''), ?),
        admin_confirmed_at = ?,
        result_status = ?,
        score_summary = ?,
        answers_json = ?,
        score_numeric = ?,
        max_score_numeric = ?,
        percentage_score = ?,
        ai_decision = ?,
        admin_remarks = ?,
        updated_by = 'AI_EXAM_ENGINE',
        updated_at = ?
    WHERE id = ?
  `).run(now, now, resultStatus, scoreSummary, JSON.stringify(answers), earnedMarks, totalMarks, percentage, aiDecision, remarks, now, assignmentId);

  const nextStage = passed ? 'INTERVIEW_APPROVED' : 'REJECTED';
  const nextLegacy = STAGE_TO_LEGACY_STATUS[nextStage] || (passed ? 'SHORTLISTED' : 'REJECTED');
  if (row.application_id) {
    const app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(row.application_id);
    if (app && !['INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'TRAINING', 'SELECTED', 'HIRED'].includes(inferWorkflowStageFromApp(app))) {
      db.prepare(`
        UPDATE employee_applications
        SET status = ?, workflow_stage = ?, interview_approved = ?, rejection_reason = CASE WHEN ? = 'REJECTED' THEN ? ELSE rejection_reason END, updated_at = ?
        WHERE id = ?
      `).run(nextLegacy, nextStage, passed ? 1 : 0, nextStage, remarks, now, row.application_id);
      db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, ?, 'AI_EXAM_ENGINE', ?, ?)`)
        .run(uid('RSH'), row.application_id, inferWorkflowStageFromApp(app), nextStage, remarks, now);
    }
  }
  if (!passed) {
    db.prepare(`UPDATE users SET status = 'Rejected', updated_at = ? WHERE LOWER(email) = ? AND role != 'ADMIN'`).run(now, row.candidate_email.toLowerCase());
  }

  addCoordNotification(db, {
    applicationId: row.application_id,
    recipientEmail: row.candidate_email,
    title: passed
      ? `Exam Passed (${scoreSummary}) — Shortlisted for Interview!`
      : `Exam Completed (${scoreSummary}) — Auto-Terminated`,
    message: remarks,
    category: 'EXAMINATION'
  });

  await deliverTrackedEmail({
    db,
    to: row.candidate_email,
    subject: passed
      ? `[KARVAN] Congratulations — Passed ${row.title} (${scoreSummary}) & Shortlisted!`
      : `[KARVAN] Examination Outcome — ${row.title} (${scoreSummary})`,
    category: 'EXAM_AI_DECISION',
    relatedId: assignmentId,
    html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>${escapeHtml(row.title)} — ${escapeHtml(resultStatus)}</h2><p>Score: <strong>${escapeHtml(scoreSummary)}</strong> (Passing Threshold: ${passPct}%)</p><p>${escapeHtml(remarks)}</p></div>`,
    text: `${row.title}: ${resultStatus} (${scoreSummary}). ${remarks}`,
    env,
    mailTransport
  });

  recordAdminActivity(db, {
    adminEmail: 'AI_EXAM_ENGINE',
    action: passed ? 'AI_EXAM_SHORTLISTED' : 'AI_EXAM_AUTO_TERMINATED',
    targetType: 'EXAM_ASSIGNMENT',
    targetId: assignmentId,
    newValue: `${scoreSummary} -> ${nextStage}`
  });

  return {
    ok: true,
    score: earnedMarks,
    maxScore: totalMarks,
    percentage,
    passed,
    resultStatus,
    aiDecision,
    workflowStage: nextStage,
    remarks
  };
}

// ============================================================================
// 3. INTERVIEW SCHEDULING (IST, APPROVAL GATE, CONFLICT CHECK) & 7-CAT EVAL
// ============================================================================
function parseIstDateTimeMs(dateStr, timeStr) {
  const mDate = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const mTime = String(timeStr || '').trim().match(/^(\d{2}):(\d{2})/);
  if (!mDate || !mTime) return null;
  const iso = `${mDate[1]}-${mDate[2]}-${mDate[3]}T${mTime[1]}:${mTime[2]}:00+05:30`;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? { iso, ms } : null;
}

export async function adminCoordinateInterview(session, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureCoordinationSchema(dbPath);
  const now = new Date().toISOString();
  const action = String(payload.action || 'SCHEDULE').toUpperCase();

  if (action === 'PUBLISH_LINK') {
    const schedId = String(payload.scheduleId || '');
    const sched = db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(schedId);
    if (!sched) return { ok: false, status: 404, error: 'Interview schedule not found.' };
    const app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(sched.application_id);
    const meetingUrl = normalizeHttpUrl(payload.meetingUrl || payload.externalMeetingUrl);
    if (!meetingUrl) {
      return { ok: false, status: 400, error: 'Valid https:// live video interview link (Zoom / Meet / Teams) is required.' };
    }
    const platform = String(payload.meetingPlatform || sched.meeting_platform || 'Zoom').trim();
    const instructions = String(payload.instructions || payload.invitationMessage || sched.instructions || '').trim();
    db.prepare(`
      UPDATE interview_schedules
      SET external_meeting_url = ?, meeting_platform = ?, instructions = ?, invitation_message = ?, opened_at = '', status = 'SCHEDULED', updated_at = ?
      WHERE id = ?
    `).run(meetingUrl, platform, instructions, instructions, now, schedId);

    recordAdminActivity(db, {
      adminEmail: session.email,
      action: 'INTERVIEW_LINK_SHARED',
      targetType: 'INTERVIEW',
      targetId: schedId,
      previousValue: sched.external_meeting_url || 'DATE_ONLY',
      newValue: `${platform}: ${meetingUrl}`
    });

    addCoordNotification(db, {
      applicationId: sched.application_id,
      recipientEmail: sched.applicant_email,
      title: `Live Interview Link Ready (${sched.scheduled_date} ${sched.scheduled_time} IST)`,
      message: `Click Join Live Interview in your portal. Link (${platform}): ${meetingUrl}`,
      category: 'INTERVIEW'
    });

    const mailRes = await deliverTrackedEmail({
      db,
      to: sched.applicant_email,
      subject: `[KARVAN] Your Live Interview Link is Ready (${sched.scheduled_date} ${sched.scheduled_time} IST)`,
      category: 'INTERVIEW_LINK_SHARED',
      relatedId: schedId,
      html: `<p>Hello <strong>${escapeHtml(app?.full_name || sched.applicant_email)}</strong>,</p><p>Your live interview link for <strong>${escapeHtml(sched.scheduled_date)} at ${escapeHtml(sched.scheduled_time)} IST</strong> is ready.</p><p><strong>Join URL:</strong> <a href="${escapeHtml(meetingUrl)}">${escapeHtml(meetingUrl)}</a></p>`,
      text: `Your live interview link for ${sched.scheduled_date} ${sched.scheduled_time} IST is ready: ${meetingUrl}`,
      env,
      mailTransport
    });

    return { ok: true, schedule: db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(schedId), emailStatus: mailRes.deliveryStatus, emailResult: { status: mailRes.deliveryStatus } };
  }

  if (action === 'SCHEDULE' || action === 'RESCHEDULE') {
    const applicationId = String(payload.applicationId || '');
    let existingSchedule = payload.scheduleId
      ? db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(String(payload.scheduleId))
      : null;
    const appId = existingSchedule?.application_id || applicationId;
    const app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(appId);
    if (!app) return { ok: false, status: 404, error: 'Candidate application not found.' };

    const stage = inferWorkflowStageFromApp(app);
    const completedExam = db.prepare(`SELECT id FROM external_exam_assignments WHERE LOWER(candidate_email) = ? AND status = 'COMPLETED' LIMIT 1`)
      .get(String(app.applicant_email || '').toLowerCase());
    const hasCompletedExam = Boolean(
      completedExam ||
      ['EXAMINATION_COMPLETED', 'INTERVIEW_APPROVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'TRAINING', 'SELECTED', 'HIRED'].includes(stage)
    );
    const isApproved = Boolean(
      app.interview_approved ||
      ['INTERVIEW_APPROVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'TRAINING', 'SELECTED', 'HIRED'].includes(stage)
    );
    if (!isApproved || !hasCompletedExam) {
      return { ok: false, status: 403, error: 'Candidate must pass the browser examination and be approved for interview before scheduling.' };
    }

    const rawUrl = String(payload.meetingUrl || payload.externalMeetingUrl || existingSchedule?.external_meeting_url || '').trim();
    const meetingUrl = rawUrl ? normalizeHttpUrl(rawUrl) : '';
    if (rawUrl && !meetingUrl) {
      return { ok: false, status: 400, error: 'Please provide a valid http:// or https:// meeting link (or leave blank to share date first).' };
    }
    const parsedIst = parseIstDateTimeMs(payload.scheduledDate, payload.scheduledTime);
    if (!parsedIst) {
      return { ok: false, status: 400, error: 'Valid interview date (YYYY-MM-DD) and time (HH:MM IST) required.' };
    }
    const durationMin = Math.max(10, Math.min(180, Number(payload.durationMinutes || 30)));
    const newStart = parsedIst.ms;
    const newEnd = newStart + durationMin * 60_000;

    // Conflict prevention across active schedules in IST
    const activeOthers = db.prepare(`
      SELECT id, applicant_email, scheduled_at_iso, duration_minutes
      FROM interview_schedules
      WHERE status IN ('SCHEDULED', 'RESCHEDULED') AND id != ?
    `).all(existingSchedule?.id || '');
    for (const other of activeOthers) {
      const oStart = new Date(other.scheduled_at_iso).getTime();
      if (!Number.isFinite(oStart)) continue;
      const oEnd = oStart + (Number(other.duration_minutes || 30) * 60_000);
      if (newStart < oEnd && newEnd > oStart) {
        return {
          ok: false,
          status: 409,
          error: `Scheduling conflict in IST: overlaps with ${other.applicant_email} (${other.scheduled_at_iso}). Choose another time.`
        };
      }
    }

    const platform = String(payload.meetingPlatform || 'Zoom').trim();
    const instructions = String(payload.instructions || payload.invitationMessage || 'Join 5 minutes early from a quiet environment with working audio/camera.').trim();
    let schedId = existingSchedule?.id;

    if (action === 'SCHEDULE' && !existingSchedule) {
      schedId = uid('INT');
      db.prepare(`
        INSERT INTO interview_schedules (
          id, application_id, applicant_email, admin_email, scheduled_date, scheduled_time,
          scheduled_at_iso, timezone, status, invitation_message, duration_minutes, meeting_platform,
          external_meeting_url, instructions, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Asia/Kolkata', 'SCHEDULED', ?, ?, ?, ?, ?, ?, ?)
      `).run(schedId, app.id, app.applicant_email, session.email, payload.scheduledDate, payload.scheduledTime, parsedIst.iso, instructions, durationMin, platform, meetingUrl, instructions, now, now);
    } else {
      db.prepare(`
        UPDATE interview_schedules
        SET scheduled_date = ?, scheduled_time = ?, scheduled_at_iso = ?, timezone = 'Asia/Kolkata',
            status = ?, invitation_message = ?, duration_minutes = ?, meeting_platform = ?,
            external_meeting_url = ?, instructions = ?, opened_at = '', updated_at = ?
        WHERE id = ?
      `).run(payload.scheduledDate, payload.scheduledTime, parsedIst.iso, action === 'RESCHEDULE' ? 'RESCHEDULED' : 'SCHEDULED', instructions, durationMin, platform, meetingUrl, instructions, now, schedId);
    }

    db.prepare(`UPDATE employee_applications SET status = 'INTERVIEW_SCHEDULED', workflow_stage = 'INTERVIEW_SCHEDULED', interview_approved = 1, updated_at = ? WHERE id = ?`)
      .run(now, app.id);
    db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, 'INTERVIEW_SCHEDULED', ?, ?, ?)`)
      .run(uid('RSH'), app.id, stage, session.email, `${action === 'RESCHEDULE' ? 'Rescheduled' : 'Scheduled'} ${platform} interview for ${payload.scheduledDate} ${payload.scheduledTime} IST`, now);

    recordAdminActivity(db, {
      adminEmail: session.email,
      action: action === 'RESCHEDULE' ? 'INTERVIEW_RESCHEDULED' : 'INTERVIEW_SCHEDULED',
      targetType: 'INTERVIEW',
      targetId: schedId,
      previousValue: existingSchedule?.scheduled_at_iso || '',
      newValue: `${payload.scheduledDate} ${payload.scheduledTime} IST (${meetingUrl})`
    });

    const label = action === 'RESCHEDULE' ? 'Rescheduled' : 'Scheduled';
    const linkNote = meetingUrl
      ? `${platform} Link: ${meetingUrl}. Instructions: ${instructions}`
      : `Interview date & time reserved (${platform}). Live meeting link will be shared on your interview date. Instructions: ${instructions}`;
    addCoordNotification(db, {
      applicationId: app.id,
      recipientEmail: app.applicant_email,
      title: `Interview Date ${label} (${payload.scheduledDate} ${payload.scheduledTime} IST)`,
      message: linkNote,
      category: 'INTERVIEW'
    });

    const mailRes = await deliverTrackedEmail({
      db,
      to: app.applicant_email,
      subject: `[KARVAN] Video Interview ${label}: ${payload.scheduledDate} at ${payload.scheduledTime} IST`,
      category: `INTERVIEW_${action}`,
      relatedId: schedId,
      html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Video Interview ${escapeHtml(label)}</h2><p>Hello <strong>${escapeHtml(app.full_name)}</strong>,</p><p><strong>Date & Time:</strong> ${escapeHtml(payload.scheduledDate)} ${escapeHtml(payload.scheduledTime)} IST (${durationMin} min)</p><p><strong>Platform:</strong> ${escapeHtml(platform)}</p><p><strong>Meeting Link:</strong> ${meetingUrl ? `<a href="${escapeHtml(meetingUrl)}" style="color:#38bdf8;">${escapeHtml(meetingUrl)}</a>` : 'Will be shared by Administrator on interview date.'}</p><p><strong>Instructions:</strong> ${escapeHtml(instructions)}</p></div>`,
      text: `Video Interview ${label} for ${payload.scheduledDate} ${payload.scheduledTime} IST (${platform}): ${meetingUrl || 'Meeting link will be shared on interview date.'}. Instructions: ${instructions}`,
      env,
      mailTransport
    });

    return { ok: true, schedule: db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(schedId), emailStatus: mailRes.deliveryStatus, emailResult: { status: mailRes.deliveryStatus } };
  }

  const schedId = String(payload.scheduleId || '');
  const sched = db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(schedId);
  if (!sched) return { ok: false, status: 404, error: 'Interview schedule not found.' };
  const app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(sched.application_id);

  if (action === 'CANCEL') {
    const reason = String(payload.reason || 'Cancelled by Administrator.').trim();
    db.prepare(`UPDATE interview_schedules SET status = 'CANCELLED', updated_at = ? WHERE id = ?`).run(now, schedId);
    recordAdminActivity(db, { adminEmail: session.email, action: 'INTERVIEW_CANCELLED', targetType: 'INTERVIEW', targetId: schedId, previousValue: sched.status, newValue: reason });
    addCoordNotification(db, { applicationId: sched.application_id, recipientEmail: sched.applicant_email, title: 'Interview Cancelled', message: reason, category: 'INTERVIEW' });
    await deliverTrackedEmail({
      db,
      to: sched.applicant_email,
      subject: `[KARVAN] Interview Cancelled (${sched.scheduled_date} ${sched.scheduled_time} IST)`,
      category: 'INTERVIEW_CANCELLED',
      relatedId: schedId,
      html: `<p>Your scheduled interview on <strong>${escapeHtml(sched.scheduled_date)} ${escapeHtml(sched.scheduled_time)} IST</strong> was cancelled.</p><p>Reason: ${escapeHtml(reason)}</p>`,
      text: `Your interview on ${sched.scheduled_date} ${sched.scheduled_time} IST was cancelled. ${reason}`,
      env,
      mailTransport
    });
    return { ok: true, schedule: db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(schedId) };
  }

  if (action === 'COMPLETE' || action === 'NO_SHOW') {
    const nextSchedStatus = action === 'NO_SHOW' ? 'NO_SHOW' : 'COMPLETED';
    db.prepare(`UPDATE interview_schedules SET status = ?, no_show_marked = ?, updated_at = ? WHERE id = ?`)
      .run(nextSchedStatus, action === 'NO_SHOW' ? 1 : 0, now, schedId);
    if (action === 'COMPLETE' && app) {
      db.prepare(`UPDATE employee_applications SET status = 'INTERVIEW_COMPLETED', workflow_stage = 'INTERVIEW_COMPLETED', updated_at = ? WHERE id = ?`).run(now, app.id);
      db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, 'INTERVIEW_COMPLETED', ?, 'Live interview marked completed', ?)`)
        .run(uid('RSH'), app.id, inferWorkflowStageFromApp(app), session.email, now);
    }
    recordAdminActivity(db, { adminEmail: session.email, action: `INTERVIEW_${nextSchedStatus}`, targetType: 'INTERVIEW', targetId: schedId, previousValue: sched.status, newValue: nextSchedStatus });
    return { ok: true, schedule: db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(schedId) };
  }

  if (action === 'SEND_REMINDER') {
    db.prepare(`UPDATE interview_schedules SET reminder_sent_at = ?, updated_at = ? WHERE id = ?`).run(now, now, schedId);
    addCoordNotification(db, {
      applicationId: sched.application_id,
      recipientEmail: sched.applicant_email,
      title: `Reminder: Interview on ${sched.scheduled_date} at ${sched.scheduled_time} IST`,
      message: `Join using: ${sched.external_meeting_url}`,
      category: 'INTERVIEW'
    });
    const mailRes = await deliverTrackedEmail({
      db,
      to: sched.applicant_email,
      subject: `[KARVAN Reminder] Upcoming Interview: ${sched.scheduled_date} ${sched.scheduled_time} IST`,
      category: 'INTERVIEW_REMINDER',
      relatedId: schedId,
      html: `<p>Reminder for your upcoming interview on <strong>${escapeHtml(sched.scheduled_date)} at ${escapeHtml(sched.scheduled_time)} IST</strong>.</p><p>Meeting Link: <a href="${escapeHtml(sched.external_meeting_url)}">${escapeHtml(sched.external_meeting_url)}</a></p>`,
      text: `Reminder: Your KARVAN interview is on ${sched.scheduled_date} at ${sched.scheduled_time} IST. Link: ${sched.external_meeting_url}`,
      env,
      mailTransport
    });
    return { ok: true, emailSent: mailRes.ok, emailStatus: mailRes.deliveryStatus };
  }

  return { ok: false, status: 400, error: 'Unsupported interview action.' };
}

export function candidateOpenLiveInterview(session, scheduleId, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureCoordinationSchema(dbPath);
  const sched = db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(String(scheduleId || ''));
  if (!sched) return { ok: false, status: 404, error: 'Interview schedule not found.' };
  if (sched.applicant_email.toLowerCase() !== String(session.email).toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden.' };
  }
  if (sched.status === 'CANCELLED') {
    return { ok: false, status: 403, error: 'This interview has been cancelled by Administrator.' };
  }
  if (String(sched.opened_at || '').trim()) {
    return { ok: false, status: 403, error: 'Your one-time interview link has already been used. Contact Administrator to reschedule if needed.' };
  }

  const appRow = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(sched.application_id);
  const gate = computeSequentialAccessGate({ appRow });
  if (!gate.interviewAccessUnlocked) {
    return { ok: false, status: 403, error: 'Live interview unlocks only after Administrator approves your profile.' };
  }

  const url = normalizeHttpUrl(sched.external_meeting_url);
  if (!url) {
    return { ok: false, status: 400, error: 'Live interview link has not been shared yet for this interview date. Wait for Administrator to publish the link.' };
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE interview_schedules SET opened_at = ?, status = 'COMPLETED', updated_at = ? WHERE id = ?`)
    .run(now, now, sched.id);

  if (appRow && !['TRAINING', 'SELECTED', 'HIRED', 'REJECTED'].includes(inferWorkflowStageFromApp(appRow))) {
    db.prepare(`UPDATE employee_applications SET status = 'INTERVIEW_COMPLETED', workflow_stage = 'INTERVIEW_COMPLETED', updated_at = ? WHERE id = ?`)
      .run(now, appRow.id);
    db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, 'INTERVIEW_COMPLETED', ?, 'Candidate used one-time live interview link', ?)`)
      .run(uid('RSH'), appRow.id, inferWorkflowStageFromApp(appRow), session.email, now);
  }

  return {
    ok: true,
    externalUrl: url,
    oneTimeUsed: true,
    status: 'COMPLETED',
    workflowStage: 'INTERVIEW_COMPLETED',
    note: 'One-time live interview link opened — marked as interview attended, awaiting Administrator decision (Direct Employ, Training, or Reject).'
  };
}

export async function adminSavePrivateEvaluation(session, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only authorized Administrator can record private evaluations.' };
  }
  const db = ensureCoordinationSchema(dbPath);
  const schedId = String(payload.scheduleId || '');
  const sched = db.prepare(`SELECT * FROM interview_schedules WHERE id = ?`).get(schedId);
  if (!sched) return { ok: false, status: 404, error: 'Interview schedule not found.' };

  const clamp = (v) => Math.max(1, Math.min(10, Math.round(Number(v) || 5)));
  const tech = clamp(payload.technicalKnowledge);
  const prog = clamp(payload.programmingKnowledge);
  const comm = clamp(payload.communication);
  const logic = clamp(payload.logicalReasoning);
  const prob = clamp(payload.problemSolving);
  const prac = clamp(payload.practicalSkills);
  const att = clamp(payload.professionalAttitude);
  const overall = Number(((tech + prog + comm + logic + prob + prac + att) / 7).toFixed(2));

  const validRecs = new Set([
    'Strongly Recommended',
    'Recommended',
    'Further Evaluation Required',
    'Not Recommended'
  ]);
  const recommendation = validRecs.has(String(payload.recommendation || '').trim())
    ? String(payload.recommendation).trim()
    : 'Recommended';

  const now = new Date().toISOString();
  const id = uid('EVL');
  db.prepare(`
    INSERT INTO interview_evaluations (
      id, schedule_id, application_id, evaluated_by,
      communication_score, technical_score, problem_solving_score,
      practical_experience_score, project_knowledge_score, professional_behavior_score,
      learning_ability_score, teamwork_score,
      programming_knowledge_score, logical_reasoning_score, practical_skills_score, professional_attitude_score,
      overall_score, strengths, weaknesses, interview_notes, recommendation, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, schedId, sched.application_id, session.email,
    comm, tech, prob, prac, prog, att, logic, att,
    prog, logic, prac, att,
    overall,
    String(payload.strengths || '').trim(),
    String(payload.weaknesses || '').trim(),
    String(payload.interviewNotes || '').trim(),
    recommendation,
    now
  );

  db.prepare(`UPDATE interview_schedules SET status = 'COMPLETED', updated_at = ? WHERE id = ?`).run(now, schedId);
  const nextStage = recommendation === 'Not Recommended'
    ? 'REJECTED'
    : (payload.selectCandidate || recommendation === 'Strongly Recommended')
      ? 'SELECTED'
      : 'INTERVIEW_COMPLETED';
  const legacyStatus = STAGE_TO_LEGACY_STATUS[nextStage] || 'INTERVIEW_COMPLETED';

  db.prepare(`UPDATE employee_applications SET status = ?, workflow_stage = ?, updated_at = ? WHERE id = ?`)
    .run(legacyStatus, nextStage, now, sched.application_id);
  db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, 'INTERVIEW_SCHEDULED', ?, ?, ?, ?)`)
    .run(uid('RSH'), sched.application_id, nextStage, session.email, `7-Category Evaluation (${overall}/10): ${recommendation}`, now);

  recordAdminActivity(db, {
    adminEmail: session.email,
    action: 'INTERVIEW_EVALUATED',
    targetType: 'INTERVIEW',
    targetId: schedId,
    newValue: { overall, recommendation, nextStage }
  });

  if (nextStage === 'SELECTED' || nextStage === 'REJECTED') {
    await deliverTrackedEmail({
      db,
      to: sched.applicant_email,
      subject: nextStage === 'SELECTED' ? '[KARVAN] Congratulations — You Are Selected!' : '[KARVAN] Interview Outcome Update',
      category: 'INTERVIEW_DECISION',
      relatedId: sched.application_id,
      html: nextStage === 'SELECTED'
        ? `<p>Congratulations! Following your interview, you have been <strong>SELECTED</strong> to join KAVRON. Employee activation & onboarding details will follow shortly.</p>`
        : `<p>Thank you for interviewing with KAVRON. At this stage your application was not selected.</p>`,
      text: nextStage === 'SELECTED'
        ? 'Congratulations! You have been SELECTED following your KAVRON interview.'
        : 'Thank you for interviewing with KAVRON. Your application was not selected at this time.',
      env,
      mailTransport
    });
  }

  return { ok: true, evaluation: db.prepare(`SELECT * FROM interview_evaluations WHERE id = ?`).get(id), nextStage };
}

// ============================================================================
// 4. SINGLE-ACCOUNT CANDIDATE -> EMPLOYEE ACTIVATION & DIRECTORY
// ============================================================================
export async function adminActivateEmployeeFromCandidate(session, appId, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureCoordinationSchema(dbPath);
  const app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(appId);
  if (!app) return { ok: false, status: 404, error: 'Application not found.' };

  const cleanEmail = String(app.applicant_email || '').trim().toLowerCase();
  const userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(cleanEmail);
  if (!userRow) {
    return { ok: false, status: 404, error: 'No verified user account found for candidate email.' };
  }

  const empId = String(payload.employeeId || userRow.worker_id || `EMP-${crypto.randomInt(1000, 9999)}`).trim().toUpperCase();
  const dupId = db.prepare(`SELECT id, email FROM users WHERE UPPER(worker_id) = ? AND LOWER(email) != ?`).get(empId, cleanEmail);
  if (dupId) {
    return { ok: false, status: 409, error: `Employee ID ${empId} is already assigned to ${dupId.email}.` };
  }

  const department = String(payload.department || app.preferred_department || 'Engineering').trim();
  const designation = String(payload.designation || app.preferred_job_role || 'Software Engineer').trim();
  const joiningDate = String(payload.joiningDate || new Date().toISOString().slice(0, 10)).trim();
  const now = new Date().toISOString();

  const extra = safeJsonParse(userRow.extra_json, {});
  extra.designation = designation;
  extra.joiningDate = joiningDate;
  extra.sourceApplicationId = app.id;
  extra.trainingOnly = false;

  const appSkillsRow = db.prepare(`SELECT * FROM employee_skills WHERE application_id = ?`).get(app.id) || {};
  const skills = Array.from(new Set(
    [appSkillsRow.programming_languages, appSkillsRow.frontend_skills, appSkillsRow.backend_skills, appSkillsRow.database_skills, appSkillsRow.ai_ml_skills, ...(Array.isArray(extra.skills) ? extra.skills : [])]
      .filter(Boolean)
      .join(',')
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
  ));
  extra.skills = skills;

  db.exec('BEGIN');
  try {
    // Convert EXISTING user account in place — ZERO duplicate authentication accounts!
    db.prepare(`
      UPDATE users
      SET role = 'EMPLOYEE', status = 'Active', worker_id = ?, department = ?, extra_json = ?, updated_at = ?
      WHERE id = ?
    `).run(empId, department, JSON.stringify(extra), now, userRow.id);

    db.prepare(`UPDATE sessions SET role = 'EMPLOYEE' WHERE LOWER(email) = ?`).run(cleanEmail);

    db.prepare(`
      INSERT INTO employees (id, user_id, name, email, phone, skills_json, experience_years, qualifications, availability_status, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, '', 'AVAILABLE', 'Active', ?, ?)
      ON CONFLICT(email) DO UPDATE SET id=excluded.id, status='Active', skills_json=excluded.skills_json, updated_at=excluded.updated_at
    `).run(empId, userRow.id, app.full_name, cleanEmail, app.mobile_number || userRow.phone || '', JSON.stringify(skills), now, now);

    db.prepare(`
      INSERT INTO employee_profiles (id, application_id, user_id, email, full_name, department, job_title, reporting_manager, hired_by, hired_at, status, designation, joining_date, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Karthik C.', ?, ?, 'ACTIVE', ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET department=excluded.department, job_title=excluded.job_title, designation=excluded.designation, joining_date=excluded.joining_date, status='ACTIVE', updated_at=excluded.updated_at
    `).run(empId, app.id, userRow.id, cleanEmail, app.full_name, department, designation, session.email, now, designation, joiningDate, now);

    db.prepare(`UPDATE employee_applications SET status = 'HIRED', workflow_stage = 'HIRED', updated_at = ? WHERE id = ?`).run(now, app.id);
    db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, 'HIRED', ?, ?, ?)`)
      .run(uid('RSH'), app.id, inferWorkflowStageFromApp(app), session.email, `Activated official employee account ${empId} (${designation}, ${department})`, now);

    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }

  recordAdminActivity(db, {
    adminEmail: session.email,
    action: 'EMPLOYEE_ACTIVATED',
    targetType: 'EMPLOYEE',
    targetId: empId,
    previousValue: inferWorkflowStageFromApp(app),
    newValue: { empId, department, designation, joiningDate }
  });

  addCoordNotification(db, {
    applicationId: app.id,
    recipientEmail: cleanEmail,
    title: `Employee Account Activated — ${empId}`,
    message: `Welcome! You are active as ${designation} in ${department} (Joining: ${joiningDate}). Log in to open your Employee Dashboard.`,
    category: 'ONBOARDING'
  });

  const emailRes = await deliverTrackedEmail({
    db,
    to: cleanEmail,
    subject: `[KARVAN] Employee Account Activated — Official ID ${empId}`,
    category: 'EMPLOYEE_ACTIVATION',
    relatedId: empId,
    html: `<div style="font-family:Arial,sans-serif;padding:22px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Welcome to KARVAN, ${escapeHtml(app.full_name)}!</h2><p>Your candidate account has been officially converted and activated as a KARVAN Employee.</p><p><strong>Employee ID:</strong> ${escapeHtml(empId)}<br/><strong>Department:</strong> ${escapeHtml(department)}<br/><strong>Designation:</strong> ${escapeHtml(designation)}<br/><strong>Joining Date:</strong> ${escapeHtml(joiningDate)}</p><p>Sign in with your existing verified email or password to access your Employee Dashboard.</p></div>`,
    text: `Welcome to KARVAN ${app.full_name}! Employee ID: ${empId}, Department: ${department}, Designation: ${designation}, Joining Date: ${joiningDate}.`,
    env,
    mailTransport
  });

  return { ok: true, employeeId: empId, userId: userRow.id, emailSent: emailRes.ok, emailStatus: emailRes.deliveryStatus };
}

/**
 * Founder 3-Way Post-Interview Decision:
 * - DIRECT_EMPLOY / PROMOTE_TO_WORK -> Immediate Work & Daily Project Updates access (HIRED)
 * - PUSH_TO_TRAINING -> Candidate knows basics; unlocks ONLY Zoom Training & Study Materials (TRAINING)
 * - REJECT -> Rejects & locks access (REJECTED)
 */
export async function adminPostInterviewDecision(session, appId, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const decision = String(payload.decision || '').trim().toUpperCase();
  if (!['DIRECT_EMPLOY', 'PROMOTE_TO_WORK', 'PUSH_TO_TRAINING', 'REJECT'].includes(decision)) {
    return { ok: false, status: 400, error: 'Decision must be DIRECT_EMPLOY, PUSH_TO_TRAINING, PROMOTE_TO_WORK, or REJECT.' };
  }

  if (decision === 'DIRECT_EMPLOY' || decision === 'PROMOTE_TO_WORK') {
    const res = await adminActivateEmployeeFromCandidate(session, appId, payload, dbPath, env, mailTransport);
    return res.ok ? { ...res, decision, workflowStage: 'HIRED', trainingUnlocked: true, workUnlocked: true } : res;
  }

  if (decision === 'REJECT') {
    return adminTransitionCandidateStage(
      session,
      appId,
      {
        stage: 'REJECTED',
        rejectionReason: payload.rejectionReason || payload.note || 'Not selected after interview.',
        note: payload.note || 'Rejected after interview'
      },
      dbPath,
      env,
      mailTransport
    );
  }

  // PUSH_TO_TRAINING
  const db = ensureCoordinationSchema(dbPath);
  const app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(appId);
  if (!app) return { ok: false, status: 404, error: 'Application not found.' };
  const cleanEmail = String(app.applicant_email || '').trim().toLowerCase();
  const userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(cleanEmail);
  if (!userRow) return { ok: false, status: 404, error: 'No verified user account found for candidate email.' };

  const empId = String(payload.employeeId || userRow.worker_id || `TRN-${crypto.randomInt(1000, 9999)}`).trim().toUpperCase();
  const department = String(payload.department || app.preferred_department || 'Engineering').trim();
  const designation = String(payload.designation || app.preferred_job_role || 'Trainee Engineer').trim();
  const now = new Date().toISOString();
  const prevStage = inferWorkflowStageFromApp(app);

  const extra = safeJsonParse(userRow.extra_json, {});
  extra.designation = designation;
  extra.sourceApplicationId = app.id;
  extra.trainingOnly = true;

  let trainingEnrollment = null;
  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE users SET role = 'EMPLOYEE', status = 'Active', worker_id = ?, department = ?, extra_json = ?, updated_at = ? WHERE id = ?`)
      .run(empId, department, JSON.stringify(extra), now, userRow.id);
    db.prepare(`UPDATE sessions SET role = 'EMPLOYEE' WHERE LOWER(email) = ?`).run(cleanEmail);
    db.prepare(`UPDATE employee_applications SET status = 'SELECTED', workflow_stage = 'TRAINING', updated_at = ? WHERE id = ?`).run(now, app.id);
    db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, 'TRAINING', ?, ?, ?)`)
      .run(uid('RSH'), app.id, prevStage, session.email, payload.note || `Assigned to Training Employee Portal (${empId})`, now);

    // Enroll cleanly with Founding First 20 Free (₹0) -> ₹3,000/month after 20 rule
    const existingEnroll = db.prepare(`SELECT * FROM training_enrollments WHERE LOWER(employee_email) = ?`).get(cleanEmail);
    if (existingEnroll) {
      trainingEnrollment = existingEnroll;
    } else {
      const settings = db.prepare(`SELECT * FROM training_settings WHERE id = 'GLOBAL'`).get();
      const freeLimit = Number(settings?.free_slots_limit || 20);
      const postFee = Number(settings?.post_limit_fee_inr ?? 3000);
      const nextSeat = Number(db.prepare(`SELECT COALESCE(MAX(seat_number), 0) as m FROM training_enrollments`).get()?.m || 0) + 1;
      const isFree = nextSeat <= freeLimit;
      const feeTier = isFree ? 'FREE_FIRST_20' : (postFee > 0 ? 'PAID_BATCH' : 'FREE_NO_FEE_SET');
      const feeInr = isFree ? 0 : postFee;
      const feeStatus = isFree ? 'FREE_WAIVED' : (feeInr > 0 ? 'MONTHLY_3000_DUE' : 'FREE_WAIVED');
      const enrollId = uid('TRN');
      db.prepare(`
        INSERT INTO training_enrollments (
          id, user_id, employee_email, employee_name, employee_id, seat_number, assigned_track,
          fee_tier, fee_amount_inr, fee_status, enrolled_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'FULLSTACK_FOUNDER_TRAINING', ?, ?, ?, ?, ?, ?)
      `).run(enrollId, userRow.id, cleanEmail, app.full_name, empId, nextSeat, feeTier, feeInr, feeStatus, session.email, now, now);
      trainingEnrollment = db.prepare(`SELECT * FROM training_enrollments WHERE id = ?`).get(enrollId);
    }
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }

  recordAdminActivity(db, {
    adminEmail: session.email,
    action: 'PUSHED_TO_TRAINING',
    targetType: 'APPLICATION',
    targetId: app.id,
    previousValue: prevStage,
    newValue: { empId, department, designation }
  });

  addCoordNotification(db, {
    applicationId: app.id,
    recipientEmail: cleanEmail,
    title: `Training Track Unlocked — ${empId}`,
    message: `Founder approved you for KAVRON Training (${department}). Attend live Zoom classes and study materials in your portal. Work access unlocks once you graduate training.`,
    category: 'TRAINING'
  });

  const emailRes = await deliverTrackedEmail({
    db,
    to: cleanEmail,
    subject: `[KARVAN] Welcome to Training Track (${empId})`,
    category: 'TRAINING_TRACK_UNLOCKED',
    relatedId: app.id,
    html: `<div style="font-family:Arial,sans-serif;padding:22px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Training Access Unlocked, ${escapeHtml(app.full_name)}!</h2><p>Following your interview, KAVRON has enrolled you in our <strong>Live Training Academy</strong> (${escapeHtml(empId)} • ${escapeHtml(department)}).</p><p>Sign in to view your upcoming Zoom class links and shared study materials.</p></div>`,
    text: `Welcome to KARVAN Training Track (${empId}, ${department}). Sign in to attend live Zoom classes and view study materials.`,
    env,
    mailTransport
  });

  return {
    ok: true,
    decision,
    employeeId: empId,
    workflowStage: 'TRAINING',
    trainingUnlocked: true,
    workUnlocked: false,
    trainingEnrollment,
    trainingPolicy: getTrainingPolicySummary(dbPath),
    emailSent: emailRes.ok,
    emailStatus: emailRes.deliveryStatus
  };
}

export function adminManageDirectory(session, query = {}, actionPayload = null, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only authorized Administrator can inspect or update the Employee Directory.' };
  }
  const db = ensureCoordinationSchema(dbPath);
  const now = new Date().toISOString();

  const dirEmail = actionPayload?.targetEmail || actionPayload?.email;
  if (actionPayload && dirEmail) {
    const email = String(dirEmail).trim().toLowerCase();
    const userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(email);
    if (!userRow) return { ok: false, status: 404, error: 'Employee record not found.' };

    const extra = safeJsonParse(userRow.extra_json, {});
    const prev = { status: userRow.status, department: userRow.department, designation: extra.designation || '' };

    const nextDept = actionPayload.department !== undefined ? String(actionPayload.department).trim() : userRow.department;
    const nextDesig = actionPayload.designation !== undefined ? String(actionPayload.designation).trim() : (extra.designation || '');
    const dirAct = String(actionPayload.action || '').toUpperCase();
    const nextStatus = actionPayload.active !== undefined
      ? (actionPayload.active ? 'Active' : 'Inactive')
      : dirAct === 'DEACTIVATE'
        ? 'Inactive'
        : dirAct === 'ACTIVATE'
          ? 'Active'
          : userRow.status;

    extra.designation = nextDesig;
    db.prepare(`UPDATE users SET department = ?, status = ?, role = CASE WHEN ? = 'Active' THEN 'EMPLOYEE' ELSE role END, extra_json = ?, updated_at = ? WHERE id = ?`)
      .run(nextDept, nextStatus, nextStatus, JSON.stringify(extra), now, userRow.id);
    db.prepare(`UPDATE employees SET status = ?, updated_at = ? WHERE LOWER(email) = ?`).run(nextStatus, now, email);
    db.prepare(`UPDATE employee_profiles SET department = ?, designation = ?, job_title = ?, status = ?, updated_at = ? WHERE LOWER(email) = ?`)
      .run(nextDept, nextDesig, nextDesig, nextStatus === 'Active' ? 'ACTIVE' : 'INACTIVE', now, email);
    if (nextStatus !== 'Active') {
      db.prepare(`DELETE FROM sessions WHERE LOWER(email) = ?`).run(email);
    }

    recordAdminActivity(db, {
      adminEmail: session.email,
      action: 'DIRECTORY_UPDATED',
      targetType: 'EMPLOYEE',
      targetId: email,
      previousValue: prev,
      newValue: { status: nextStatus, department: nextDept, designation: nextDesig }
    });
  }

  const users = db.prepare(`SELECT * FROM users WHERE role = 'EMPLOYEE' OR worker_id IS NOT NULL ORDER BY created_at DESC`).all();
  const profiles = db.prepare(`SELECT * FROM employee_profiles`).all();
  const empRows = db.prepare(`SELECT * FROM employees`).all();
  const profByEmail = new Map(profiles.map((p) => [String(p.email).toLowerCase(), p]));
  const empByEmail = new Map(empRows.map((e) => [String(e.email).toLowerCase(), e]));

  const search = String(query.q || '').trim().toLowerCase();
  const deptFilter = String(query.department || 'ALL').trim();

  const employees = users.map((u) => {
    const email = String(u.email).toLowerCase();
    const prof = profByEmail.get(email);
    const emp = empByEmail.get(email);
    const extra = safeJsonParse(u.extra_json, {});
    return {
      userId: u.id,
      employeeId: prof?.id || u.worker_id || emp?.id || 'UNASSIGNED',
      name: prof?.full_name || u.name,
      email,
      phone: u.phone || emp?.phone || '',
      photoDataUrl: prof?.photo_data_url || extra.profilePhotoDataUrl || '',
      department: prof?.department || u.department || 'Engineering',
      designation: prof?.designation || prof?.job_title || extra.designation || 'Software Engineer',
      skills: Array.from(new Set([...(Array.isArray(extra.skills) ? extra.skills : []), ...(safeJsonParse(emp?.skills_json, []))])),
      joiningDate: prof?.joining_date || extra.joiningDate || String(u.created_at || '').slice(0, 10),
      status: u.status
    };
  }).filter((item) => {
    const matchQ = !search || item.name.toLowerCase().includes(search) || item.email.includes(search) || item.employeeId.toLowerCase().includes(search);
    const matchDept = !deptFilter || deptFilter === 'ALL' || item.department === deptFilter;
    return matchQ && matchDept;
  });

  return { ok: true, employees };
}

// ============================================================================
// 5. EMPLOYEE TASK MANAGEMENT & COMPANY ANNOUNCEMENTS
// ============================================================================
export async function adminManageTasks(session, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Administrator authorization required.' };
  const db = ensureCoordinationSchema(dbPath);
  const now = new Date().toISOString();
  const action = String(payload.action || 'CREATE').toUpperCase();

  if (action === 'CREATE') {
    const title = String(payload.title || '').trim();
    let assignees = [];
    const directAssignee = String(payload.assignedToEmail || payload.assignedEmail || '').trim().toLowerCase();
    if (directAssignee.includes('@')) assignees.push(directAssignee);
    if (assignees.length === 0 && payload.department) {
      const deptRows = db.prepare(`SELECT LOWER(email) as em FROM users WHERE role = 'EMPLOYEE' AND status = 'Active' AND LOWER(department) = LOWER(?)`).all(String(payload.department).trim());
      assignees = deptRows.map((r) => r.em).filter(Boolean);
    }
    if (!title || assignees.length === 0) {
      return { ok: false, status: 400, error: 'Task title and valid employee email (or active department) are required.' };
    }
    let lastCreated = null;
    for (const assignee of assignees) {
      const id = uid('TSK');
      db.prepare(`
        INSERT INTO coordination_tasks (id, title, description, instructions, priority, deadline_at, assigned_to_email, assigned_by, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ASSIGNED', ?, ?)
      `).run(
        id, title, String(payload.description || '').trim(), String(payload.instructions || '').trim(),
        String(payload.priority || 'MEDIUM').toUpperCase(), String(payload.deadlineAt || '').trim(),
        assignee, session.email, now, now
      );
      recordAdminActivity(db, { adminEmail: session.email, action: 'TASK_ASSIGNED', targetType: 'TASK', targetId: id, newValue: `${assignee}: ${title}` });
      addCoordNotification(db, { recipientEmail: assignee, title: `New Task Assigned: ${title}`, message: payload.description || 'Check My Tasks tab.', category: 'TASK' });
      await deliverTrackedEmail({
        db,
        to: assignee,
        subject: `[KARVAN] New Task Assigned: ${title}`,
        category: 'TASK_ASSIGNED',
        relatedId: id,
        html: `<p>You have been assigned a new task: <strong>${escapeHtml(title)}</strong></p><p>${escapeHtml(payload.description || '')}</p><p><strong>Priority:</strong> ${escapeHtml(payload.priority || 'MEDIUM')} &bull; <strong>Deadline:</strong> ${escapeHtml(payload.deadlineAt || 'TBD')} IST</p>`,
        text: `New Task Assigned: ${title}. Priority: ${payload.priority || 'MEDIUM'}. Deadline: ${payload.deadlineAt || 'TBD'}`,
        env,
        mailTransport
      });
      lastCreated = db.prepare(`SELECT * FROM coordination_tasks WHERE id = ?`).get(id);
    }
    return { ok: true, task: lastCreated };
  }

  if (action === 'REVIEW') {
    const taskId = String(payload.taskId || '');
    const existing = db.prepare(`SELECT * FROM coordination_tasks WHERE id = ?`).get(taskId);
    if (!existing) return { ok: false, status: 404, error: 'Task not found.' };
    const nextStatus = ['COMPLETED', 'REVISIONS_REQUIRED', 'UNDER_REVIEW'].includes(String(payload.status || '').toUpperCase())
      ? String(payload.status).toUpperCase()
      : 'COMPLETED';
    db.prepare(`UPDATE coordination_tasks SET status = ?, admin_feedback = ?, reviewed_by = ?, updated_at = ? WHERE id = ?`)
      .run(nextStatus, String(payload.adminFeedback || '').trim(), session.email, now, taskId);
    recordAdminActivity(db, { adminEmail: session.email, action: 'TASK_REVIEWED', targetType: 'TASK', targetId: taskId, previousValue: existing.status, newValue: nextStatus });
    addCoordNotification(db, { recipientEmail: existing.assigned_to_email, title: `Task ${nextStatus}: ${existing.title}`, message: payload.adminFeedback || `Marked ${nextStatus} by Admin.`, category: 'TASK' });
    return { ok: true, task: db.prepare(`SELECT * FROM coordination_tasks WHERE id = ?`).get(taskId) };
  }

  return { ok: false, status: 400, error: 'Unsupported task action.' };
}

export function employeeUpdateTask(session, taskId, payload = {}, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureCoordinationSchema(dbPath);
  const task = db.prepare(`SELECT * FROM coordination_tasks WHERE id = ?`).get(taskId);
  if (!task) return { ok: false, status: 404, error: 'Task not found.' };
  if (task.assigned_to_email.toLowerCase() !== String(session.email).toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Task belongs to another employee.' };
  }

  const allowedEmpStatuses = new Set(['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED']);
  const nextStatus = payload.status && allowedEmpStatuses.has(String(payload.status).toUpperCase())
    ? String(payload.status).toUpperCase()
    : task.status;

  const rawProjectUrl = payload.projectUrl !== undefined ? payload.projectUrl : payload.submissionUrl;
  const rawNotes = payload.deliverableNotes !== undefined ? payload.deliverableNotes : payload.deliverableNote;
  const projectUrl = rawProjectUrl !== undefined ? (normalizeHttpUrl(rawProjectUrl) || String(rawProjectUrl).trim()) : task.project_url;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE coordination_tasks
    SET status = ?, project_url = ?, deliverable_notes = COALESCE(?, deliverable_notes),
        attachment_name = COALESCE(?, attachment_name), attachment_data = COALESCE(?, attachment_data), updated_at = ?
    WHERE id = ?
  `).run(
    nextStatus,
    projectUrl,
    rawNotes !== undefined ? String(rawNotes).trim() : null,
    payload.attachmentName !== undefined ? String(payload.attachmentName).trim() : null,
    payload.attachmentData !== undefined ? String(payload.attachmentData).slice(0, 2 * 1024 * 1024) : null,
    now,
    taskId
  );

  const updated = db.prepare(`SELECT * FROM coordination_tasks WHERE id = ?`).get(taskId);
  return { ok: true, task: { ...updated, assigned_email: updated.assigned_to_email, submission_url: updated.project_url, deliverable_note: updated.deliverable_notes } };
}

export async function adminPublishAnnouncement(session, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Administrator authorization required.' };
  const db = ensureCoordinationSchema(dbPath);
  const title = String(payload.title || '').trim();
  const body = String(payload.body || payload.content || '').trim();
  if (!title || !body) return { ok: false, status: 400, error: 'Announcement title and message body are required.' };

  const category = String(payload.category || 'GENERAL').toUpperCase();
  const audienceType = String(payload.audienceType || 'ALL').toUpperCase();
  const targetDepartment = String(payload.targetDepartment || (audienceType === 'DEPARTMENT' ? payload.audienceTarget : '') || '').trim();
  const rawTargets = payload.targetEmails !== undefined ? payload.targetEmails : (audienceType === 'SELECTED' ? payload.audienceTarget : []);
  const targetEmails = Array.from(new Set(
    (Array.isArray(rawTargets) ? rawTargets : String(rawTargets || '').split(/[\s,;]+/))
      .map((e) => String(e || '').trim().toLowerCase())
      .filter((e) => e.includes('@'))
  ));

  const id = uid('ANN');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO company_announcements (id, title, body, category, audience_type, target_department, target_emails_json, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, title, body, category, audienceType, targetDepartment, JSON.stringify(targetEmails), session.email, now);

  // Resolve target employee emails for in-app notification + optional email
  let recipients = [];
  if (audienceType === 'SELECTED') {
    recipients = targetEmails;
  } else if (audienceType === 'DEPARTMENT' && targetDepartment) {
    recipients = db.prepare(`SELECT LOWER(email) as em FROM users WHERE role = 'EMPLOYEE' AND status = 'Active' AND LOWER(department) = LOWER(?)`).all(targetDepartment).map((r) => r.em);
  } else {
    recipients = db.prepare(`SELECT LOWER(email) as em FROM users WHERE role = 'EMPLOYEE' AND status = 'Active'`).all().map((r) => r.em);
  }

  for (const em of recipients) {
    addCoordNotification(db, { recipientEmail: em, title: `[${category}] ${title}`, message: body, category });
    if (payload.sendEmail) {
      await deliverTrackedEmail({
        db,
        to: em,
        subject: `[KARVAN Announcement] ${title}`,
        category: 'ANNOUNCEMENT',
        relatedId: id,
        html: `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p>`,
        text: `${title}\n\n${body}`,
        env,
        mailTransport
      });
    }
  }

  recordAdminActivity(db, { adminEmail: session.email, action: 'ANNOUNCEMENT_PUBLISHED', targetType: 'ANNOUNCEMENT', targetId: id, newValue: `${audienceType}: ${title}` });
  return { ok: true, announcement: db.prepare(`SELECT * FROM company_announcements WHERE id = ?`).get(id), notifiedCount: recipients.length };
}

// ============================================================================
// 6. FOUNDER TRAINING CLASSES NOTIFICATION HOOK + OVERVIEW + EMPLOYEE PORTAL
// ============================================================================
export async function adminNotifyClassInvite({ session, trainingClass, dbPath = null, env = process.env, mailTransport = null }) {
  const db = ensureCoordinationSchema(dbPath);
  const emails = safeJsonParse(trainingClass.assigned_emails_json, []);
  const targets = emails.length > 0
    ? emails
    : db.prepare(`SELECT LOWER(email) as em FROM users WHERE role = 'EMPLOYEE' AND status = 'Active'`).all().map((r) => r.em);

  for (const em of targets) {
    addCoordNotification(db, {
      recipientEmail: em,
      title: `Training Class: ${trainingClass.title}`,
      message: `${trainingClass.class_date || ''} ${trainingClass.start_time || ''} IST • Zoom: ${trainingClass.external_meeting_url || 'Dashboard'}`,
      category: 'TRAINING'
    });
    await deliverTrackedEmail({
      db,
      to: em,
      subject: `[KARVAN Training] ${trainingClass.title} (${trainingClass.class_date || ''} ${trainingClass.start_time || ''} IST)`,
      category: 'TRAINING_CLASS',
      relatedId: trainingClass.id,
      html: `<p>Founder Karthik C. scheduled a live training class: <strong>${escapeHtml(trainingClass.title)}</strong></p><p><strong>Subject:</strong> ${escapeHtml(trainingClass.subject || '')}<br/><strong>Date/Time:</strong> ${escapeHtml(trainingClass.class_date || '')} ${escapeHtml(trainingClass.start_time || '')} IST (${trainingClass.duration_minutes || 60} mins)</p>${trainingClass.external_meeting_url ? `<p><strong>Zoom Link:</strong> <a href="${escapeHtml(trainingClass.external_meeting_url)}">${escapeHtml(trainingClass.external_meeting_url)}</a></p>` : ''}`,
      text: `Training Class: ${trainingClass.title} on ${trainingClass.class_date || ''} ${trainingClass.start_time || ''} IST. Link: ${trainingClass.external_meeting_url || 'Dashboard'}`,
      env,
      mailTransport
    });
  }
  recordAdminActivity(db, { adminEmail: session.email, action: 'CLASS_NOTIFIED', targetType: 'TRAINING_CLASS', targetId: trainingClass.id, newValue: `${targets.length} recipients` });
}

export function getAdminCoordinationOverview(session, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Administrator authorization required.' };
  const db = ensureCoordinationSchema(dbPath);

  const apps = db.prepare(`SELECT id, status, workflow_stage, interview_approved, full_name, applicant_email, preferred_department, preferred_job_role, created_at FROM employee_applications WHERE is_draft = 0 ORDER BY created_at DESC`).all();
  const extAssignments = db.prepare(`SELECT * FROM external_exam_assignments`).all();
  const interviews = db.prepare(`SELECT * FROM interview_schedules ORDER BY scheduled_at_iso ASC`).all();
  const evaluations = db.prepare(`SELECT * FROM interview_evaluations ORDER BY created_at DESC LIMIT 50`).all();
  const employees = db.prepare(`SELECT id, name, email, department, worker_id, status FROM users WHERE role = 'EMPLOYEE'`).all();
  const classes = db.prepare(`SELECT * FROM training_classes ORDER BY scheduled_at ASC`).all();
  const sources = db.prepare(`SELECT * FROM training_sources ORDER BY created_at DESC`).all();
  const tasks = db.prepare(`SELECT * FROM coordination_tasks ORDER BY updated_at DESC`).all()
    .map((t) => ({ ...t, assigned_email: t.assigned_to_email, submission_url: t.project_url, deliverable_note: t.deliverable_notes }));
  const announcements = db.prepare(`SELECT * FROM company_announcements ORDER BY created_at DESC LIMIT 30`).all()
    .map((a) => ({ ...a, content: a.body }));
  const emailOutbox = db.prepare(`SELECT * FROM email_outbox ORDER BY created_at DESC LIMIT 50`).all();
  const auditLogs = db.prepare(`SELECT * FROM coordination_audit_log ORDER BY created_at DESC LIMIT 60`).all()
    .map((l) => ({
      ...l,
      admin_email: l.administrator_email,
      new_value_json: l.new_value,
      created_at_ist: formatIstTimestamp(new Date(l.created_at))
    }));

  const stages = apps.map((a) => inferWorkflowStageFromApp(a));
  const stats = {
    totalApplications: apps.length,
    pendingApplications: stages.filter((s) => s === 'APPLICATION_RECEIVED' || s === 'UNDER_REVIEW').length,
    shortlistedCandidates: stages.filter((s) => s === 'SHORTLISTED').length,
    examinationsPending: extAssignments.filter((x) => x.status !== 'COMPLETED').length,
    interviewsScheduled: interviews.filter((i) => i.status === 'SCHEDULED' || i.status === 'RESCHEDULED').length,
    selectedCandidates: stages.filter((s) => s === 'SELECTED').length,
    activeEmployees: employees.filter((e) => e.status === 'Active').length,
    upcomingClasses: classes.filter((c) => c.status === 'SCHEDULED' || c.status === 'LIVE').length,
    pendingTasks: tasks.filter((t) => t.status !== 'COMPLETED').length,
    failedEmailsCount: emailOutbox.filter((m) => m.delivery_status === 'FAILED').length
  };

  let backups = [];
  try { backups = listDatabaseBackups(dbPath); } catch { backups = []; }
  let dbSizeKb = 0;
  try {
    if (dbPath && fs.existsSync(dbPath)) {
      dbSizeKb = Math.round(fs.statSync(dbPath).size / 1024);
    }
  } catch {}

  return {
    ok: true,
    stats,
    recentRegistrations: apps.slice(0, 8).map((a) => ({ ...a, workflowStage: inferWorkflowStageFromApp(a) })),
    upcomingInterviews: interviews.filter((i) => i.status === 'SCHEDULED' || i.status === 'RESCHEDULED').slice(0, 10),
    interviews,
    evaluations,
    upcomingClasses: classes.filter((c) => c.status !== 'CANCELLED' && c.status !== 'ENDED').slice(0, 10),
    classes,
    sources,
    tasks,
    announcements,
    emailOutbox,
    auditLogs,
    dbHealth: { dbExists: true, dbSizeKb, backupsCount: backups.length },
    systemHealth: {
      dbConnected: true,
      serverTimeIst: formatIstTimestamp(new Date()),
      backupsCount: backups.length,
      latestBackup: backups[0]?.fileName || null,
      failedEmailsCount: stats.failedEmailsCount
    }
  };
}

export function getEmployeeCoordinationPortal(session, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureCoordinationSchema(dbPath);
  const email = String(session.email).trim().toLowerCase();

  const userRow = db.prepare(`SELECT id, name, email, phone, company, role, worker_id, department, status, is_verified, extra_json, created_at FROM users WHERE LOWER(email) = ?`).get(email) || null;
  const empRow = db.prepare(`SELECT * FROM employees WHERE LOWER(email) = ?`).get(email) || null;
  const profileRow = db.prepare(`SELECT * FROM employee_profiles WHERE LOWER(email) = ?`).get(email) || null;
  const extra = safeJsonParse(userRow?.extra_json, {});

  const portalRec = getApplicantPortalOverview(session, dbPath);
  const app = portalRec?.application || null;
  const isAdmin = isAuthorizedAdminSession(session, env);

  const rawExternalExams = db.prepare(`
    SELECT a.*, e.title, e.instructions, e.external_url, e.deadline_at, e.status as exam_status, e.questions_json, e.passing_percent
    FROM external_exam_assignments a
    JOIN external_examinations e ON e.id = a.exam_id
    WHERE LOWER(a.candidate_email) = ?
    ORDER BY a.created_at DESC
  `).all(email).map((ex) => {
    const qs = safeJsonParse(ex.questions_json, []);
    const sanitizedQuestions = ex.status === 'COMPLETED'
      ? qs
      : qs.map(({ correctIndex: _c, ...rest }) => rest);
    return { ...ex, questions: sanitizedQuestions };
  });

  const hasCompletedExternalExam = rawExternalExams.some((ex) => ex.status === 'COMPLETED');
  const accessState = computeSequentialAccessGate({
    userRow,
    appRow: app,
    isAdmin,
    hasCompletedExternalExam
  });

  const profile = {
    employeeId: profileRow?.id || userRow?.worker_id || empRow?.id || session.user_id,
    name: profileRow?.full_name || empRow?.name || userRow?.name || session.name,
    email,
    phone: empRow?.phone || userRow?.phone || app?.mobile_number || '',
    department: profileRow?.department || userRow?.department || app?.preferred_department || 'Engineering',
    designation: profileRow?.designation || profileRow?.job_title || extra.designation || app?.preferred_job_role || 'Software Engineer',
    joiningDate: profileRow?.joining_date || extra.joiningDate || String(userRow?.created_at || '').slice(0, 10),
    accountStatus: userRow?.status || 'Active',
    location: extra.location || [app?.city, app?.state].filter(Boolean).join(', '),
    qualification: extra.qualification || app?.education?.highest_qualification || '',
    collegeUniversity: app?.education?.college_university || '',
    graduationYear: app?.education?.graduation_year || '',
    skills: Array.from(new Set([...(Array.isArray(extra.skills) ? extra.skills : []), ...(safeJsonParse(empRow?.skills_json, []))])),
    portfolioUrl: app?.portfolio_url || '',
    githubUrl: app?.github_url || '',
    linkedinUrl: app?.linkedin_url || '',
    resumeDoc: (app?.documents || []).find((d) => d.doc_type === 'RESUME_PDF') || null,
    photoDataUrl: profileRow?.photo_data_url || extra.profilePhotoDataUrl || ''
  };

  // STRICT ACCESS GATING:
  // 1) Assigned Exams show directly when approved/shortlisted OR explicitly assigned by Admin
  const externalExams = (accessState.applicationApprovedForExam || rawExternalExams.length > 0) ? rawExternalExams : [];

  // 2) Live interviews ONLY after exam completed + shortlisted for interview
  const rawInterviews = accessState.interviewAccessUnlocked
    ? db.prepare(`
        SELECT id, application_id, scheduled_date, scheduled_time, scheduled_at_iso, timezone, status,
               duration_minutes, meeting_platform, external_meeting_url, instructions, invitation_message, opened_at, updated_at
        FROM interview_schedules
        WHERE LOWER(applicant_email) = ?
        ORDER BY scheduled_at_iso DESC
      `).all(email)
    : [];

  // 3) Zoom Training Classes & Study Materials unlock in TRAINING or HIRED/WORK mode
  const canAccessTraining = Boolean(accessState.trainingUnlocked || accessState.workUnlocked || accessState.fullPortalUnlocked);
  const canAccessWork = Boolean(accessState.workUnlocked ?? accessState.fullPortalUnlocked);

  const classes = canAccessTraining
    ? db.prepare(`SELECT * FROM training_classes ORDER BY class_date ASC, start_time ASC`).all()
        .filter((c) => {
          if (c.status === 'CANCELLED' || c.is_published === 0) return false;
          const assigned = safeJsonParse(c.assigned_emails_json, []).map((x) => x.toLowerCase());
          if (assigned.length > 0) return assigned.includes(email);
          return true;
        })
    : [];

  const studyMaterials = canAccessTraining
    ? db.prepare(`SELECT * FROM training_sources ORDER BY created_at DESC`).all()
        .filter((s) => {
          if (s.is_published === 0) return false;
          const assigned = safeJsonParse(s.assigned_emails_json, []).map((x) => x.toLowerCase());
          if (assigned.length > 0) return assigned.includes(email);
          return true;
        })
    : [];

  // 4) Work Tasks, Company Announcements & Client Project Work unlock ONLY when Direct Employed or Promoted to Work
  const tasks = canAccessWork
    ? db.prepare(`SELECT * FROM coordination_tasks WHERE LOWER(assigned_to_email) = ? ORDER BY updated_at DESC`).all(email)
        .map((t) => ({ ...t, assigned_email: t.assigned_to_email, submission_url: t.project_url, deliverable_note: t.deliverable_notes }))
    : [];

  const announcements = canAccessWork
    ? db.prepare(`SELECT * FROM company_announcements ORDER BY created_at DESC LIMIT 30`).all()
        .map((a) => ({ ...a, content: a.body }))
        .filter((ann) => {
          if (ann.audience_type === 'ALL') return true;
          if (ann.audience_type === 'DEPARTMENT') {
            return String(ann.target_department || '').trim().toLowerCase() === String(profile.department || '').trim().toLowerCase();
          }
          if (ann.audience_type === 'SELECTED') {
            const ems = safeJsonParse(ann.target_emails_json, []).map((x) => x.toLowerCase());
            return ems.includes(email);
          }
          return false;
        })
    : [];

  const notifications = db.prepare(`
    SELECT * FROM employee_notifications
    WHERE LOWER(recipient_email) = ?
    ORDER BY created_at DESC LIMIT 40
  `).all(email);

  const trainingEnrollment = db.prepare(`SELECT * FROM training_enrollments WHERE LOWER(employee_email) = ?`).get(email) || null;
  const trainingPolicy = getTrainingPolicySummary(dbPath);
  const portalType = canAccessWork
    ? 'DIRECT_EMPLOYEE'
    : canAccessTraining
      ? 'TRAINING_EMPLOYEE'
      : 'CANDIDATE_ONBOARDING';

  return {
    ok: true,
    portalType,
    accessState,
    user: {
      id: userRow?.id,
      email,
      name: profile.name,
      role: userRow?.role || session.role,
      employeeId: profile.employeeId,
      department: profile.department,
      designation: profile.designation,
      status: profile.accountStatus
    },
    profile,
    application: app ? { ...app, workflowStage: inferWorkflowStageFromApp(app) } : null,
    history: app?.history || [],
    externalExams,
    interviews: rawInterviews,
    classes,
    materials: studyMaterials,
    studyMaterials,
    trainingEnrollment,
    trainingPolicy,
    tasks,
    announcements,
    notifications
  };
}

