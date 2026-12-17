import crypto from 'node:crypto';
import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { adminUpsertEmployee, createNotification, getEmployeeByEmail, sanitizeAttachments } from './lifecycleDb.js';
import { verifyGithubRepositoryAccess, verifyOrCreateVercelDeployment } from './githubVercelService.js';

// ============================================================================
// MODULE 15: TAMPER-RESISTANT HASH-CHAINED ADMIN ACTIVITY LOG
// ============================================================================
export function recordAdminActivity(db, {
  actorId = '',
  actorEmail,
  action,
  affectedRecord = '',
  previousState = {},
  newState = {},
  correlationId = ''
}) {
  const cleanEmail = String(actorEmail || '').toLowerCase();
  const prev = db.prepare('SELECT seq_no, entry_hash FROM admin_activity_logs ORDER BY seq_no DESC LIMIT 1').get();
  const seqNo = Number(prev?.seq_no || 0) + 1;
  const prevHash = prev?.entry_hash || 'GENESIS_0000000000000000';
  const now = new Date().toISOString();
  const corr = correlationId || `CORR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const prevJson = JSON.stringify(previousState || {});
  const newJson = JSON.stringify(newState || {});
  const id = `ALOG-${seqNo}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const canonical = `${seqNo}|${corr}|${cleanEmail}|${action}|${affectedRecord}|${prevJson}|${newJson}|${prevHash}|${now}`;
  const entryHash = crypto.createHash('sha256').update(canonical).digest('hex');

  db.prepare(`
    INSERT INTO admin_activity_logs (
      id, seq_no, correlation_id, actor_id, actor_email, action, affected_record,
      previous_state_json, new_state_json, prev_hash, entry_hash, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, seqNo, corr, String(actorId || ''), cleanEmail, action, affectedRecord, prevJson, newJson, prevHash, entryHash, now);

  logAudit(db, cleanEmail, action, `${affectedRecord} (corr=${corr})`);
  return { id, seqNo, correlationId: corr, entryHash };
}

export function verifyAdminActivityChain(dbPath = null) {
  const db = getDb(dbPath);
  const rows = db.prepare('SELECT * FROM admin_activity_logs ORDER BY seq_no ASC').all();
  let expectedPrev = 'GENESIS_0000000000000000';
  for (const r of rows) {
    const canonical = `${r.seq_no}|${r.correlation_id}|${r.actor_email}|${r.action}|${r.affected_record}|${r.previous_state_json}|${r.new_state_json}|${expectedPrev}|${r.created_at}`;
    const recomputed = crypto.createHash('sha256').update(canonical).digest('hex');
    if (r.prev_hash !== expectedPrev || r.entry_hash !== recomputed) {
      return { intact: false, brokenAtSeq: r.seq_no, totalChecked: rows.length };
    }
    expectedPrev = r.entry_hash;
  }
  return { intact: true, totalChecked: rows.length };
}

export function getAdminActivityLogs(dbPath = null, { page = 1, limit = 50 } = {}) {
  const db = getDb(dbPath);
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
  const offset = (Math.max(1, Number(page) || 1) - 1) * safeLimit;
  const rows = db.prepare('SELECT * FROM admin_activity_logs ORDER BY seq_no DESC LIMIT ? OFFSET ?').all(safeLimit, offset);
  const chainStatus = verifyAdminActivityChain(dbPath);
  return {
    chainStatus,
    logs: rows.map((r) => ({
      id: r.id,
      seqNo: r.seq_no,
      correlationId: r.correlation_id,
      actorId: r.actor_id,
      actorEmail: r.actor_email,
      action: r.action,
      affectedRecord: r.affected_record,
      previousState: JSON.parse(r.previous_state_json || '{}'),
      newState: JSON.parse(r.new_state_json || '{}'),
      entryHash: r.entry_hash,
      createdAt: r.created_at
    }))
  };
}

// ============================================================================
// MODULE 6: SECURE LIVE WEBSITE PREVIEW
// ============================================================================
export async function adminCreateOrUpdatePreview(projectId, payload, adminEmail, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT id, project_name, client_email FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const targetUrl = String(payload.targetUrl || '').trim();
  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    return { ok: false, status: 400, error: 'Valid HTTP/HTTPS preview URL is required.' };
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return { ok: false, status: 400, error: 'Preview URL must start with http:// or https://.' };
  }
  if (/example\.com$/i.test(parsedUrl.hostname)) {
    return { ok: false, status: 400, error: 'Please replace placeholder example.com URL with an actual project preview URL.' };
  }

  const versionLabel = String(payload.versionLabel || '').trim();
  if (versionLabel.length < 2) {
    return { ok: false, status: 400, error: 'Preview version label is required.' };
  }

  // Honest HTTP reachability verification (never claims live hosting without real check)
  let providerStatus = 'UNVERIFIED_EXTERNAL_URL';
  let deploymentStatus = 'SAVED_UNVERIFIED';
  const now = new Date().toISOString();
  try {
    const probe = await fetch(targetUrl, { method: 'HEAD', signal: AbortSignal.timeout(3500) }).catch(() => null);
    if (probe && probe.status >= 200 && probe.status < 400) {
      providerStatus = `HTTP_REACHABLE_${probe.status}`;
      deploymentStatus = 'VERIFIED_LIVE';
    } else if (probe) {
      providerStatus = `HTTP_STATUS_${probe.status}`;
      deploymentStatus = 'REACHABILITY_WARNING';
    }
  } catch {
    providerStatus = 'NETWORK_PROBE_UNREACHABLE';
  }
  if (String(env.VERCEL_TOKEN || '').trim() && /\.vercel\.app$/i.test(parsedUrl.hostname) && deploymentStatus === 'VERIFIED_LIVE') {
    providerStatus = 'VERCEL_URL_REACHABLE';
  }

  const id = String(payload.id || `PRV-${Date.now().toString(36).toUpperCase()}`);
  const token = crypto.randomBytes(16).toString('hex');
  const passcode = String(payload.passcode || '').trim();
  const passcodeHash = passcode ? crypto.createHash('sha256').update(passcode).digest('hex') : '';

  db.prepare(`
    INSERT INTO project_previews (
      id, project_id, preview_token, version_label, target_url, is_published, passcode_hash,
      expires_at, notes, deployment_status, provider_status, last_checked_at, created_by_email, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    projectId,
    token,
    versionLabel,
    targetUrl,
    payload.isPublished === false ? 0 : 1,
    passcodeHash,
    payload.expiresAt || null,
    String(payload.notes || '').trim(),
    deploymentStatus,
    providerStatus,
    now,
    adminEmail,
    now,
    now
  );

  recordAdminActivity(db, {
    actorEmail: adminEmail,
    action: 'PREVIEW_PUBLISHED',
    affectedRecord: `${projectId}:${id}`,
    newState: { versionLabel, targetUrl, deploymentStatus, providerStatus, isPublished: payload.isPublished !== false }
  });

  return { ok: true, preview: serializePreviewSafe(db.prepare('SELECT * FROM project_previews WHERE id = ?').get(id), false) };
}

function serializePreviewSafe(r, includeFeedback = false, db = null) {
  const base = {
    id: r.id,
    projectId: r.project_id,
    previewToken: r.preview_token,
    versionLabel: r.version_label,
    targetUrl: r.target_url,
    isPublished: Boolean(r.is_published),
    requiresPasscode: Boolean(r.passcode_hash),
    expiresAt: r.expires_at,
    notes: r.notes,
    deploymentStatus: r.deployment_status || 'SAVED_UNVERIFIED',
    providerStatus: r.provider_status || 'UNVERIFIED',
    lastCheckedAt: r.last_checked_at || null,
    createdAt: r.created_at
  };
  if (includeFeedback && db) {
    base.feedback = db.prepare('SELECT * FROM preview_feedback WHERE preview_id = ? ORDER BY created_at DESC').all(r.id);
  }
  return base;
}

export function getPreviewsForProjectViewer(projectId, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const isOwner = project.client_email.toLowerCase() === String(session.email || '').toLowerCase();
  const emp = getEmployeeByEmail(session.email, dbPath);
  const team = JSON.parse(project.assigned_team_json || '[]');
  const isAssignedEmp = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));

  if (!isAdmin && !isOwner && !isAssignedEmp) {
    return { ok: false, status: 403, error: 'Forbidden: Preview access restricted to authorized project participants.' };
  }

  let rows = db.prepare('SELECT * FROM project_previews WHERE project_id = ? ORDER BY created_at DESC').all(projectId);
  if (!isAdmin && !isAssignedEmp) {
    const now = Date.now();
    rows = rows.filter((r) => r.is_published === 1 && (!r.expires_at || Date.parse(r.expires_at) > now));
  }
  return { ok: true, previews: rows.map((r) => serializePreviewSafe(r, true, db)) };
}

