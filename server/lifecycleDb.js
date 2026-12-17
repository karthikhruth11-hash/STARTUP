import crypto from 'node:crypto';
import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { sendLifecycleEmail } from './otpEngine.js';
import { emitRealtimeEventToEmails } from './realtimeBus.js';
import { getAuthorizedChatParticipants, initPlatformV2Tables, recordWebhookEventIfNew } from './platformV2Db.js';
import { appendPaymentLedgerEntry, appendVerificationHistory, detectEvidenceDuplicates } from './paymentSecurityEngine.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';

const SAFE_ATTACHMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'application/json',
  'text/plain',
  'text/markdown',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

const FORBIDDEN_EXTENSIONS = ['.html', '.htm', '.svg', '.js', '.mjs', '.cjs', '.exe', '.bat', '.cmd', '.sh', '.ps1', '.php'];

export function initLifecycleTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_financial_settings (
      id TEXT PRIMARY KEY,
      employee_share_percent REAL NOT NULL DEFAULT 30,
      company_share_percent REAL NOT NULL DEFAULT 70,
      default_advance_percent REAL NOT NULL DEFAULT 10,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_enquiries (
      id TEXT PRIMARY KEY,
      client_user_id TEXT,
      client_email TEXT NOT NULL,
      client_name TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      whatsapp_phone TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      project_name TEXT NOT NULL,
      project_category TEXT NOT NULL,
      project_description TEXT NOT NULL,
      main_purpose TEXT NOT NULL DEFAULT '',
      target_audience TEXT NOT NULL DEFAULT '',
      existing_url TEXT NOT NULL DEFAULT '',
      reference_urls_json TEXT NOT NULL DEFAULT '[]',
      initial_requirements_json TEXT NOT NULL DEFAULT '{}',
      expected_budget TEXT NOT NULL DEFAULT '',
      preferred_delivery_date TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Standard',
      additional_requirements TEXT NOT NULL DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      admin_evaluation_json TEXT NOT NULL DEFAULT '{}',
      quotation_json TEXT NOT NULL DEFAULT '{}',
      project_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      profile_photo TEXT NOT NULL DEFAULT '',
      education TEXT NOT NULL DEFAULT '',
      experience_years REAL NOT NULL DEFAULT 1,
      skills_json TEXT NOT NULL DEFAULT '[]',
      qualifications TEXT NOT NULL DEFAULT '',
      certifications_json TEXT NOT NULL DEFAULT '[]',
      portfolio_url TEXT NOT NULL DEFAULT '',
      github_url TEXT NOT NULL DEFAULT '',
      linkedin_url TEXT NOT NULL DEFAULT '',
      previous_projects_json TEXT NOT NULL DEFAULT '[]',
      preferred_tech_json TEXT NOT NULL DEFAULT '[]',
      availability_status TEXT NOT NULL DEFAULT 'AVAILABLE',
      performance_rating REAL NOT NULL DEFAULT 4.8,
      completed_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      enquiry_id TEXT UNIQUE,
      client_user_id TEXT,
      client_email TEXT NOT NULL,
      client_name TEXT NOT NULL,
      project_name TEXT NOT NULL,
      project_category TEXT NOT NULL,
      total_price_inr INTEGER NOT NULL,
      advance_percent REAL NOT NULL DEFAULT 10,
      advance_amount_inr INTEGER NOT NULL,
      remaining_amount_inr INTEGER NOT NULL,
      collected_amount_inr INTEGER NOT NULL DEFAULT 0,
      employee_share_percent REAL NOT NULL DEFAULT 30,
      company_share_percent REAL NOT NULL DEFAULT 70,
      employee_share_inr INTEGER NOT NULL,
      company_share_inr INTEGER NOT NULL,
      employee_payout_status TEXT NOT NULL DEFAULT 'PENDING_COMPLETION',
      status TEXT NOT NULL DEFAULT 'AWAITING_ADVANCE',
      employee_status TEXT NOT NULL DEFAULT 'Unassigned',
      progress_percent INTEGER NOT NULL DEFAULT 5,
      start_date TEXT,
      expected_delivery_date TEXT,
      actual_completion_date TEXT,
      assigned_employee_id TEXT,
      assigned_team_json TEXT NOT NULL DEFAULT '[]',
      approved_summary_for_employee TEXT NOT NULL DEFAULT '',
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      admin_instructions TEXT NOT NULL DEFAULT '',
      deliverables_json TEXT NOT NULL DEFAULT '{}',
      client_feedback_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_specifications (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL UNIQUE,
      client_email TEXT NOT NULL,
      design_json TEXT NOT NULL DEFAULT '{}',
      pages_json TEXT NOT NULL DEFAULT '[]',
      functional_json TEXT NOT NULL DEFAULT '{}',
      technical_json TEXT NOT NULL DEFAULT '{}',
      additional_json TEXT NOT NULL DEFAULT '{}',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      confirmed_by_client INTEGER NOT NULL DEFAULT 0,
      spec_document_markdown TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'SUBMITTED',
      admin_clarification_note TEXT NOT NULL DEFAULT '',
      submitted_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_payments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      payment_type TEXT NOT NULL DEFAULT 'ADVANCE_10',
      gateway TEXT NOT NULL DEFAULT 'upi_qr',
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      gateway_signature TEXT,
      utr_number TEXT NOT NULL DEFAULT '',
      idempotency_key TEXT UNIQUE,
      amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'CREATED',
      verified_by_server INTEGER NOT NULL DEFAULT 0,
      receipt_number TEXT,
      failure_reason TEXT NOT NULL DEFAULT '',
      refund_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      verified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS project_milestones (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING',
      visible_to_client INTEGER NOT NULL DEFAULT 1,
      due_date TEXT,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS project_tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      employee_id TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'TODO',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      due_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS private_messages (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      enquiry_id TEXT,
      channel_type TEXT NOT NULL,
      sender_user_id TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      recipient_user_id TEXT,
      body TEXT NOT NULL,
      attachments_json TEXT NOT NULL DEFAULT '[]',
      is_read INTEGER NOT NULL DEFAULT 0,
      read_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revision_requests (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      requested_change TEXT NOT NULL,
      explanation TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      is_paid_scope_change INTEGER NOT NULL DEFAULT 0,
      additional_price_inr INTEGER NOT NULL DEFAULT 0,
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_payouts (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      employee_email TEXT NOT NULL,
      project_total_inr INTEGER NOT NULL,
      employee_share_percent REAL NOT NULL,
      company_share_percent REAL NOT NULL,
      employee_share_inr INTEGER NOT NULL,
      company_share_inr INTEGER NOT NULL,
      payout_amount_inr INTEGER NOT NULL,
      payout_status TEXT NOT NULL DEFAULT 'PENDING',
      payment_method TEXT NOT NULL DEFAULT 'UPI',
      transaction_reference TEXT NOT NULL DEFAULT '',
      paid_at TEXT,
      approved_by TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_user_id TEXT,
      recipient_email TEXT NOT NULL,
      recipient_role TEXT NOT NULL,
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      entity_type TEXT,
      entity_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      email_dispatched INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_enquiries_email ON project_enquiries (client_email);
    CREATE INDEX IF NOT EXISTS idx_projects_client ON projects (client_email);
    CREATE INDEX IF NOT EXISTS idx_projects_emp ON projects (assigned_employee_id);
    CREATE INDEX IF NOT EXISTS idx_messages_proj_chan ON private_messages (project_id, channel_type);
    CREATE INDEX IF NOT EXISTS idx_notifications_email ON notifications (recipient_email, is_read);
  `);

  const fin = db.prepare(`SELECT id FROM company_financial_settings WHERE id = 'default'`).get();
  if (!fin) {
    db.prepare(`
      INSERT INTO company_financial_settings (id, employee_share_percent, company_share_percent, default_advance_percent, updated_at)
      VALUES ('default', 30, 70, 0, ?)
    `).run(new Date().toISOString());
  }

  initPlatformV2Tables(db);
}

export function sanitizeAttachments(rawFiles) {
  if (!Array.isArray(rawFiles)) return { ok: true, files: [] };
  if (rawFiles.length > 6) {
    return { ok: false, error: 'Maximum 6 attachments are allowed per submission.' };
  }

  const sanitized = [];
  for (const item of rawFiles) {
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name || 'attachment').replace(/[^\w.\- ()]/g, '_').slice(0, 120);
    const lowerName = name.toLowerCase();
    if (FORBIDDEN_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      return { ok: false, error: `File type not permitted for "${name}".` };
    }

    const mimeType = String(item.type || item.mimeType || 'application/octet-stream').toLowerCase().trim();
    if (mimeType && mimeType !== 'application/octet-stream' && !SAFE_ATTACHMENT_MIME_TYPES.has(mimeType)) {
      return { ok: false, error: `Unsupported MIME type "${mimeType}" for "${name}". Allowed: PDF, PNG, JPG, WEBP, TXT, ZIP.` };
    }

    const dataUrl = String(item.dataUrl || item.content || '');
    if (dataUrl.length > 10.5 * 1024 * 1024) {
      return { ok: false, error: `Attachment "${name}" exceeds the 8 MB upload limit.` };
    }
    if (dataUrl && (dataUrl.includes('<script') || dataUrl.startsWith('data:text/html') || dataUrl.startsWith('data:image/svg'))) {
      return { ok: false, error: `Disallowed active content detected in "${name}".` };
    }

    sanitized.push({
      id: item.id || `att_${crypto.randomBytes(4).toString('hex')}`,
      name,
      type: mimeType || 'application/octet-stream',
      size: Number(item.size || dataUrl.length || 0),
      dataUrl
    });
  }
  return { ok: true, files: sanitized };
}

export function createNotification(db, { recipientEmail, recipientRole = 'CLIENT', recipientUserId = null, eventType, title, message, entityType = 'project', entityId = '', recipientName = 'User', env = process.env, mailTransport = null, dispatchEmail = true }) {
  const cleanEmail = String(recipientEmail || '').trim().toLowerCase();
  if (!cleanEmail) return null;

  const id = `NTF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO notifications (id, recipient_user_id, recipient_email, recipient_role, event_type, title, message, entity_type, entity_id, is_read, email_dispatched, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
  `).run(id, recipientUserId, cleanEmail, recipientRole, eventType, title, message, entityType, String(entityId || ''), now);

  emitRealtimeEventToEmails([cleanEmail], 'notification:new', {
    id,
    eventType,
    title,
    message,
    entityType,
    entityId: String(entityId || ''),
    isRead: false,
    createdAt: now
  });

  if (dispatchEmail) {
    // Dispatch asynchronously without failing primary transaction if provider is temporarily offline
    Promise.resolve(
      sendLifecycleEmail({ to: cleanEmail, title, message, recipientName, env, mailTransport })
    )
      .then((res) => {
        if (res?.ok) {
          try {
            db.prepare('UPDATE notifications SET email_dispatched = 1 WHERE id = ?').run(id);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // ignore background email error
      });
  }
  return id;
}

function serializeEnquiryRow(row) {
  return {
    id: row.id,
    clientUserId: row.client_user_id,
    clientEmail: row.client_email,
    clientName: row.client_name,
    companyName: row.company_name,
    whatsappPhone: row.whatsapp_phone,
    country: row.country,
    city: row.city,
    projectName: row.project_name,
    projectCategory: row.project_category,
    projectDescription: row.project_description,
    mainPurpose: row.main_purpose,
    targetAudience: row.target_audience,
    existingUrl: row.existing_url,
    referenceUrls: JSON.parse(row.reference_urls_json || '[]'),
    initialRequirements: JSON.parse(row.initial_requirements_json || '{}'),
    expectedBudget: row.expected_budget,
    preferredDeliveryDate: row.preferred_delivery_date,
    priority: row.priority,
    additionalRequirements: row.additional_requirements,
    attachments: JSON.parse(row.attachments_json || '[]'),
    status: row.status,
    adminEvaluation: JSON.parse(row.admin_evaluation_json || '{}'),
    quotation: JSON.parse(row.quotation_json || '{}'),
    projectId: row.project_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function serializeEmployeeRow(row, db = null) {
  let activeWorkload = 0;
  if (db) {
    activeWorkload = db.prepare(`
      SELECT COUNT(*) as cnt FROM projects
      WHERE (assigned_employee_id = ? OR assigned_team_json LIKE ?)
        AND status NOT IN ('COMPLETED', 'CANCELLED')
    `).get(row.id, `%${row.id}%`)?.cnt || 0;
  }
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    profilePhoto: row.profile_photo,
    education: row.education,
    experienceYears: Number(row.experience_years || 0),
    skills: JSON.parse(row.skills_json || '[]'),
    qualifications: row.qualifications,
    certifications: JSON.parse(row.certifications_json || '[]'),
    portfolioUrl: row.portfolio_url,
    githubUrl: row.github_url,
    linkedinUrl: row.linkedin_url,
    previousProjects: JSON.parse(row.previous_projects_json || '[]'),
    preferredTech: JSON.parse(row.preferred_tech_json || '[]'),
    availabilityStatus: row.availability_status,
    performanceRating: Number(row.performance_rating || 4.8),
    completedCount: Number(row.completed_count || 0),
    activeWorkload: Number(activeWorkload),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// ============================================================================
// MODULE 2: CLIENT PROJECT ENQUIRY SUBMISSION (FORM 1 — BEFORE PAYMENT)
// ============================================================================
export function submitProjectEnquiry(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const clientName = String(payload.clientName || session?.name || '').trim();
  const clientEmail = String(session?.email || payload.clientEmail || '').trim().toLowerCase();
  const projectName = String(payload.projectName || '').trim();
  const projectCategory = String(payload.projectCategory || '').trim();
  const projectDescription = String(payload.projectDescription || '').trim();

  if (!clientName || !clientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clientEmail)) {
    return { ok: false, status: 400, error: 'Valid client name and email address are required.' };
  }
  if (!projectName || !projectCategory || !projectDescription) {
    return { ok: false, status: 400, error: 'Project name, category, and project description are required.' };
  }

  const attRes = sanitizeAttachments(payload.attachments || []);
  if (!attRes.ok) {
    return { ok: false, status: 400, error: attRes.error };
  }

  const id = `ENQ-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const now = new Date().toISOString();

  const initialRequirements = {
    problemSolved: String(payload.problemSolved || '').trim(),
    mainFeatures: String(payload.mainFeatures || '').trim(),
    expectedPages: String(payload.expectedPages || '').trim(),
    needsAdminDashboard: Boolean(payload.needsAdminDashboard),
    needsAuth: Boolean(payload.needsAuth),
    needsPayment: Boolean(payload.needsPayment),
    needsAi: Boolean(payload.needsAi),
    needsDatabase: Boolean(payload.needsDatabase),
    needsHosting: Boolean(payload.needsHosting)
  };

  const referenceUrls = Array.isArray(payload.referenceUrls)
    ? payload.referenceUrls.map((u) => String(u).trim()).filter(Boolean)
    : String(payload.referenceUrls || '')
        .split(/[\n,]/)
        .map((u) => u.trim())
        .filter(Boolean);

  db.prepare(`
    INSERT INTO project_enquiries (
      id, client_user_id, client_email, client_name, company_name, whatsapp_phone, country, city,
      project_name, project_category, project_description, main_purpose, target_audience,
      existing_url, reference_urls_json, initial_requirements_json, expected_budget,
      preferred_delivery_date, priority, additional_requirements, attachments_json,
      status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?, ?)
  `).run(
    id,
    session?.user_id || null,
    clientEmail,
    clientName,
    String(payload.companyName || '').trim(),
    String(payload.whatsappPhone || '').trim(),
    String(payload.country || '').trim(),
    String(payload.city || '').trim(),
    projectName,
    projectCategory,
    projectDescription,
    String(payload.mainPurpose || '').trim(),
    String(payload.targetAudience || '').trim(),
    String(payload.existingUrl || '').trim(),
    JSON.stringify(referenceUrls),
    JSON.stringify(initialRequirements),
    String(payload.expectedBudget || '').trim(),
    String(payload.preferredDeliveryDate || '').trim(),
    String(payload.priority || 'Standard').trim(),
    String(payload.additionalRequirements || '').trim(),
    JSON.stringify(attRes.files),
    now,
    now
  );

  logAudit(db, clientEmail, 'PROJECT_ENQUIRY_SUBMITTED', `Submitted enquiry ${id} (${projectName})`);

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'NEW_CLIENT_ENQUIRY',
      title: `New Project Enquiry: ${projectName}`,
      message: `${clientName} (${clientEmail}) submitted a new ${projectCategory} enquiry (${id}). Review scope and respond in Admin Dashboard.`,
      entityType: 'enquiry',
      entityId: id,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  createNotification(db, {
    recipientEmail: clientEmail,
    recipientRole: 'CLIENT',
    recipientUserId: session?.user_id || null,
    eventType: 'ENQUIRY_SUBMITTED',
    title: `Enquiry Received: ${projectName}`,
    message: `Your project enquiry (${id}) has been submitted and is now PENDING REVIEW. Advance payment will unlock once our lead architect reviews and approves your quotation.`,
    entityType: 'enquiry',
    entityId: id,
    recipientName: clientName,
    env,
    mailTransport
  });

  const saved = db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(id);
  return { ok: true, enquiry: serializeEnquiryRow(saved) };
}

export function getEnquiriesForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM project_enquiries ORDER BY created_at DESC').all().map(serializeEnquiryRow);
  }
  const role = String(session?.role || '').toUpperCase();
  if (role === 'EMPLOYEE') {
    return []; // Employees never see raw client enquiries / budgets / contact info
  }
  return db
    .prepare('SELECT * FROM project_enquiries WHERE LOWER(client_email) = LOWER(?) ORDER BY created_at DESC')
    .all(session.email)
    .map(serializeEnquiryRow);
}

// ============================================================================
// MODULE 3: ADMIN PROJECT REVIEW, EVALUATION & QUOTATION
// ============================================================================
export function adminReviewEnquiry(enquiryId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(enquiryId);
  if (!existing) return { ok: false, status: 404, error: 'Enquiry not found.' };

  const action = String(payload.action || '').toUpperCase().trim();
  const now = new Date().toISOString();

  const existingEval = JSON.parse(existing.admin_evaluation_json || '{}');
  const nextEval = {
    ...existingEval,
    technicalFeasibility: payload.technicalFeasibility ?? existingEval.technicalFeasibility ?? 'Feasible',
    requiredTechnologies: Array.isArray(payload.requiredTechnologies)
      ? payload.requiredTechnologies
      : typeof payload.requiredTechnologies === 'string'
        ? payload.requiredTechnologies.split(',').map((s) => s.trim()).filter(Boolean)
        : existingEval.requiredTechnologies || [],
    complexity: payload.complexity ?? existingEval.complexity ?? 'Medium',
    requiredSkills: Array.isArray(payload.requiredSkills)
      ? payload.requiredSkills
      : typeof payload.requiredSkills === 'string'
        ? payload.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean)
        : existingEval.requiredSkills || [],
    estimatedDays: Number(payload.estimatedDays ?? existingEval.estimatedDays ?? 14),
    expectedCostInr: Number(payload.expectedCostInr ?? existingEval.expectedCostInr ?? 0),
    profitabilityNotes: payload.profitabilityNotes ?? existingEval.profitabilityNotes ?? '',
    rejectionReason: payload.rejectionReason ?? existingEval.rejectionReason ?? '',
    infoRequestNote: payload.infoRequestNote ?? existingEval.infoRequestNote ?? '',
    meetingSlot: payload.meetingSlot ?? existingEval.meetingSlot ?? ''
  };

  if (action === 'REJECT') {
    db.prepare(`
      UPDATE project_enquiries SET status = 'REJECTED', admin_evaluation_json = ?, updated_at = ? WHERE id = ?
    `).run(JSON.stringify(nextEval), now, enquiryId);
    logAudit(db, adminEmail, 'ENQUIRY_REJECTED', `Rejected enquiry ${enquiryId}`);
    createNotification(db, {
      recipientEmail: existing.client_email,
      recipientRole: 'CLIENT',
      eventType: 'PROJECT_REJECTED',
      title: `Update on Your Project Enquiry: ${existing.project_name}`,
      message: nextEval.rejectionReason || `Your project enquiry (${enquiryId}) was not approved at this time.`,
      entityType: 'enquiry',
      entityId: enquiryId,
      recipientName: existing.client_name,
      env,
      mailTransport
    });
    return { ok: true, enquiry: serializeEnquiryRow(db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(enquiryId)) };
  }

  if (action === 'REQUEST_INFO') {
    db.prepare(`
      UPDATE project_enquiries SET status = 'MORE_INFO_REQUESTED', admin_evaluation_json = ?, updated_at = ? WHERE id = ?
    `).run(JSON.stringify(nextEval), now, enquiryId);
    logAudit(db, adminEmail, 'ENQUIRY_INFO_REQUESTED', `Requested additional details on ${enquiryId}`);
    createNotification(db, {
      recipientEmail: existing.client_email,
      recipientRole: 'CLIENT',
      eventType: 'INFO_REQUESTED',
      title: `Additional Information Requested: ${existing.project_name}`,
      message: nextEval.infoRequestNote || 'Please provide additional project details in your dashboard or reply to our architect.',
      entityType: 'enquiry',
      entityId: enquiryId,
      recipientName: existing.client_name,
      env,
      mailTransport
    });
    return { ok: true, enquiry: serializeEnquiryRow(db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(enquiryId)) };
  }

  if (action === 'REQUEST_MEETING') {
    db.prepare(`
      UPDATE project_enquiries SET status = 'MEETING_REQUESTED', admin_evaluation_json = ?, updated_at = ? WHERE id = ?
    `).run(JSON.stringify(nextEval), now, enquiryId);
    logAudit(db, adminEmail, 'ENQUIRY_MEETING_REQUESTED', `Requested consultation meeting for ${enquiryId}`);
    createNotification(db, {
      recipientEmail: existing.client_email,
      recipientRole: 'CLIENT',
      eventType: 'MEETING_REQUESTED',
      title: `Consultation Meeting Requested: ${existing.project_name}`,
      message: nextEval.meetingSlot ? `Suggested consultation slot: ${nextEval.meetingSlot}` : 'Our lead architect would like to schedule a discovery call before issuing the final quotation.',
      entityType: 'enquiry',
      entityId: enquiryId,
      recipientName: existing.client_name,
      env,
      mailTransport
    });
    return { ok: true, enquiry: serializeEnquiryRow(db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(enquiryId)) };
  }

  if (action === 'ACCEPT' || action === 'SEND_QUOTATION') {
    const totalPriceInr = Math.round(Number(payload.totalPriceInr || 0));
    if (!Number.isFinite(totalPriceInr) || totalPriceInr <= 0) {
      return { ok: false, status: 400, error: 'A valid positive Total Project Price (INR) is required to approve/send quotation.' };
    }

    const finSettings = db.prepare(`SELECT * FROM company_financial_settings WHERE id = 'default'`).get() || {
      employee_share_percent: 30,
      company_share_percent: 70,
      default_advance_percent: 10
    };

    const advancePercent = Number(payload.advancePercent ?? finSettings.default_advance_percent ?? 0);
    if (!Number.isFinite(advancePercent) || advancePercent < 0 || advancePercent > 100) {
      return { ok: false, status: 400, error: 'Advance percentage must be between 0 and 100.' };
    }

    const advanceAmountInr = Math.round((totalPriceInr * advancePercent) / 100);
    const remainingAmountInr = totalPriceInr - advanceAmountInr;
    const empSharePct = Number(payload.employeeSharePercent ?? finSettings.employee_share_percent ?? 30);
    if (!Number.isFinite(empSharePct) || empSharePct < 0 || empSharePct > 90) {
      return { ok: false, status: 400, error: 'Employee share percentage must be between 0 and 90.' };
    }
    const compSharePct = 100 - empSharePct;
    const empShareInr = Math.round((totalPriceInr * empSharePct) / 100);
    const compShareInr = totalPriceInr - empShareInr;
    const requireClientApproval = Boolean(payload.requireClientApproval || advancePercent === 0 || Array.isArray(payload.paymentSchedule));
    const initialQuotationStatus = requireClientApproval ? 'PENDING_CLIENT' : 'APPROVED';
    const initialProjectStatus = requireClientApproval ? 'QUOTED_PENDING_CLIENT' : 'AWAITING_ADVANCE';

    const toStringArray = (val) =>
      Array.isArray(val)
        ? val.map((x) => String(x).trim()).filter(Boolean)
        : typeof val === 'string'
          ? val.split(/[\n,]/).map((x) => x.trim()).filter(Boolean)
          : [];

      const quotation = {
      totalPriceInr,
      advancePercent,
      advanceAmountInr,
      remainingAmountInr,
      paymentSchedule: Array.isArray(payload.paymentSchedule) ? payload.paymentSchedule : [],
      estimatedDeliveryDate: String(payload.estimatedDeliveryDate || existing.preferred_delivery_date || '').trim(),
      scope: String(payload.scope || existing.project_description).trim(),
      includedFeatures: toStringArray(payload.includedFeatures),
      excludedFeatures: toStringArray(payload.excludedFeatures),
      includedRevisions: Number(payload.includedRevisions ?? 2),
      specialConditions: String(payload.specialConditions || '').trim(),
      approvedBy: adminEmail,
      approvedAt: now
    };

    db.exec('BEGIN IMMEDIATE');
    try {
      let projectId = existing.project_id;
      if (!projectId) {
        projectId = `PRJ-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
        db.prepare(`
          INSERT INTO projects (
            id, enquiry_id, client_user_id, client_email, client_name, project_name, project_category,
            total_price_inr, advance_percent, advance_amount_inr, remaining_amount_inr, collected_amount_inr,
            employee_share_percent, company_share_percent, employee_share_inr, company_share_inr,
            status, quotation_status, employee_status, progress_percent, expected_delivery_date,
            approved_summary_for_employee, required_skills_json, deliverables_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'Unassigned', 10, ?, ?, ?, ?, ?, ?)
        `).run(
          projectId,
          enquiryId,
          existing.client_user_id,
          existing.client_email,
          existing.client_name,
          existing.project_name,
          existing.project_category,
          totalPriceInr,
          advancePercent,
          advanceAmountInr,
          remainingAmountInr,
          empSharePct,
          compSharePct,
          empShareInr,
          compShareInr,
          initialProjectStatus,
          initialQuotationStatus,
          quotation.estimatedDeliveryDate || null,
          quotation.scope,
          JSON.stringify(nextEval.requiredSkills || []),
          JSON.stringify({ deliveryHistory: [] }),
          now,
          now
        );

        const defaultMilestones = [
          'Project Planning',
          'UI/UX Design',
          'Frontend Development',
          'Backend Development',
          'Database Integration',
          'Testing',
          'Client Review',
          'Revisions',
          'Final Delivery'
        ];
        const mStmt = db.prepare(`
          INSERT INTO project_milestones (id, project_id, title, description, sort_order, status, visible_to_client)
          VALUES (?, ?, ?, '', ?, 'PENDING', 1)
        `);
        defaultMilestones.forEach((mTitle, idx) => {
          mStmt.run(`MS-${projectId}-${idx + 1}`, projectId, mTitle, idx + 1);
        });

        const scheduleItems = Array.isArray(payload.paymentSchedule) && payload.paymentSchedule.length > 0
          ? payload.paymentSchedule
          : [
              ...(advancePercent > 0 ? [{ stageCode: 'KICKOFF', title: `Initial Kickoff Payment (${advancePercent}%)`, percentage: advancePercent }] : []),
              { stageCode: 'PRE_HANDOVER_80', title: `Pre-Handover Milestone (${advancePercent > 0 ? Math.max(0, 80 - advancePercent) : 80}%)`, percentage: advancePercent > 0 ? Math.max(0, 80 - advancePercent) : 80 },
              { stageCode: 'FINAL_20', title: 'Final Post-Handover Completion (20%)', percentage: 20 }
            ];
        const payMsStmt = db.prepare(`
          INSERT INTO project_payment_milestones (id, project_id, client_email, stage_code, title, percentage, amount_inr, payment_status, due_date, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)
        `);
        scheduleItems.forEach((item, idx) => {
          const pct = Math.max(0, Number(item.percentage || 0));
          const amt = item.amountInr !== undefined ? Math.round(Number(item.amountInr)) : Math.round((totalPriceInr * pct) / 100);
          payMsStmt.run(
            `PMS-${projectId}-${idx + 1}`,
            projectId,
            existing.client_email,
            String(item.stageCode || `MS_${idx + 1}`),
            String(item.title || `Milestone ${idx + 1}`),
            pct,
            amt,
            item.dueDate || quotation.estimatedDeliveryDate || null,
            now
          );
        });
      } else {
        db.prepare(`
          UPDATE projects
          SET total_price_inr = ?, advance_percent = ?, advance_amount_inr = ?, remaining_amount_inr = ?,
              employee_share_inr = ?, company_share_inr = ?, expected_delivery_date = COALESCE(?, expected_delivery_date),
              approved_summary_for_employee = ?, required_skills_json = ?, updated_at = ?
          WHERE id = ?
        `).run(
          totalPriceInr,
          advancePercent,
          advanceAmountInr,
          remainingAmountInr,
          empShareInr,
          compShareInr,
          quotation.estimatedDeliveryDate || null,
          quotation.scope,
          JSON.stringify(nextEval.requiredSkills || []),
          now,
          projectId
        );
      }

      db.prepare(`
        UPDATE project_enquiries
        SET status = 'ACCEPTED', admin_evaluation_json = ?, quotation_json = ?, project_id = ?, updated_at = ?
        WHERE id = ?
      `).run(JSON.stringify(nextEval), JSON.stringify(quotation), projectId, now, enquiryId);

      logAudit(db, adminEmail, 'ENQUIRY_ACCEPTED_QUOTED', `Accepted ${enquiryId} -> ${projectId} at ₹${totalPriceInr} (10% adv ₹${advanceAmountInr})`);
      db.exec('COMMIT');

      createNotification(db, {
        recipientEmail: existing.client_email,
        recipientRole: 'CLIENT',
        eventType: 'PROJECT_ACCEPTED_QUOTATION',
        title: `Project Accepted & Quotation Ready: ${existing.project_name}`,
        message: `Total Project Price: ₹${totalPriceInr.toLocaleString('en-IN')}. Your ${advancePercent}% advance payment of ₹${advanceAmountInr.toLocaleString('en-IN')} is now unlocked in your Client Dashboard.`,
        entityType: 'project',
        entityId: projectId,
        recipientName: existing.client_name,
        env,
        mailTransport
      });

      const updatedEnq = db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(enquiryId);
      const createdProject = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
      return {
        ok: true,
        enquiry: serializeEnquiryRow(updatedEnq),
        project: serializeProjectFull(createdProject, db)
      };
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }
  }

  return { ok: false, status: 400, error: `Unsupported enquiry review action "${action}".` };
}

// ============================================================================
// MODULE 4: SERVER-SIDE 10% ADVANCE & BALANCE PAYMENT SYSTEM
// ============================================================================
export async function createProjectPaymentOrder(projectId, session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: You can only pay for your own approved projects.' };
  }

  // Strictly enforce enquiry must be ACCEPTED before any advance payment
  const enquiry = project.enquiry_id
    ? db.prepare('SELECT status FROM project_enquiries WHERE id = ?').get(project.enquiry_id)
    : null;
  if (enquiry && enquiry.status !== 'ACCEPTED' && enquiry.status !== 'ADVANCE_PAID') {
    return { ok: false, status: 403, error: 'Advance payment is locked until administrator approves the project.' };
  }

  const paymentType = String(payload.paymentType || 'ADVANCE_10').toUpperCase();
  let authoritativeAmountInr = 0;

  if (paymentType === 'ADVANCE_10') {
    if (Number(project.advance_amount_inr) <= 0) {
      return { ok: false, status: 400, error: 'No upfront advance deposit is configured for this project. Use milestone payments instead.' };
    }
    if (Number(project.collected_amount_inr) >= Number(project.advance_amount_inr)) {
      return { ok: false, status: 409, error: 'Advance payment has already been verified for this project.' };
    }
    authoritativeAmountInr = Number(project.advance_amount_inr);
  } else if (paymentType === 'MILESTONE') {
    if (project.quotation_status === 'PENDING_CLIENT' || project.quotation_status === 'REJECTED') {
      return { ok: false, status: 403, error: 'Client must approve the quotation & payment schedule before paying milestones.' };
    }
    const msRow = db
      .prepare(`SELECT * FROM project_payment_milestones WHERE id = ? AND project_id = ?`)
      .get(String(payload.milestoneId || ''), projectId);
    if (!msRow) return { ok: false, status: 404, error: 'Configured payment milestone not found.' };
    if (msRow.payment_status === 'VERIFIED') return { ok: false, status: 409, error: 'Milestone has already been paid.' };
    if (Number(msRow.amount_inr) <= 0) return { ok: false, status: 400, error: 'This milestone has ₹0 payable amount.' };
    authoritativeAmountInr = Number(msRow.amount_inr);
  } else if (paymentType === 'FINAL_BALANCE') {
    const remaining = Math.max(0, Number(project.total_price_inr) - Number(project.collected_amount_inr));
    if (remaining <= 0) {
      return { ok: false, status: 409, error: 'No remaining balance due on this project.' };
    }
    authoritativeAmountInr = remaining;
  } else if (paymentType === 'CHANGE_REQUEST') {
    const rev = db.prepare(`SELECT * FROM revision_requests WHERE id = ? AND project_id = ?`).get(String(payload.revisionId || ''), projectId);
    if (!rev || !Number(rev.additional_price_inr) || rev.status !== 'QUOTATION_REQUIRED') {
      return { ok: false, status: 400, error: 'Valid quoted change request is required.' };
    }
    authoritativeAmountInr = Number(rev.additional_price_inr);
  } else {
    return { ok: false, status: 400, error: 'Invalid payment type.' };
  }

  const idempotencyKey = String(payload.idempotencyKey || `${projectId}:${paymentType}:${crypto.randomBytes(6).toString('hex')}`).trim();
  const existingDup = db.prepare(`SELECT * FROM project_payments WHERE idempotency_key = ?`).get(idempotencyKey);
  if (existingDup) {
    return { ok: true, payment: serializePaymentRow(existingDup), duplicateBlocked: true };
  }

  const gateway = String(payload.gateway || 'razorpay').toLowerCase();
  const paymentId = `PAY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  let gatewayOrderId = `order_srv_${crypto.randomBytes(8).toString('hex')}`;
  let razorpayEnabled = false;

  const rzpKeyId = String(env.RAZORPAY_KEY_ID || '').trim();
  const rzpSecret = String(env.RAZORPAY_KEY_SECRET || '').trim();

  if (gateway === 'razorpay' && rzpKeyId && rzpSecret) {
    razorpayEnabled = true;
    try {
      const auth = Buffer.from(`${rzpKeyId}:${rzpSecret}`).toString('base64');
      const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: authoritativeAmountInr * 100,
          currency: 'INR',
          receipt: paymentId,
          notes: { projectId, paymentType }
        })
      });
      if (rzpResp.ok) {
        const rzpJson = await rzpResp.json();
        gatewayOrderId = rzpJson.id || gatewayOrderId;
      }
    } catch {
      // Keep authoritative server order id fallback
    }
  }

  const now = new Date().toISOString();
  const paymentTypeStored = paymentType === 'MILESTONE' && payload.milestoneId ? `MILESTONE:${String(payload.milestoneId)}` : paymentType;
  db.prepare(`
    INSERT INTO project_payments (
      id, project_id, client_email, payment_type, gateway, gateway_order_id, idempotency_key,
      amount_inr, status, verified_by_server, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'CREATED', 0, ?)
  `).run(paymentId, projectId, project.client_email, paymentTypeStored, gateway, gatewayOrderId, idempotencyKey, authoritativeAmountInr, now);

  logAudit(db, session.email, 'CREATE_PAYMENT_ORDER', `Created ${paymentType} order ${paymentId} for ${projectId} (₹${authoritativeAmountInr})`);

  return {
    ok: true,
    payment: serializePaymentRow(db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId)),
    gatewayConfig: {
      razorpayEnabled,
      razorpayKeyId: razorpayEnabled ? rzpKeyId : null
    }
  };
}

export function finalizeVerifiedProjectPayment(db, paymentRow, { gatewayPaymentId = '', signature = '', notes = '', verificationSource = 'GATEWAY_HMAC', actorEmail = 'gateway' }, env = process.env, mailTransport = null) {
  const now = new Date().toISOString();
  const receiptNumber = paymentRow.receipt_number || `RCPT-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;

  db.prepare(`
    UPDATE project_payments
    SET status = 'VERIFIED',
        verified_by_server = 1,
        verification_level = 'VERIFIED',
        gateway_amount_inr = amount_inr,
        gateway_status = ?,
        merchant_upi_id = ?,
        verification_reason = ?,
        gateway_payment_id = COALESCE(NULLIF(?, ''), gateway_payment_id),
        gateway_signature = COALESCE(NULLIF(?, ''), gateway_signature),
        receipt_number = ?,
        verified_at = ?
    WHERE id = ? AND status != 'VERIFIED'
  `).run(
    verificationSource === 'ADMIN_BANK_RECONCILIATION' ? 'admin_reconciled' : 'captured',
    BUSINESS_CONFIG.upiId,
    notes || 'Payment reconciled and verified.',
    gatewayPaymentId,
    signature,
    receiptNumber,
    now,
    paymentRow.id
  );

  appendPaymentLedgerEntry(db, {
    customerEmail: paymentRow.client_email,
    projectId: paymentRow.project_id,
    paymentId: paymentRow.id,
    orderId: paymentRow.gateway_order_id || '',
    gatewayTransactionId: gatewayPaymentId || paymentRow.gateway_payment_id || '',
    utrNumber: paymentRow.utr_number || '',
    amountInr: paymentRow.amount_inr,
    currency: 'INR',
    verificationLevel: 'VERIFIED',
    transactionStatus: 'PAID',
    verificationSource,
    gatewayResponseRef: receiptNumber,
    decisionReason: notes || 'Verified payment',
    actorEmail
  });

  appendVerificationHistory(db, {
    paymentId: paymentRow.id,
    previousLevel: paymentRow.verification_level || 'CREATED',
    newLevel: 'VERIFIED',
    action: 'PAYMENT_VERIFIED',
    actorEmail,
    actorRole: verificationSource === 'ADMIN_BANK_RECONCILIATION' ? 'ADMIN' : 'SYSTEM',
    reason: notes || 'Verified payment'
  });

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(paymentRow.project_id);
  const nextCollected = Number(project.collected_amount_inr) + Number(paymentRow.amount_inr);
  const nextRemaining = Math.max(0, Number(project.total_price_inr) - nextCollected);
  let nextStatus = project.status;
  let nextProgress = Number(project.progress_percent || 10);

  if (paymentRow.payment_type === 'ADVANCE_10' && project.status === 'AWAITING_ADVANCE') {
    nextStatus = 'ADVANCE_VERIFIED_NEEDS_SPECS';
    nextProgress = Math.max(nextProgress, 20);
    if (project.enquiry_id) {
      db.prepare(`UPDATE project_enquiries SET status = 'ADVANCE_PAID', updated_at = ? WHERE id = ?`).run(now, project.enquiry_id);
    }
  } else if (String(paymentRow.payment_type || '').startsWith('MILESTONE:')) {
    const msId = String(paymentRow.payment_type).slice('MILESTONE:'.length);
    db.prepare(`UPDATE project_payment_milestones SET payment_status = 'VERIFIED', payment_id = ? WHERE id = ?`).run(paymentRow.id, msId);
    if (project.status === 'AWAITING_ADVANCE' || project.status === 'QUOTED_PENDING_CLIENT') {
      nextStatus = 'ADVANCE_VERIFIED_NEEDS_SPECS';
      nextProgress = Math.max(nextProgress, 20);
    }
  }

  db.prepare(`
    UPDATE projects
    SET collected_amount_inr = ?, remaining_amount_inr = ?, status = ?, progress_percent = ?, updated_at = ?
    WHERE id = ?
  `).run(nextCollected, nextRemaining, nextStatus, nextProgress, now, project.id);

  createNotification(db, {
    recipientEmail: project.client_email,
    recipientRole: 'CLIENT',
    eventType: 'PAYMENT_SUCCESSFUL',
    title: `Payment Verified (Receipt ${receiptNumber})`,
    message: `₹${Number(paymentRow.amount_inr).toLocaleString('en-IN')} verified for "${project.project_name}". ${nextStatus === 'ADVANCE_VERIFIED_NEEDS_SPECS' ? 'Your Detailed Project Specification Form (Form 2) is now unlocked!' : notes}`,
    entityType: 'project',
    entityId: project.id,
    recipientName: project.client_name,
    env,
    mailTransport
  });

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'ADVANCE_PAYMENT_RECEIVED',
      title: `Payment Verified: ${project.project_name}`,
      message: `Verified ₹${Number(paymentRow.amount_inr).toLocaleString('en-IN')} (${paymentRow.payment_type}) from ${project.client_email}. Receipt: ${receiptNumber}.`,
      entityType: 'project',
      entityId: project.id,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  return receiptNumber;
}

export function verifyRazorpayPaymentSignature(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const rzpOrderId = String(payload.razorpay_order_id || '').trim();
  const rzpPaymentId = String(payload.razorpay_payment_id || '').trim();
  const rzpSignature = String(payload.razorpay_signature || '').trim();

  if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
    return { ok: false, status: 400, error: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.' };
  }

  const secret = String(env.RAZORPAY_KEY_SECRET || '').trim();
  if (!secret) {
    return { ok: false, status: 503, error: 'Razorpay gateway secret is not configured on the server.' };
  }

  const paymentRow = db.prepare('SELECT * FROM project_payments WHERE gateway_order_id = ?').get(rzpOrderId);
  if (!paymentRow) {
    return { ok: false, status: 404, error: 'Payment order not found.' };
  }

  if (!isAuthorizedAdminSession(session, env) && paymentRow.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Payment does not belong to your account.' };
  }

  if (paymentRow.status === 'VERIFIED') {
    return { ok: true, payment: serializePaymentRow(paymentRow), alreadyVerified: true };
  }

  const expectedHex = crypto.createHmac('sha256', secret).update(`${rzpOrderId}|${rzpPaymentId}`).digest('hex');
  const bufA = Buffer.from(expectedHex, 'hex');
  const bufB = Buffer.from(rzpSignature, 'hex');
  const validSig = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);

  if (!validSig) {
    db.prepare(`UPDATE project_payments SET status = 'FAILED', verification_level = 'REJECTED', verification_reason = 'Invalid gateway signature', failure_reason = 'Invalid gateway signature' WHERE id = ?`).run(paymentRow.id);
    appendPaymentLedgerEntry(db, {
      customerEmail: paymentRow.client_email,
      projectId: paymentRow.project_id,
      paymentId: paymentRow.id,
      orderId: rzpOrderId,
      gatewayTransactionId: rzpPaymentId,
      amountInr: paymentRow.amount_inr,
      verificationLevel: 'REJECTED',
      transactionStatus: 'FAILED',
      verificationSource: 'GATEWAY_HMAC',
      decisionReason: 'Invalid gateway signature',
      actorEmail: session.email
    });
    logAudit(db, session.email, 'PAYMENT_SIGNATURE_FAILED', `Invalid Razorpay signature on ${paymentRow.id}`);
    return { ok: false, status: 400, error: 'Payment signature verification failed.' };
  }

  const dupGateway = detectEvidenceDuplicates(db, {
    paymentId: paymentRow.id,
    entityId: paymentRow.project_id,
    clientEmail: paymentRow.client_email,
    gatewayPaymentId: rzpPaymentId
  });
  if (dupGateway.length > 0) {
    return { ok: false, status: 409, error: `Duplicate gateway payment detected: ${dupGateway[0].message}` };
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    finalizeVerifiedProjectPayment(db, paymentRow, { gatewayPaymentId: rzpPaymentId, signature: rzpSignature, verificationSource: 'GATEWAY_HMAC', actorEmail: session.email, notes: 'Cryptographically verified Razorpay checkout payment.' }, env, mailTransport);
    logAudit(db, session.email, 'RAZORPAY_PAYMENT_VERIFIED', `Verified payment ${paymentRow.id} (${rzpPaymentId})`);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  return {
    ok: true,
    payment: serializePaymentRow(db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentRow.id)),
    project: serializeProjectFull(db.prepare('SELECT * FROM projects WHERE id = ?').get(paymentRow.project_id), db)
  };
}

export function handleRazorpayWebhook(rawBody, signatureHeader, dbPath = null, env = process.env, mailTransport = null) {
  const secret = String(env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!secret) return { ok: false, status: 503, error: 'Webhook secret not configured.' };
  if (!signatureHeader) return { ok: false, status: 400, error: 'Missing X-Razorpay-Signature header.' };

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const bufA = Buffer.from(expected, 'hex');
  const bufB = Buffer.from(String(signatureHeader).trim(), 'hex');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { ok: false, status: 403, error: 'Invalid webhook signature.' };
  }

  const event = JSON.parse(rawBody || '{}');
  const entity = event?.payload?.payment?.entity;
  const db = getDb(dbPath);
  const replayKey = entity?.id ? `${event?.event || 'rzp'}:${entity.id}` : `raw:${crypto.createHash('sha256').update(rawBody).digest('hex')}`;
  if (!recordWebhookEventIfNew(db, replayKey, event?.event || 'unknown', rawBody)) {
    return { ok: true, replayIgnored: true };
  }
  if (event?.event === 'payment.captured' && entity?.order_id) {
    const row = db.prepare('SELECT * FROM project_payments WHERE gateway_order_id = ?').get(entity.order_id);
    if (row && row.status !== 'VERIFIED') {
      const entityAmtInr = entity.amount !== undefined ? Math.round(Number(entity.amount) / 100) : Number(row.amount_inr);
      const entityCurr = String(entity.currency || 'INR').toUpperCase();
      if (entityAmtInr !== Number(row.amount_inr) || entityCurr !== 'INR') {
        const mismatchReason = `Webhook amount/currency mismatch: expected ₹${row.amount_inr} INR, gateway captured ${entityAmtInr} ${entityCurr}.`;
        db.prepare(`UPDATE project_payments SET status = 'FAILED', verification_level = 'REJECTED', gateway_amount_inr = ?, gateway_currency = ?, verification_reason = ?, failure_reason = ? WHERE id = ?`).run(
          entityAmtInr, entityCurr, mismatchReason, mismatchReason, row.id
        );
        appendPaymentLedgerEntry(db, {
          customerEmail: row.client_email,
          projectId: row.project_id,
          paymentId: row.id,
          orderId: entity.order_id,
          gatewayTransactionId: entity.id || '',
          amountInr: entityAmtInr,
          currency: entityCurr,
          verificationLevel: 'REJECTED',
          transactionStatus: 'FAILED',
          verificationSource: 'GATEWAY_WEBHOOK',
          decisionReason: mismatchReason,
          actorEmail: 'razorpay_webhook'
        });
        return { ok: false, status: 422, error: mismatchReason };
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        finalizeVerifiedProjectPayment(db, row, { gatewayPaymentId: entity.id || '', signature: 'webhook_verified', verificationSource: 'GATEWAY_WEBHOOK', actorEmail: 'razorpay_webhook', notes: 'Verified via signed payment.captured webhook.' }, env, mailTransport);
        db.exec('COMMIT');
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch { /* ignore */ }
        throw err;
      }
    }
  } else if (event?.event === 'payment.failed' && entity?.order_id) {
    const row = db.prepare('SELECT * FROM project_payments WHERE gateway_order_id = ?').get(entity.order_id);
    if (row && row.status !== 'VERIFIED') {
      const failReason = String(entity.error_description || 'Gateway reported payment failure.');
      db.prepare(`UPDATE project_payments SET status = 'FAILED', verification_level = 'REJECTED', gateway_status = 'failed', verification_reason = ?, failure_reason = ? WHERE id = ?`).run(
        failReason, failReason, row.id
      );
      appendPaymentLedgerEntry(db, {
        customerEmail: row.client_email,
        projectId: row.project_id,
        paymentId: row.id,
        orderId: entity.order_id,
        gatewayTransactionId: entity.id || '',
        amountInr: row.amount_inr,
        verificationLevel: 'REJECTED',
        transactionStatus: 'FAILED',
        verificationSource: 'GATEWAY_WEBHOOK',
        decisionReason: failReason,
        actorEmail: 'razorpay_webhook'
      });
    }
  }
  return { ok: true };
}

export function submitProjectUtrVerification(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const paymentId = String(payload.paymentId || '').trim();
  const utrNumber = String(payload.utrNumber || '').trim();

  if (utrNumber.length < 8) {
    return { ok: false, status: 400, error: 'Valid UTR / Transaction ID (minimum 8 characters) is required.' };
  }

  const row = db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId);
  if (!row) return { ok: false, status: 404, error: 'Payment order not found.' };

  if (!isAuthorizedAdminSession(session, env) && row.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: Payment does not belong to you.' };
  }
  if (row.status === 'VERIFIED') {
    return { ok: false, status: 409, error: 'Payment is already verified.' };
  }

  db.prepare(`UPDATE project_payments SET utr_number = ?, status = 'PENDING_VERIFICATION' WHERE id = ?`).run(utrNumber, paymentId);
  logAudit(db, session.email, 'UTR_SUBMITTED', `Submitted UTR ${utrNumber} for ${paymentId}`);

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'PAYMENT_VERIFICATION_NEEDED',
      title: `Verify Bank/UPI Payment (${row.project_id})`,
      message: `${row.client_email} submitted UTR "${utrNumber}" for ₹${Number(row.amount_inr).toLocaleString('en-IN')}. Confirm against bank records in Admin Dashboard.`,
      entityType: 'project',
      entityId: row.project_id,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  return { ok: true, payment: serializePaymentRow(db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId)) };
}

export function adminManageProjectPayment(paymentId, { action, notes = '' }, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const row = db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId);
  if (!row) return { ok: false, status: 404, error: 'Payment record not found.' };

  const act = String(action || '').toUpperCase();
  if (act === 'APPROVE') {
    if (row.status === 'VERIFIED') {
      return { ok: false, status: 409, error: 'Payment already verified (duplicate protection).' };
    }
    const dups = detectEvidenceDuplicates(db, {
      paymentId: row.id,
      entityId: row.project_id,
      clientEmail: row.client_email,
      utrNumber: row.utr_number,
      gatewayPaymentId: row.gateway_payment_id
    });
    const hardDups = dups.filter((d) => d.code.includes('ALREADY_CREDITED'));
    if (hardDups.length > 0) {
      return { ok: false, status: 409, error: `Duplicate payment reference blocked: ${hardDups[0].message}` };
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      finalizeVerifiedProjectPayment(db, row, { notes: notes || 'Verified against bank/merchant records by Admin.', verificationSource: 'ADMIN_BANK_RECONCILIATION', actorEmail: adminEmail }, env, mailTransport);
      logAudit(db, adminEmail, 'ADMIN_APPROVE_PROJECT_PAYMENT', `Verified payment ${paymentId} for ${row.project_id}`);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }
  } else if (act === 'REJECT') {
    const reason = notes || 'Payment could not be matched against bank records.';
    db.prepare(`UPDATE project_payments SET status = 'FAILED', verification_level = 'REJECTED', verification_reason = ?, failure_reason = ? WHERE id = ?`).run(reason, reason, paymentId);
    appendPaymentLedgerEntry(db, {
      customerEmail: row.client_email,
      projectId: row.project_id,
      paymentId: row.id,
      orderId: row.gateway_order_id || '',
      utrNumber: row.utr_number || '',
      amountInr: row.amount_inr,
      verificationLevel: 'REJECTED',
      transactionStatus: 'REJECTED',
      verificationSource: 'ADMIN_REJECTION',
      decisionReason: reason,
      actorEmail: adminEmail
    });
    appendVerificationHistory(db, { paymentId: row.id, previousLevel: row.verification_level || 'UNDER_REVIEW', newLevel: 'REJECTED', action: 'ADMIN_REJECT', actorEmail: adminEmail, actorRole: 'ADMIN', reason });
    logAudit(db, adminEmail, 'ADMIN_REJECT_PROJECT_PAYMENT', `Rejected payment ${paymentId}: ${reason}`);
  } else if (act === 'REFUND' || act === 'CANCEL') {
    const newStatus = act === 'REFUND' ? 'REFUNDED' : 'CANCELLED';
    const reason = notes || `${newStatus} processed by administrator.`;
    db.exec('BEGIN IMMEDIATE');
    try {
      if (row.status === 'VERIFIED' && act === 'REFUND') {
        const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id);
        const adjCollected = Math.max(0, Number(proj.collected_amount_inr) - Number(row.amount_inr));
        const adjRemaining = Math.max(0, Number(proj.total_price_inr) - adjCollected);
        db.prepare(`UPDATE projects SET collected_amount_inr = ?, remaining_amount_inr = ?, updated_at = ? WHERE id = ?`).run(
          adjCollected,
          adjRemaining,
          new Date().toISOString(),
          proj.id
        );
      }
      db.prepare(`UPDATE project_payments SET status = ?, verification_level = 'REJECTED', verification_reason = ?, refund_note = ? WHERE id = ?`).run(newStatus, reason, reason, paymentId);
      appendPaymentLedgerEntry(db, {
        customerEmail: row.client_email,
        projectId: row.project_id,
        paymentId: row.id,
        orderId: row.gateway_order_id || '',
        utrNumber: row.utr_number || '',
        amountInr: row.amount_inr,
        verificationLevel: newStatus,
        transactionStatus: newStatus,
        verificationSource: 'ADMIN_REVERSAL',
        decisionReason: reason,
        refundOrReversal: { type: newStatus, at: new Date().toISOString(), by: adminEmail },
        actorEmail: adminEmail
      });
      logAudit(db, adminEmail, `ADMIN_${newStatus}_PAYMENT`, `${newStatus} payment ${paymentId}`);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    }
  } else {
    return { ok: false, status: 400, error: 'Invalid payment action.' };
  }

  return {
    ok: true,
    payment: serializePaymentRow(db.prepare('SELECT * FROM project_payments WHERE id = ?').get(paymentId)),
    project: serializeProjectFull(db.prepare('SELECT * FROM projects WHERE id = ?').get(row.project_id), db)
  };
}

// ============================================================================
// MODULE 5: DETAILED PROJECT SPECIFICATION FORM (UNLOCKED AFTER 10% PAYMENT)
// ============================================================================
export function submitProjectSpecifications(projectId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden: You can only submit specifications for your own project.' };
  }

  if (project.quotation_status === 'REJECTED') {
    return { ok: false, status: 403, error: 'Project quotation was declined.' };
  }
  if (project.quotation_status === 'PENDING_CLIENT') {
    return { ok: false, status: 403, error: 'Please approve the project quotation & milestone schedule before submitting detailed specifications.' };
  }

  // Enforce upfront kickoff payment ONLY when an upfront advance > ₹0 is configured on the project
  if (Number(project.advance_amount_inr || 0) > 0) {
    const verifiedAdvance = db.prepare(`
      SELECT id FROM project_payments WHERE project_id = ? AND payment_type = 'ADVANCE_10' AND status = 'VERIFIED'
    `).get(projectId);

    if (!verifiedAdvance || project.status === 'AWAITING_ADVANCE' || Number(project.collected_amount_inr) < Number(project.advance_amount_inr)) {
      return {
        ok: false,
        status: 403,
        error: 'Form 2 is locked until your configured upfront payment is verified by the server/administrator.'
      };
    }
  }

  if (!payload.confirmedByClient) {
    return { ok: false, status: 400, error: 'Please confirm that these submitted specifications reflect your intended requirements.' };
  }

  const attRes = sanitizeAttachments(payload.attachments || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

  const design = {
    preferredWebsiteName: String(payload.preferredWebsiteName || project.project_name).trim(),
    colorTheme: String(payload.colorTheme || 'Navy & Electric Blue').trim(),
    primaryColor: String(payload.primaryColor || '#2563EB').trim(),
    secondaryColor: String(payload.secondaryColor || '#22D3EE').trim(),
    backgroundColor: String(payload.backgroundColor || '#0B1220').trim(),
    themeMode: String(payload.themeMode || 'Dark').trim(),
    preferredFonts: String(payload.preferredFonts || 'Inter, Plus Jakarta Sans').trim(),
    designStyle: String(payload.designStyle || 'Premium Corporate').trim(),
    referenceLinks: Array.isArray(payload.referenceLinks) ? payload.referenceLinks : String(payload.referenceLinks || '').split(/[\n,]/).map((s) => s.trim()).filter(Boolean),
    logoUrl: String(payload.logoUrl || '').trim(),
    bannerInfo: String(payload.bannerInfo || '').trim()
  };

  const pages = Array.isArray(payload.pages) ? payload.pages : [];
  const functional = payload.functional || {};
  const technical = {
    techStack: Array.isArray(payload.techStack) ? payload.techStack : String(payload.techStack || '').split(',').map((s) => s.trim()).filter(Boolean),
    frontend: String(payload.frontendRequirements || '').trim(),
    backend: String(payload.backendRequirements || '').trim(),
    database: String(payload.databaseRequirements || '').trim(),
    api: String(payload.apiRequirements || '').trim(),
    hosting: String(payload.hostingRequirements || '').trim(),
    domain: String(payload.domainRequirements || '').trim(),
    security: String(payload.securityRequirements || '').trim(),
    performance: String(payload.performanceRequirements || '').trim(),
    seo: String(payload.seoRequirements || '').trim()
  };
  const additional = {
    detailedExplanation: String(payload.detailedExplanation || '').trim(),
    expectedUx: String(payload.expectedUx || '').trim(),
    specialInstructions: String(payload.specialInstructions || '').trim(),
    restrictions: String(payload.restrictions || '').trim(),
    additionalFeatures: String(payload.additionalFeatures || '').trim(),
    futureExpansionPlans: String(payload.futureExpansionPlans || '').trim()
  };

  const docMarkdown = [
    `# Project Specification Document: ${project.project_name} (${project.id})`,
    `Client: ${project.client_name} | Category: ${project.project_category}`,
    `## A. Visual & Brand Direction`,
    `- Website Name: ${design.preferredWebsiteName}`,
    `- Design Style: ${design.designStyle} (${design.themeMode} Theme)`,
    `- Colors: Primary ${design.primaryColor}, Secondary ${design.secondaryColor}, Background ${design.backgroundColor}`,
    `- Typography: ${design.preferredFonts}`,
    `## B. Selected Pages`,
    pages.map((p) => `- ${p}`).join('\n') || '- Standard Core Pages',
    `## C. Functional Scope`,
    Object.entries(functional).filter(([, v]) => Boolean(v)).map(([k, v]) => `- ${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n'),
    `## D. Technical Architecture`,
    `- Tech Stack: ${technical.techStack.join(', ') || 'Recommended Modern Stack'}`,
    `- Frontend: ${technical.frontend || 'Responsive React UI'}`,
    `- Backend & DB: ${technical.backend || 'Node/REST'} / ${technical.database || 'Relational DB'}`,
    `- Security & SEO: ${technical.security || 'RBAC & HTTPS'} | ${technical.seo || 'Semantic Metadata'}`,
    `## E. Detailed Instructions`,
    additional.detailedExplanation || 'N/A'
  ].join('\n\n');

  const now = new Date().toISOString();
  const existingSpec = db.prepare('SELECT id FROM project_specifications WHERE project_id = ?').get(projectId);
  const specId = existingSpec?.id || `SPEC-${projectId}`;

  db.prepare(`
    INSERT INTO project_specifications (
      id, project_id, client_email, design_json, pages_json, functional_json, technical_json,
      additional_json, attachments_json, confirmed_by_client, spec_document_markdown, status, submitted_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'SUBMITTED', ?, ?)
    ON CONFLICT(project_id) DO UPDATE SET
      design_json = excluded.design_json,
      pages_json = excluded.pages_json,
      functional_json = excluded.functional_json,
      technical_json = excluded.technical_json,
      additional_json = excluded.additional_json,
      attachments_json = excluded.attachments_json,
      confirmed_by_client = 1,
      spec_document_markdown = excluded.spec_document_markdown,
      status = 'SUBMITTED',
      updated_at = excluded.updated_at
  `).run(
    specId,
    projectId,
    project.client_email,
    JSON.stringify(design),
    JSON.stringify(pages),
    JSON.stringify(functional),
    JSON.stringify(technical),
    JSON.stringify(additional),
    JSON.stringify(attRes.files),
    docMarkdown,
    now,
    now
  );

  // Also merge technical stack into project required_skills if helpful
  const existingSkills = JSON.parse(project.required_skills_json || '[]');
  const mergedSkills = Array.from(new Set([...existingSkills, ...(technical.techStack || [])]));

  db.prepare(`
    UPDATE projects
    SET status = 'SPECS_SUBMITTED', progress_percent = MAX(progress_percent, 25), required_skills_json = ?, updated_at = ?
    WHERE id = ?
  `).run(JSON.stringify(mergedSkills), now, projectId);

  logAudit(db, session.email, 'PROJECT_SPECS_SUBMITTED', `Submitted Form 2 detailed specs for ${projectId}`);

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'DETAILED_FORM_SUBMITTED',
      title: `Detailed Specs Submitted: ${project.project_name}`,
      message: `${project.client_name} submitted Form 2 specifications for ${projectId}. Review and approve to mark Ready for Assignment.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  return { ok: true, project: serializeProjectFull(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId), db) };
}

export function adminReviewSpecifications(projectId, { action, clarificationNote = '' }, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const spec = db.prepare('SELECT * FROM project_specifications WHERE project_id = ?').get(projectId);
  if (!spec) return { ok: false, status: 400, error: 'No specifications submitted yet.' };

  const act = String(action || '').toUpperCase();
  const now = new Date().toISOString();

  if (act === 'APPROVE' || act === 'MARK_READY') {
    db.prepare(`UPDATE project_specifications SET status = 'APPROVED_READY', updated_at = ? WHERE project_id = ?`).run(now, projectId);
    db.prepare(`UPDATE projects SET status = 'READY_FOR_ASSIGNMENT', progress_percent = MAX(progress_percent, 30), updated_at = ? WHERE id = ?`).run(now, projectId);
    logAudit(db, adminEmail, 'SPECS_APPROVED_READY', `Marked ${projectId} READY_FOR_ASSIGNMENT`);

    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'READY_FOR_ASSIGNMENT',
      title: `Ready for Employee Assignment: ${project.project_name}`,
      message: `Specifications for ${projectId} approved. Open Employee Matching to assign team.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: 'Administrator',
      env,
      mailTransport,
      dispatchEmail: false
    });
    createNotification(db, {
      recipientEmail: project.client_email,
      recipientRole: 'CLIENT',
      eventType: 'PROJECT_STARTED',
      title: `Specifications Approved: ${project.project_name}`,
      message: `Your detailed requirements have been reviewed and approved. Engineering assignment is underway.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: project.client_name,
      env,
      mailTransport
    });
  } else if (act === 'REQUEST_CLARIFICATION') {
    db.prepare(`UPDATE project_specifications SET status = 'CLARIFICATION_REQUESTED', admin_clarification_note = ?, updated_at = ? WHERE project_id = ?`).run(
      clarificationNote || 'Please clarify functional/technical details.',
      now,
      projectId
    );
    logAudit(db, adminEmail, 'SPECS_CLARIFICATION_REQUESTED', `Requested clarification for ${projectId}`);
    createNotification(db, {
      recipientEmail: project.client_email,
      recipientRole: 'CLIENT',
      eventType: 'SPEC_CLARIFICATION',
      title: `Clarification Needed on Specs: ${project.project_name}`,
      message: clarificationNote || 'Admin requested a quick clarification on your project specification form.',
      entityType: 'project',
      entityId: projectId,
      recipientName: project.client_name,
      env,
      mailTransport
    });
  } else {
    return { ok: false, status: 400, error: 'Unsupported action.' };
  }

  return { ok: true, project: serializeProjectFull(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId), db) };
}

// ============================================================================
// MODULE 7 & 8: EMPLOYEE MANAGEMENT, SKILL MATCHING & PROJECT ASSIGNMENT
// ============================================================================
export function adminUpsertEmployee(payload, adminEmail, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const cleanEmail = String(payload.email || '').trim().toLowerCase();
  const cleanName = String(payload.name || '').trim();
  const configuredAdmin = getAuthorizedAdminEmail(env);

  if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return { ok: false, status: 400, error: 'Valid employee name and email address are required.' };
  }
  if (configuredAdmin && cleanEmail === configuredAdmin) {
    return { ok: false, status: 403, error: 'Cannot assign EMPLOYEE role to the exclusive ADMIN_EMAIL.' };
  }

  const parseList = (v) =>
    Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : typeof v === 'string'
        ? v.split(',').map((x) => x.trim()).filter(Boolean)
        : [];

  const now = new Date().toISOString();
  const existingEmp = db.prepare('SELECT * FROM employees WHERE LOWER(email) = ? OR id = ?').get(cleanEmail, String(payload.id || ''));
  const empId = existingEmp?.id || `EMP-${crypto.randomInt(1000, 9999)}`;

  db.exec('BEGIN IMMEDIATE');
  try {
    let userRow = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail);
    const userId = userRow?.id || `usr_emp_${crypto.randomBytes(3).toString('hex')}`;

    if (!userRow) {
      const tempPass = `${crypto.randomBytes(16).toString('hex')}`;
      const salt = crypto.randomBytes(16).toString('hex');
      const derived = crypto.scryptSync(tempPass, salt, 64).toString('hex');
      db.prepare(`
        INSERT INTO users (
          id, name, email, phone, password_hash, company, role, worker_id, department,
          status, is_verified, phone_verified, extra_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'KAVRON Engineering', 'EMPLOYEE', ?, 'Engineering', 'Active', 1, 1, '{}', ?, ?)
      `).run(userId, cleanName, cleanEmail, String(payload.phone || '').trim(), `${salt}:${derived}`, empId, now, now);
    } else {
      db.prepare(`
        UPDATE users SET name = ?, phone = ?, role = 'EMPLOYEE', worker_id = ?, is_verified = 1, status = 'Active', updated_at = ? WHERE id = ?
      `).run(cleanName, String(payload.phone || userRow.phone || '').trim(), empId, now, userId);
    }

    const skills = parseList(payload.skills);
    const certs = parseList(payload.certifications);
    const prevProjects = parseList(payload.previousProjects);
    const prefTech = parseList(payload.preferredTech);

    db.prepare(`
      INSERT INTO employees (
        id, user_id, name, email, phone, profile_photo, education, experience_years,
        skills_json, qualifications, certifications_json, portfolio_url, github_url, linkedin_url,
        previous_projects_json, preferred_tech_json, availability_status, performance_rating, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        phone = excluded.phone,
        profile_photo = excluded.profile_photo,
        education = excluded.education,
        experience_years = excluded.experience_years,
        skills_json = excluded.skills_json,
        qualifications = excluded.qualifications,
        certifications_json = excluded.certifications_json,
        portfolio_url = excluded.portfolio_url,
        github_url = excluded.github_url,
        linkedin_url = excluded.linkedin_url,
        previous_projects_json = excluded.previous_projects_json,
        preferred_tech_json = excluded.preferred_tech_json,
        availability_status = excluded.availability_status,
        status = excluded.status,
        updated_at = excluded.updated_at
    `).run(
      empId,
      userId,
      cleanName,
      cleanEmail,
      String(payload.phone || '').trim(),
      String(payload.profilePhoto || '').trim(),
      String(payload.education || '').trim(),
      Number(payload.experienceYears ?? existingEmp?.experience_years ?? 2),
      JSON.stringify(skills),
      String(payload.qualifications || '').trim(),
      JSON.stringify(certs),
      String(payload.portfolioUrl || '').trim(),
      String(payload.githubUrl || '').trim(),
      String(payload.linkedinUrl || '').trim(),
      JSON.stringify(prevProjects),
      JSON.stringify(prefTech),
      String(payload.availabilityStatus || 'AVAILABLE').toUpperCase(),
      Number(payload.performanceRating ?? existingEmp?.performance_rating ?? 4.8),
      String(payload.status || 'Active'),
      now,
      now
    );

    logAudit(db, adminEmail, existingEmp ? 'ADMIN_UPDATE_EMPLOYEE' : 'ADMIN_CREATE_EMPLOYEE', `Saved employee ${empId} (${cleanEmail})`);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  return { ok: true, employee: serializeEmployeeRow(db.prepare('SELECT * FROM employees WHERE id = ?').get(empId), db) };
}

export function getAllEmployeesForAdmin(dbPath = null) {
  const db = getDb(dbPath);
  return db.prepare('SELECT * FROM employees ORDER BY created_at DESC').all().map((row) => serializeEmployeeRow(row, db));
}

export function getEmployeeByEmail(email, dbPath = null) {
  const db = getDb(dbPath);
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return null;
  let row = db.prepare(`SELECT * FROM employees WHERE LOWER(email) = ?`).get(clean);
  if (!row) {
    const staffUser = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ? AND (UPPER(role) = 'EMPLOYEE' OR (LOWER(role) = 'worker' AND status = 'Active'))`).get(clean);
    if (staffUser) {
      const empId = staffUser.worker_id || `EMP-${crypto.randomInt(1000, 9999)}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT OR IGNORE INTO employees (id, user_id, name, email, phone, skills_json, qualifications, availability_status, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, '[]', ?, 'AVAILABLE', 'Active', ?, ?)
      `).run(empId, staffUser.id, staffUser.name, clean, staffUser.phone || '', String(staffUser.department || 'Staff'), now, now);
      row = db.prepare(`SELECT * FROM employees WHERE LOWER(email) = ?`).get(clean);
    }
  }
  return row ? serializeEmployeeRow(row, db) : null;
}

