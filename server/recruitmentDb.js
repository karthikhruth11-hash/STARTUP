import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getAuthorizedAdminEmail, isAuthorizedAdminSession, logAudit } from './db.js';
import { ensureRecruitmentSchema, APPLICATION_STATUSES } from './recruitmentMigrations.js';
import { deliverRawEmail } from './otpEngine.js';
import { emitRealtimeEventToEmails } from './realtimeBus.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';

const PRIVATE_DOCS_DIR = process.env.VERCEL
  ? '/tmp/private_recruitment_docs'
  : path.resolve(process.cwd(), 'data', 'private_recruitment_docs');
const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

const ALLOWED_DOC_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'video/mp4',
  'video/webm'
]);

const TEST_ELIGIBLE_STATUSES = new Set([
  'APPROVED_FOR_TEST',
  'TEST_COMPLETED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'HIRED',
  'ONBOARDED'
]);

const INTERVIEW_ELIGIBLE_STATUSES = new Set([
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'HIRED',
  'ONBOARDED'
]);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function validateSafeUrl(rawUrl, allowEmpty = true) {
  const val = String(rawUrl || '').trim();
  if (!val) return allowEmpty ? '' : null;
  try {
    const u = new URL(val);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function storePrivateRecruitmentFile({ applicationId, docType, fileName, dataUrl, maxBytes, uploadedBy }, db) {
  const cleanName = String(fileName || 'upload.bin').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const raw = String(dataUrl || '').trim();
  const match = raw.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) {
    throw new Error(`Invalid file encoding for "${cleanName}". Base64 data URL required.`);
  }
  const mime = match[1].toLowerCase();
  if (!ALLOWED_DOC_MIMES.has(mime)) {
    throw new Error(`Unsupported file type (${mime}). Allowed: JPG, PNG, WEBP, PDF, MP4, WEBM.`);
  }
  const buf = Buffer.from(match[2], 'base64');
  if (!buf.length || buf.length > maxBytes) {
    throw new Error(`File "${cleanName}" exceeds size limit (${Math.round(maxBytes / (1024 * 1024))} MB).`);
  }

  // Magic-byte verification for PDF / PNG / JPEG
  if (mime === 'application/pdf' && buf.subarray(0, 4).toString('utf8') !== '%PDF') {
    throw new Error(`File "${cleanName}" header is not a valid PDF.`);
  }
  if (mime === 'image/png' && (buf[0] !== 0x89 || buf[1] !== 0x50)) {
    throw new Error(`File "${cleanName}" is not a valid PNG image.`);
  }
  if ((mime === 'image/jpeg' || mime === 'image/jpg') && (buf[0] !== 0xff || buf[1] !== 0xd8)) {
    throw new Error(`File "${cleanName}" is not a valid JPEG image.`);
  }

  fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
  const docId = uid('DOC');
  const ext = mime === 'application/pdf' ? '.pdf' : mime.includes('png') ? '.png' : mime.includes('webp') ? '.webp' : mime.includes('mp4') ? '.mp4' : mime.includes('webm') ? '.webm' : '.jpg';
  const diskName = `${docId}${ext}`;
  const storagePath = path.join(PRIVATE_DOCS_DIR, diskName);
  fs.writeFileSync(storagePath, buf);

  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO employee_documents (id, application_id, doc_type, file_name, mime_type, file_size_bytes, storage_path, sha256_hash, uploaded_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(docId, applicationId, docType, cleanName, mime, buf.length, storagePath, sha256, uploadedBy, now);

  return { id: docId, docType, fileName: cleanName, mimeType: mime, sizeBytes: buf.length };
}

function addNotification(db, { applicationId, recipientEmail, title, message, category = 'RECRUITMENT' }) {
  const id = uid('RNF');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO employee_notifications (id, application_id, recipient_email, title, message, category, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(id, applicationId, String(recipientEmail || '').toLowerCase(), title, message, category, now);
  emitRealtimeEventToEmails([recipientEmail], 'recruitment:notification', { id, applicationId, recipientEmail, title, category, createdAt: now });
}

// ============================================================================
// 1. SAFE DATABASE INTEGRITY AUDIT & CLEANUP (NON-DESTRUCTIVE TO REAL DATA)
// ============================================================================
export function runRecruitmentIntegrityAudit(dbPath = null) {
  const db = ensureRecruitmentSchema(dbPath);
  const now = new Date().toISOString();

  // Create automatic safety snapshot before any stale cleanup
  const activeFile = dbPath ? path.resolve(dbPath) : path.resolve(process.cwd(), 'data', 'kavron.db');
  let backupFile = '';
  if (fs.existsSync(activeFile)) {
    const backupDir = process.env.VERCEL
      ? '/tmp/backups'
      : path.resolve(process.cwd(), 'data', 'backups');
    fs.mkdirSync(backupDir, { recursive: true });
    backupFile = path.join(backupDir, `integrity-backup-${now.replace(/[:.]/g, '-')}.db`);
    fs.copyFileSync(activeFile, backupFile);
  }

  // Remove ONLY expired OTP challenges older than 7 days & stale sessions for deleted users
  const sevenDaysAgo = Date.now() - 7 * 86400 * 1000;
  const otpDel = db.prepare(`DELETE FROM otp_challenges WHERE expires_at < ?`).run(sevenDaysAgo).changes;
  const sessDel = db.prepare(`
    DELETE FROM sessions
    WHERE UPPER(role) != 'ADMIN'
      AND LOWER(email) NOT IN (SELECT LOWER(email) FROM users)
  `).run().changes;

  // Ensure Active worker accounts have corresponding employee record if already Active
  const activeWorkers = db.prepare(`SELECT * FROM users WHERE (role = 'worker' OR UPPER(role) = 'EMPLOYEE') AND status = 'Active'`).all();
  let syncedWorkers = 0;
  for (const w of activeWorkers) {
    const existingEmp = db.prepare(`SELECT id FROM employees WHERE LOWER(email) = LOWER(?)`).get(w.email);
    if (!existingEmp) {
      const empId = w.worker_id || uid('EMP');
      db.prepare(`
        INSERT OR IGNORE INTO employees (id, user_id, name, email, phone, skills_json, experience_years, education, availability_status, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, '[]', 1, '', 'AVAILABLE', 'Active', ?, ?)
      `).run(empId, w.id, w.name, w.email.toLowerCase(), w.phone || '', now, now);
      syncedWorkers++;
    }
  }

  // Detect any duplicate non-draft applications by email cleanly
  const dupEmails = db.prepare(`
    SELECT LOWER(applicant_email) as email, COUNT(*) as c
    FROM employee_applications
    WHERE is_draft = 0
    GROUP BY LOWER(applicant_email) HAVING c > 1
  `).all();

  const summary = {
    backupFile,
    expiredOtpsCleaned: otpDel,
    orphanSessionsCleaned: sessDel,
    syncedActiveWorkersToEmployees: syncedWorkers,
    duplicateApplicationEmailsDetected: dupEmails.length,
    totalUsers: db.prepare('SELECT COUNT(*) as c FROM users').get().c,
    totalEmployees: db.prepare('SELECT COUNT(*) as c FROM employees').get().c,
    totalApplications: db.prepare('SELECT COUNT(*) as c FROM employee_applications').get().c,
    auditedAt: now,
    integrityOk: true
  };

  logAudit(db, 'SYSTEM_INTEGRITY_AUDIT', 'RECRUITMENT_DB_AUDIT', JSON.stringify(summary));
  return { ok: true, summary };
}

// ============================================================================
// 2 & 3. COMPLETE REGISTRATION PORTAL, DRAFTS & ADMIN/APPLICANT EMAILS
// ============================================================================
function hydrateApplication(db, appRow) {
  if (!appRow) return null;
  const education = db.prepare('SELECT * FROM employee_education WHERE application_id = ?').get(appRow.id) || {};
  const experience = db.prepare('SELECT * FROM employee_experience WHERE application_id = ?').get(appRow.id) || {};
  const skills = db.prepare('SELECT * FROM employee_skills WHERE application_id = ?').get(appRow.id) || {};
  const projects = db.prepare('SELECT * FROM employee_projects WHERE application_id = ?').get(appRow.id) || {};
  const documents = db.prepare('SELECT id, doc_type, file_name, mime_type, file_size_bytes, created_at FROM employee_documents WHERE application_id = ? ORDER BY created_at DESC').all(appRow.id);
  const history = db.prepare('SELECT * FROM recruitment_status_history WHERE application_id = ? ORDER BY created_at DESC').all(appRow.id);
  const evaluations = db.prepare('SELECT * FROM interview_evaluations WHERE application_id = ? ORDER BY created_at DESC').all(appRow.id);
  const onboarding = db.prepare('SELECT * FROM recruitment_onboarding WHERE application_id = ?').get(appRow.id) || null;
  const profile = db.prepare('SELECT * FROM employee_profiles WHERE application_id = ?').get(appRow.id) || null;

  return {
    id: appRow.id,
    userId: appRow.user_id,
    applicantEmail: appRow.applicant_email,
    isDraft: Boolean(appRow.is_draft),
    fullName: appRow.full_name,
    profilePhotoDocId: appRow.profile_photo_doc_id,
    dob: appRow.dob,
    gender: appRow.gender,
    mobileNumber: appRow.mobile_number,
    whatsappNumber: appRow.whatsapp_number,
    verifiedEmail: Boolean(appRow.verified_email),
    currentAddress: appRow.current_address,
    permanentAddress: appRow.permanent_address,
    city: appRow.city,
    state: appRow.state,
    emergencyContact: appRow.emergency_contact,
    portfolioUrl: appRow.portfolio_url,
    githubUrl: appRow.github_url,
    linkedinUrl: appRow.linkedin_url,
    preferredDepartment: appRow.preferred_department,
    preferredJobRole: appRow.preferred_job_role,
    expectedSalaryInr: Number(appRow.expected_salary_inr || 0),
    availability: appRow.availability,
    employmentType: appRow.employment_type,
    workMode: appRow.work_mode,
    personalIntro: appRow.personal_intro,
    whyJoinKarvan: appRow.why_join_karvan,
    consentAccepted: Boolean(appRow.consent_accepted),
    declarationAccepted: Boolean(appRow.declaration_accepted),
    status: appRow.status,
    adminNotes: appRow.admin_notes,
    rejectionReason: appRow.rejection_reason,
    submittedAt: appRow.submitted_at,
    createdAt: appRow.created_at,
    updatedAt: appRow.updated_at,
    education,
    experience,
    skills,
    projects: {
      projectsCompleted: projects.projects_completed || '',
      projectDemoLinks: JSON.parse(projects.project_demo_links_json || '[]')
    },
    documents,
    history,
    evaluations,
    onboarding: onboarding ? { ...onboarding, checklist: JSON.parse(onboarding.checklist_json || '[]') } : null,
    employeeProfile: profile
  };
}

export async function saveOrSubmitEmployeeApplication({ session, payload, submitFinal = false, dbPath = null, env = process.env, mailTransport = null }) {
  const db = ensureRecruitmentSchema(dbPath);
  if (!session?.email) {
    return { ok: false, status: 401, error: 'Verified email sign-in is required before registering an employee application.' };
  }

  const email = String(session.email).trim().toLowerCase();
  const fullName = String(payload.fullName || session.name || '').trim();
  if (!fullName || fullName.length < 2) {
    return { ok: false, status: 400, error: 'Full legal name is required.' };
  }

  // Validate optional URLs securely
  const portfolioUrl = validateSafeUrl(payload.portfolioUrl, true);
  const githubUrl = validateSafeUrl(payload.githubUrl, true);
  const linkedinUrl = validateSafeUrl(payload.linkedinUrl, true);
  if (portfolioUrl === null || githubUrl === null || linkedinUrl === null) {
    return { ok: false, status: 400, error: 'Portfolio, GitHub & LinkedIn links must use valid http:// or https:// URLs.' };
  }

  if (submitFinal) {
    if (!String(payload.mobileNumber || '').trim() || !String(payload.preferredDepartment || '').trim() || !String(payload.preferredJobRole || '').trim()) {
      return { ok: false, status: 400, error: 'Mobile number, preferred department, and job role are required to submit.' };
    }
    if (!payload.consentAccepted || !payload.declarationAccepted) {
      return { ok: false, status: 400, error: 'You must accept the privacy notice and accuracy declaration to submit.' };
    }
  }

  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT * FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(email);
  const appId = existing ? existing.id : uid('APP');

  if (existing && !existing.is_draft && submitFinal && existing.status !== 'ADDITIONAL_INFORMATION_REQUIRED') {
    return { ok: false, status: 409, error: `Application ${existing.id} is already submitted (${existing.status}).` };
  }

  const nextStatus = submitFinal ? 'PENDING_REVIEW' : (existing ? existing.status : 'DRAFT');

  const upsertApp = () => {
    if (!existing) {
      db.prepare(`
        INSERT INTO employee_applications (
          id, user_id, applicant_email, is_draft, full_name, dob, gender, mobile_number, whatsapp_number, verified_email,
          current_address, permanent_address, city, state, emergency_contact, portfolio_url, github_url, linkedin_url,
          preferred_department, preferred_job_role, expected_salary_inr, availability, employment_type, work_mode,
          personal_intro, why_join_karvan, consent_accepted, declaration_accepted, status, submitted_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        appId, session.user_id || '', email, submitFinal ? 0 : 1, fullName,
        String(payload.dob || ''), String(payload.gender || ''), String(payload.mobileNumber || ''), String(payload.whatsappNumber || ''),
        String(payload.currentAddress || ''), String(payload.permanentAddress || ''), String(payload.city || ''), String(payload.state || ''), String(payload.emergencyContact || ''),
        portfolioUrl, githubUrl, linkedinUrl,
        String(payload.preferredDepartment || ''), String(payload.preferredJobRole || ''), Math.max(0, Math.round(Number(payload.expectedSalaryInr || 0))),
        String(payload.availability || 'Immediate'), String(payload.employmentType || 'FULL_TIME'), String(payload.workMode || 'REMOTE'),
        String(payload.personalIntro || ''), String(payload.whyJoinKarvan || ''),
        payload.consentAccepted ? 1 : 0, payload.declarationAccepted ? 1 : 0, nextStatus,
        submitFinal ? now : '', now, now
      );
    } else {
      db.prepare(`
        UPDATE employee_applications SET
          is_draft = ?, full_name = ?, dob = ?, gender = ?, mobile_number = ?, whatsapp_number = ?,
          current_address = ?, permanent_address = ?, city = ?, state = ?, emergency_contact = ?,
          portfolio_url = ?, github_url = ?, linkedin_url = ?,
          preferred_department = ?, preferred_job_role = ?, expected_salary_inr = ?, availability = ?, employment_type = ?, work_mode = ?,
          personal_intro = ?, why_join_karvan = ?, consent_accepted = ?, declaration_accepted = ?,
          status = ?, submitted_at = CASE WHEN ? = 1 THEN ? ELSE submitted_at END, updated_at = ?
        WHERE id = ?
      `).run(
        submitFinal ? 0 : existing.is_draft, fullName, String(payload.dob || ''), String(payload.gender || ''),
        String(payload.mobileNumber || ''), String(payload.whatsappNumber || ''),
        String(payload.currentAddress || ''), String(payload.permanentAddress || ''), String(payload.city || ''), String(payload.state || ''), String(payload.emergencyContact || ''),
        portfolioUrl, githubUrl, linkedinUrl,
        String(payload.preferredDepartment || ''), String(payload.preferredJobRole || ''), Math.max(0, Math.round(Number(payload.expectedSalaryInr || 0))),
        String(payload.availability || 'Immediate'), String(payload.employmentType || 'FULL_TIME'), String(payload.workMode || 'REMOTE'),
        String(payload.personalIntro || ''), String(payload.whyJoinKarvan || ''),
        payload.consentAccepted ? 1 : 0, payload.declarationAccepted ? 1 : 0,
        nextStatus, submitFinal ? 1 : 0, now, now, appId
      );
    }

    // Education
    db.prepare(`
      INSERT INTO employee_education (id, application_id, highest_qualification, college_university, degree_specialization, graduation_year, previous_education, academic_achievements, certifications, relevant_courses)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(application_id) DO UPDATE SET
        highest_qualification=excluded.highest_qualification, college_university=excluded.college_university,
        degree_specialization=excluded.degree_specialization, graduation_year=excluded.graduation_year,
        previous_education=excluded.previous_education, academic_achievements=excluded.academic_achievements,
        certifications=excluded.certifications, relevant_courses=excluded.relevant_courses
    `).run(
      uid('EDU'), appId,
      String(payload.highestQualification || ''), String(payload.collegeUniversity || ''),
      String(payload.degreeSpecialization || ''), String(payload.graduationYear || ''),
      String(payload.previousEducation || ''), String(payload.academicAchievements || ''),
      String(payload.certifications || ''), String(payload.relevantCourses || '')
    );

    // Experience
    db.prepare(`
      INSERT INTO employee_experience (id, application_id, is_fresher, previous_work_experience, previous_company, job_position, experience_duration, internship_details, professional_achievements)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(application_id) DO UPDATE SET
        is_fresher=excluded.is_fresher, previous_work_experience=excluded.previous_work_experience,
        previous_company=excluded.previous_company, job_position=excluded.job_position,
        experience_duration=excluded.experience_duration, internship_details=excluded.internship_details,
        professional_achievements=excluded.professional_achievements
    `).run(
      uid('EXP'), appId, payload.isFresher === false ? 0 : 1,
      String(payload.previousWorkExperience || ''), String(payload.previousCompany || ''),
      String(payload.jobPosition || ''), String(payload.experienceDuration || ''),
      String(payload.internshipDetails || ''), String(payload.professionalAchievements || '')
    );

    // Technical Skills
    db.prepare(`
      INSERT INTO employee_skills (id, application_id, programming_languages, frontend_skills, backend_skills, database_skills, ai_ml_skills, cybersecurity_skills, cloud_skills, other_skills)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(application_id) DO UPDATE SET
        programming_languages=excluded.programming_languages, frontend_skills=excluded.frontend_skills,
        backend_skills=excluded.backend_skills, database_skills=excluded.database_skills,
        ai_ml_skills=excluded.ai_ml_skills, cybersecurity_skills=excluded.cybersecurity_skills,
        cloud_skills=excluded.cloud_skills, other_skills=excluded.other_skills
    `).run(
      uid('SKL'), appId,
      String(payload.programmingLanguages || ''), String(payload.frontendSkills || ''),
      String(payload.backendSkills || ''), String(payload.databaseSkills || ''),
      String(payload.aiMlSkills || ''), String(payload.cybersecuritySkills || ''),
      String(payload.cloudSkills || ''), String(payload.otherSkills || '')
    );

    // Projects
    const safeLinks = Array.isArray(payload.projectDemoLinks)
      ? payload.projectDemoLinks.map((u) => validateSafeUrl(u, true)).filter(Boolean)
      : [];
    db.prepare(`
      INSERT INTO employee_projects (id, application_id, projects_completed, project_demo_links_json)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(application_id) DO UPDATE SET
        projects_completed=excluded.projects_completed, project_demo_links_json=excluded.project_demo_links_json
    `).run(uid('EPR'), appId, String(payload.projectsCompleted || ''), JSON.stringify(safeLinks));

    // Securely store uploaded files if provided
    if (payload.profilePhoto?.dataUrl) {
      const photoDoc = storePrivateRecruitmentFile({
        applicationId: appId, docType: 'PROFILE_PHOTO', fileName: payload.profilePhoto.name || 'photo.jpg',
        dataUrl: payload.profilePhoto.dataUrl, maxBytes: 5 * 1024 * 1024, uploadedBy: email
      }, db);
      db.prepare(`UPDATE employee_applications SET profile_photo_doc_id = ? WHERE id = ?`).run(photoDoc.id, appId);
    }
    if (payload.resumePdf?.dataUrl) {
      storePrivateRecruitmentFile({
        applicationId: appId, docType: 'RESUME_PDF', fileName: payload.resumePdf.name || 'resume.pdf',
        dataUrl: payload.resumePdf.dataUrl, maxBytes: 10 * 1024 * 1024, uploadedBy: email
      }, db);
    }
    if (Array.isArray(payload.extraDocuments)) {
      for (const doc of payload.extraDocuments.slice(0, 8)) {
        if (!doc?.dataUrl) continue;
        storePrivateRecruitmentFile({
          applicationId: appId, docType: String(doc.docType || 'SUPPORTING_DOC'), fileName: doc.name || 'doc.pdf',
          dataUrl: doc.dataUrl, maxBytes: 8 * 1024 * 1024, uploadedBy: email
        }, db);
      }
    }

    if (submitFinal) {
      db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(uid('RSH'), appId, existing ? existing.status : 'NEW', 'PENDING_REVIEW', email, 'Applicant submitted full recruitment profile', now);
      addNotification(db, {
        applicationId: appId,
        recipientEmail: email,
        title: `Application ${appId} Submitted`,
        message: `Your application for ${payload.preferredJobRole} (${payload.preferredDepartment}) is PENDING_REVIEW.`,
        category: 'APPLICATION'
      });
    }
  };

  try {
    db.exec('BEGIN');
    upsertApp();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return { ok: false, status: 400, error: err.message || 'Validation error storing application.' };
  }

  const hydrated = hydrateApplication(db, db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(appId));

  let emailStatus = { adminNotified: false, applicantNotified: false };
  if (submitFinal) {
    const adminEmail = getAuthorizedAdminEmail(env) || BUSINESS_CONFIG.adminEmail;
    const reviewUrl = `${String(env?.VITE_APP_URL || 'http://localhost:5173')}/admin`;
    const adminHtml = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;padding:24px;color:#0b1220;">
        <h2 style="margin-top:0;color:#2563EB;">New Employee Recruitment Application (${escapeHtml(appId)})</h2>
        <p><strong>Applicant Name:</strong> ${escapeHtml(hydrated.fullName)}</p>
        <p><strong>Application ID:</strong> ${escapeHtml(appId)}</p>
        <p><strong>Email:</strong> ${escapeHtml(hydrated.applicantEmail)}</p>
        <p><strong>Mobile:</strong> ${escapeHtml(hydrated.mobileNumber)}</p>
        <p><strong>Department:</strong> ${escapeHtml(hydrated.preferredDepartment)}</p>
        <p><strong>Preferred Role:</strong> ${escapeHtml(hydrated.preferredJobRole)}</p>
        <p><strong>Submitted At:</strong> ${escapeHtml(now)}</p>
        <p><em>Sensitive resumes and IDs are held privately on the server. Review securely in AdminDashboard:</em></p>
        <a href="${escapeHtml(reviewUrl)}" style="display:inline-block;padding:10px 18px;background:#2563EB;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Open Admin Application Review</a>
      </div>
    `;
    const adminDelivery = await deliverRawEmail({
      recipientEmail: adminEmail,
      subject: `[KARVAN Recruitment] New Application ${appId} — ${hydrated.fullName}`,
      html: adminHtml,
      text: `New Application ${appId}: ${hydrated.fullName} (${hydrated.applicantEmail}, ${hydrated.mobileNumber}) applied for ${hydrated.preferredJobRole} / ${hydrated.preferredDepartment}. Review securely at ${reviewUrl}`,
      env,
      mailTransport
    });
    const appDelivery = await deliverRawEmail({
      recipientEmail: email,
      subject: `KARVAN Application Received — ${appId}`,
      html: `<div style="font-family:Arial,sans-serif;padding:20px;"><h3>Application Received (${escapeHtml(appId)})</h3><p>Thank you, ${escapeHtml(hydrated.fullName)}. Status is currently <strong>PENDING_REVIEW</strong>. Log in to check status updates and next stages.</p></div>`,
      text: `Application ${appId} received for ${hydrated.preferredJobRole}. Current status: PENDING_REVIEW.`,
      env,
      mailTransport
    });
    emailStatus = { adminNotified: Boolean(adminDelivery?.ok), applicantNotified: Boolean(appDelivery?.ok) };
    logAudit(db, email, 'RECRUITMENT_APPLICATION_SUBMITTED', `Submitted ${appId} for ${hydrated.preferredJobRole}`);
  }

  return { ok: true, application: hydrated, emailStatus };
}

// ============================================================================
// 4 & 5. ADMIN APPLICATION REVIEW, FILTERING & APPROVAL
// ============================================================================
export function listAdminApplications(filters = {}, dbPath = null) {
  const db = ensureRecruitmentSchema(dbPath);
  const rows = db.prepare(`SELECT * FROM employee_applications WHERE is_draft = 0 ORDER BY created_at DESC LIMIT 200`).all();
  let apps = rows.map((r) => hydrateApplication(db, r));

  const q = String(filters.q || '').trim().toLowerCase();
  const dept = String(filters.department || '').trim().toLowerCase();
  const qual = String(filters.qualification || '').trim().toLowerCase();
  const skill = String(filters.skill || '').trim().toLowerCase();
  const status = String(filters.status || '').trim().toUpperCase();

  if (q) {
    apps = apps.filter((a) => a.fullName.toLowerCase().includes(q) || a.id.toLowerCase().includes(q) || a.applicantEmail.toLowerCase().includes(q));
  }
  if (dept && dept !== 'all') {
    apps = apps.filter((a) => a.preferredDepartment.toLowerCase().includes(dept));
  }
  if (qual) {
    apps = apps.filter((a) => String(a.education?.highest_qualification || '').toLowerCase().includes(qual));
  }
  if (skill) {
    apps = apps.filter((a) => Object.values(a.skills || {}).join(' ').toLowerCase().includes(skill));
  }
  if (status && status !== 'ALL') {
    apps = apps.filter((a) => a.status === status);
  }

  // Compare against job vacancies
  const vacancies = db.prepare(`SELECT id, title, department_id, skills_required FROM job_vacancies WHERE status = 'OPEN'`).all();
  apps = apps.map((a) => {
    const skillBlob = Object.values(a.skills || {}).join(' ').toLowerCase();
    const comparisons = vacancies.map((v) => {
      const reqs = String(v.skills_required || '').split(/[,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
      const matched = reqs.filter((r) => skillBlob.includes(r));
      const matchPercent = reqs.length ? Math.round((matched.length / reqs.length) * 100) : 0;
      return { vacancyId: v.id, title: v.title, matchPercent, matchedSkills: matched };
    }).sort((x, y) => y.matchPercent - x.matchPercent);
    return { ...a, vacancyMatchTop: comparisons[0] || null };
  });

  return { ok: true, applications: apps, totalCount: apps.length };
}

export async function adminUpdateApplicationStatus(session, appId, payload, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only authorized Administrator can update application statuses.' };
  }
  const db = ensureRecruitmentSchema(dbPath);
  const existing = db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(appId);
  if (!existing) return { ok: false, status: 404, error: 'Application not found.' };

  const toStatus = String(payload.status || existing.status).trim().toUpperCase();
  if (!APPLICATION_STATUSES.includes(toStatus)) {
    return { ok: false, status: 400, error: `Invalid application status "${toStatus}".` };
  }

  const now = new Date().toISOString();
  const note = String(payload.note || '').trim();
  const adminNotes = payload.adminNotes !== undefined ? String(payload.adminNotes) : existing.admin_notes;
  const rejectionReason = toStatus === 'REJECTED' ? String(payload.rejectionReason || note || 'Did not meet current selection criteria.') : existing.rejection_reason;

  db.prepare(`
    UPDATE employee_applications
    SET status = ?, admin_notes = ?, rejection_reason = ?, updated_at = ?
    WHERE id = ?
  `).run(toStatus, adminNotes, rejectionReason, now, appId);

  if (toStatus !== existing.status || note) {
    db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(uid('RSH'), appId, existing.status, toStatus, session.email, note || `Status updated to ${toStatus}`, now);
  }

  addNotification(db, {
    applicationId: appId,
    recipientEmail: existing.applicant_email,
    title: `Application Status Updated: ${toStatus}`,
    message: toStatus === 'REJECTED'
      ? `Your application ${appId} status is REJECTED. Reason: ${rejectionReason}`
      : toStatus === 'APPROVED_FOR_TEST'
        ? `Congratulations! Application ${appId} is approved for the Mock Examination stage. Log into your Candidate Recruitment Portal.`
        : `Your application ${appId} moved to stage ${toStatus}. ${note}`,
    category: 'STATUS_CHANGE'
  });

  if (toStatus !== existing.status) {
    await deliverRawEmail({
      recipientEmail: existing.applicant_email,
      subject: `KARVAN Recruitment Update (${appId}) — ${toStatus}`,
      html: `<div style="font-family:Arial,sans-serif;padding:20px;"><h3>Application Update: ${escapeHtml(toStatus)}</h3><p>Applicant: ${escapeHtml(existing.full_name)} (${escapeHtml(appId)})</p><p>${toStatus === 'REJECTED' ? escapeHtml(rejectionReason) : escapeHtml(note || 'Please log in to your Candidate Portal to continue.')}</p></div>`,
      text: `KARVAN Recruitment Update for ${appId}: Status is now ${toStatus}. ${toStatus === 'REJECTED' ? rejectionReason : note}`,
      env,
      mailTransport
    });
  }

  logAudit(db, session.email, `RECRUITMENT_STATUS_${toStatus}`, `${appId}: ${existing.status} -> ${toStatus}`);
  return { ok: true, application: hydrateApplication(db, db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(appId)) };
}

export function getPrivateDocumentAuthorized(session, docId, dbPath = null, env = process.env) {
  if (!session) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const doc = db.prepare(`
    SELECT d.*, a.applicant_email
    FROM employee_documents d
    JOIN employee_applications a ON a.id = d.application_id
    WHERE d.id = ?
  `).get(docId);
  if (!doc) return { ok: false, status: 404, error: 'Document not found.' };
  const isOwner = String(doc.applicant_email || '').toLowerCase() === String(session.email || '').toLowerCase();
  if (!isOwner && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Document access restricted.' };
  }
  if (!fs.existsSync(doc.storage_path)) {
    return { ok: false, status: 404, error: 'Stored file missing on disk.' };
  }
  return { ok: true, doc, buffer: fs.readFileSync(doc.storage_path) };
}

// ============================================================================
// 6. APPLICANT PORTAL DATA (PROGRESSIVE STAGE LOCKING & ISOLATION)
// ============================================================================
export function getApplicantPortalOverview(session, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const email = String(session.email).toLowerCase();
  const row = db.prepare(`SELECT * FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(email);
  if (!row) {
    return { ok: true, hasApplication: false, application: null, stagesUnlocked: {} };
  }

  const app = hydrateApplication(db, row);
  const st = app.status;
  const approvedBeyondReview = st !== 'DRAFT' && st !== 'PENDING_REVIEW' && st !== 'UNDER_REVIEW' && st !== 'REJECTED' && st !== 'ADDITIONAL_INFORMATION_REQUIRED';
  const testUnlocked = TEST_ELIGIBLE_STATUSES.has(st);
  const interviewUnlocked = INTERVIEW_ELIGIBLE_STATUSES.has(st);
  const hiredUnlocked = ['HIRED', 'ONBOARDED'].includes(st);

  const availableExams = testUnlocked
    ? db.prepare(`SELECT id, title, description, department, duration_minutes, passing_marks, negative_marking, instructions FROM examinations WHERE is_published = 1 ORDER BY created_at DESC`).all()
    : [];

  const attempts = db.prepare(`
    SELECT a.*, e.title as exam_title, e.passing_marks
    FROM examination_attempts a
    JOIN examinations e ON e.id = a.exam_id
    WHERE a.application_id = ?
    ORDER BY a.started_at DESC
  `).all(app.id);

  const results = db.prepare(`SELECT * FROM examination_results WHERE application_id = ? ORDER BY finalized_at DESC`).all(app.id);
  const interviews = db.prepare(`
    SELECT s.*, r.room_code, r.status as room_status, r.recording_consent_admin, r.recording_consent_applicant
    FROM interview_schedules s
    LEFT JOIN interview_rooms r ON r.schedule_id = s.id
    WHERE s.application_id = ?
    ORDER BY s.created_at DESC
  `).all(app.id);

  const notifications = db.prepare(`SELECT * FROM employee_notifications WHERE LOWER(recipient_email) = ? ORDER BY created_at DESC LIMIT 40`).all(email);
  const messages = db.prepare(`SELECT * FROM employee_messages WHERE application_id = ? ORDER BY created_at ASC LIMIT 100`).all(app.id);
  const introMeta = getAdminIntroVideoMetadata(dbPath);

  return {
    ok: true,
    hasApplication: true,
    application: app,
    stagesUnlocked: {
      registration: true,
      approval: approvedBeyondReview,
      mockTest: testUnlocked,
      liveInterview: interviewUnlocked,
      selection: ['SELECTED', 'HIRED', 'ONBOARDED'].includes(st),
      hiring: hiredUnlocked,
      onboarding: hiredUnlocked
    },
    availableExams,
    attempts,
    results,
    interviews,
    notifications,
    messages,
    introMeta
  };
}

const OBJECTIVE_CATEGORIES = new Set(['MCQ', 'MSQ', 'TRUE_FALSE', 'APTITUDE', 'LOGICAL_REASONING']);

function normalizeMsqTokens(raw) {
  const s = String(raw || '').trim();
  if (!s) return [];
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean).sort();
    } catch { /* fallback */ }
  }
  return s.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).sort();
}

function isObjectiveAnswerMatch(category, submittedRaw, correctRaw) {
  const cat = String(category || 'MCQ').toUpperCase();
  if (cat === 'MSQ') {
    const a = normalizeMsqTokens(submittedRaw);
    const b = normalizeMsqTokens(correctRaw);
    return b.length > 0 && a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return String(submittedRaw || '').trim().toLowerCase() === String(correctRaw || '').trim().toLowerCase();
}

function ensureEmployeeExamContext(db, sessionEmail, fallbackName = '') {
  const email = String(sessionEmail || '').trim().toLowerCase();
  if (!email) return { eligible: false, application: null, department: '' };

  let app = db.prepare(`SELECT * FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(email) || null;
  const userRow = db.prepare(`SELECT id, name, email, phone, role, status, department, worker_id FROM users WHERE LOWER(email) = ?`).get(email) || null;
  const empRow = db.prepare(`SELECT id, name, email, phone, status, qualifications FROM employees WHERE LOWER(email) = ?`).get(email) || null;
  const profileRow = db.prepare(`SELECT id, department, job_title, status FROM employee_profiles WHERE LOWER(email) = ?`).get(email) || null;

  const isActiveEmployee = Boolean(
    (userRow && String(userRow.role || '').toUpperCase() === 'EMPLOYEE' && userRow.status === 'Active') ||
    (empRow && empRow.status === 'Active') ||
    (profileRow && profileRow.status === 'ACTIVE')
  );
  const eligibleByApp = Boolean(app && TEST_ELIGIBLE_STATUSES.has(app.status));
  const eligible = eligibleByApp || isActiveEmployee;
  const department = profileRow?.department || userRow?.department || app?.preferred_department || '';

  if (eligible && !app) {
    const now = new Date().toISOString();
    const anchorId = uid('APP');
    db.prepare(`
      INSERT INTO employee_applications (
        id, user_id, applicant_email, is_draft, full_name, mobile_number, verified_email,
        preferred_department, preferred_job_role, status, submitted_at, created_at, updated_at
      ) VALUES (?, ?, ?, 0, ?, ?, 1, ?, ?, 'ONBOARDED', ?, ?, ?)
    `).run(
      anchorId,
      userRow?.id || '',
      email,
      empRow?.name || userRow?.name || fallbackName || email.split('@')[0],
      empRow?.phone || userRow?.phone || '+91 9000000000',
      department || 'Engineering',
      profileRow?.job_title || 'KARVAN Employee',
      now,
      now,
      now
    );
    app = db.prepare(`SELECT * FROM employee_applications WHERE id = ?`).get(anchorId);
  }

  return { eligible, application: app, department };
}

function isExamAssignedToUser(db, exam, cleanEmail, userDepartment = '') {
  let assignedEmails = [];
  try { assignedEmails = JSON.parse(exam.assigned_to_emails_json || '[]'); } catch { assignedEmails = []; }
  const tableAssignments = db.prepare(`SELECT LOWER(employee_email) as em FROM examination_assignments WHERE exam_id = ?`).all(exam.id).map((r) => r.em);
  const combined = Array.from(new Set([
    ...assignedEmails.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean),
    ...tableAssignments
  ]));

  if (combined.length > 0) {
    return combined.includes(cleanEmail);
  }
  const examDept = String(exam.department || 'All').trim().toLowerCase();
  if (!examDept || examDept === 'all' || !userDepartment) return true;
  return examDept === String(userDepartment).trim().toLowerCase() || examDept.includes(String(userDepartment).trim().toLowerCase()) || String(userDepartment).trim().toLowerCase().includes(examDept);
}

// ============================================================================
// 7. MOCK EXAMINATION SYSTEM (BUILDER, TIMED ATTEMPT, AUTO & MANUAL GRADING)
// ============================================================================
export function adminManageExams(session, payload, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Admin access required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const now = new Date().toISOString();
  const action = String(payload?.actionType || '').toUpperCase();

  if (action === 'CREATE_EXAM') {
    const title = String(payload.title || '').trim();
    if (!title) return { ok: false, status: 400, error: 'Exam title required.' };
    const id = uid('EXM');
    const totalMarks = Math.max(1, Number(payload.totalMarks || 100));
    const passingPct = Math.max(1, Math.min(100, Number(payload.passingPercentage || 50)));
    const passingMarks = payload.passingMarks !== undefined
      ? Math.max(1, Number(payload.passingMarks))
      : Math.max(1, Math.round((totalMarks * passingPct) / 100));
    const assignedEmails = Array.isArray(payload.assignedEmails)
      ? Array.from(new Set(payload.assignedEmails.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean)))
      : [];

    db.prepare(`
      INSERT INTO examinations (
        id, title, description, department, subject, difficulty, total_marks, passing_marks, passing_percentage,
        negative_marking, randomize_questions, is_published, available_from, available_until, instructions,
        assigned_to_emails_json, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, title, String(payload.description || ''), String(payload.department || 'All'),
      String(payload.subject || 'General Engineering').trim(),
      String(payload.difficulty || 'MEDIUM').toUpperCase(),
      totalMarks,
      passingMarks,
      passingPct,
      Math.max(0, Number(payload.negativeMarking || 0)),
      payload.randomizeQuestions === false ? 0 : 1,
      payload.isPublished ? 1 : 0,
      String(payload.availableFrom || ''),
      String(payload.availableUntil || ''),
      String(payload.instructions || 'Complete within the server countdown timer.'),
      JSON.stringify(assignedEmails),
      session.email,
      now,
      now
    );

    for (const email of assignedEmails) {
      db.prepare(`
        INSERT OR IGNORE INTO examination_assignments (id, exam_id, employee_email, assigned_by, due_at, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'ASSIGNED', ?)
      `).run(uid('EXA'), id, email, session.email, String(payload.availableUntil || ''), now);
    }

    return { ok: true, exam: db.prepare('SELECT * FROM examinations WHERE id = ?').get(id) };
  }

  if (action === 'EDIT_EXAM') {
    const ex = db.prepare('SELECT * FROM examinations WHERE id = ?').get(payload.examId);
    if (!ex) return { ok: false, status: 404, error: 'Exam not found.' };
    const totalMarks = payload.totalMarks !== undefined ? Math.max(1, Number(payload.totalMarks)) : Number(ex.total_marks || 100);
    const passingPct = payload.passingPercentage !== undefined ? Math.max(1, Math.min(100, Number(payload.passingPercentage))) : Number(ex.passing_percentage || 50);
    const passingMarks = payload.passingMarks !== undefined
      ? Math.max(1, Number(payload.passingMarks))
      : Math.max(1, Math.round((totalMarks * passingPct) / 100));
    const assignedEmails = Array.isArray(payload.assignedEmails)
      ? Array.from(new Set(payload.assignedEmails.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean)))
      : null;

    db.prepare(`
      UPDATE examinations
      SET title = ?, description = ?, department = ?, subject = ?, difficulty = ?,
          duration_minutes = ?, total_marks = ?, passing_marks = ?, passing_percentage = ?,
          negative_marking = ?, randomize_questions = ?, is_published = ?,
          available_from = ?, available_until = ?, instructions = ?,
          assigned_to_emails_json = COALESCE(?, assigned_to_emails_json), updated_at = ?
      WHERE id = ?
    `).run(
      payload.title !== undefined ? String(payload.title).trim() || ex.title : ex.title,
      payload.description !== undefined ? String(payload.description) : ex.description,
      payload.department !== undefined ? String(payload.department || 'All') : ex.department,
      payload.subject !== undefined ? String(payload.subject || 'General Engineering') : ex.subject,
      payload.difficulty !== undefined ? String(payload.difficulty || 'MEDIUM').toUpperCase() : ex.difficulty,
      payload.durationMinutes !== undefined ? Math.max(5, Number(payload.durationMinutes)) : ex.duration_minutes,
      totalMarks,
      passingMarks,
      passingPct,
      payload.negativeMarking !== undefined ? Math.max(0, Number(payload.negativeMarking)) : ex.negative_marking,
      payload.randomizeQuestions !== undefined ? (payload.randomizeQuestions ? 1 : 0) : ex.randomize_questions,
      payload.isPublished !== undefined ? (payload.isPublished ? 1 : 0) : ex.is_published,
      payload.availableFrom !== undefined ? String(payload.availableFrom) : ex.available_from,
      payload.availableUntil !== undefined ? String(payload.availableUntil) : ex.available_until,
      payload.instructions !== undefined ? String(payload.instructions) : ex.instructions,
      assignedEmails ? JSON.stringify(assignedEmails) : null,
      now,
      ex.id
    );

    if (assignedEmails) {
      db.prepare('DELETE FROM examination_assignments WHERE exam_id = ?').run(ex.id);
      for (const email of assignedEmails) {
        db.prepare(`
          INSERT OR IGNORE INTO examination_assignments (id, exam_id, employee_email, assigned_by, due_at, status, created_at)
          VALUES (?, ?, ?, ?, ?, 'ASSIGNED', ?)
        `).run(uid('EXA'), ex.id, email, session.email, String(payload.availableUntil || ex.available_until || ''), now);
      }
    }
    return { ok: true, exam: db.prepare('SELECT * FROM examinations WHERE id = ?').get(ex.id) };
  }

  if (action === 'DELETE_EXAM') {
    const ex = db.prepare('SELECT id FROM examinations WHERE id = ?').get(payload.examId);
    if (!ex) return { ok: false, status: 404, error: 'Exam not found.' };
    db.prepare('DELETE FROM examinations WHERE id = ?').run(ex.id);
    logAudit(db, session.email, 'EXAM_DELETED', `Deleted examination ${ex.id}`);
    return { ok: true, deletedId: ex.id };
  }

  if (action === 'ASSIGN_EXAM') {
    const ex = db.prepare('SELECT * FROM examinations WHERE id = ?').get(payload.examId);
    if (!ex) return { ok: false, status: 404, error: 'Exam not found.' };
    const emails = Array.from(new Set(
      (Array.isArray(payload.employeeEmails) ? payload.employeeEmails : String(payload.employeeEmails || '').split(/[\s,;]+/))
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => e.includes('@'))
    ));
    db.prepare('UPDATE examinations SET assigned_to_emails_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(emails), now, ex.id);
    db.prepare('DELETE FROM examination_assignments WHERE exam_id = ?').run(ex.id);
    for (const email of emails) {
      db.prepare(`
        INSERT INTO examination_assignments (id, exam_id, employee_email, assigned_by, due_at, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'ASSIGNED', ?)
      `).run(uid('EXA'), ex.id, email, session.email, String(payload.dueAt || ex.available_until || ''), now);
    }
    return { ok: true, assignedEmails: emails };
  }

  if (action === 'ADD_QUESTION') {
    const exam = db.prepare('SELECT id FROM examinations WHERE id = ?').get(payload.examId);
    if (!exam) return { ok: false, status: 404, error: 'Exam not found.' };
    const text = String(payload.questionText || '').trim();
    if (!text) return { ok: false, status: 400, error: 'Question text required.' };
    const id = uid('QST');
    const qCount = db.prepare('SELECT COUNT(*) as c FROM examination_questions WHERE exam_id = ?').get(exam.id).c;
    const category = String(payload.category || 'MCQ').toUpperCase();
    const opts = Array.isArray(payload.options)
      ? payload.options
      : category === 'TRUE_FALSE'
        ? ['True', 'False']
        : [];
    db.prepare(`
      INSERT INTO examination_questions (id, exam_id, category, difficulty, question_text, options_json, correct_answer, marks, order_index, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, exam.id, category, String(payload.difficulty || 'MEDIUM').toUpperCase(),
      text, JSON.stringify(opts), String(payload.correctAnswer || ''), Math.max(1, Number(payload.marks || 10)), qCount + 1, now
    );
    return { ok: true, question: db.prepare('SELECT * FROM examination_questions WHERE id = ?').get(id) };
  }

  if (action === 'DELETE_QUESTION') {
    const q = db.prepare('SELECT id FROM examination_questions WHERE id = ?').get(payload.questionId);
    if (!q) return { ok: false, status: 404, error: 'Question not found.' };
    db.prepare('DELETE FROM examination_questions WHERE id = ?').run(q.id);
    return { ok: true, deletedQuestionId: q.id };
  }

  if (action === 'TOGGLE_PUBLISH') {
    const ex = db.prepare('SELECT * FROM examinations WHERE id = ?').get(payload.examId);
    if (!ex) return { ok: false, status: 404, error: 'Exam not found.' };
    const next = ex.is_published ? 0 : 1;
    db.prepare('UPDATE examinations SET is_published = ?, updated_at = ? WHERE id = ?').run(next, now, ex.id);
    return { ok: true, isPublished: Boolean(next) };
  }

  if (action === 'EVALUATE_ATTEMPT') {
    const attempt = db.prepare('SELECT * FROM examination_attempts WHERE id = ?').get(payload.attemptId);
    if (!attempt) return { ok: false, status: 404, error: 'Attempt not found.' };
    const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(attempt.exam_id);
    const manualGrades = Array.isArray(payload.grades) ? payload.grades : [];
    for (const g of manualGrades) {
      db.prepare(`
        UPDATE examination_answers SET marks_awarded = ?, evaluator_comment = ?, evaluated_by = ?, updated_at = ?
        WHERE attempt_id = ? AND question_id = ?
      `).run(Number(g.marksAwarded || 0), String(g.comment || ''), session.email, now, attempt.id, g.questionId);
    }

    const ansRows = db.prepare(`
      SELECT ea.*, eq.category
      FROM examination_answers ea
      JOIN examination_questions eq ON eq.id = ea.question_id
      WHERE ea.attempt_id = ?
    `).all(attempt.id);

    const autoScore = ansRows.filter((a) => OBJECTIVE_CATEGORIES.has(String(a.category || '').toUpperCase())).reduce((s, r) => s + Number(r.marks_awarded || 0), 0);
    const manualScore = ansRows.filter((a) => !OBJECTIVE_CATEGORIES.has(String(a.category || '').toUpperCase())).reduce((s, r) => s + Number(r.marks_awarded || 0), 0);
    const totalScore = Math.max(0, autoScore + manualScore);
    const pct = attempt.max_score > 0 ? Number(((totalScore / attempt.max_score) * 100).toFixed(1)) : 0;
    const passed = totalScore >= Number(exam?.passing_marks || 50) ? 1 : 0;

    db.prepare(`
      UPDATE examination_attempts SET manual_score = ?, total_score = ?, passed = ?, status = 'EVALUATED' WHERE id = ?
    `).run(manualScore, totalScore, passed, attempt.id);
    db.prepare(`
      INSERT INTO examination_results (id, attempt_id, application_id, exam_id, score, max_score, percentage, passed, evaluator_email, remarks, finalized_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(attempt_id) DO UPDATE SET
        score=excluded.score, percentage=excluded.percentage, passed=excluded.passed,
        evaluator_email=excluded.evaluator_email, remarks=excluded.remarks, finalized_at=excluded.finalized_at
    `).run(uid('RES'), attempt.id, attempt.application_id, attempt.exam_id, totalScore, attempt.max_score, pct, passed, session.email, String(payload.remarks || ''), now);

    return { ok: true, attempt: db.prepare('SELECT * FROM examination_attempts WHERE id = ?').get(attempt.id) };
  }

  return { ok: false, status: 400, error: 'Unsupported exam actionType.' };
}

export function listAdminExamsAndAttempts(dbPath = null) {
  const db = ensureRecruitmentSchema(dbPath);
  const exams = db.prepare('SELECT * FROM examinations ORDER BY created_at DESC').all().map((e) => {
    let assignedEmails = [];
    try { assignedEmails = JSON.parse(e.assigned_to_emails_json || '[]'); } catch { assignedEmails = []; }
    const tableAssign = db.prepare('SELECT employee_email FROM examination_assignments WHERE exam_id = ?').all(e.id).map((r) => r.employee_email);
    const questions = db.prepare('SELECT * FROM examination_questions WHERE exam_id = ? ORDER BY order_index ASC').all(e.id).map((q) => ({ ...q, options: JSON.parse(q.options_json || '[]') }));
    return {
      ...e,
      assignedEmails: Array.from(new Set([...assignedEmails, ...tableAssign])),
      questions
    };
  });
  const attempts = db.prepare(`
    SELECT att.*, ex.title as exam_title, ex.subject as exam_subject, ex.passing_marks, app.full_name, app.preferred_job_role
    FROM examination_attempts att
    JOIN examinations ex ON ex.id = att.exam_id
    JOIN employee_applications app ON app.id = att.application_id
    ORDER BY att.started_at DESC LIMIT 150
  `).all().map((att) => ({
    ...att,
    answers: db.prepare(`
      SELECT ea.*, eq.question_text, eq.category, eq.marks as max_marks, eq.correct_answer
      FROM examination_answers ea
      JOIN examination_questions eq ON eq.id = ea.question_id
      WHERE ea.attempt_id = ?
    `).all(att.id)
  }));
  return { ok: true, exams, attempts };
}

export function getEmployeeExamsWorkspace(session, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const email = String(session.email).toLowerCase();
  const ctx = ensureEmployeeExamContext(db, email, session.name);
  if (!ctx.eligible || !ctx.application) {
    return { ok: true, eligible: false, exams: [], attempts: [], results: [] };
  }

  const publishedExams = db.prepare(`
    SELECT id, title, description, department, subject, difficulty, duration_minutes, total_marks,
           passing_marks, passing_percentage, negative_marking, available_from, available_until,
           instructions, assigned_to_emails_json, created_at
    FROM examinations
    WHERE is_published = 1
    ORDER BY created_at DESC
  `).all().filter((ex) => isExamAssignedToUser(db, ex, email, ctx.department)).map((ex) => {
    const qCount = db.prepare('SELECT COUNT(*) as c, COALESCE(SUM(marks), 0) as sum_marks FROM examination_questions WHERE exam_id = ?').get(ex.id);
    return {
      id: ex.id,
      title: ex.title,
      description: ex.description,
      department: ex.department,
      subject: ex.subject || 'General Engineering',
      difficulty: ex.difficulty || 'MEDIUM',
      duration_minutes: ex.duration_minutes,
      total_marks: Number(qCount?.sum_marks || ex.total_marks || 100),
      passing_marks: ex.passing_marks,
      passing_percentage: Number(ex.passing_percentage || 50),
      negative_marking: ex.negative_marking,
      available_from: ex.available_from,
      available_until: ex.available_until,
      instructions: ex.instructions,
      questionCount: Number(qCount?.c || 0)
    };
  });

  const attempts = db.prepare(`
    SELECT a.*, e.title as exam_title, e.subject as exam_subject, e.passing_marks, e.passing_percentage
    FROM examination_attempts a
    JOIN examinations e ON e.id = a.exam_id
    WHERE a.application_id = ?
    ORDER BY a.started_at DESC
  `).all(ctx.application.id);

  const results = db.prepare(`
    SELECT r.*, e.title as exam_title, e.subject as exam_subject
    FROM examination_results r
    JOIN examinations e ON e.id = r.exam_id
    WHERE r.application_id = ?
    ORDER BY r.finalized_at DESC
  `).all(ctx.application.id);

  return { ok: true, eligible: true, exams: publishedExams, attempts, results };
}

export function startApplicantExam(session, examId, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const cleanEmail = String(session.email).toLowerCase();
  const ctx = ensureEmployeeExamContext(db, cleanEmail, session.name);
  if (!ctx.eligible || !ctx.application) {
    return { ok: false, status: 403, error: 'You must be an active employee or approved candidate before attending examinations.' };
  }
  const app = ctx.application;
  const exam = db.prepare(`SELECT * FROM examinations WHERE id = ? AND is_published = 1`).get(examId);
  if (!exam) return { ok: false, status: 404, error: 'Published examination not found.' };
  if (!isExamAssignedToUser(db, exam, cleanEmail, ctx.department)) {
    return { ok: false, status: 403, error: 'Forbidden: This examination is not assigned to your account or department.' };
  }

  const nowMs = Date.now();
  if (exam.available_from) {
    const startMs = new Date(exam.available_from).getTime();
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return { ok: false, status: 403, error: `Examination opens on ${exam.available_from}.` };
    }
  }
  if (exam.available_until) {
    const endMs = new Date(exam.available_until).getTime();
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return { ok: false, status: 403, error: `Examination availability window closed on ${exam.available_until}.` };
    }
  }

  const existing = db.prepare(`SELECT * FROM examination_attempts WHERE exam_id = ? AND application_id = ?`).get(exam.id, app.id);
  const rawQuestions = db.prepare(`SELECT * FROM examination_questions WHERE exam_id = ? ORDER BY order_index ASC`).all(exam.id);
  if (rawQuestions.length === 0) return { ok: false, status: 400, error: 'Exam contains no questions yet.' };

  if (existing) {
    if (existing.status !== 'IN_PROGRESS') {
      return { ok: false, status: 409, error: 'Duplicate attempt blocked: you have already submitted this examination.' };
    }
    const order = JSON.parse(existing.question_order_json || '[]');
    const orderedQs = order.map((qid) => rawQuestions.find((q) => q.id === qid)).filter(Boolean);
    const savedAnswers = db.prepare('SELECT question_id, answer_text FROM examination_answers WHERE attempt_id = ?').all(existing.id);
    return {
      ok: true,
      attempt: existing,
      exam,
      questions: (orderedQs.length ? orderedQs : rawQuestions).map((q) => ({
        id: q.id, category: q.category, difficulty: q.difficulty, questionText: q.question_text,
        options: JSON.parse(q.options_json || '[]'), marks: q.marks
      })),
      savedAnswers
    };
  }

  let qOrder = rawQuestions.map((q) => q.id);
  if (exam.randomize_questions) {
    for (let i = qOrder.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [qOrder[i], qOrder[j]] = [qOrder[j], qOrder[i]];
    }
  }
  const maxScore = rawQuestions.reduce((s, q) => s + Number(q.marks || 0), 0);
  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + Number(exam.duration_minutes || 30) * 60_000);
  const attId = uid('ATT');

  db.prepare(`
    INSERT INTO examination_attempts (id, exam_id, application_id, applicant_email, question_order_json, started_at, expires_at, status, max_score)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'IN_PROGRESS', ?)
  `).run(attId, exam.id, app.id, app.applicant_email, JSON.stringify(qOrder), startedAt.toISOString(), expiresAt.toISOString(), maxScore);

  const orderedQs = qOrder.map((qid) => rawQuestions.find((q) => q.id === qid)).filter(Boolean);
  return {
    ok: true,
    attempt: db.prepare('SELECT * FROM examination_attempts WHERE id = ?').get(attId),
    exam,
    questions: orderedQs.map((q) => ({
      id: q.id, category: q.category, difficulty: q.difficulty, questionText: q.question_text,
      options: JSON.parse(q.options_json || '[]'), marks: q.marks
    })),
    savedAnswers: []
  };
}

export function saveOrSubmitApplicantExam(session, attemptId, { answers = [], submit = false }, dbPath = null) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const attempt = db.prepare(`SELECT * FROM examination_attempts WHERE id = ?`).get(attemptId);
  if (!attempt || attempt.applicant_email.toLowerCase() !== String(session.email).toLowerCase()) {
    return { ok: false, status: 403, error: 'Forbidden exam attempt.' };
  }
  if (attempt.status !== 'IN_PROGRESS') {
    return { ok: false, status: 409, error: 'Examination already submitted.' };
  }

  const expiresMs = new Date(attempt.expires_at).getTime();
  const timedOut = Number.isFinite(expiresMs) && Date.now() > expiresMs + 15_000;
  const shouldFinalize = Boolean(submit || timedOut);

  const now = new Date().toISOString();
  if (!timedOut || submit) {
    for (const item of answers) {
      if (!item?.questionId) continue;
      const ansVal = Array.isArray(item.answerText) ? JSON.stringify(item.answerText) : String(item.answerText || '');
      db.prepare(`
        INSERT INTO examination_answers (id, attempt_id, question_id, answer_text, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(attempt_id, question_id) DO UPDATE SET answer_text=excluded.answer_text, updated_at=excluded.updated_at
      `).run(uid('ANS'), attempt.id, item.questionId, ansVal, now);
    }
  }

  if (!shouldFinalize) {
    return { ok: true, saved: answers.length, status: 'IN_PROGRESS' };
  }

  const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(attempt.exam_id);
  const questions = db.prepare('SELECT * FROM examination_questions WHERE exam_id = ?').all(attempt.exam_id);
  const savedRows = db.prepare('SELECT * FROM examination_answers WHERE attempt_id = ?').all(attempt.id);

  let autoScore = 0;
  let requiresManual = false;
  for (const q of questions) {
    const ans = savedRows.find((a) => a.question_id === q.id);
    const val = String(ans?.answer_text || '').trim();
    const cat = String(q.category || 'MCQ').toUpperCase();
    const isObjective = OBJECTIVE_CATEGORIES.has(cat);

    if (isObjective) {
      let earned = 0;
      let correctFlag = null;
      if (val) {
        if (isObjectiveAnswerMatch(cat, val, q.correct_answer)) {
          earned = Number(q.marks || 0);
          correctFlag = 1;
        } else {
          correctFlag = 0;
          if (Number(exam?.negative_marking || 0) > 0) {
            earned = -Number(exam.negative_marking);
          }
        }
      }
      autoScore += earned;
      if (ans) {
        db.prepare('UPDATE examination_answers SET is_correct = ?, marks_awarded = ?, updated_at = ? WHERE id = ?')
          .run(correctFlag, earned, now, ans.id);
      }
    } else {
      requiresManual = true;
    }
  }

  autoScore = Math.max(0, autoScore);
  const maxScore = Number(attempt.max_score || 0);
  const pct = maxScore > 0 ? Number(((autoScore / maxScore) * 100).toFixed(1)) : 0;
  const passed = !requiresManual && autoScore >= Number(exam?.passing_marks || 50) ? 1 : 0;
  const attStatus = requiresManual ? 'SUBMITTED' : 'EVALUATED';

  db.prepare(`
    UPDATE examination_attempts
    SET submitted_at = ?, status = ?, auto_score = ?, total_score = ?, passed = ?
    WHERE id = ?
  `).run(now, attStatus, autoScore, autoScore, passed, attempt.id);

  db.prepare(`
    INSERT INTO examination_results (id, attempt_id, application_id, exam_id, score, max_score, percentage, passed, remarks, finalized_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(attempt_id) DO UPDATE SET score=excluded.score, percentage=excluded.percentage, passed=excluded.passed, finalized_at=excluded.finalized_at
  `).run(uid('RES'), attempt.id, attempt.application_id, attempt.exam_id, autoScore, maxScore, pct, passed, requiresManual ? 'Awaiting manual coding/descriptive grading' : 'Auto-evaluated', now);

  db.prepare(`UPDATE employee_applications SET status = 'TEST_COMPLETED', updated_at = ? WHERE id = ? AND status = 'APPROVED_FOR_TEST'`)
    .run(now, attempt.application_id);
  db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, 'APPROVED_FOR_TEST', 'TEST_COMPLETED', ?, ?, ?)`)
    .run(uid('RSH'), attempt.application_id, attempt.applicant_email, `Submitted exam ${exam?.title || exam?.id}`, now);

  return { ok: true, status: attStatus, autoScore, maxScore, percentage: pct, passed: Boolean(passed), requiresManualGrading: requiresManual, timedOut };
}

export function getExamAttemptReport(session, attemptId, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const attempt = db.prepare(`
    SELECT att.*, ex.title as exam_title, ex.subject as exam_subject, ex.passing_marks, ex.passing_percentage
    FROM examination_attempts att
    JOIN examinations ex ON ex.id = att.exam_id
    WHERE att.id = ?
  `).get(attemptId);
  if (!attempt) return { ok: false, status: 404, error: 'Attempt not found.' };
  const isAdmin = isAuthorizedAdminSession(session, env);
  const isOwner = attempt.applicant_email.toLowerCase() === String(session.email).toLowerCase();
  if (!isAdmin && !isOwner) return { ok: false, status: 403, error: 'Forbidden.' };
  if (attempt.status === 'IN_PROGRESS' && !isAdmin) {
    return { ok: false, status: 403, error: 'Result report unlocks after examination submission.' };
  }

  const breakdown = db.prepare(`
    SELECT eq.id as question_id, eq.category, eq.question_text, eq.marks as max_marks,
           eq.correct_answer, ea.answer_text, ea.is_correct, ea.marks_awarded, ea.evaluator_comment
    FROM examination_questions eq
    LEFT JOIN examination_answers ea ON ea.question_id = eq.id AND ea.attempt_id = ?
    WHERE eq.exam_id = ?
    ORDER BY eq.order_index ASC
  `).all(attempt.id, attempt.exam_id);

  const result = db.prepare(`SELECT * FROM examination_results WHERE attempt_id = ?`).get(attempt.id) || null;
  return { ok: true, attempt, result, breakdown };
}

// ============================================================================
// 8, 9 & 10. LIVE WEBRTC INTERVIEWS, ADMIN INTRO VIDEO & 9-CATEGORY EVALUATION
// ============================================================================
export function getAdminIntroVideoMetadata(dbPath = null) {
  const db = ensureRecruitmentSchema(dbPath);
  const row = db.prepare(`SELECT id, file_name, mime_type, file_size_bytes, intro_message, company_info, company_expectations, interview_procedure, updated_by, updated_at FROM admin_intro_video WHERE id = 'INTRO-MAIN'`).get();
  return { ...row, hasVideo: Boolean(row?.file_name) };
}

export function saveAdminIntroVideo(session, payload, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Admin access required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const existing = db.prepare(`SELECT * FROM admin_intro_video WHERE id = 'INTRO-MAIN'`).get();
  const now = new Date().toISOString();

  let fileName = existing?.file_name || '';
  let mimeType = existing?.mime_type || '';
  let sizeBytes = existing?.file_size_bytes || 0;
  let storagePath = existing?.storage_path || '';

  if (payload.videoDataUrl) {
    const match = String(payload.videoDataUrl).match(/^data:(video\/[a-zA-Z0-9.+_-]+);base64,(.+)$/);
    if (!match) return { ok: false, status: 400, error: 'Valid MP4 or WebM video data URL required.' };
    mimeType = match[1].toLowerCase();
    const buf = Buffer.from(match[2], 'base64');
    if (!buf.length || buf.length > 25 * 1024 * 1024) return { ok: false, status: 400, error: 'Video exceeds 25 MB limit.' };
    fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
    storagePath = path.join(PRIVATE_DOCS_DIR, `admin_intro_${Date.now()}.${mimeType.includes('webm') ? 'webm' : 'mp4'}`);
    fs.writeFileSync(storagePath, buf);
    fileName = String(payload.fileName || 'founder_intro.mp4');
    sizeBytes = buf.length;
  }

  db.prepare(`
    UPDATE admin_intro_video SET
      file_name = ?, mime_type = ?, file_size_bytes = ?, storage_path = ?,
      intro_message = ?, company_info = ?, company_expectations = ?, interview_procedure = ?,
      updated_by = ?, updated_at = ?
    WHERE id = 'INTRO-MAIN'
  `).run(
    fileName, mimeType, sizeBytes, storagePath,
    String(payload.introMessage ?? existing?.intro_message ?? ''),
    String(payload.companyInfo ?? existing?.company_info ?? ''),
    String(payload.companyExpectations ?? existing?.company_expectations ?? ''),
    String(payload.interviewProcedure ?? existing?.interview_procedure ?? ''),
    session.email, now
  );

  return { ok: true, intro: getAdminIntroVideoMetadata(dbPath) };
}

export function getAdminIntroVideoFileAuthorized(session, dbPath = null, env = process.env) {
  if (!session) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  if (!isAuthorizedAdminSession(session, env)) {
    const app = db.prepare(`SELECT status FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(String(session.email).toLowerCase());
    if (!app || app.status === 'PENDING_REVIEW' || app.status === 'REJECTED') {
      return { ok: false, status: 403, error: 'Intro video unlocks after application approval.' };
    }
  }
  const row = db.prepare(`SELECT * FROM admin_intro_video WHERE id = 'INTRO-MAIN'`).get();
  if (!row?.storage_path || !fs.existsSync(row.storage_path)) {
    return { ok: false, status: 404, error: 'Admin introduction video not uploaded yet.' };
  }
  return { ok: true, mimeType: row.mime_type || 'video/mp4', buffer: fs.readFileSync(row.storage_path) };
}