export function accessPreviewByToken(previewToken, passcode = '', session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const row = db.prepare('SELECT * FROM project_previews WHERE preview_token = ?').get(String(previewToken || '').trim());
  if (!row) return { ok: false, status: 404, error: 'Preview link not found.' };

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const isOwner = project && project.client_email.toLowerCase() === String(session.email || '').toLowerCase();
  if (!isAdmin && !isOwner) {
    return { ok: false, status: 403, error: 'Forbidden: You are not authorized to access this private preview.' };
  }
  if (!isAdmin && row.is_published !== 1) {
    return { ok: false, status: 403, error: 'This preview has been unpublished by the administrator.' };
  }
  if (row.expires_at && Date.parse(row.expires_at) < Date.now()) {
    return { ok: false, status: 410, error: 'This preview link has expired.' };
  }
  if (row.passcode_hash) {
    const hashAttempt = crypto.createHash('sha256').update(String(passcode || '').trim()).digest('hex');
    if (hashAttempt !== row.passcode_hash) {
      return { ok: false, status: 403, error: 'Valid preview passcode required.' };
    }
  }
  // Never exposes credentials, source code, env vars, or database records
  return { ok: true, preview: serializePreviewSafe(row, true, db) };
}

export function submitPreviewFeedback(previewId, session, { viewport = 'desktop', comment = '' }, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const row = db.prepare('SELECT * FROM project_previews WHERE id = ?').get(previewId);
  if (!row) return { ok: false, status: 404, error: 'Preview not found.' };
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id);
  if (!isAuthorizedAdminSession(session, env) && project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Only owning client can submit preview feedback.' };
  }
  const cleanComment = String(comment || '').trim();
  if (!cleanComment) return { ok: false, status: 400, error: 'Feedback comment required.' };

  const id = `PFB-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  db.prepare(`INSERT INTO preview_feedback (id, preview_id, project_id, client_email, viewport, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    id, previewId, row.project_id, session.email, String(viewport || 'desktop'), cleanComment, new Date().toISOString()
  );
  return { ok: true, feedbackId: id };
}