export function computeRankedEmployeeMatches(projectId, dbPath = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const spec = db.prepare('SELECT * FROM project_specifications WHERE project_id = ?').get(projectId);
  const enq = project.enquiry_id ? db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(project.enquiry_id) : null;

  const evalSkills = enq ? JSON.parse(enq.admin_evaluation_json || '{}').requiredSkills || [] : [];
  const projSkills = JSON.parse(project.required_skills_json || '[]');
  const specTech = spec ? JSON.parse(spec.technical_json || '{}').techStack || [] : [];
  const specFunc = spec ? JSON.parse(spec.functional_json || '{}') : {};

  // Infer deterministic keywords from project category / required features too
  const inferred = [];
  if (project.project_category) inferred.push(project.project_category);
  if (specFunc.paymentIntegration) inferred.push('Payment Integration');
  if (specFunc.aiChatbot) inferred.push('AI/ML');

  const requiredSet = Array.from(
    new Set([...projSkills, ...evalSkills, ...specTech, ...inferred].map((s) => String(s).trim()).filter(Boolean))
  );
  const requiredNorm = requiredSet.map((s) => s.toLowerCase());

  const employees = db.prepare(`SELECT * FROM employees WHERE status = 'Active'`).all();

  const matches = employees.map((empRow) => {
    const emp = serializeEmployeeRow(empRow, db);
    const empSkillsNorm = new Set(
      [...(emp.skills || []), ...(emp.preferredTech || [])].map((s) => String(s).trim().toLowerCase()).filter(Boolean)
    );

    const matchedSkills = [];
    const missingSkills = [];

    requiredSet.forEach((reqSkill, i) => {
      const key = requiredNorm[i];
      const hit = Array.from(empSkillsNorm).some((es) => es === key || es.includes(key) || key.includes(es));
      if (hit) matchedSkills.push(reqSkill);
      else missingSkills.push(reqSkill);
    });

    const skillRatio = requiredSet.length > 0 ? matchedSkills.length / requiredSet.length : empSkillsNorm.size > 0 ? 0.65 : 0.4;
    const availFactor =
      emp.availabilityStatus === 'AVAILABLE'
        ? Math.max(0.2, 1 - emp.activeWorkload * 0.25)
        : emp.availabilityStatus === 'BUSY'
          ? Math.max(0.1, 0.5 - emp.activeWorkload * 0.15)
          : 0;
    const expRatingFactor = (Math.min(emp.experienceYears, 8) / 8) * 0.5 + (Math.min(emp.performanceRating, 5) / 5) * 0.5;

    // 65% skill match, 20% availability & workload, 15% experience & performance rating
    const rawScore = skillRatio * 65 + availFactor * 20 + expRatingFactor * 15;
    const matchPercent = Math.max(0, Math.min(100, Math.round(rawScore)));

    return {
      employee: emp,
      matchPercent,
      matchedSkills,
      missingSkills,
      requiredSkillsCount: requiredSet.length
    };
  });

  matches.sort((a, b) => b.matchPercent - a.matchPercent || b.employee.performanceRating - a.employee.performanceRating);
  return { ok: true, requiredSkills: requiredSet, matches };
}

