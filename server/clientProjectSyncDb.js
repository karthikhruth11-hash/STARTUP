import crypto from 'node:crypto';
import { getAuthorizedAdminEmail, isAuthorizedAdminSession, logAudit } from './db.js';
import { initLifecycleTables } from './lifecycleDb.js';
import { initPlatformV2Tables } from './platformV2Db.js';
import { ensureCoordinationSchema, computeSequentialAccessGate } from './coordinationMigrations.js';
import { deliverTrackedEmail } from './coordinationDb.js';
import { getApplicantPortalOverview } from './recruitmentDb.js';
import { emitRealtimeEventToEmails } from './realtimeBus.js';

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
  } catch {
    // invalid url
  }
  return '';
}

export function ensureClientProjectSchema(dbPath = null) {
  const db = ensureCoordinationSchema(dbPath);
  initLifecycleTables(db);
  initPlatformV2Tables(db);

  const cols = new Set(db.prepare(`PRAGMA table_info(projects)`).all().map((c) => c.name));
  const ensureCol = (name, def) => {
    if (!cols.has(name)) {
      db.exec(`ALTER TABLE projects ADD COLUMN ${name} ${def}`);
      cols.add(name);
    }
  };
  ensureCol('assigned_employee_email', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('rupee_unlocked', `INTEGER NOT NULL DEFAULT 0`);
  ensureCol('rupee_utr', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('rupee_booking_id', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('project_brief', `TEXT NOT NULL DEFAULT ''`);
  return db;
}

function serializeClientProject(row, db, includeDetails = true) {
  if (!row) return null;
  const rupeeUnlocked = Boolean(
    Number(row.rupee_unlocked || 0) === 1 ||
    Number(row.collected_amount_inr || 0) >= 1 ||
    ['IN_PROGRESS', 'COMPLETED', 'DELIVERED', 'ACTIVE'].includes(String(row.status || '').toUpperCase())
  );

  const booking = row.rupee_booking_id
    ? db.prepare(`SELECT id, fee_inr, utr_number, payment_status, status, receipt_number, verified_at FROM consultancy_bookings WHERE id = ?`).get(row.rupee_booking_id)
    : null;

  let assignedEmpName = '';
  if (row.assigned_employee_email || row.assigned_employee_id) {
    const u = row.assigned_employee_email
      ? db.prepare(`SELECT name FROM users WHERE LOWER(email) = ?`).get(String(row.assigned_employee_email).toLowerCase())
      : null;
    const e = row.assigned_employee_id
      ? db.prepare(`SELECT name FROM employees WHERE id = ?`).get(row.assigned_employee_id)
      : null;
    assignedEmpName = u?.name || e?.name || row.assigned_employee_email || row.assigned_employee_id;
  }

  const dailyUpdates = includeDetails
    ? db.prepare(`SELECT * FROM project_progress_updates WHERE project_id = ? ORDER BY created_at DESC`).all(row.id).map((u) => ({
        id: u.id,
        projectId: u.project_id,
        progressPercent: Number(u.progress_percent || 0),
        stageLabel: u.stage_label || 'Daily Update',
        explanation: u.explanation || '',
        previewUrl: u.preview_url || '',
        createdByEmail: u.created_by_email,
        createdByRole: u.created_by_role,
        createdAt: u.created_at
      }))
    : [];

  return {
    id: row.id,
    clientEmail: row.client_email,
    clientName: row.client_name,
    projectName: row.project_name,
    projectCategory: row.project_category,
    projectBrief: row.project_brief || row.approved_summary_for_employee || '',
    totalPriceInr: Number(row.total_price_inr || 0),
    collectedAmountInr: Number(row.collected_amount_inr || 0),
    status: row.status,
    progressPercent: Number(row.progress_percent || 0),
    companyRepoUrl: includeDetails ? (row.company_repo_url || '') : '',
    vercelPreviewUrl: includeDetails ? (row.vercel_preview_url || '') : '',
    assignedEmployeeId: row.assigned_employee_id || '',
    assignedEmployeeEmail: row.assigned_employee_email || '',
    assignedEmployeeName: assignedEmpName,
    adminInstructions: includeDetails ? (row.admin_instructions || '') : '',
    rupeeUnlocked,
    rupeeUtr: row.rupee_utr || booking?.utr_number || '',
    rupeeBookingId: row.rupee_booking_id || '',
    bookingStatus: booking?.payment_status || (rupeeUnlocked ? 'VERIFIED' : 'CREATED'),
    receiptNumber: booking?.receipt_number || '',
    dailyUpdates,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function listClientProjectsForSession(session, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureClientProjectSchema(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const rows = isAdmin
    ? db.prepare(`SELECT * FROM projects ORDER BY updated_at DESC`).all()
    : db.prepare(`SELECT * FROM projects WHERE LOWER(client_email) = LOWER(?) ORDER BY updated_at DESC`).all(String(session.email).trim());

  const projects = rows.map((r) => {
    const unlocked = isAdmin || Boolean(
      Number(r.rupee_unlocked || 0) === 1 ||
      Number(r.collected_amount_inr || 0) >= 1 ||
      ['IN_PROGRESS', 'COMPLETED', 'DELIVERED', 'ACTIVE'].includes(String(r.status || '').toUpperCase())
    );
    return serializeClientProject(r, db, unlocked);
  });

  const unlockedCount = projects.filter((p) => p.rupeeUnlocked).length;
  return { ok: true, projects, unlockedCount };
}

export function listEmployeeAssignedClientProjects(session, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureClientProjectSchema(dbPath);
  const cleanEmail = String(session.email).trim().toLowerCase();
  const isAdmin = isAuthorizedAdminSession(session, env);

  if (!isAdmin) {
    const userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(cleanEmail) || null;
    const portalRec = getApplicantPortalOverview(session, dbPath);
    const gate = computeSequentialAccessGate({ userRow, appRow: portalRec?.application || null, isAdmin: false });
    if (!gate.workUnlocked) {
      return { ok: true, workUnlocked: false, projects: [] };
    }
  }

  const empRow = db.prepare(`SELECT id FROM employees WHERE LOWER(email) = ?`).get(cleanEmail);
  const userRow = db.prepare(`SELECT id, worker_id FROM users WHERE LOWER(email) = ?`).get(cleanEmail);
  const rows = isAdmin
    ? db.prepare(`SELECT * FROM projects ORDER BY updated_at DESC`).all()
    : db.prepare(`SELECT * FROM projects ORDER BY updated_at DESC`).all().filter((p) => {
        if (String(p.assigned_employee_email || '').trim().toLowerCase() === cleanEmail) return true;
        if (empRow?.id && p.assigned_employee_id === empRow.id) return true;
        if (userRow?.worker_id && p.assigned_employee_id === userRow.worker_id) return true;
        if (userRow?.id && p.assigned_employee_id === userRow.id) return true;
        return false;
      });

  return {
    ok: true,
    workUnlocked: true,
    projects: rows.map((r) => serializeClientProject(r, db, true))
  };
}

export async function clientSelectProjectAndCreateRupeeOrder(session, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureClientProjectSchema(dbPath);
  const cleanEmail = String(session.email).trim().toLowerCase();
  const projectName = String(payload.projectName || payload.title || '').trim();
  const projectCategory = String(payload.projectCategory || payload.category || 'Full-Stack Web Platform').trim();
  const projectBrief = String(payload.projectBrief || payload.description || '').trim();

  if (projectName.length < 3) {
    return { ok: false, status: 400, error: 'Please enter or select a valid project name (at least 3 characters).' };
  }

  // Prevent duplicate identical awaiting-payment project for same client
  const existingDup = db.prepare(`
    SELECT * FROM projects
    WHERE LOWER(client_email) = ? AND LOWER(project_name) = LOWER(?) AND rupee_unlocked = 0 AND status = 'AWAITING_RUPEE_UNLOCK'
    LIMIT 1
  `).get(cleanEmail, projectName);
  if (existingDup) {
    return { ok: true, duplicatePrevented: true, project: serializeClientProject(existingDup, db, false) };
  }

  const now = new Date().toISOString();
  const bookingId = uid('CON1');
  const projectId = uid('PRJ');

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO consultancy_bookings (
        id, client_user_id, client_email, client_name, option_type, fee_inr,
        gateway, payment_status, verified_by_server, chat_unlocked, workflow_unlocked,
        requirements_json, status, linked_enquiry_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'STANDARD_CHAT', 1, 'upi_qr', 'CREATED', 0, 0, 0, ?, 'AWAITING_PAYMENT', ?, ?, ?)
    `).run(
      bookingId,
      session.user_id || cleanEmail,
      cleanEmail,
      session.name || cleanEmail.split('@')[0],
      JSON.stringify({ projectName, projectCategory, projectBrief, projectId }),
      projectId,
      now,
      now
    );

    db.prepare(`
      INSERT INTO projects (
        id, client_user_id, client_email, client_name, project_name, project_category,
        total_price_inr, advance_percent, advance_amount_inr, remaining_amount_inr, collected_amount_inr,
        employee_share_percent, company_share_percent, employee_share_inr, company_share_inr,
        status, progress_percent, project_brief, rupee_unlocked, rupee_booking_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 100, 1, 0, 0, 30, 70, 0, 1, 'AWAITING_RUPEE_UNLOCK', 0, ?, 0, ?, ?, ?)
    `).run(
      projectId,
      session.user_id || null,
      cleanEmail,
      session.name || cleanEmail.split('@')[0],
      projectName,
      projectCategory,
      projectBrief,
      bookingId,
      now,
      now
    );
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    await deliverTrackedEmail({
      db,
      to: adminEmail,
      subject: `[KARVAN] New ₹1 Client Project Selected: ${projectName}`,
      category: 'CLIENT_PROJECT_SELECTED',
      relatedId: projectId,
      html: `<p><strong>${escapeHtml(session.name || cleanEmail)}</strong> (${escapeHtml(cleanEmail)}) selected project <strong>${escapeHtml(projectName)}</strong> (${escapeHtml(projectCategory)}) and generated ₹1 onboarding booking <strong>${escapeHtml(bookingId)}</strong>.</p>`,
      text: `Client ${cleanEmail} selected project ${projectName} (₹1 booking ${bookingId}).`,
      env,
      mailTransport
    });
  }

  logAudit(db, cleanEmail, 'CLIENT_PROJECT_SELECTED', `${projectId} (${projectName}) ₹1 booking ${bookingId}`);
  const row = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId);
  return { ok: true, project: serializeClientProject(row, db, false) };
}

export async function clientSubmitRupeeUtr(session, projectId, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureClientProjectSchema(dbPath);
  const cleanEmail = String(session.email).trim().toLowerCase();
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };
  if (project.client_email.toLowerCase() !== cleanEmail && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Not your project.' };
  }

  const utr = String(payload.utrNumber || payload.utr || '').trim();
  if (utr.length < 6) {
    return { ok: false, status: 400, error: 'Please enter a valid UPI UTR / Transaction Reference (min 6 characters).' };
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE projects SET rupee_utr = ?, updated_at = ? WHERE id = ?`).run(utr, now, project.id);
  if (project.rupee_booking_id) {
    db.prepare(`UPDATE consultancy_bookings SET utr_number = ?, payment_status = 'PENDING_VERIFICATION', updated_at = ? WHERE id = ?`)
      .run(utr, now, project.rupee_booking_id);
  }

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    await deliverTrackedEmail({
      db,
      to: adminEmail,
      subject: `[KARVAN] Verify ₹1 Project UTR (${utr}) — ${project.project_name}`,
      category: 'CLIENT_RUPEE_UTR',
      relatedId: project.id,
      html: `<p>Client <strong>${escapeHtml(project.client_email)}</strong> submitted UTR <strong>${escapeHtml(utr)}</strong> for ₹1 project unlock on <strong>${escapeHtml(project.project_name)}</strong> (${escapeHtml(project.id)}). Verify in Admin Portal to unlock their dashboard.</p>`,
      text: `Client ${project.client_email} submitted UTR ${utr} for ${project.project_name}.`,
      env,
      mailTransport
    });
  }

  logAudit(db, cleanEmail, 'CLIENT_RUPEE_UTR_SUBMITTED', `${project.id} UTR ${utr}`);
  return { ok: true, project: serializeClientProject(db.prepare(`SELECT * FROM projects WHERE id = ?`).get(project.id), db, Boolean(project.rupee_unlocked)) };
}

export async function adminVerifyRupeeProjectPayment(session, projectId, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureClientProjectSchema(dbPath);
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const decision = String(payload.decision || 'APPROVE').toUpperCase();
  const now = new Date().toISOString();

  if (decision === 'REJECT') {
    db.prepare(`UPDATE projects SET rupee_unlocked = 0, status = 'PAYMENT_REJECTED', updated_at = ? WHERE id = ?`).run(now, project.id);
    if (project.rupee_booking_id) {
      db.prepare(`UPDATE consultancy_bookings SET payment_status = 'FAILED', status = 'PAYMENT_FAILED', updated_at = ? WHERE id = ?`).run(now, project.rupee_booking_id);
    }
    return { ok: true, project: serializeClientProject(db.prepare(`SELECT * FROM projects WHERE id = ?`).get(project.id), db, true) };
  }

  const repoUrl = normalizeHttpUrl(payload.companyRepoUrl || payload.repoUrl || project.company_repo_url);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE projects
      SET rupee_unlocked = 1,
          collected_amount_inr = CASE WHEN collected_amount_inr < 1 THEN 1 ELSE collected_amount_inr END,
          status = 'IN_PROGRESS',
          company_repo_url = CASE WHEN ? != '' THEN ? ELSE company_repo_url END,
          progress_percent = CASE WHEN progress_percent < 5 THEN 5 ELSE progress_percent END,
          updated_at = ?
      WHERE id = ?
    `).run(repoUrl, repoUrl, now, project.id);

    if (project.rupee_booking_id) {
      const receipt = `CRCPT-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
      db.prepare(`
        UPDATE consultancy_bookings
        SET payment_status = 'VERIFIED', verified_by_server = 1, chat_unlocked = 1, receipt_number = COALESCE(NULLIF(receipt_number, ''), ?), status = 'CHAT_UNLOCKED', verified_at = ?, updated_at = ?
        WHERE id = ?
      `).run(receipt, now, now, project.rupee_booking_id);
    }

    const existingUpdate = db.prepare(`SELECT id FROM project_progress_updates WHERE project_id = ? LIMIT 1`).get(project.id);
    if (!existingUpdate) {
      db.prepare(`
        INSERT INTO project_progress_updates (
          id, project_id, progress_percent, stage_label, explanation, preview_url, screenshots_json,
          is_50_milestone_report, approved_by_admin, visible_to_client, created_by_email, created_by_role, created_at
        ) VALUES (?, ?, 5, '₹1 Verified • Dashboard Unlocked', ?, ?, '[]', 0, 1, 1, ?, 'ADMIN', ?)
      `).run(
        uid('UPD'),
        project.id,
        `Your ₹1 verification is confirmed. Welcome to your dedicated live workspace for ${project.project_name}.`,
        repoUrl,
        session.email,
        now
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch {}
    throw err;
  }

  const mailRes = await deliverTrackedEmail({
    db,
    to: project.client_email,
    subject: `[KARVAN] Dedicated Project Dashboard Unlocked — ${project.project_name}`,
    category: 'CLIENT_DASHBOARD_UNLOCKED',
    relatedId: project.id,
    html: `<div style="font-family:Arial,sans-serif;padding:22px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Project Dashboard Unlocked</h2><p>Hello <strong>${escapeHtml(project.client_name)}</strong>,</p><p>Your ₹1 payment for <strong>${escapeHtml(project.project_name)}</strong> is verified. Your live Project Dashboard is now open with daily updates and repository access.</p>${repoUrl ? `<p><strong>GitHub Repository:</strong> <a href="${escapeHtml(repoUrl)}" style="color:#38bdf8;">${escapeHtml(repoUrl)}</a></p>` : ''}</div>`,
    text: `Your ₹1 verification is complete for ${project.project_name}. Sign in to open your live Project Dashboard.`,
    env,
    mailTransport
  });

  emitRealtimeEventToEmails([project.client_email], 'project:updated', { projectId: project.id, rupeeUnlocked: true });
  logAudit(db, session.email, 'CLIENT_RUPEE_VERIFIED', `Unlocked ${project.id} (${project.client_email})`);
  return {
    ok: true,
    emailSent: mailRes.ok,
    project: serializeClientProject(db.prepare(`SELECT * FROM projects WHERE id = ?`).get(project.id), db, true)
  };
}

export async function adminUpdateClientProjectWorkspace(session, projectId, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureClientProjectSchema(dbPath);
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const repoRaw = payload.companyRepoUrl !== undefined ? String(payload.companyRepoUrl).trim() : project.company_repo_url;
  const repoUrl = repoRaw ? normalizeHttpUrl(repoRaw) : '';
  if (repoRaw && !repoUrl) {
    return { ok: false, status: 400, error: 'GitHub Repository URL must start with https:// or http://' };
  }
  const previewRaw = payload.vercelPreviewUrl !== undefined ? String(payload.vercelPreviewUrl).trim() : project.vercel_preview_url;
  const previewUrl = previewRaw ? normalizeHttpUrl(previewRaw) : '';
  if (previewRaw && !previewUrl) {
    return { ok: false, status: 400, error: 'Live Preview URL must start with https:// or http://' };
  }

  const assignedEmail = payload.assignedEmployeeEmail !== undefined
    ? String(payload.assignedEmployeeEmail || '').trim().toLowerCase()
    : project.assigned_employee_email;
  let assignedEmpId = payload.assignedEmployeeId !== undefined ? String(payload.assignedEmployeeId || '').trim() : (project.assigned_employee_id || '');
  if (assignedEmail) {
    const emp = db.prepare(`SELECT id FROM employees WHERE LOWER(email) = ?`).get(assignedEmail);
    const usr = db.prepare(`SELECT id, worker_id FROM users WHERE LOWER(email) = ?`).get(assignedEmail);
    assignedEmpId = emp?.id || usr?.worker_id || usr?.id || assignedEmpId;
  } else if (payload.assignedEmployeeEmail === '') {
    assignedEmpId = '';
  }

  const nextName = payload.projectName ? String(payload.projectName).trim() : project.project_name;
  const nextStatus = payload.status ? String(payload.status).trim().toUpperCase() : project.status;
  const nextProgress = payload.progressPercent !== undefined
    ? Math.max(0, Math.min(100, Math.round(Number(payload.progressPercent) || 0)))
    : Number(project.progress_percent || 0);
  const nextInstructions = payload.adminInstructions !== undefined ? String(payload.adminInstructions) : project.admin_instructions;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE projects
    SET project_name = ?, status = ?, progress_percent = ?, company_repo_url = ?, vercel_preview_url = ?,
        assigned_employee_id = ?, assigned_employee_email = ?, admin_instructions = ?, updated_at = ?
    WHERE id = ?
  `).run(nextName, nextStatus, nextProgress, repoUrl, previewUrl, assignedEmpId, assignedEmail, nextInstructions, now, project.id);

  if (payload.notifyClient && project.client_email) {
    await deliverTrackedEmail({
      db,
      to: project.client_email,
      subject: `[KARVAN] Project Update (${nextProgress}%): ${nextName}`,
      category: 'CLIENT_PROJECT_UPDATED',
      relatedId: project.id,
      html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Project Updated: ${escapeHtml(nextName)}</h2><p><strong>Status:</strong> ${escapeHtml(nextStatus)} (${nextProgress}%)</p>${repoUrl ? `<p><strong>Repository:</strong> <a href="${escapeHtml(repoUrl)}" style="color:#38bdf8;">${escapeHtml(repoUrl)}</a></p>` : ''}${previewUrl ? `<p><strong>Live Preview:</strong> <a href="${escapeHtml(previewUrl)}" style="color:#38bdf8;">${escapeHtml(previewUrl)}</a></p>` : ''}</div>`,
      text: `Project ${nextName} updated (${nextStatus} • ${nextProgress}%). Repo: ${repoUrl || 'Pending'}`,
      env,
      mailTransport
    });
  }

  emitRealtimeEventToEmails([project.client_email, assignedEmail].filter(Boolean), 'project:updated', { projectId: project.id });
  logAudit(db, session.email, 'CLIENT_PROJECT_UPDATED', `${project.id} repo=${repoUrl} emp=${assignedEmail}`);
  return { ok: true, project: serializeClientProject(db.prepare(`SELECT * FROM projects WHERE id = ?`).get(project.id), db, true) };
}

export async function postDailyProjectUpdate(projectId, session, payload = {}, dbPath = null, env = process.env, mailTransport = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureClientProjectSchema(dbPath);
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const cleanEmail = String(session.email).trim().toLowerCase();
  const isAdmin = isAuthorizedAdminSession(session, env);

  if (!isAdmin) {
    const userRow = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(cleanEmail) || null;
    const portalRec = getApplicantPortalOverview(session, dbPath);
    const gate = computeSequentialAccessGate({ userRow, appRow: portalRec?.application || null, isAdmin: false });
    if (!gate.workUnlocked) {
      return { ok: false, status: 403, error: 'Forbidden: Work access unlocks only after Founder approval.' };
    }
    const empRow = db.prepare(`SELECT id FROM employees WHERE LOWER(email) = ?`).get(cleanEmail);
    const isAssigned =
      String(project.assigned_employee_email || '').trim().toLowerCase() === cleanEmail ||
      (empRow?.id && project.assigned_employee_id === empRow.id) ||
      (userRow?.worker_id && project.assigned_employee_id === userRow.worker_id);
    if (!isAssigned) {
      return { ok: false, status: 403, error: 'Forbidden: You are not assigned to this project.' };
    }
  }

  const explanation = String(payload.explanation || payload.summary || payload.note || '').trim();
  if (explanation.length < 4) {
    return { ok: false, status: 400, error: 'Please write a short summary of what was completed today (min 4 characters).' };
  }

  const stageLabel = String(payload.stageLabel || payload.title || `Daily Update • ${new Date().toISOString().slice(0, 10)}`).trim();
  const pct = payload.progressPercent !== undefined
    ? Math.max(0, Math.min(100, Math.round(Number(payload.progressPercent) || 0)))
    : Number(project.progress_percent || 0);
  const previewRaw = String(payload.previewUrl || '').trim();
  const previewUrl = previewRaw ? normalizeHttpUrl(previewRaw) : '';
  const now = new Date().toISOString();
  const updId = uid('DAILY');

  db.prepare(`
    INSERT INTO project_progress_updates (
      id, project_id, progress_percent, stage_label, explanation, preview_url, screenshots_json,
      is_50_milestone_report, approved_by_admin, visible_to_client, created_by_email, created_by_role, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, '[]', 0, 1, 1, ?, ?, ?)
  `).run(updId, project.id, pct, stageLabel, explanation, previewUrl, cleanEmail, isAdmin ? 'ADMIN' : 'EMPLOYEE', now);

  db.prepare(`
    UPDATE projects
    SET progress_percent = ?,
        vercel_preview_url = CASE WHEN ? != '' THEN ? ELSE vercel_preview_url END,
        updated_at = ?
    WHERE id = ?
  `).run(pct, previewUrl, previewUrl, now, project.id);

  const shouldEmail = payload.notifyClient !== false && Boolean(project.client_email);
  let mailRes = { ok: false, deliveryStatus: 'SKIPPED' };
  if (shouldEmail) {
    const repoLink = project.company_repo_url;
    mailRes = await deliverTrackedEmail({
      db,
      to: project.client_email,
      subject: `[KARVAN Daily Update] ${project.project_name} (${pct}%) — ${stageLabel}`,
      category: 'CLIENT_DAILY_UPDATE',
      relatedId: project.id,
      html: `<div style="font-family:Arial,sans-serif;padding:22px;background:#0b1220;color:#f8fafc;border-radius:12px;"><h2>Daily Project Update: ${escapeHtml(project.project_name)}</h2><p><strong>Stage:</strong> ${escapeHtml(stageLabel)} • <strong>Progress:</strong> ${pct}%</p><p><strong>What was completed today (${escapeHtml(isAdmin ? 'Founder / Admin' : session.name || cleanEmail)}):</strong></p><blockquote style="border-left:3px solid #38bdf8;padding-left:12px;color:#e2e8f0;">${escapeHtml(explanation)}</blockquote>${repoLink ? `<p><strong>GitHub Repository:</strong> <a href="${escapeHtml(repoLink)}" style="color:#38bdf8;">${escapeHtml(repoLink)}</a></p>` : ''}${previewUrl ? `<p><strong>Preview Link:</strong> <a href="${escapeHtml(previewUrl)}" style="color:#38bdf8;">${escapeHtml(previewUrl)}</a></p>` : ''}<p style="color:#94a3b8;font-size:12px;">Open your KARVAN Client Dashboard to view the complete live project feed.</p></div>`,
      text: `Daily Project Update for ${project.project_name} (${pct}% - ${stageLabel}): ${explanation}. Repo: ${repoLink || 'N/A'}`,
      env,
      mailTransport
    });
  }

  emitRealtimeEventToEmails([project.client_email, getAuthorizedAdminEmail(env)].filter(Boolean), 'project:updated', { projectId: project.id, updateId: updId });
  logAudit(db, cleanEmail, 'DAILY_PROJECT_UPDATE', `${project.id} (${pct}%): ${stageLabel}`);
  return {
    ok: true,
    emailSent: mailRes.ok,
    update: {
      id: updId,
      projectId: project.id,
      progressPercent: pct,
      stageLabel,
      explanation,
      previewUrl,
      createdByEmail: cleanEmail,
      createdByRole: isAdmin ? 'ADMIN' : 'EMPLOYEE',
      createdAt: now
    },
    project: serializeClientProject(db.prepare(`SELECT * FROM projects WHERE id = ?`).get(project.id), db, true)
  };
}

export function adminEditDailyUpdate(projectId, updateId, session, payload = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureClientProjectSchema(dbPath);
  const existing = db.prepare(`SELECT * FROM project_progress_updates WHERE id = ? AND project_id = ?`).get(updateId, projectId);
  if (!existing) return { ok: false, status: 404, error: 'Daily update not found.' };

  const stageLabel = payload.stageLabel !== undefined ? String(payload.stageLabel).trim() : existing.stage_label;
  const explanation = payload.explanation !== undefined ? String(payload.explanation).trim() : existing.explanation;
  const pct = payload.progressPercent !== undefined
    ? Math.max(0, Math.min(100, Math.round(Number(payload.progressPercent) || 0)))
    : Number(existing.progress_percent || 0);
  const previewRaw = payload.previewUrl !== undefined ? String(payload.previewUrl).trim() : existing.preview_url;
  const previewUrl = previewRaw ? normalizeHttpUrl(previewRaw) : '';

  db.prepare(`UPDATE project_progress_updates SET stage_label = ?, explanation = ?, progress_percent = ?, preview_url = ? WHERE id = ?`)
    .run(stageLabel, explanation, pct, previewUrl, updateId);

  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId);
  if (project?.client_email) {
    emitRealtimeEventToEmails([project.client_email], 'project:updated', { projectId, updateId });
  }
  logAudit(db, session.email, 'DAILY_UPDATE_EDITED', `${projectId}/${updateId}`);
  return { ok: true, project: serializeClientProject(project, db, true) };
}

export function adminDeleteDailyUpdate(projectId, updateId, session, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator authorization required.' };
  }
  const db = ensureClientProjectSchema(dbPath);
  const info = db.prepare(`DELETE FROM project_progress_updates WHERE id = ? AND project_id = ?`).run(updateId, projectId);
  if (info.changes === 0) return { ok: false, status: 404, error: 'Daily update not found.' };
  const project = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId);
  if (project?.client_email) {
    emitRealtimeEventToEmails([project.client_email], 'project:updated', { projectId });
  }
  return { ok: true, project: serializeClientProject(project, db, true) };
}