export function getWebRtcIceServers(env = process.env) {
  const iceServers = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }
  ];
  const turnUrl = String(env?.TURN_SERVER_URL || '').trim();
  if (turnUrl) {
    iceServers.push({
      urls: turnUrl,
      username: String(env?.TURN_USERNAME || ''),
      credential: String(env?.TURN_CREDENTIAL || '')
    });
  }
  return { ok: true, iceServers, turnConfigured: Boolean(turnUrl) };
}

export async function adminScheduleInterview(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Admin access required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const app = db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(payload.applicationId);
  if (!app) return { ok: false, status: 404, error: 'Application not found.' };
  if (app.status === 'PENDING_REVIEW' || app.status === 'REJECTED') {
    return { ok: false, status: 400, error: 'Applicant must be approved before scheduling a live interview.' };
  }

  const schedDate = String(payload.scheduledDate || '').trim();
  const schedTime = String(payload.scheduledTime || '').trim();
  if (!schedDate || !schedTime) return { ok: false, status: 400, error: 'Interview date & time required.' };

  const now = new Date().toISOString();
  const schedId = uid('INT');
  const roomId = uid('ROOM');
  const roomCode = `KAV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const adminToken = crypto.randomBytes(18).toString('hex');
  const applicantToken = crypto.randomBytes(18).toString('hex');
  const schedIso = `${schedDate}T${schedTime}:00`;

  db.prepare(`
    INSERT INTO interview_schedules (id, application_id, applicant_email, admin_email, scheduled_date, scheduled_time, scheduled_at_iso, timezone, invitation_message, status, admin_private_notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', ?, ?, ?)
  `).run(schedId, app.id, app.applicant_email, session.email, schedDate, schedTime, schedIso, String(payload.timezone || 'IST'), String(payload.invitationMessage || 'Please review the Admin Self-Introduction Video before joining.'), String(payload.adminPrivateNotes || ''), now, now);

  db.prepare(`
    INSERT INTO interview_rooms (id, schedule_id, application_id, room_code, admin_join_token, applicant_join_token, waiting_room_enabled, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, 'WAITING', ?)
  `).run(roomId, schedId, app.id, roomCode, adminToken, applicantToken, now);

  db.prepare(`UPDATE employee_applications SET status = 'INTERVIEW_SCHEDULED', updated_at = ? WHERE id = ?`).run(now, app.id);
  db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, ?, 'INTERVIEW_SCHEDULED', ?, ?, ?)`)
    .run(uid('RSH'), app.id, app.status, session.email, `Scheduled live interview on ${schedDate} at ${schedTime}`, now);

  addNotification(db, {
    applicationId: app.id,
    recipientEmail: app.applicant_email,
    title: `Live Video Interview Scheduled (${schedDate} ${schedTime})`,
    message: `Room ${roomCode}. Watch the Admin Introduction Video in your Candidate Portal and click Join Live Interview.`,
    category: 'INTERVIEW'
  });

  await deliverRawEmail({
    recipientEmail: app.applicant_email,
    subject: `KARVAN Live Video Interview Invitation (${schedDate} ${schedTime})`,
    html: `<div style="font-family:Arial,sans-serif;padding:20px;"><h3>Live WebRTC Interview Scheduled</h3><p>Date: <strong>${escapeHtml(schedDate)}</strong> at <strong>${escapeHtml(schedTime)} IST</strong></p><p>Room Code: <strong>${escapeHtml(roomCode)}</strong></p><p>Sign in to your Candidate Recruitment Portal, watch the Founder Intro Video, and click Join Live Interview.</p></div>`,
    text: `KARVAN Live Interview scheduled on ${schedDate} at ${schedTime}. Sign into your Candidate Portal to join room ${roomCode}.`,
    env,
    mailTransport
  });

  return {
    ok: true,
    schedule: db.prepare('SELECT * FROM interview_schedules WHERE id = ?').get(schedId),
    room: { id: roomId, roomCode, adminJoinToken: adminToken }
  };
}