export function adminAssignProjectToEmployees(projectId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const primaryEmpId = payload.employeeId ? String(payload.employeeId).trim() : null;
  const teamIds = Array.isArray(payload.teamEmployeeIds)
    ? payload.teamEmployeeIds.map((id) => String(id).trim()).filter(Boolean)
    : primaryEmpId
      ? [primaryEmpId]
      : [];

  const now = new Date().toISOString();

  if (teamIds.length === 0) {
    // Allow unassigning explicitly
    db.prepare(`
      UPDATE projects SET assigned_employee_id = NULL, assigned_team_json = '[]', employee_status = 'Unassigned', updated_at = ? WHERE id = ?
    `).run(now, projectId);
    logAudit(db, adminEmail, 'PROJECT_UNASSIGNED', `Removed assignment for ${projectId}`);
    return { ok: true, project: serializeProjectFull(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId), db) };
  }

  const assignedEmployees = [];
  for (const eid of teamIds) {
    const empRow = db.prepare(`SELECT * FROM employees WHERE id = ? AND status = 'Active'`).get(eid);
    if (!empRow) return { ok: false, status: 404, error: `Active employee "${eid}" not found.` };
    assignedEmployees.push(serializeEmployeeRow(empRow, db));
  }

  const leadEmp = assignedEmployees[0];
  const approvedSummary = String(payload.approvedSummaryForEmployee || project.approved_summary_for_employee || '').trim();
  const adminInstructions = String(payload.adminInstructions || project.admin_instructions || '').trim();
  const deadline = payload.expectedDeliveryDate || project.expected_delivery_date;

  db.prepare(`
    UPDATE projects
    SET assigned_employee_id = ?,
        assigned_team_json = ?,
        approved_summary_for_employee = ?,
        admin_instructions = ?,
        expected_delivery_date = COALESCE(?, expected_delivery_date),
        start_date = COALESCE(start_date, ?),
        status = CASE WHEN status IN ('AWAITING_ADVANCE','ADVANCE_VERIFIED_NEEDS_SPECS','SPECS_SUBMITTED','READY_FOR_ASSIGNMENT') THEN 'ASSIGNED' ELSE status END,
        employee_status = CASE WHEN employee_status = 'Unassigned' THEN 'Assigned' ELSE employee_status END,
        progress_percent = MAX(progress_percent, 35),
        updated_at = ?
    WHERE id = ?
  `).run(leadEmp.id, JSON.stringify(teamIds), approvedSummary, adminInstructions, deadline, now.split('T')[0], now, projectId);

  if (Array.isArray(payload.initialTasks) && payload.initialTasks.length > 0) {
    const tStmt = db.prepare(`
      INSERT INTO project_tasks (id, project_id, employee_id, title, description, status, due_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'TODO', ?, ?, ?)
    `);
    payload.initialTasks.forEach((t) => {
      const title = typeof t === 'string' ? t.trim() : String(t?.title || '').trim();
      if (!title) return;
      tStmt.run(`TSK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, projectId, leadEmp.id, title, String(t?.description || ''), deadline || null, now, now);
    });
  }

  logAudit(db, adminEmail, 'PROJECT_ASSIGNED', `Assigned ${projectId} to ${teamIds.join(', ')}`);

  for (const emp of assignedEmployees) {
    createNotification(db, {
      recipientEmail: emp.email,
      recipientRole: 'EMPLOYEE',
      recipientUserId: emp.userId,
      eventType: 'NEW_PROJECT_ASSIGNED',
      title: `New Project Assigned: ${project.project_name}`,
      message: `You have been assigned to ${project.project_name} (${projectId}). Deadline: ${deadline || 'TBD'}. Check your Employee Workspace for approved specifications & tasks.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: emp.name,
      env,
      mailTransport
    });
  }

  return { ok: true, project: serializeProjectFull(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId), db) };
}