// ============================================================================
// MODULE 7: PROJECT 16-STAGE VISUAL TIMELINE & CLIENT-APPROVED UPDATES
// ============================================================================
const STANDARD_16_STAGES = [
  ['PROJECT_CREATED', 'Project created'],
  ['CONSULTATION_COMPLETED', 'Consultation completed'],
  ['REQUIREMENTS_APPROVED', 'Requirements approved'],
  ['QUOTATION_APPROVED', 'Quotation approved'],
  ['EMPLOYEE_ASSIGNED', 'Employee assigned'],
  ['DEVELOPMENT_STARTED', 'Development started'],
  ['PROGRESS_25', '25% completion'],
  ['PROGRESS_50', '50% completion'],
  ['CUSTOMER_REVIEW', 'Customer review'],
  ['MODIFICATION_REQUESTED', 'Modification requested'],
  ['DEVELOPMENT_COMPLETED', 'Development completed'],
  ['FINAL_REVIEW', 'Final review'],
  ['PAYMENT_80', '80% payment milestone'],
  ['HANDOVER', 'Handover'],
  ['FINAL_PAYMENT', 'Final payment'],
  ['PROJECT_COMPLETED', 'Project completed']
];

export function adminAddTimelineEvent(projectId, payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT id, project_name FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const title = String(payload.title || '').trim();
  const description = String(payload.description || '').trim();
  if (title.length < 2) return { ok: false, status: 400, error: 'Timeline update title is required.' };
  if (description.length < 3) return { ok: false, status: 400, error: 'Detailed timeline event description is required (minimum 3 characters).' };

  const stageKey = String(payload.stageKey || 'CUSTOM').toUpperCase().trim();
  const id = `TML-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO project_timeline_events (id, project_id, stage_key, title, description, actor_email, actor_role, visible_to_client, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'ADMIN', ?, ?)
  `).run(
    id,
    projectId,
    stageKey,
    title,
    description,
    adminEmail,
    payload.visibleToClient === false ? 0 : 1,
    now
  );

  recordAdminActivity(db, {
    actorEmail: adminEmail,
    action: 'TIMELINE_EVENT_ADDED',
    affectedRecord: `${projectId}:${id}`,
    newState: { stageKey, title, visibleToClient: payload.visibleToClient !== false }
  });

  return { ok: true, event: db.prepare('SELECT * FROM project_timeline_events WHERE id = ?').get(id) };
}

export function getProjectTimelineForViewer(projectId, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const isOwner = project.client_email.toLowerCase() === String(session.email || '').toLowerCase();
  if (!isAdmin && !isOwner) {
    return { ok: false, status: 403, error: 'Forbidden: Timeline restricted to client and admin.' };
  }

  let events = db.prepare('SELECT * FROM project_timeline_events WHERE project_id = ? ORDER BY created_at ASC').all(projectId);
  if (!isAdmin) {
    events = events.filter((e) => e.visible_to_client === 1);
  }

  const paidPct = project.total_price_inr > 0 ? Math.round((project.collected_amount_inr / project.total_price_inr) * 100) : 0;
  const spec = db.prepare('SELECT status FROM project_specifications WHERE project_id = ?').get(projectId);
  const revCount = db.prepare('SELECT COUNT(*) as c FROM revision_requests WHERE project_id = ?').get(projectId).c;

  const doneSet = new Set(['PROJECT_CREATED']);
  if (project.enquiry_id) doneSet.add('CONSULTATION_COMPLETED');
  if (spec) doneSet.add('REQUIREMENTS_APPROVED');
  if (project.quotation_status === 'APPROVED') doneSet.add('QUOTATION_APPROVED');
  if (project.assigned_employee_id) doneSet.add('EMPLOYEE_ASSIGNED');
  if (project.progress_percent >= 15) doneSet.add('DEVELOPMENT_STARTED');
  if (project.progress_percent >= 25) doneSet.add('PROGRESS_25');
  if (project.progress_percent >= 50) doneSet.add('PROGRESS_50');
  if (project.status === 'DELIVERED_PENDING_CLIENT' || project.progress_percent >= 90) doneSet.add('CUSTOMER_REVIEW');
  if (revCount > 0) doneSet.add('MODIFICATION_REQUESTED');
  if (project.progress_percent >= 95) doneSet.add('DEVELOPMENT_COMPLETED');
  if (project.status === 'DELIVERED_PENDING_CLIENT' || project.status === 'COMPLETED') doneSet.add('FINAL_REVIEW');
  if (paidPct >= 80) doneSet.add('PAYMENT_80');
  if (project.status === 'DELIVERED_PENDING_CLIENT' || project.status === 'COMPLETED') doneSet.add('HANDOVER');
  if (paidPct >= 100) doneSet.add('FINAL_PAYMENT');
  if (project.status === 'COMPLETED') doneSet.add('PROJECT_COMPLETED');

  const checklist = STANDARD_16_STAGES.map(([key, label]) => ({
    stageKey: key,
    label,
    completed: doneSet.has(key) || events.some((e) => e.stage_key === key)
  }));

  return { ok: true, checklist, events };
}