export function listAdminInterviews(dbPath = null) {
  const db = ensureRecruitmentSchema(dbPath);
  const rows = db.prepare(`
    SELECT s.*, a.full_name, a.preferred_job_role, a.status as application_status, r.room_code, r.admin_join_token, r.status as room_status, r.recording_consent_admin, r.recording_consent_applicant
    FROM interview_schedules s
    JOIN employee_applications a ON a.id = s.application_id
    LEFT JOIN interview_rooms r ON r.schedule_id = s.id
    ORDER BY s.created_at DESC
  `).all();
  return { ok: true, interviews: rows };
}

export function getParticipantRoomJoinToken(session, scheduleId, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const sched = db.prepare(`
    SELECT s.*, r.room_code, r.admin_join_token, r.applicant_join_token, r.status as room_status, r.waiting_room_enabled, r.recording_consent_admin, r.recording_consent_applicant
    FROM interview_schedules s
    JOIN interview_rooms r ON r.schedule_id = s.id
    WHERE s.id = ?
  `).get(scheduleId);

  if (!sched) return { ok: false, status: 404, error: 'Interview schedule or room not found.' };
  const isAdmin = isAuthorizedAdminSession(session, env);
  const isCandidateOwner = String(sched.applicant_email).toLowerCase() === String(session.email).toLowerCase();

  if (!isAdmin && !isCandidateOwner) {
    return { ok: false, status: 403, error: 'Forbidden: Unauthorized meeting participant.' };
  }

  return {
    ok: true,
    role: isAdmin ? 'ADMIN' : 'APPLICANT',
    roomCode: sched.room_code,
    joinToken: isAdmin ? sched.admin_join_token : sched.applicant_join_token,
    roomStatus: sched.room_status,
    waitingRoomEnabled: Boolean(sched.waiting_room_enabled),
    iceConfig: getWebRtcIceServers(env)
  };
}