// ============================================================================
// MODULE 9, 11, 13: PROGRESS, TASKS, DELIVERABLES & CLIENT APPROVAL
// ============================================================================
export function updateProjectProgressByEmployeeOrAdmin(projectId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session.email, dbPath);
  const team = JSON.parse(project.assigned_team_json || '[]');
  const isAssignedEmp = Boolean(emp && (project.assigned_employee_id === emp.id || team.includes(emp.id)));

  if (!isAdmin && !isAssignedEmp) {
    return { ok: false, status: 403, error: 'Forbidden: Only assigned employee or administrator can update progress.' };
  }

  const now = new Date().toISOString();
  let nextEmpStatus = payload.employeeStatus ? String(payload.employeeStatus) : project.employee_status;
  let nextProjectStatus = project.status;
  const nextProgress = payload.progressPercent !== undefined ? Math.max(0, Math.min(100, Math.round(Number(payload.progressPercent)))) : Number(project.progress_percent);

  // Security: Employee CANNOT directly mark final 'COMPLETED' or bypass admin delivery review
  if (!isAdmin && (nextEmpStatus === 'Completed' || String(payload.status || '').toUpperCase() === 'COMPLETED')) {
    nextEmpStatus = 'Waiting for Admin Review';
    nextProjectStatus = 'WAITING_ADMIN_REVIEW';
  } else if (!isAdmin) {
    const statusMap = {
      Planning: 'IN_DEVELOPMENT',
      'In Development': 'IN_DEVELOPMENT',
      Testing: 'TESTING',
      'Waiting for Admin Review': 'WAITING_ADMIN_REVIEW'
    };
    if (statusMap[nextEmpStatus]) {
      nextProjectStatus = statusMap[nextEmpStatus];
    }
  } else if (isAdmin && payload.status) {
    nextProjectStatus = String(payload.status).toUpperCase();
  }

  const existingDeliv = JSON.parse(project.deliverables_json || '{}');
  if (payload.deliverables) {
    const attCheck = sanitizeAttachments(payload.deliverables.files || []);
    if (!attCheck.ok) return { ok: false, status: 400, error: attCheck.error };
    const entry = {
      id: `DLV-${Date.now().toString(36).toUpperCase()}`,
      submittedBy: session.email,
      notes: String(payload.deliverables.notes || '').trim(),
      deploymentUrl: String(payload.deliverables.deploymentUrl || '').trim(),
      documentationNote: String(payload.deliverables.documentationNote || '').trim(),
      files: attCheck.files,
      submittedAt: now
    };
    existingDeliv.latest = entry;
    existingDeliv.deliveryHistory = [entry, ...(existingDeliv.deliveryHistory || [])];
  }

  db.prepare(`
    UPDATE projects
    SET employee_status = ?, status = ?, progress_percent = ?, deliverables_json = ?, updated_at = ?
    WHERE id = ?
  `).run(nextEmpStatus, nextProjectStatus, nextProgress, JSON.stringify(existingDeliv), now, projectId);

  if (payload.taskUpdate && payload.taskUpdate.id) {
    db.prepare(`UPDATE project_tasks SET status = ?, updated_at = ? WHERE id = ? AND project_id = ?`).run(
      String(payload.taskUpdate.status || 'IN_PROGRESS'),
      now,
      payload.taskUpdate.id,
      projectId
    );
  }

  if (payload.milestoneUpdate && isAdmin && payload.milestoneUpdate.id) {
    const msStatus = String(payload.milestoneUpdate.status || 'COMPLETED');
    db.prepare(`UPDATE project_milestones SET status = ?, completed_at = ? WHERE id = ? AND project_id = ?`).run(
      msStatus,
      msStatus === 'COMPLETED' ? now : null,
      payload.milestoneUpdate.id,
      projectId
    );
  }

  logAudit(db, session.email, 'PROJECT_PROGRESS_UPDATED', `Updated ${projectId}: ${nextEmpStatus} (${nextProgress}%)`);

  if (!isAdmin && (nextProjectStatus === 'WAITING_ADMIN_REVIEW' || payload.deliverables)) {
    const adminEmail = getAuthorizedAdminEmail(env);
    if (adminEmail) {
      createNotification(db, {
        recipientEmail: adminEmail,
        recipientRole: 'ADMIN',
        eventType: 'WORK_SUBMITTED',
        title: `Work Submitted for Review: ${project.project_name}`,
        message: `${emp?.name || session.email} submitted deliverables/progress (${nextProgress}%) for ${projectId}. Review in Admin Dashboard.`,
        entityType: 'project',
        entityId: projectId,
        recipientName: 'Administrator',
        env,
        mailTransport
      });
    }
  }

  return {
    ok: true,
    project: serializeProjectForViewer(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId), session, db, env)
  };
}