// ============================================================================
// MODULE 8: DIGITAL AGREEMENT & VERSIONED SIGNATURE SYSTEM
// ============================================================================
export function adminCreateAgreementVersion(projectId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const maxVer = db.prepare('SELECT COALESCE(MAX(version_number), 0) as v FROM project_agreements WHERE project_id = ?').get(projectId).v;
  const nextVer = Number(maxVer) + 1;

  // Never mutate previously accepted versions — create a fresh incremented version!
  const terms = {
    customerDetails: `${project.client_name} (${project.client_email})`,
    projectDetails: `${project.project_name} (${project.id})`,
    scopeOfWork: String(payload.scopeOfWork || project.approved_summary_for_employee || 'Agreed project scope').trim(),
    deliverables: String(payload.deliverables || 'Production source code, documentation, deployment package').trim(),
    projectPriceInr: Number(payload.projectPriceInr ?? project.total_price_inr),
    paymentSchedule: String(payload.paymentSchedule || 'Agreed project milestones').trim(),
    developmentTimeline: String(payload.developmentTimeline || project.expected_delivery_date || 'Per approved schedule').trim(),
    revisionLimits: Number(payload.revisionLimits ?? 2),
    maintenanceConditions: String(payload.maintenanceConditions || '14-day post-handover bugfix window').trim(),
    ipOwnershipTerms: 'Customer receives 100% source code & IP ownership upon full milestone settlement.',
    cancellationConditions: String(payload.cancellationConditions || 'Completed verified milestones remain billable upon cancellation.').trim(),
    refundConditions: String(payload.refundConditions || 'Eligible refunds processed through original payment gateway after admin review.').trim(),
    acceptanceConditions: String(payload.acceptanceConditions || 'Digital acceptance binds agreement terms; revised versions require fresh approval.').trim()
  };

  const termsMarkdown = Object.entries(terms).map(([k, v]) => `- **${k}**: ${v}`).join('\n');
  const termsSha256 = crypto.createHash('sha256').update(JSON.stringify(terms)).digest('hex');
  const id = `AGR-${projectId}-V${nextVer}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO project_agreements (
      id, project_id, version_number, agreement_title, terms_json, terms_markdown,
      terms_sha256, status, created_by_email, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING_CLIENT_APPROVAL', ?, ?)
  `).run(
    id,
    projectId,
    nextVer,
    String(payload.agreementTitle || `Master Service Agreement v${nextVer}`).trim(),
    JSON.stringify(terms),
    termsMarkdown,
    termsSha256,
    adminEmail,
    now
  );

  recordAdminActivity(db, {
    actorEmail: adminEmail,
    action: 'AGREEMENT_VERSION_ISSUED',
    affectedRecord: id,
    newState: { versionNumber: nextVer, termsSha256 }
  });

  createNotification(db, {
    recipientEmail: project.client_email,
    recipientRole: 'CLIENT',
    eventType: 'AGREEMENT_READY',
    title: `Digital Agreement v${nextVer} Ready (${project.project_name})`,
    message: `Please review and digitally accept ${id} in your Client Dashboard.`,
    entityType: 'project',
    entityId: projectId,
    env,
    mailTransport
  });

  return { ok: true, agreement: serializeAgreement(db.prepare('SELECT * FROM project_agreements WHERE id = ?').get(id)) };
}

function serializeAgreement(r) {
  return {
    id: r.id,
    projectId: r.project_id,
    versionNumber: r.version_number,
    agreementTitle: r.agreement_title,
    terms: JSON.parse(r.terms_json || '{}'),
    termsMarkdown: r.terms_markdown,
    termsSha256: r.terms_sha256,
    status: r.status,
    acceptedByEmail: r.accepted_by_email,
    acceptedByName: r.accepted_by_name,
    signatureText: r.signature_text,
    acceptedAt: r.accepted_at,
    createdAt: r.created_at
  };
}

export function getAgreementsForViewer(projectId, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };
  if (!isAuthorizedAdminSession(session, env) && project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Only owning client or administrator can view agreements.' };
  }
  const rows = db.prepare('SELECT * FROM project_agreements WHERE project_id = ? ORDER BY version_number DESC').all(projectId);
  return { ok: true, agreements: rows.map(serializeAgreement) };
}

export function clientAcceptAgreement(agreementId, session, { signatureText, ipAddress = '' }, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const agr = db.prepare('SELECT * FROM project_agreements WHERE id = ?').get(agreementId);
  if (!agr) return { ok: false, status: 404, error: 'Agreement not found.' };
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(agr.project_id);
  if (!isAuthorizedAdminSession(session, env) && project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Not your agreement.' };
  }
  if (agr.status === 'ACCEPTED') {
    return { ok: false, status: 409, error: 'This agreement version has already been digitally accepted and is immutable.' };
  }
  const sig = String(signatureText || session.name || '').trim();
  if (sig.length < 2) return { ok: false, status: 400, error: 'Electronic signature name is required.' };

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE project_agreements
    SET status = 'ACCEPTED', accepted_by_email = ?, accepted_by_name = ?, signature_text = ?, acceptance_ip = ?, accepted_at = ?
    WHERE id = ?
  `).run(session.email, session.name, sig, ipAddress, now, agreementId);

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'AGREEMENT_ACCEPTED',
      title: `Agreement Signed: ${agr.id}`,
      message: `${session.name} digitally signed ${agr.id} (SHA-256 ${agr.terms_sha256.slice(0, 10)}).`,
      entityType: 'project',
      entityId: agr.project_id,
      env,
      mailTransport
    });
  }
  return { ok: true, agreement: serializeAgreement(db.prepare('SELECT * FROM project_agreements WHERE id = ?').get(agreementId)) };
}

// ============================================================================
// MODULE 9: VERIFIED CUSTOMER FEEDBACK & RATINGS
// ============================================================================
export function clientSubmitDetailedFeedback(projectId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };
  if (project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Only verified owning client can review this project.' };
  }
  if (project.status !== 'COMPLETED' && project.status !== 'DELIVERED_PENDING_CLIENT') {
    return { ok: false, status: 400, error: 'Detailed project review unlocks only after project delivery or completion.' };
  }

  const attRes = sanitizeAttachments(payload.screenshots || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

  const clamp = (n) => Math.max(1, Math.min(5, Math.round(Number(n || 5))));
  const id = `FDB-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO project_feedback_reviews (
        id, project_id, client_user_id, client_email, client_name,
        overall_rating, design_rating, development_rating, communication_rating, delivery_rating,
        written_feedback, screenshots_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, projectId, session.user_id || null, session.email, session.name,
      clamp(payload.overallRating), clamp(payload.designRating), clamp(payload.developmentRating),
      clamp(payload.communicationRating), clamp(payload.deliveryRating),
      String(payload.writtenFeedback || '').trim(), JSON.stringify(attRes.files), now, now
    );
  } catch {
    return { ok: false, status: 409, error: 'Duplicate review blocked: You already submitted feedback for this project.' };
  }

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'CUSTOMER_FEEDBACK_SUBMITTED',
      title: `Customer Review (${clamp(payload.overallRating)}★): ${project.project_name}`,
      message: String(payload.writtenFeedback || 'Rated delivery.').slice(0, 140),
      entityType: 'project',
      entityId: projectId,
      env,
      mailTransport
    });
  }

  return { ok: true, review: db.prepare('SELECT * FROM project_feedback_reviews WHERE id = ?').get(id) };
}