export function adminSaveInterviewEvaluation(session, payload, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Admin access required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const sched = db.prepare('SELECT * FROM interview_schedules WHERE id = ?').get(payload.scheduleId);
  if (!sched) return { ok: false, status: 404, error: 'Interview schedule not found.' };

  const scores = [
    Number(payload.communicationScore || 0),
    Number(payload.technicalScore || 0),
    Number(payload.problemSolvingScore || 0),
    Number(payload.practicalExperienceScore || 0),
    Number(payload.projectKnowledgeScore || 0),
    Number(payload.professionalBehaviorScore || 0),
    Number(payload.learningAbilityScore || 0),
    Number(payload.teamworkScore || 0)
  ];
  const overall = payload.overallScore !== undefined ? Number(payload.overallScore) : Number((scores.reduce((a, b) => a + b, 0) / 8).toFixed(1));
  const rec = ['SELECT', 'REJECT', 'HOLD'].includes(String(payload.recommendation || 'HOLD').toUpperCase())
    ? String(payload.recommendation).toUpperCase()
    : 'HOLD';

  const now = new Date().toISOString();
  const id = uid('EVL');
  db.prepare(`
    INSERT INTO interview_evaluations (id, application_id, schedule_id, communication_score, technical_score, problem_solving_score, practical_experience_score, project_knowledge_score, professional_behavior_score, learning_ability_score, teamwork_score, overall_score, strengths, weaknesses, interview_notes, recommendation, evaluated_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, sched.application_id, sched.id,
    scores[0], scores[1], scores[2], scores[3], scores[4], scores[5], scores[6], scores[7], overall,
    String(payload.strengths || ''), String(payload.weaknesses || ''), String(payload.interviewNotes || ''),
    rec, session.email, now
  );

  const nextAppStatus = rec === 'SELECT' ? 'SELECTED' : rec === 'REJECT' ? 'REJECTED' : 'INTERVIEW_COMPLETED';
  db.prepare(`UPDATE interview_schedules SET status = 'COMPLETED', admin_private_notes = ?, updated_at = ? WHERE id = ?`)
    .run(String(payload.interviewNotes || ''), now, sched.id);
  db.prepare(`UPDATE employee_applications SET status = ?, updated_at = ? WHERE id = ?`).run(nextAppStatus, now, sched.application_id);
  db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, 'INTERVIEW_SCHEDULED', ?, ?, ?, ?)`)
    .run(uid('RSH'), sched.application_id, nextAppStatus, session.email, `Interview evaluation saved (${rec}, Overall ${overall}/10)`, now);

  addNotification(db, {
    applicationId: sched.application_id,
    recipientEmail: sched.applicant_email,
    title: `Interview Evaluation Complete (${nextAppStatus})`,
    message: rec === 'SELECT'
      ? `Congratulations! You have been SELECTED following your live interview. Official hiring & onboarding instructions are next.`
      : `Your interview evaluation is recorded. Current application state: ${nextAppStatus}.`,
    category: 'EVALUATION'
  });

  return { ok: true, evaluation: db.prepare('SELECT * FROM interview_evaluations WHERE id = ?').get(id), nextStatus: nextAppStatus };
}