export function adminManageDeliveryAndMilestones(projectId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const act = String(payload.action || '').toUpperCase();
  const now = new Date().toISOString();

  if (act === 'ADD_MILESTONE') {
    const title = String(payload.title || '').trim();
    if (!title) return { ok: false, status: 400, error: 'Milestone title required.' };
    const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM project_milestones WHERE project_id = ?').get(projectId).m;
    db.prepare(`
      INSERT INTO project_milestones (id, project_id, title, description, sort_order, status, visible_to_client, due_date)
      VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?)
    `).run(`MS-${projectId}-${Date.now().toString().slice(-4)}`, projectId, title, String(payload.description || ''), maxSort + 1, payload.visibleToClient === false ? 0 : 1, payload.dueDate || null);
  } else if (act === 'UPDATE_MILESTONE') {
    const status = String(payload.status || 'COMPLETED').toUpperCase();
    db.prepare(`UPDATE project_milestones SET status = ?, completed_at = ? WHERE id = ? AND project_id = ?`).run(
      status,
      status === 'COMPLETED' ? now : null,
      String(payload.milestoneId || ''),
      projectId
    );
  } else if (act === 'ADD_TASK') {
    const title = String(payload.title || '').trim();
    if (!title) return { ok: false, status: 400, error: 'Task title required.' };
    db.prepare(`
      INSERT INTO project_tasks (id, project_id, employee_id, title, description, status, due_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'TODO', ?, ?, ?)
    `).run(`TSK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, projectId, payload.employeeId || project.assigned_employee_id, title, String(payload.description || ''), payload.dueDate || null, now, now);
  } else if (act === 'APPROVE_AND_DELIVER') {
    const deliv = JSON.parse(project.deliverables_json || '{}');
    deliv.credentialsHandover = String(payload.credentialsHandover || deliv.credentialsHandover || '').trim();
    deliv.deploymentUrl = String(payload.deploymentUrl || deliv.latest?.deploymentUrl || deliv.deploymentUrl || '').trim();
    deliv.adminApprovedAt = now;

    db.prepare(`
      UPDATE projects
      SET status = 'DELIVERED_PENDING_CLIENT', employee_status = 'Waiting for Client Approval', progress_percent = 95,
          deliverables_json = ?, updated_at = ?
      WHERE id = ?
    `).run(JSON.stringify(deliv), now, projectId);

    createNotification(db, {
      recipientEmail: project.client_email,
      recipientRole: 'CLIENT',
      eventType: 'PROJECT_DELIVERED',
      title: `Final Project Delivered: ${project.project_name}`,
      message: `Our team & architect approved the final deliverables for ${projectId}. Review and approve completion in your dashboard.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: project.client_name,
      env,
      mailTransport
    });
    if (project.assigned_employee_id) {
      const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(project.assigned_employee_id);
      if (emp) {
        createNotification(db, {
          recipientEmail: emp.email,
          recipientRole: 'EMPLOYEE',
          eventType: 'WORK_APPROVED',
          title: `Deliverables Approved: ${project.project_name}`,
          message: `Administrator approved your work on ${projectId} and delivered it to the client.`,
          entityType: 'project',
          entityId: projectId,
          recipientName: emp.name,
          env,
          mailTransport
        });
      }
    }
  } else if (act === 'REQUEST_CORRECTIONS') {
    db.prepare(`
      UPDATE projects SET status = 'REVISION_REQUIRED', employee_status = 'Revision Required', admin_instructions = ?, updated_at = ? WHERE id = ?
    `).run(String(payload.note || project.admin_instructions), now, projectId);

    if (project.assigned_employee_id) {
      const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(project.assigned_employee_id);
      if (emp) {
        createNotification(db, {
          recipientEmail: emp.email,
          recipientRole: 'EMPLOYEE',
          eventType: 'REVISION_REQUIRED',
          title: `Corrections Requested: ${project.project_name}`,
          message: String(payload.note || 'Administrator requested revisions before client delivery.'),
          entityType: 'project',
          entityId: projectId,
          recipientName: emp.name,
          env,
          mailTransport
        });
      }
    }
  } else {
    return { ok: false, status: 400, error: 'Invalid admin project action.' };
  }

  logAudit(db, adminEmail, `ADMIN_${act}`, `Admin project action ${act} on ${projectId}`);
  return { ok: true, project: serializeProjectFull(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId), db) };
}