export function adminRespondFeedbackReview(reviewId, { adminResponse = '', publicVisible = false }, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const rv = db.prepare('SELECT * FROM project_feedback_reviews WHERE id = ?').get(reviewId);
  if (!rv) return { ok: false, status: 404, error: 'Feedback review not found.' };
  const project = db.prepare('SELECT status FROM projects WHERE id = ?').get(rv.project_id);
  const allowPublic = Boolean(publicVisible && project?.status === 'COMPLETED');

  db.prepare(`UPDATE project_feedback_reviews SET admin_response = ?, public_visible = ?, updated_at = ? WHERE id = ?`).run(
    String(adminResponse || '').trim(),
    allowPublic ? 1 : 0,
    new Date().toISOString(),
    reviewId
  );
  recordAdminActivity(db, { actorEmail: adminEmail, action: 'FEEDBACK_REVIEW_UPDATED', affectedRecord: reviewId, newState: { allowPublic } });
  return { ok: true, review: db.prepare('SELECT * FROM project_feedback_reviews WHERE id = ?').get(reviewId) };
}

// ============================================================================
// MODULE 10 & 11 & 12 & 13 & 14: SUPPORT ACTIONS, ATTENDANCE, TASKS, RELEASES, ANALYTICS
// ============================================================================
export function adminManageSupportTicketLifecycle(ticketId, { action, assignedToEmail = '', note = '' }, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const t = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticketId);
  if (!t) return { ok: false, status: 404, error: 'Support ticket not found.' };

  const act = String(action || '').toUpperCase();
  const statusMap = {
    ASSIGN: 'IN_PROGRESS',
    ESCALATE: 'IN_PROGRESS',
    REQUEST_INFO: 'OPEN',
    RESOLVE: 'RESOLVED',
    REOPEN: 'OPEN'
  };
  const nextStatus = statusMap[act] || t.status;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE support_tickets
    SET status = ?, assigned_to_email = COALESCE(NULLIF(?, ''), assigned_to_email),
        admin_response = CASE WHEN ? != '' THEN ? ELSE admin_response END,
        resolved_at = CASE WHEN ? = 'RESOLVED' THEN ? ELSE resolved_at END,
        updated_at = ?
    WHERE id = ?
  `).run(nextStatus, assignedToEmail, note, note, nextStatus, now, now, ticketId);

  db.prepare(`
    INSERT INTO support_ticket_history (id, ticket_id, action, actor_email, actor_role, note, created_at)
    VALUES (?, ?, ?, ?, 'ADMIN', ?, ?)
  `).run(`STH-${Date.now().toString(36).toUpperCase()}`, ticketId, act, adminEmail, note, now);

  createNotification(db, {
    recipientEmail: t.client_email,
    recipientRole: 'CLIENT',
    eventType: 'SUPPORT_TICKET_UPDATED',
    title: `Support Ticket ${act} (${ticketId})`,
    message: note || `Ticket moved to ${nextStatus}.`,
    entityType: 'support',
    entityId: ticketId,
    env,
    mailTransport
  });

  return { ok: true, ticket: db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticketId) };
}

export function employeeCheckInOut(session, { action, availabilityStatus = 'AVAILABLE', notes = '' }, dbPath = null) {
  const db = getDb(dbPath);
  const emp = getEmployeeByEmail(session.email, dbPath);
  if (!emp) return { ok: false, status: 403, error: 'Forbidden: Active employee account required.' };

  // Server-authoritative timestamp ONLY (ignores any client timestamp fields)
  const now = new Date().toISOString();
  const workDate = now.split('T')[0];
  const act = String(action || 'CHECK_IN').toUpperCase();

  if (act === 'CHECK_IN') {
    const id = `ATT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    db.prepare(`
      INSERT INTO employee_attendance (id, employee_id, employee_email, work_date, check_in_at, availability_status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, emp.id, emp.email, workDate, now, availabilityStatus, String(notes || '').trim(), now);
    db.prepare(`UPDATE employees SET availability_status = ?, updated_at = ? WHERE id = ?`).run(availabilityStatus, now, emp.id);
    logAudit(db, emp.email, 'EMPLOYEE_CHECK_IN', `Checked in ${workDate} at ${now}`);
    return { ok: true, record: db.prepare('SELECT * FROM employee_attendance WHERE id = ?').get(id) };
  }

  if (act === 'CHECK_OUT') {
    const open = db.prepare(`SELECT * FROM employee_attendance WHERE employee_id = ? AND check_out_at IS NULL ORDER BY created_at DESC LIMIT 1`).get(emp.id);
    if (!open) return { ok: false, status: 400, error: 'No active check-in session found to check out.' };
    const mins = Math.max(0, Math.round((Date.parse(now) - Date.parse(open.check_in_at)) / 60_000));
    db.prepare(`UPDATE employee_attendance SET check_out_at = ?, working_minutes = ?, availability_status = 'OFFLINE' WHERE id = ?`).run(now, mins, open.id);
    logAudit(db, emp.email, 'EMPLOYEE_CHECK_OUT', `Checked out (${mins} mins)`);
    return { ok: true, record: db.prepare('SELECT * FROM employee_attendance WHERE id = ?').get(open.id) };
  }

  return { ok: false, status: 400, error: 'Action must be CHECK_IN or CHECK_OUT.' };
}

export function submitOrReviewLeaveRequest(session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const now = new Date().toISOString();

  if (isAdmin && payload.leaveId && payload.decision) {
    const lv = db.prepare('SELECT * FROM employee_leave_requests WHERE id = ?').get(payload.leaveId);
    if (!lv) return { ok: false, status: 404, error: 'Leave request not found.' };
    const status = String(payload.decision).toUpperCase() === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    db.prepare(`UPDATE employee_leave_requests SET status = ?, admin_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?`).run(
      status, String(payload.adminNote || ''), session.email, now, lv.id
    );
    recordAdminActivity(db, { actorEmail: session.email, action: `LEAVE_${status}`, affectedRecord: lv.id, newState: { status } });
    return { ok: true, leave: db.prepare('SELECT * FROM employee_leave_requests WHERE id = ?').get(lv.id) };
  }

  const emp = getEmployeeByEmail(session.email, dbPath);
  if (!emp) return { ok: false, status: 403, error: 'Forbidden: Employee profile required.' };
  const id = `LVE-${Date.now().toString(36).toUpperCase()}`;
  db.prepare(`
    INSERT INTO employee_leave_requests (id, employee_id, employee_email, start_date, end_date, reason, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)
  `).run(id, emp.id, emp.email, String(payload.startDate || now.split('T')[0]), String(payload.endDate || now.split('T')[0]), String(payload.reason || 'Personal leave').trim(), now);
  return { ok: true, leave: db.prepare('SELECT * FROM employee_leave_requests WHERE id = ?').get(id) };
}

export function manageProjectTask(projectId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session.email, dbPath);
  const team = JSON.parse(project.assigned_team_json || '[]');
  const isAssignedEmp = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));
  const now = new Date().toISOString();

  if (payload.taskId) {
    if (!isAdmin && !isAssignedEmp) return { ok: false, status: 403, error: 'Forbidden: Task restricted.' };
    const task = db.prepare('SELECT * FROM project_tasks WHERE id = ? AND project_id = ?').get(payload.taskId, projectId);
    if (!task) return { ok: false, status: 404, error: 'Task not found.' };

    const attRes = sanitizeAttachments(payload.attachments || []);
    if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

    const nextStatus = payload.status ? String(payload.status).toUpperCase() : task.status;
    const nextProg = payload.progressPercent !== undefined ? Math.max(0, Math.min(100, Number(payload.progressPercent))) : Number(task.progress_percent || 0);
    const nextBlocker = payload.blockerNote !== undefined ? String(payload.blockerNote).trim() : task.blocker_note;
    const nextAdminRev = isAdmin && payload.adminReviewStatus ? String(payload.adminReviewStatus).toUpperCase() : task.admin_review_status;

    db.prepare(`
      UPDATE project_tasks
      SET status = ?, progress_percent = ?, blocker_note = ?, admin_review_status = ?, updated_at = ?
      WHERE id = ?
    `).run(nextStatus, nextProg, nextBlocker, nextAdminRev, now, task.id);

    db.prepare(`
      INSERT INTO task_history (id, task_id, project_id, action, actor_email, actor_role, comment, attachments_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `TH-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex')}`,
      task.id, projectId, String(payload.action || 'TASK_UPDATED'), session.email, session.role,
      String(payload.comment || nextBlocker || `Status=${nextStatus}, Progress=${nextProg}%`), JSON.stringify(attRes.files), now
    );

    return { ok: true, task: db.prepare('SELECT * FROM project_tasks WHERE id = ?').get(task.id) };
  }

  if (!isAdmin) return { ok: false, status: 403, error: 'Forbidden: Only administrator creates/assigns tasks.' };
  const title = String(payload.title || '').trim();
  if (title.length < 2) return { ok: false, status: 400, error: 'Task title is required (minimum 2 characters).' };

  const requestedEmpId = String(payload.employeeId || project.assigned_employee_id || '').trim();
  if (!requestedEmpId) {
    return { ok: false, status: 400, error: 'Please select an employee from the directory to assign this task.' };
  }

  // Resolve either an existing employees row OR an active staff/worker account from users
  let targetEmp = db.prepare('SELECT * FROM employees WHERE id = ?').get(requestedEmpId);
  if (!targetEmp) {
    const userStaff = db.prepare(`SELECT * FROM users WHERE id = ? AND LOWER(role) IN ('employee','worker') AND status = 'Active'`).get(requestedEmpId);
    if (!userStaff) {
      return { ok: false, status: 404, error: `Selected employee (${requestedEmpId}) was not found or is not Active.` };
    }
    const provisioned = adminUpsertEmployee(
      { name: userStaff.name, email: userStaff.email, phone: userStaff.phone || '', availabilityStatus: 'AVAILABLE' },
      session.email,
      dbPath,
      env
    );
    if (!provisioned.ok) return { ok: false, status: 400, error: provisioned.error };
    targetEmp = db.prepare('SELECT * FROM employees WHERE id = ?').get(provisioned.employee.id);
  }

  const dueDate = payload.dueDate ? String(payload.dueDate).trim() : null;
  if (dueDate && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(Date.parse(dueDate)))) {
    return { ok: false, status: 400, error: 'Invalid deadline format. Use YYYY-MM-DD.' };
  }

  const allowedPriorities = new Set(['Low', 'Medium', 'High', 'Critical']);
  const priority = allowedPriorities.has(String(payload.priority || 'Medium')) ? String(payload.priority || 'Medium') : 'Medium';

  const taskId = `TSK-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO project_tasks (id, project_id, employee_id, title, description, status, due_date, priority, instructions, progress_percent, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'TODO', ?, ?, ?, 0, ?, ?)
  `).run(
    taskId, projectId, targetEmp.id, title, String(payload.description || '').trim(),
    dueDate, priority, String(payload.instructions || '').trim(), now, now
  );

  db.prepare(`
    INSERT INTO task_history (id, task_id, project_id, action, actor_email, actor_role, comment, attachments_json, created_at)
    VALUES (?, ?, ?, 'TASK_CREATED', ?, 'ADMIN', ?, '[]', ?)
  `).run(
    `TH-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex')}`,
    taskId, projectId, session.email, `Assigned to ${targetEmp.name} (${targetEmp.email}), priority=${priority}`, now
  );

  createNotification(db, {
    recipientEmail: targetEmp.email,
    recipientRole: 'EMPLOYEE',
    eventType: 'TASK_ASSIGNED',
    title: `New Task Assigned: ${title}`,
    message: `Project ${project.project_name} (${priority}${dueDate ? `, due ${dueDate}` : ''}).`,
    entityType: 'project',
    entityId: projectId,
    recipientName: targetEmp.name,
    env,
    mailTransport
  });

  recordAdminActivity(db, {
    actorEmail: session.email,
    action: 'PROJECT_TASK_ASSIGNED',
    affectedRecord: `${projectId}:${taskId}`,
    newState: { employeeId: targetEmp.id, employeeEmail: targetEmp.email, title, priority, dueDate }
  });

  return { ok: true, task: db.prepare('SELECT * FROM project_tasks WHERE id = ?').get(taskId) };
}