// ============================================================================
// 11 & 12. OFFICIAL FINAL HIRING, ONBOARDING & MESSAGING
// ============================================================================
export async function adminHireApplicant(session, appId, payload, dbPath = null, env = process.env, mailTransport = null) {
  if (!isAuthorizedAdminSession(session, env)) return { ok: false, status: 403, error: 'Admin access required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const appRow = db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(appId);
  if (!appRow) return { ok: false, status: 404, error: 'Application not found.' };
  if (appRow.status !== 'SELECTED') {
    return { ok: false, status: 400, error: 'Applicant must complete review, exam & live interview evaluation (SELECTED) before hiring.' };
  }

  const now = new Date().toISOString();
  const empId = `EMP-${crypto.randomInt(1000, 9999)}`;
  const dept = String(payload.department || appRow.preferred_department || 'Engineering');
  const title = String(payload.jobTitle || appRow.preferred_job_role || 'Software Engineer');
  const mgr = String(payload.reportingManager || 'Karthik C.');
  const joiningDate = String(payload.joiningDate || now.slice(0, 10));

  const userRow = db.prepare(`SELECT id FROM users WHERE LOWER(email) = LOWER(?)`).get(appRow.applicant_email);
  const userId = userRow?.id || appRow.user_id || uid('usr_emp');

  db.exec('BEGIN');
  try {
    if (userRow) {
      db.prepare(`UPDATE users SET role = 'EMPLOYEE', worker_id = ?, department = ?, status = 'Active', updated_at = ? WHERE id = ?`)
        .run(empId, dept, now, userRow.id);
    }
    db.prepare(`UPDATE sessions SET role = 'EMPLOYEE' WHERE LOWER(email) = LOWER(?)`).run(appRow.applicant_email);

    const skillsRow = db.prepare('SELECT * FROM employee_skills WHERE application_id = ?').get(appId) || {};
    const skillsArr = Object.values(skillsRow).filter((v, idx) => idx > 1 && v).join(',').split(/[,;]+/).map((s) => s.trim()).filter(Boolean);

    db.prepare(`
      INSERT INTO employees (id, user_id, name, email, phone, skills_json, experience_years, education, availability_status, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', 'Active', ?, ?)
      ON CONFLICT(email) DO UPDATE SET id=excluded.id, status='Active', availability_status='AVAILABLE', updated_at=excluded.updated_at
    `).run(empId, userId, appRow.full_name, appRow.applicant_email, appRow.mobile_number, JSON.stringify(skillsArr), 1, '', now, now);

    db.prepare(`
      INSERT INTO employee_profiles (id, application_id, user_id, email, full_name, department, job_title, reporting_manager, hired_by, hired_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
    `).run(empId, appId, userId, appRow.applicant_email, appRow.full_name, dept, title, mgr, session.email, now);

    const defaultChecklist = [
      { key: 'NDA_IP', label: 'Sign Confidentiality & IP Assignment Agreement', completed: false },
      { key: 'BANK_UPI', label: 'Submit Bank / PAN Payout Verification', completed: false },
      { key: 'ID_VERIFY', label: 'Upload Government ID Verification', completed: false },
      { key: 'DEV_SETUP', label: 'Acknowledge Security & Repository Guidelines', completed: false }
    ];

    db.prepare(`
      INSERT INTO recruitment_onboarding (id, application_id, employee_id, joining_date, department, job_title, reporting_manager, checklist_json, completion_percent, status, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_ONBOARDING', ?)
    `).run(uid('ONB'), appId, empId, joiningDate, dept, title, mgr, JSON.stringify(defaultChecklist), now);

    db.prepare(`UPDATE employee_applications SET status = 'HIRED', updated_at = ? WHERE id = ?`).run(now, appId);
    db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, 'SELECTED', 'HIRED', ?, ?, ?)`)
      .run(uid('RSH'), appId, session.email, `Officially hired as ${empId} (${title})`, now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return { ok: false, status: 500, error: err.message };
  }

  addNotification(db, {
    applicationId: appId,
    recipientEmail: appRow.applicant_email,
    title: `Official Offer & Hire Confirmed — ${empId}`,
    message: `Welcome to KARVAN! Your Employee ID is ${empId} (${title}, ${dept}). Complete onboarding in your dashboard.`,
    category: 'HIRING'
  });

  await deliverRawEmail({
    recipientEmail: appRow.applicant_email,
    subject: `Welcome to KARVAN Technologies — Official Employee ID ${empId}`,
    html: `<div style="font-family:Arial,sans-serif;padding:24px;"><h2>Congratulations, ${escapeHtml(appRow.full_name)}!</h2><p>You have been officially hired as <strong>${escapeHtml(title)}</strong> in <strong>${escapeHtml(dept)}</strong>.</p><p><strong>Official Employee ID:</strong> ${escapeHtml(empId)}<br/><strong>Joining Date:</strong> ${escapeHtml(joiningDate)}<br/><strong>Reporting Manager:</strong> ${escapeHtml(mgr)}</p><p>Log in to complete your Onboarding Checklist and access your Employee Workspace.</p></div>`,
    text: `Congratulations ${appRow.full_name}! You are officially HIRED at KARVAN (${empId}, ${title} in ${dept}). Joining Date: ${joiningDate}.`,
    env,
    mailTransport
  });

  logAudit(db, session.email, 'EMPLOYEE_OFFICIALLY_HIRED', `${appId} -> ${empId}`);
  return { ok: true, employeeId: empId, application: hydrateApplication(db, db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(appId)) };
}

export function updateEmployeeOnboarding(session, applicationId, payload, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const app = db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(applicationId);
  if (!app) return { ok: false, status: 404, error: 'Application not found.' };
  const isAdmin = isAuthorizedAdminSession(session, env);
  const isOwner = String(app.applicant_email).toLowerCase() === String(session.email).toLowerCase();
  if (!isAdmin && !isOwner) return { ok: false, status: 403, error: 'Forbidden.' };

  const ob = db.prepare('SELECT * FROM recruitment_onboarding WHERE application_id = ?').get(applicationId);
  if (!ob) return { ok: false, status: 404, error: 'Onboarding record not initialized yet.' };

  const now = new Date().toISOString();
  let checklist = JSON.parse(ob.checklist_json || '[]');
  if (Array.isArray(payload.checklist)) {
    checklist = payload.checklist;
  }
  if (payload.document?.dataUrl) {
    storePrivateRecruitmentFile({
      applicationId,
      docType: 'ONBOARDING_DOC',
      fileName: payload.document.name || 'onboarding_doc.pdf',
      dataUrl: payload.document.dataUrl,
      maxBytes: 10 * 1024 * 1024,
      uploadedBy: session.email
    }, db);
  }
  const doneCount = checklist.filter((c) => c.completed).length;
  const pct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;
  const nextStatus = pct >= 100 ? 'ONBOARDED' : 'PENDING_ONBOARDING';

  db.prepare(`
    UPDATE recruitment_onboarding
    SET joining_date = ?, department = ?, job_title = ?, reporting_manager = ?, checklist_json = ?, completion_percent = ?, status = ?, updated_at = ?
    WHERE id = ?
  `).run(
    isAdmin && payload.joiningDate ? String(payload.joiningDate) : ob.joining_date,
    isAdmin && payload.department ? String(payload.department) : ob.department,
    isAdmin && payload.jobTitle ? String(payload.jobTitle) : ob.job_title,
    isAdmin && payload.reportingManager ? String(payload.reportingManager) : ob.reporting_manager,
    JSON.stringify(checklist), pct, nextStatus, now, ob.id
  );

  if (nextStatus === 'ONBOARDED' && app.status === 'HIRED') {
    db.prepare(`UPDATE employee_applications SET status = 'ONBOARDED', updated_at = ? WHERE id = ?`).run(now, applicationId);
    db.prepare(`INSERT INTO recruitment_status_history (id, application_id, from_status, to_status, changed_by, note, created_at) VALUES (?, ?, 'HIRED', 'ONBOARDED', ?, 'Completed all onboarding steps', ?)`)
      .run(uid('RSH'), applicationId, session.email, now);
  }

  return { ok: true, onboarding: { ...db.prepare('SELECT * FROM recruitment_onboarding WHERE id = ?').get(ob.id), checklist } };
}

export function manageRecruitmentMessages(session, applicationId, payload = null, dbPath = null, env = process.env) {
  if (!session?.email) return { ok: false, status: 401, error: 'Authentication required.' };
  const db = ensureRecruitmentSchema(dbPath);
  const app = db.prepare('SELECT * FROM employee_applications WHERE id = ?').get(applicationId);
  if (!app) return { ok: false, status: 404, error: 'Application not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const isOwner = String(app.applicant_email).toLowerCase() === String(session.email).toLowerCase();
  if (!isAdmin && !isOwner) return { ok: false, status: 403, error: 'Forbidden.' };
  if (!isAdmin && (app.status === 'PENDING_REVIEW' || app.status === 'REJECTED')) {
    return { ok: false, status: 403, error: 'Messaging unlocks once Administrator accepts your application past PENDING_REVIEW.' };
  }

  if (payload && payload.messageText !== undefined) {
    const text = String(payload.messageText || '').trim();
    if (!text) return { ok: false, status: 400, error: 'Message text required.' };
    const id = uid('MSG');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO employee_messages (id, application_id, sender_role, sender_email, sender_name, message_text, is_read_by_admin, is_read_by_applicant, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, applicationId, isAdmin ? 'ADMIN' : 'APPLICANT', session.email, session.name || session.email, text, isAdmin ? 1 : 0, isAdmin ? 0 : 1, now);
    emitRealtimeEventToEmails([app.applicant_email, getAuthorizedAdminEmail(env)], 'recruitment:message', { id, applicationId, senderRole: isAdmin ? 'ADMIN' : 'APPLICANT', createdAt: now });
  } else if (payload?.markRead) {
    const col = isAdmin ? 'is_read_by_admin' : 'is_read_by_applicant';
    db.prepare(`UPDATE employee_messages SET ${col} = 1 WHERE application_id = ?`).run(applicationId);
  }

  const messages = db.prepare(`SELECT * FROM employee_messages WHERE application_id = ? ORDER BY created_at ASC LIMIT 200`).all(applicationId);
  return { ok: true, messages };
}