export function clientApproveDelivery(projectId, session, { rating = 5, feedback = '' }, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };
  if (project.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only project owner can approve final delivery.' };
  }

  const now = new Date().toISOString();
  const safeRating = Math.max(1, Math.min(5, Number(rating || 5)));
  const clientFeedback = {
    rating: safeRating,
    comment: String(feedback || '').trim(),
    approvedAt: now
  };

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE projects
      SET status = 'COMPLETED',
          employee_status = 'Completed',
          progress_percent = 100,
          actual_completion_date = ?,
          employee_payout_status = CASE WHEN employee_payout_status = 'PENDING_COMPLETION' THEN 'ELIGIBLE' ELSE employee_payout_status END,
          client_feedback_json = ?,
          updated_at = ?
      WHERE id = ?
    `).run(now.split('T')[0], JSON.stringify(clientFeedback), now, projectId);

    db.prepare(`UPDATE project_milestones SET status = 'COMPLETED', completed_at = COALESCE(completed_at, ?) WHERE project_id = ?`).run(now, projectId);

    if (project.assigned_employee_id) {
      const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(project.assigned_employee_id);
      if (emp) {
        const nextCount = Number(emp.completed_count || 0) + 1;
        const avgRating = Number((((Number(emp.performance_rating || 4.8) * Math.max(1, nextCount - 1)) + safeRating) / nextCount).toFixed(2));
        db.prepare(`UPDATE employees SET completed_count = ?, performance_rating = ?, updated_at = ? WHERE id = ?`).run(nextCount, avgRating, now, emp.id);
      }
    }

    logAudit(db, session.email, 'CLIENT_APPROVED_DELIVERY', `Approved final delivery for ${projectId} (rating=${safeRating})`);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'PROJECT_COMPLETED',
      title: `Client Approved Completion: ${project.project_name}`,
      message: `${project.client_name} approved final delivery of ${projectId} (${safeRating}/5 ★). Employee 30% share is now eligible for payout verification.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  return { ok: true, project: serializeProjectForViewer(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId), session, db, env) };
}

// ============================================================================
// MODULE 12: CLIENT REVISION & SCOPE CHANGE REQUESTS
// ============================================================================
export function submitRevisionRequest(projectId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };
  if (project.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only project client can submit revision requests.' };
  }

  const requestedChange = String(payload.requestedChange || '').trim();
  if (!requestedChange) return { ok: false, status: 400, error: 'Requested change summary is required.' };

  const attRes = sanitizeAttachments(payload.attachments || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

  const id = `REV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO revision_requests (id, project_id, client_email, requested_change, explanation, priority, attachments_json, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?, ?)
  `).run(id, projectId, project.client_email, requestedChange, String(payload.explanation || '').trim(), String(payload.priority || 'Medium'), JSON.stringify(attRes.files), now, now);

  logAudit(db, session.email, 'REVISION_REQUEST_SUBMITTED', `Submitted revision ${id} on ${projectId}`);

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'REVISION_REQUESTED',
      title: `Revision Request: ${project.project_name}`,
      message: `${project.client_name} requested: "${requestedChange}". Review scope & approve or quote additional cost.`,
      entityType: 'project',
      entityId: projectId,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  return { ok: true, revision: db.prepare('SELECT * FROM revision_requests WHERE id = ?').get(id) };
}

export function adminReviewRevisionRequest(revisionId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const rev = db.prepare('SELECT * FROM revision_requests WHERE id = ?').get(revisionId);
  if (!rev) return { ok: false, status: 404, error: 'Revision request not found.' };

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(rev.project_id);
  const act = String(payload.action || '').toUpperCase();
  const now = new Date().toISOString();

  if (act === 'APPROVE_IN_SCOPE') {
    db.prepare(`UPDATE revision_requests SET status = 'APPROVED_IN_SCOPE', is_paid_scope_change = 0, admin_note = ?, updated_at = ? WHERE id = ?`).run(
      String(payload.adminNote || 'Approved within agreed revision scope.'),
      now,
      revisionId
    );
    db.prepare(`UPDATE projects SET status = 'REVISION_REQUIRED', employee_status = 'Revision Required', updated_at = ? WHERE id = ?`).run(now, rev.project_id);
    if (project?.assigned_employee_id) {
      const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(project.assigned_employee_id);
      if (emp) {
        createNotification(db, {
          recipientEmail: emp.email,
          recipientRole: 'EMPLOYEE',
          eventType: 'REVISION_REQUIRED',
          title: `Approved Revision Assigned: ${project.project_name}`,
          message: `Admin approved revision: ${rev.requested_change}`,
          entityType: 'project',
          entityId: rev.project_id,
          recipientName: emp.name,
          env,
          mailTransport
        });
      }
    }
  } else if (act === 'QUOTATION_REQUIRED') {
    const addPrice = Math.round(Number(payload.additionalPriceInr || 0));
    if (!Number.isFinite(addPrice) || addPrice <= 0) {
      return { ok: false, status: 400, error: 'Additional scope price (INR) must be positive.' };
    }
    db.prepare(`UPDATE revision_requests SET status = 'QUOTATION_REQUIRED', is_paid_scope_change = 1, additional_price_inr = ?, admin_note = ?, updated_at = ? WHERE id = ?`).run(
      addPrice,
      String(payload.adminNote || 'Additional scope outside original agreement requires supplemental quotation.'),
      now,
      revisionId
    );
    createNotification(db, {
      recipientEmail: project.client_email,
      recipientRole: 'CLIENT',
      eventType: 'REVISION_QUOTATION',
      title: `Scope Change Quotation: ${project.project_name}`,
      message: `Requested change "${rev.requested_change}" expands the agreed scope. Additional quotation: ₹${addPrice.toLocaleString('en-IN')}.`,
      entityType: 'project',
      entityId: rev.project_id,
      recipientName: project.client_name,
      env,
      mailTransport
    });
  } else if (act === 'REJECT') {
    db.prepare(`UPDATE revision_requests SET status = 'REJECTED', admin_note = ?, updated_at = ? WHERE id = ?`).run(
      String(payload.adminNote || 'Request declined.'),
      now,
      revisionId
    );
  } else {
    return { ok: false, status: 400, error: 'Unsupported revision review action.' };
  }

  logAudit(db, adminEmail, `ADMIN_REVISION_${act}`, `Revision ${revisionId} -> ${act}`);
  return { ok: true, revision: db.prepare('SELECT * FROM revision_requests WHERE id = ?').get(revisionId) };
}