export async function adminManageCodeRelease(projectId, payload, adminEmail, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT id, project_name FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const versionTag = String(payload.versionTag || '').trim();
  const releaseNotes = String(payload.releaseNotes || '').trim();
  if (versionTag.length < 2) return { ok: false, status: 400, error: 'Release version tag (e.g. v1.0.1) is required.' };
  if (releaseNotes.length < 3) return { ok: false, status: 400, error: 'Release notes are required (minimum 3 characters).' };

  if ((payload.activate || payload.rollbackTargetId || payload.triggerVercelDeploy) && payload.productionApproved !== true) {
    return { ok: false, status: 400, error: 'Explicit administrator production approval confirmation is required to activate, deploy, or roll back a release.' };
  }

  let rollbackSource = null;
  if (payload.rollbackTargetId) {
    rollbackSource = db.prepare('SELECT * FROM project_code_releases WHERE id = ? AND project_id = ?').get(payload.rollbackTargetId, projectId);
    if (!rollbackSource) {
      return { ok: false, status: 404, error: 'Target rollback release version not found for this project.' };
    }
  }

  const latestRepo = db.prepare('SELECT repo_url, branch, commit_sha FROM project_repo_submissions WHERE project_id = ? ORDER BY created_at DESC LIMIT 1').get(projectId);
  const repoUrl = String(payload.repoUrl || rollbackSource?.github_repo_url || latestRepo?.repo_url || '').trim();
  const branch = String(payload.branch || rollbackSource?.branch || latestRepo?.branch || 'main').trim();

  let commitSha = String(payload.commitSha || rollbackSource?.commit_sha || '').trim();
  let deploymentUrl = String(payload.deploymentUrl || rollbackSource?.deployment_url || '').trim();
  let vercelDeploymentId = String(rollbackSource?.vercel_deployment_id || '');
  let providerStatus = 'LOCAL_REGISTRY_ONLY';
  let verificationDetail = 'No external GitHub/Vercel verification triggered.';

  if (repoUrl) {
    const ghRes = await verifyGithubRepositoryAccess({ repoUrl, branch, env });
    if (!ghRes.ok) return { ok: false, status: ghRes.status || 400, error: ghRes.error };
    if (ghRes.accessVerified) {
      providerStatus = 'GITHUB_VERIFIED';
      commitSha = commitSha || ghRes.commitSha || '';
      verificationDetail = `GitHub verified (${ghRes.visibility} repo, branch ${ghRes.branch}, commit ${(commitSha || '').slice(0, 8)}).`;
    } else {
      providerStatus = ghRes.verificationStatus || 'GITHUB_UNVERIFIED';
      verificationDetail = ghRes.message || 'GitHub repository could not be verified automatically.';
    }
  } else {
    verificationDetail = 'No GitHub repo URL linked; registered manually by admin.';
  }

  if (payload.triggerVercelDeploy) {
    const parsedGh = repoUrl ? new URL(repoUrl).pathname.replace(/^\//, '').split('/') : [];
    const vcRes = await verifyOrCreateVercelDeployment({
      projectName: project.project_name,
      githubOwner: parsedGh[0] || '',
      githubRepo: parsedGh[1] || '',
      branch,
      env
    });
    if (!vcRes.ok) {
      return {
        ok: false,
        status: vcRes.status || 503,
        integrationRequired: vcRes.status === 503,
        requiredEnvVars: ['VERCEL_TOKEN', 'VERCEL_TEAM_ID'],
        error: vcRes.error
      };
    }
    vercelDeploymentId = vcRes.deploymentId;
    deploymentUrl = vcRes.previewUrl || deploymentUrl;
    providerStatus = `VERCEL_${vcRes.readyState || 'QUEUED'}`;
    verificationDetail = `Vercel deployment ${vercelDeploymentId} state=${vcRes.readyState}. ${verificationDetail}`;
  }

  const id = `REL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  if (payload.activate || payload.rollbackTargetId) {
    db.prepare('UPDATE project_code_releases SET is_active_release = 0 WHERE project_id = ?').run(projectId);
  }
  db.prepare(`
    INSERT INTO project_code_releases (
      id, project_id, submission_id, version_tag, branch, commit_sha, pr_reference,
      release_notes, deployment_url, rollback_target_id, is_active_release,
      provider_status, verification_detail, github_repo_url, vercel_deployment_id, approved_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, projectId, payload.submissionId || null, versionTag, branch, commitSha,
    String(payload.prReference || ''), releaseNotes, deploymentUrl,
    payload.rollbackTargetId || null, (payload.activate || payload.rollbackTargetId) ? 1 : 0,
    providerStatus, verificationDetail, repoUrl, vercelDeploymentId, adminEmail, now
  );

  recordAdminActivity(db, {
    actorEmail: adminEmail,
    action: payload.rollbackTargetId ? 'CODE_RELEASE_ROLLBACK' : 'CODE_RELEASE_CREATED',
    affectedRecord: `${projectId}:${id}`,
    newState: { versionTag, commitSha, providerStatus, vercelDeploymentId }
  });
  return { ok: true, release: db.prepare('SELECT * FROM project_code_releases WHERE id = ?').get(id) };
}

export function getAssignableEnterpriseDirectory(dbPath = null) {
  const db = getDb(dbPath);
  const directoryEmployees = db.prepare(`SELECT id, name, email, phone, availability_status, status FROM employees WHERE status = 'Active' ORDER BY name ASC`).all();
  const knownEmails = new Set(directoryEmployees.map((e) => e.email.toLowerCase()));
  const activeWorkerUsers = db
    .prepare(`SELECT id, name, email, phone, role, status FROM users WHERE LOWER(role) IN ('employee','worker') AND status = 'Active' ORDER BY name ASC`)
    .all()
    .filter((u) => !knownEmails.has(u.email.toLowerCase()));

  const combinedStaff = [
    ...directoryEmployees.map((e) => ({ id: e.id, name: e.name, email: e.email, source: 'EMPLOYEES_DIRECTORY', availability: e.availability_status })),
    ...activeWorkerUsers.map((u) => ({ id: u.id, name: u.name, email: u.email, source: 'ACTIVE_STAFF_USER', availability: 'AVAILABLE' }))
  ];

  const projects = db.prepare('SELECT id, project_name, client_email, total_price_inr, status, assigned_employee_id FROM projects ORDER BY updated_at DESC').all();
  const orders = db.prepare('SELECT id, project_name, customer_name, customer_email, total_amount_inr, status FROM orders ORDER BY created_at DESC LIMIT 25').all();
  return { ok: true, staff: combinedStaff, projects, orders };
}

export function getEmployeePerformanceAnalytics(session, targetEmployeeId = '', dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  if (String(session?.role || '').toUpperCase() === 'CLIENT' && !isAdmin) {
    return { ok: false, status: 403, error: 'Forbidden: Customers cannot view internal employee performance analytics.' };
  }

  let empRows = [];
  if (isAdmin) {
    empRows = targetEmployeeId
      ? db.prepare('SELECT * FROM employees WHERE id = ?').all(targetEmployeeId)
      : db.prepare('SELECT * FROM employees ORDER BY created_at DESC').all();
  } else {
    const selfEmp = getEmployeeByEmail(session.email, dbPath);
    if (!selfEmp) return { ok: true, metrics: [] };
    if (targetEmployeeId && targetEmployeeId !== selfEmp.id) {
      return { ok: false, status: 403, error: 'Forbidden: Employees can only view their own performance metrics.' };
    }
    empRows = [selfEmp];
  }

  const metrics = empRows.map((emp) => {
    const projs = db.prepare(`SELECT * FROM projects WHERE assigned_employee_id = ? OR assigned_team_json LIKE ?`).all(emp.id, `%${emp.id}%`);
    const completedProjs = projs.filter((p) => p.status === 'COMPLETED');
    const tasks = db.prepare('SELECT * FROM project_tasks WHERE employee_id = ?').all(emp.id);
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED' || t.status === 'SUBMITTED');
    const missedDeadlines = tasks.filter((t) => t.status !== 'COMPLETED' && t.due_date && Date.parse(t.due_date) < Date.now()).length;
    const repos = db.prepare('SELECT admin_review_status FROM project_repo_submissions WHERE employee_id = ?').all(emp.id);
    const approvedRepos = repos.filter((r) => r.admin_review_status === 'APPROVED').length;
    const repoApprovalRate = repos.length > 0 ? Math.round((approvedRepos / repos.length) * 100) : 100;
    const revisions = projs.reduce((sum, p) => sum + db.prepare('SELECT COUNT(*) as c FROM revision_requests WHERE project_id = ?').get(p.id).c, 0);
    const payouts = db.prepare('SELECT COALESCE(SUM(payout_amount_inr), 0) as paid FROM employee_payouts WHERE employee_id = ? AND payout_status = \'PAID\'').get(emp.id).paid;
    const totalAgreedComp = projs.reduce((s, p) => s + Number(p.employee_share_inr || 0), 0);

    return {
      employeeId: emp.id,
      name: emp.name,
      email: emp.email,
      assignedProjects: projs.length,
      completedProjects: completedProjs.length,
      completedTasks: completedTasks.length,
      totalTasks: tasks.length,
      missedDeadlines,
      repoSubmissionsCount: repos.length,
      repoApprovalRatePercent: repoApprovalRate,
      revisionFrequency: revisions,
      qualityRating: Number(emp.performance_rating || 4.8),
      agreedCompensationInr: totalAgreedComp,
      paidCompensationInr: Number(payouts),
      explainabilityNote: 'Evaluated across delivery quality, code approval rate, deadline adherence & customer feedback — never speed alone.'
    };
  });

  return { ok: true, metrics };
}