// ============================================================================
// MODULE 6 & 10: STRICTLY ISOLATED PRIVATE MESSAGING (CLIENT<->ADMIN & ADMIN<->EMPLOYEE)
// ============================================================================
export function sendPrivateMessage(projectId, channelType, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const cleanChannel = String(channelType || '').toUpperCase();
  if (cleanChannel !== 'CLIENT_ADMIN' && cleanChannel !== 'ADMIN_EMPLOYEE') {
    return { ok: false, status: 400, error: 'Invalid conversation channel.' };
  }

  const authCheck = getAuthorizedChatParticipants(projectId, cleanChannel, session, dbPath, env);
  if (!authCheck.ok) {
    logAudit(db, session.email, 'PRIVATE_CHAT_VIOLATION', `Blocked ${session.role} from ${cleanChannel} on ${projectId}`);
    return authCheck;
  }

  const project = authCheck.project || null;
  const isAdmin = isAuthorizedAdminSession(session, env);

  const body = String(payload.body || '').trim();
  const attRes = sanitizeAttachments(payload.attachments || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };
  if (!body && attRes.files.length === 0) {
    return { ok: false, status: 400, error: 'Message text or attachment is required.' };
  }

  const id = `MSG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO private_messages (
      id, project_id, enquiry_id, channel_type, sender_user_id, sender_email, sender_role, sender_name,
      body, attachments_json, is_read, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    id,
    projectId,
    project?.enquiry_id || null,
    cleanChannel,
    session.user_id,
    session.email,
    session.role,
    session.name,
    body,
    JSON.stringify(attRes.files),
    now
  );

  const serialized = serializeMessageRow(db.prepare('SELECT * FROM private_messages WHERE id = ?').get(id));
  emitRealtimeEventToEmails(authCheck.participants || [], 'chat:message', {
    projectId,
    channelType: cleanChannel,
    message: serialized
  });

  // Send targeted notifications
  if (cleanChannel === 'CLIENT_ADMIN') {
    const clientEmail = project?.client_email || authCheck.booking?.client_email;
    const clientName = project?.client_name || authCheck.booking?.client_name || 'Client';
    const label = project?.project_name || `Consultation ${projectId}`;
    if (isAdmin && clientEmail) {
      createNotification(db, {
        recipientEmail: clientEmail,
        recipientRole: 'CLIENT',
        eventType: 'NEW_ADMIN_MESSAGE',
        title: `New Message from Lead Architect (${label})`,
        message: body.slice(0, 140) || 'Attachment sent.',
        entityType: 'project',
        entityId: projectId,
        recipientName: clientName,
        env,
        mailTransport
      });
    } else if (!isAdmin) {
      const adminEmail = getAuthorizedAdminEmail(env);
      if (adminEmail) {
        createNotification(db, {
          recipientEmail: adminEmail,
          recipientRole: 'ADMIN',
          eventType: 'NEW_CLIENT_MESSAGE',
          title: `Client Message (${label})`,
          message: `${session.name}: ${body.slice(0, 140) || 'Attachment sent.'}`,
          entityType: 'project',
          entityId: projectId,
          recipientName: 'Administrator',
          env,
          mailTransport
        });
      }
    }
  } else if (cleanChannel === 'ADMIN_EMPLOYEE' && project) {
    if (isAdmin && project.assigned_employee_id) {
      const assignedEmp = db.prepare('SELECT * FROM employees WHERE id = ?').get(project.assigned_employee_id);
      if (assignedEmp) {
        createNotification(db, {
          recipientEmail: assignedEmp.email,
          recipientRole: 'EMPLOYEE',
          eventType: 'NEW_ADMIN_MESSAGE',
          title: `Admin Instruction (${project.project_name})`,
          message: body.slice(0, 140) || 'Attachment sent.',
          entityType: 'project',
          entityId: projectId,
          recipientName: assignedEmp.name,
          env,
          mailTransport
        });
      }
    } else {
      const adminEmail = getAuthorizedAdminEmail(env);
      if (adminEmail) {
        createNotification(db, {
          recipientEmail: adminEmail,
          recipientRole: 'ADMIN',
          eventType: 'EMPLOYEE_QUESTION',
          title: `Employee Message (${project.project_name})`,
          message: `${session.name}: ${body.slice(0, 140) || 'Attachment sent.'}`,
          entityType: 'project',
          entityId: projectId,
          recipientName: 'Administrator',
          env,
          mailTransport
        });
      }
    }
  }

  return {
    ok: true,
    message: serialized
  };
}

export function getPrivateMessages(projectId, channelType, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const cleanChannel = String(channelType || '').toUpperCase();
  const authCheck = getAuthorizedChatParticipants(projectId, cleanChannel, session, dbPath, env);
  if (!authCheck.ok) {
    logAudit(db, session.email, 'PRIVATE_CHAT_READ_BLOCKED', `Blocked ${session.role} from reading ${cleanChannel} on ${projectId}`);
    return authCheck;
  }

  // Mark incoming messages read for this viewer & notify peer via real-time SSE receipt
  const now = new Date().toISOString();
  const updated = db.prepare(`
    UPDATE private_messages
    SET is_read = 1, read_at = COALESCE(read_at, ?)
    WHERE project_id = ? AND channel_type = ? AND LOWER(sender_email) != LOWER(?) AND is_read = 0
  `).run(now, projectId, cleanChannel, session.email);

  if (updated.changes > 0) {
    emitRealtimeEventToEmails(authCheck.participants || [], 'chat:read', {
      projectId,
      channelType: cleanChannel,
      readBy: session.email,
      readAt: now
    });
  }

  const rows = db
    .prepare(`SELECT * FROM private_messages WHERE project_id = ? AND channel_type = ? ORDER BY created_at ASC`)
    .all(projectId, cleanChannel);

  return { ok: true, messages: rows.map(serializeMessageRow) };
}

function serializeMessageRow(r) {
  return {
    id: r.id,
    projectId: r.project_id,
    channelType: r.channel_type,
    senderEmail: r.sender_email,
    senderRole: r.sender_role,
    senderName: r.sender_name,
    body: r.body,
    attachments: JSON.parse(r.attachments_json || '[]'),
    isRead: Boolean(r.is_read),
    readAt: r.read_at,
    createdAt: r.created_at
  };
}

// ============================================================================
// MODULE 14: 30% / 70% EMPLOYEE PAYMENT DISTRIBUTION & POLICY
// ============================================================================
export function getFinancialPolicy(dbPath = null) {
  const db = getDb(dbPath);
  const row = db.prepare(`SELECT * FROM company_financial_settings WHERE id = 'default'`).get();
  return {
    employeeSharePercent: Number(row?.employee_share_percent ?? 30),
    companySharePercent: Number(row?.company_share_percent ?? 70),
    defaultAdvancePercent: Number(row?.default_advance_percent ?? 10),
    updatedAt: row?.updated_at
  };
}

export function adminUpdateFinancialPolicy(payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const empPct = Number(payload.employeeSharePercent ?? 30);
  const compPct = Number(payload.companySharePercent ?? (100 - empPct));
  const advPct = Number(payload.defaultAdvancePercent ?? 10);

  if (!Number.isFinite(empPct) || empPct < 0 || empPct > 90 || Math.round(empPct + compPct) !== 100) {
    return { ok: false, status: 400, error: 'Employee share + Company share percentages must total 100%.' };
  }
  if (!Number.isFinite(advPct) || advPct <= 0 || advPct > 100) {
    return { ok: false, status: 400, error: 'Default advance percentage must be between 1 and 100.' };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE company_financial_settings
    SET employee_share_percent = ?, company_share_percent = ?, default_advance_percent = ?, updated_at = ?
    WHERE id = 'default'
  `).run(empPct, compPct, advPct, now);

  logAudit(db, adminEmail, 'FINANCIAL_POLICY_UPDATED', `Future split policy -> Employee ${empPct}% / Company ${compPct}% / Advance ${advPct}%`);
  return { ok: true, policy: getFinancialPolicy(dbPath) };
}

export function adminRecordEmployeePayout(projectId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };
  if (!project.assigned_employee_id) return { ok: false, status: 400, error: 'No employee assigned to this project.' };

  const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(project.assigned_employee_id);
  if (!emp) return { ok: false, status: 404, error: 'Assigned employee record not found.' };

  const confirmed = Boolean(payload.confirmed);
  const transactionRef = String(payload.transactionReference || '').trim();
  const payoutAmount = payload.payoutAmountInr !== undefined ? Math.round(Number(payload.payoutAmountInr)) : Number(project.employee_share_inr);

  if (!confirmed || transactionRef.length < 4) {
    return { ok: false, status: 400, error: 'Actual payout confirmation and transaction reference are required before marking paid.' };
  }
  if (!Number.isFinite(payoutAmount) || payoutAmount <= 0) {
    return { ok: false, status: 400, error: 'Valid positive payout amount is required.' };
  }

  // Optional strict completion guard unless admin explicitly checks forceSettlement
  if (project.status !== 'COMPLETED' && !payload.allowMilestonePayout) {
    return { ok: false, status: 403, error: 'Project completion & client approval required before full payout (or pass allowMilestonePayout for partial milestone settlement).' };
  }

  const now = new Date().toISOString();
  const id = `EMP-PAY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO employee_payouts (
        id, project_id, employee_id, employee_email, project_total_inr,
        employee_share_percent, company_share_percent, employee_share_inr, company_share_inr,
        payout_amount_inr, payout_status, payment_method, transaction_reference, paid_at, approved_by, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PAID', ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      projectId,
      emp.id,
      emp.email,
      project.total_price_inr,
      project.employee_share_percent,
      project.company_share_percent,
      project.employee_share_inr,
      project.company_share_inr,
      payoutAmount,
      String(payload.paymentMethod || 'UPI').toUpperCase(),
      transactionRef,
      now,
      adminEmail,
      String(payload.notes || '').trim(),
      now
    );

    const totalPaid = db.prepare(`SELECT COALESCE(SUM(payout_amount_inr), 0) as s FROM employee_payouts WHERE project_id = ? AND payout_status = 'PAID'`).get(projectId).s;
    const nextStatus = Number(totalPaid) >= Number(project.employee_share_inr) ? 'PAID' : 'PARTIAL';
    db.prepare(`UPDATE projects SET employee_payout_status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, now, projectId);

    logAudit(db, adminEmail, 'EMPLOYEE_PAYOUT_RECORDED', `Recorded payout ${id} of ₹${payoutAmount} to ${emp.email} for ${projectId} (ref=${transactionRef})`);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  createNotification(db, {
    recipientEmail: emp.email,
    recipientRole: 'EMPLOYEE',
    eventType: 'PAYMENT_RECORDED',
    title: `Payout Recorded: ₹${payoutAmount.toLocaleString('en-IN')}`,
    message: `Your payout of ₹${payoutAmount.toLocaleString('en-IN')} (${project.employee_share_percent}% share) for "${project.project_name}" has been confirmed. Ref: ${transactionRef}.`,
    entityType: 'payout',
    entityId: id,
    recipientName: emp.name,
    env,
    mailTransport
  });

  return { ok: true, payout: db.prepare('SELECT * FROM employee_payouts WHERE id = ?').get(id) };
}

export function getPayoutsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM employee_payouts ORDER BY created_at DESC').all();
  }
  const emp = getEmployeeByEmail(session.email, dbPath);
  if (!emp) return [];
  return db.prepare('SELECT * FROM employee_payouts WHERE employee_id = ? ORDER BY created_at DESC').all(emp.id);
}

// ============================================================================
// MODULE 15 & 16: REAL DATABASE ANALYTICS & NOTIFICATIONS
// ============================================================================
export function getNotificationsForSession(session, dbPath = null) {
  const db = getDb(dbPath);
  const rows = db
    .prepare(`SELECT * FROM notifications WHERE LOWER(recipient_email) = LOWER(?) ORDER BY created_at DESC LIMIT 60`)
    .all(String(session.email || ''));
  return {
    notifications: rows.map((r) => ({
      id: r.id,
      eventType: r.event_type,
      title: r.title,
      message: r.message,
      entityType: r.entity_type,
      entityId: r.entity_id,
      isRead: Boolean(r.is_read),
      emailDispatched: Boolean(r.email_dispatched),
      createdAt: r.created_at
    })),
    unreadCount: rows.filter((r) => !r.is_read).length
  };
}

export function markNotificationsRead(session, notificationId = null, dbPath = null) {
  const db = getDb(dbPath);
  if (notificationId) {
    db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND LOWER(recipient_email) = LOWER(?)`).run(notificationId, session.email);
  } else {
    db.prepare(`UPDATE notifications SET is_read = 1 WHERE LOWER(recipient_email) = LOWER(?)`).run(session.email);
  }
  return { ok: true };
}

export function getAdminAnalytics(dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const configuredAdmin = getAuthorizedAdminEmail(env) || '';

  const totalClients = db.prepare(`SELECT COUNT(*) as cnt FROM users WHERE LOWER(email) != LOWER(?) AND role != 'EMPLOYEE'`).get(configuredAdmin).cnt;
  const totalEnquiries = db.prepare('SELECT COUNT(*) as cnt FROM project_enquiries').get().cnt;
  const pendingEnquiries = db.prepare(`SELECT COUNT(*) as cnt FROM project_enquiries WHERE status IN ('PENDING_REVIEW','MORE_INFO_REQUESTED','MEETING_REQUESTED')`).get().cnt;
  const acceptedProjects = db.prepare(`SELECT COUNT(*) as cnt FROM project_enquiries WHERE status IN ('ACCEPTED','ADVANCE_PAID')`).get().cnt;
  const rejectedProjects = db.prepare(`SELECT COUNT(*) as cnt FROM project_enquiries WHERE status = 'REJECTED'`).get().cnt;
  const activeProjects = db.prepare(`SELECT COUNT(*) as cnt FROM projects WHERE status NOT IN ('COMPLETED','CANCELLED')`).get().cnt;
  const completedProjects = db.prepare(`SELECT COUNT(*) as cnt FROM projects WHERE status = 'COMPLETED'`).get().cnt;

  const totalEmployees = db.prepare(`SELECT COUNT(*) as cnt FROM employees WHERE status = 'Active'`).get().cnt;
  const availableEmployees = db.prepare(`SELECT COUNT(*) as cnt FROM employees WHERE status = 'Active' AND availability_status = 'AVAILABLE'`).get().cnt;

  const finAgg = db.prepare(`
    SELECT
      COALESCE(SUM(total_price_inr), 0) as totalProjectValueInr,
      COALESCE(SUM(collected_amount_inr), 0) as totalCollectedRevenueInr,
      COALESCE(SUM(remaining_amount_inr), 0) as outstandingClientPaymentsInr,
      COALESCE(SUM(employee_share_inr), 0) as allocatedEmployeeShareInr,
      COALESCE(SUM(company_share_inr), 0) as companyShareInr
    FROM projects
  `).get();

  const advanceReceivedInr = db.prepare(`
    SELECT COALESCE(SUM(amount_inr), 0) as s FROM project_payments WHERE payment_type = 'ADVANCE_10' AND status = 'VERIFIED'
  `).get().s;

  const employeePayoutsPaidInr = db.prepare(`
    SELECT COALESCE(SUM(payout_amount_inr), 0) as s FROM employee_payouts WHERE payout_status = 'PAID'
  `).get().s;

  // Real SQLite monthly distributions (never randomized!)
  const monthlyEnquiries = db.prepare(`
    SELECT substr(created_at, 1, 7) as month, COUNT(*) as count
    FROM project_enquiries
    GROUP BY substr(created_at, 1, 7)
    ORDER BY month ASC
    LIMIT 12
  `).all();

  const monthlyRevenue = db.prepare(`
    SELECT substr(verified_at, 1, 7) as month, COALESCE(SUM(amount_inr), 0) as amountInr
    FROM project_payments
    WHERE status = 'VERIFIED' AND verified_at IS NOT NULL
    GROUP BY substr(verified_at, 1, 7)
    ORDER BY month ASC
    LIMIT 12
  `).all();

  const statusDistribution = db.prepare(`
    SELECT status, COUNT(*) as count FROM projects GROUP BY status
  `).all();

  const categoryDistribution = db.prepare(`
    SELECT project_category as category, COUNT(*) as count FROM project_enquiries GROUP BY project_category
  `).all();

  const employees = getAllEmployeesForAdmin(dbPath).map((e) => ({
    id: e.id,
    name: e.name,
    activeWorkload: e.activeWorkload,
    completedCount: e.completedCount,
    performanceRating: e.performanceRating,
    availabilityStatus: e.availabilityStatus
  }));

  const recentPayments = db.prepare(`SELECT * FROM project_payments ORDER BY created_at DESC LIMIT 20`).all().map(serializePaymentRow);

  const pendingPaymentsCount = db.prepare(`SELECT COUNT(*) as c FROM project_payments WHERE status IN ('CREATED','PENDING_VERIFICATION')`).get().c;
  const consultancyAgg = db.prepare(`
    SELECT
      COUNT(*) as totalBookings,
      SUM(CASE WHEN payment_status = 'VERIFIED' THEN 1 ELSE 0 END) as verifiedBookings,
      COALESCE(SUM(CASE WHEN payment_status = 'VERIFIED' THEN fee_inr ELSE 0 END), 0) as consultancyRevenueInr
    FROM consultancy_bookings
  `).get();
  const pendingPayoutReqCount = db.prepare(`SELECT COUNT(*) as c FROM employee_payment_requests WHERE status = 'PENDING'`).get().c;
  const openSupportCount = db.prepare(`SELECT COUNT(*) as c FROM support_tickets WHERE status IN ('OPEN','IN_PROGRESS')`).get().c;

  return {
    metrics: {
      totalClients: Number(totalClients),
      totalEnquiries: Number(totalEnquiries),
      pendingEnquiries: Number(pendingEnquiries),
      acceptedProjects: Number(acceptedProjects),
      rejectedProjects: Number(rejectedProjects),
      activeProjects: Number(activeProjects),
      completedProjects: Number(completedProjects),
      totalEmployees: Number(totalEmployees),
      availableEmployees: Number(availableEmployees),
      totalProjectValueInr: Number(finAgg.totalProjectValueInr),
      advancePaymentsReceivedInr: Number(advanceReceivedInr),
      outstandingClientPaymentsInr: Number(finAgg.outstandingClientPaymentsInr),
      totalCollectedRevenueInr: Number(finAgg.totalCollectedRevenueInr) + Number(consultancyAgg.consultancyRevenueInr || 0),
      consultancyRevenueInr: Number(consultancyAgg.consultancyRevenueInr || 0),
      pendingCustomerPaymentsCount: Number(pendingPaymentsCount),
      pendingEmployeePayoutRequests: Number(pendingPayoutReqCount),
      consultancyBookingsCount: Number(consultancyAgg.totalBookings || 0),
      verifiedConsultancyBookingsCount: Number(consultancyAgg.verifiedBookings || 0),
      openSupportTicketsCount: Number(openSupportCount),
      allocatedEmployeeShareInr: Number(finAgg.allocatedEmployeeShareInr),
      employeePayoutsPaidInr: Number(employeePayoutsPaidInr),
      companyShareInr: Number(finAgg.companyShareInr)
    },
    charts: {
      monthlyEnquiries,
      monthlyRevenue,
      statusDistribution,
      categoryDistribution,
      employeePerformance: employees
    },
    recentPayments
  };
}

// ============================================================================
// STRICT ROLE-SCOPED PROJECT SERIALIZATION
// ============================================================================
function serializePaymentRow(p) {
  return {
    id: p.id,
    projectId: p.project_id,
    clientEmail: p.client_email,
    paymentType: p.payment_type,
    gateway: p.gateway,
    gatewayOrderId: p.gateway_order_id,
    gatewayPaymentId: p.gateway_payment_id,
    utrNumber: p.utr_number,
    amountInr: Number(p.amount_inr),
    status: p.status,
    verifiedByServer: Boolean(p.verified_by_server),
    verificationLevel: p.verification_level || (p.status === 'VERIFIED' ? 'VERIFIED' : p.status === 'FAILED' ? 'REJECTED' : p.status === 'PENDING_VERIFICATION' ? 'UNDER_REVIEW' : 'CREATED'),
    riskScore: Number(p.risk_score || 0),
    fraudIndicators: JSON.parse(p.fraud_indicators_json || '[]'),
    duplicateFlags: JSON.parse(p.duplicate_flags_json || '[]'),
    verificationReason: p.verification_reason || p.failure_reason || '',
    escalated: Boolean(p.escalated),
    receiptNumber: p.receipt_number,
    failureReason: p.failure_reason,
    refundNote: p.refund_note,
    createdAt: p.created_at,
    verifiedAt: p.verified_at
  };
}

function serializeSpecRow(s) {
  if (!s) return null;
  return {
    id: s.id,
    projectId: s.project_id,
    design: JSON.parse(s.design_json || '{}'),
    pages: JSON.parse(s.pages_json || '[]'),
    functional: JSON.parse(s.functional_json || '{}'),
    technical: JSON.parse(s.technical_json || '{}'),
    additional: JSON.parse(s.additional_json || '{}'),
    attachments: JSON.parse(s.attachments_json || '[]'),
    confirmedByClient: Boolean(s.confirmed_by_client),
    specDocumentMarkdown: s.spec_document_markdown,
    status: s.status,
    adminClarificationNote: s.admin_clarification_note,
    submittedAt: s.submitted_at,
    updatedAt: s.updated_at
  };
}

export function serializeProjectFull(row, db) {
  if (!row) return null;
  const spec = db.prepare('SELECT * FROM project_specifications WHERE project_id = ?').get(row.id);
  const enq = row.enquiry_id ? db.prepare('SELECT * FROM project_enquiries WHERE id = ?').get(row.enquiry_id) : null;
  const payments = db.prepare('SELECT * FROM project_payments WHERE project_id = ? ORDER BY created_at DESC').all(row.id).map(serializePaymentRow);
  const milestones = db.prepare('SELECT * FROM project_milestones WHERE project_id = ? ORDER BY sort_order ASC').all(row.id);
  const tasks = db.prepare('SELECT * FROM project_tasks WHERE project_id = ? ORDER BY created_at ASC').all(row.id);
  const revisions = db.prepare('SELECT * FROM revision_requests WHERE project_id = ? ORDER BY created_at DESC').all(row.id);
  const payouts = db.prepare('SELECT * FROM employee_payouts WHERE project_id = ? ORDER BY created_at DESC').all(row.id);
  const paymentMilestones = db.prepare('SELECT * FROM project_payment_milestones WHERE project_id = ? ORDER BY created_at ASC').all(row.id);
  const progressUpdates = db.prepare('SELECT * FROM project_progress_updates WHERE project_id = ? ORDER BY created_at DESC').all(row.id).map((u) => ({
    id: u.id,
    projectId: u.project_id,
    progressPercent: Number(u.progress_percent),
    stageLabel: u.stage_label,
    explanation: u.explanation,
    previewUrl: u.preview_url,
    screenshots: JSON.parse(u.screenshots_json || '[]'),
    is50MilestoneReport: Boolean(u.is_50_milestone_report),
    approvedByAdmin: Boolean(u.approved_by_admin),
    visibleToClient: Boolean(u.visible_to_client),
    createdByEmail: u.created_by_email,
    createdByRole: u.created_by_role,
    createdAt: u.created_at
  }));
  const repoSubmissions = db.prepare('SELECT * FROM project_repo_submissions WHERE project_id = ? ORDER BY created_at DESC').all(row.id).map((s) => ({
    id: s.id,
    projectId: s.project_id,
    employeeId: s.employee_id,
    employeeEmail: s.employee_email,
    repoUrl: s.repo_url,
    repoOwner: s.repo_owner,
    repoName: s.repo_name,
    branch: s.branch,
    commitSha: s.commit_sha,
    commitMessage: s.commit_message,
    submissionVersion: s.submission_version,
    notes: s.notes,
    accessVerified: Boolean(s.access_verified),
    verificationStatus: s.verification_status,
    adminReviewStatus: s.admin_review_status,
    adminFeedback: s.admin_feedback,
    transferStatus: s.transfer_status,
    companyRepoUrl: s.company_repo_url,
    companyCommitSha: s.company_commit_sha,
    vercelDeploymentId: s.vercel_deployment_id,
    vercelPreviewUrl: s.vercel_preview_url,
    clientVisible: Boolean(s.client_visible),
    createdAt: s.created_at,
    updatedAt: s.updated_at
  }));
  const assignedEmployee = row.assigned_employee_id
    ? (() => {
        const er = db.prepare('SELECT * FROM employees WHERE id = ?').get(row.assigned_employee_id);
        return er ? serializeEmployeeRow(er, db) : null;
      })()
    : null;

  return {
    id: row.id,
    enquiryId: row.enquiry_id,
    clientUserId: row.client_user_id,
    clientEmail: row.client_email,
    clientName: row.client_name,
    projectName: row.project_name,
    projectCategory: row.project_category,
    totalPriceInr: Number(row.total_price_inr),
    advancePercent: Number(row.advance_percent),
    advanceAmountInr: Number(row.advance_amount_inr),
    remainingAmountInr: Number(row.remaining_amount_inr),
    collectedAmountInr: Number(row.collected_amount_inr),
    employeeSharePercent: Number(row.employee_share_percent),
    companySharePercent: Number(row.company_share_percent),
    employeeShareInr: Number(row.employee_share_inr),
    companyShareInr: Number(row.company_share_inr),
    employeePayoutStatus: row.employee_payout_status,
    status: row.status,
    quotationStatus: row.quotation_status || 'APPROVED',
    milestone50Notified: Boolean(row.milestone_50_notified),
    companyRepoUrl: row.company_repo_url || '',
    vercelPreviewUrl: row.vercel_preview_url || '',
    vercelProductionUrl: row.vercel_production_url || '',
    githubTransferStatus: row.github_transfer_status || 'NONE',
    clientRepoVisible: Boolean(row.client_repo_visible),
    employeeStatus: row.employee_status,
    progressPercent: Number(row.progress_percent),
    startDate: row.start_date,
    expectedDeliveryDate: row.expected_delivery_date,
    actualCompletionDate: row.actual_completion_date,
    assignedEmployeeId: row.assigned_employee_id,
    assignedEmployee,
    assignedTeamIds: JSON.parse(row.assigned_team_json || '[]'),
    approvedSummaryForEmployee: row.approved_summary_for_employee,
    requiredSkills: JSON.parse(row.required_skills_json || '[]'),
    adminInstructions: row.admin_instructions,
    deliverables: JSON.parse(row.deliverables_json || '{}'),
    clientFeedback: JSON.parse(row.client_feedback_json || '{}'),
    quotation: enq ? JSON.parse(enq.quotation_json || '{}') : {},
    enquiryAttachments: enq ? JSON.parse(enq.attachments_json || '[]') : [],
    specifications: serializeSpecRow(spec),
    payments,
    milestones,
    tasks,
    revisions: revisions.map((rv) => ({
      ...rv,
      isPaidScopeChange: Boolean(rv.is_paid_scope_change),
      attachments: JSON.parse(rv.attachments_json || '[]')
    })),
    paymentSchedule: paymentMilestones.map((pm) => ({
      id: pm.id,
      projectId: pm.project_id,
      stageCode: pm.stage_code,
      title: pm.title,
      percentage: Number(pm.percentage || 0),
      amountInr: Number(pm.amount_inr || 0),
      paymentStatus: pm.payment_status,
      paymentId: pm.payment_id,
      dueDate: pm.due_date
    })),
    progressUpdates,
    repoSubmissions,
    payouts,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function serializeProjectForViewer(row, session, db, env = process.env) {
  const full = serializeProjectFull(row, db);
  if (!full) return null;

  if (isAuthorizedAdminSession(session, env)) {
    return full;
  }

  const role = String(session?.role || '').toUpperCase();
  if (role === 'EMPLOYEE') {
    // STRICT EMPLOYEE REDACTION: Remove client PII, company share, total client pricing, client-admin negotiations
    const {
      clientEmail: _ce,
      clientUserId: _cu,
      clientName: _cn,
      totalPriceInr: _tp,
      advancePercent: _ap,
      advanceAmountInr: _aa,
      remainingAmountInr: _ra,
      collectedAmountInr: _ca,
      companySharePercent: _cp,
      companyShareInr: _ci,
      quotation: _q,
      payments: _p,
      ...safeForEmployee
    } = full;
    return {
      ...safeForEmployee,
      viewerRole: 'EMPLOYEE',
      paymentSchedule: [],
      repoSubmissions: (full.repoSubmissions || []).filter((r) => String(r.employeeEmail || '').toLowerCase() === String(session.email || '').toLowerCase()),
      payouts: (full.payouts || []).filter((pay) => String(pay.employee_email || '').toLowerCase() === String(session.email || '').toLowerCase())
    };
  }

  // STRICT CLIENT REDACTION: Remove internal company/employee 30/70 share margins & internal employee-only instructions
  const {
    employeeSharePercent: _esp,
    companySharePercent: _csp,
    employeeShareInr: _esi,
    companyShareInr: _csi,
    employeePayoutStatus: _eps,
    payouts: _pay,
    adminInstructions: _ai,
    ...safeForClient
  } = full;

  return {
    ...safeForClient,
    viewerRole: 'CLIENT',
    progressUpdates: (full.progressUpdates || []).filter((u) => u.visibleToClient && u.approvedByAdmin),
    repoSubmissions: (full.repoSubmissions || [])
      .filter((r) => r.adminReviewStatus === 'APPROVED' && r.clientVisible)
      .map((r) => ({
        id: r.id,
        submissionVersion: r.submissionVersion,
        companyRepoUrl: r.companyRepoUrl || (full.clientRepoVisible ? r.repoUrl : ''),
        transferStatus: r.transferStatus,
        vercelPreviewUrl: r.vercelPreviewUrl || full.vercelPreviewUrl || '',
        commitSha: r.companyCommitSha || r.commitSha,
        updatedAt: r.updatedAt
      })),
    milestones: (full.milestones || []).filter((m) => m.visible_to_client !== 0),
    assignedEmployee: full.assignedEmployee ? { name: full.assignedEmployee.name, id: full.assignedEmployee.id } : null
  };
}

export function getProjectsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all().map((r) => serializeProjectFull(r, db));
  }
  const role = String(session?.role || '').toUpperCase();
  if (role === 'EMPLOYEE') {
    const emp = getEmployeeByEmail(session.email, dbPath);
    if (!emp) return [];
    const rows = db
      .prepare(`SELECT * FROM projects WHERE assigned_employee_id = ? OR assigned_team_json LIKE ? ORDER BY created_at DESC`)
      .all(emp.id, `%${emp.id}%`);
    return rows.map((r) => serializeProjectForViewer(r, session, db, env));
  }
  const rows = db
    .prepare(`SELECT * FROM projects WHERE LOWER(client_email) = LOWER(?) ORDER BY created_at DESC`)
    .all(String(session.email || ''));
  return rows.map((r) => serializeProjectForViewer(r, session, db, env));
}

export function getProjectByIdForViewer(projectId, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!row) return { ok: false, status: 404, error: 'Project not found.' };

  if (isAuthorizedAdminSession(session, env)) {
    return { ok: true, project: serializeProjectFull(row, db) };
  }

  const role = String(session?.role || '').toUpperCase();
  if (role === 'EMPLOYEE') {
    const emp = getEmployeeByEmail(session.email, dbPath);
    const team = JSON.parse(row.assigned_team_json || '[]');
    if (!emp || (row.assigned_employee_id !== emp.id && !team.includes(emp.id))) {
      logAudit(db, session.email, 'UNAUTHORIZED_PROJECT_ACCESS', `Employee blocked from unassigned project ${projectId}`);
      return { ok: false, status: 403, error: 'Forbidden: You can only view projects assigned to you.' };
    }
    return { ok: true, project: serializeProjectForViewer(row, session, db, env) };
  }

  if (row.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
    logAudit(db, session.email, 'UNAUTHORIZED_PROJECT_ACCESS', `Client blocked from viewing project ${projectId}`);
    return { ok: false, status: 403, error: 'Forbidden: You can only view your own projects.' };
  }

  return { ok: true, project: serializeProjectForViewer(row, session, db, env) };
}
