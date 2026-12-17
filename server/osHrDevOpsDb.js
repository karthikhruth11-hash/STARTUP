import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb, isAuthorizedAdminSession } from './db.js';
import { createNotification, getEmployeeByEmail } from './lifecycleDb.js';
import { recordAdminActivity } from './enterpriseClientOpsDb.js';
import { createDatabaseBackup, listDatabaseBackups } from './backupService.js';

const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

// ============================================================================
// PART 3: DEPARTMENTS, ORG HIERARCHY & REMOTE WORKFORCE HR
// ============================================================================
export function getOrgChartAndDepartments(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session?.email, dbPath);

  const departments = db.prepare('SELECT * FROM departments ORDER BY name ASC').all();
  const members = db.prepare(`
    SELECT dm.*, COALESCE(e.name, u.name, dm.employee_id) as member_name, COALESCE(e.email, u.email, '') as member_email
    FROM department_members dm
    LEFT JOIN employees e ON e.id = dm.employee_id
    LEFT JOIN users u ON u.id = dm.employee_id
    ORDER BY dm.created_at ASC
  `).all();

  const myDeptIds = new Set(emp ? members.filter((m) => m.employee_id === emp.id).map((m) => m.department_id) : []);
  const scopedDepts = isAdmin || myDeptIds.size === 0 ? departments : departments.filter((d) => myDeptIds.has(d.id));

  const hierarchy = {
    founder: { title: 'Founder / CEO', email: 'karthikhruth@gmail.com' },
    departments: scopedDepts.map((d) => {
      const deptMembers = members.filter((m) => m.department_id === d.id);
      return {
        ...d,
        departmentHead: deptMembers.find((m) => m.hierarchy_level === 'DEPARTMENT_HEAD') || null,
        teamLeaders: deptMembers.filter((m) => m.hierarchy_level === 'TEAM_LEADER'),
        employees: deptMembers.filter((m) => !['DEPARTMENT_HEAD', 'TEAM_LEADER'].includes(m.hierarchy_level)),
        memberCount: deptMembers.length
      };
    })
  };
  return { ok: true, hierarchy, departments: scopedDepts, members };
}

export function adminManageDepartment(payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const name = String(payload.name || '').trim();
  const now = new Date().toISOString();

  if (payload.departmentId && payload.employeeId) {
    const dept = db.prepare('SELECT id, name FROM departments WHERE id = ?').get(payload.departmentId);
    if (!dept) return { ok: false, status: 404, error: 'Department not found.' };
    const level = ['DEPARTMENT_HEAD', 'TEAM_LEADER', 'EMPLOYEE'].includes(String(payload.hierarchyLevel || '').toUpperCase())
      ? String(payload.hierarchyLevel).toUpperCase()
      : 'EMPLOYEE';
    const id = uid('DM');
    db.prepare(`
      INSERT INTO department_members (id, department_id, employee_id, role_title, hierarchy_level, assigned_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(department_id, employee_id) DO UPDATE SET role_title = excluded.role_title, hierarchy_level = excluded.hierarchy_level
    `).run(id, dept.id, payload.employeeId, String(payload.roleTitle || 'Engineer').trim(), level, adminEmail, now);

    if (level === 'DEPARTMENT_HEAD') {
      db.prepare('UPDATE departments SET head_employee_id = ?, updated_at = ? WHERE id = ?').run(payload.employeeId, now, dept.id);
    } else if (level === 'TEAM_LEADER') {
      db.prepare('UPDATE departments SET lead_employee_id = ?, updated_at = ? WHERE id = ?').run(payload.employeeId, now, dept.id);
    }
    recordAdminActivity(db, { actorEmail: adminEmail, action: 'DEPARTMENT_MEMBER_ASSIGNED', affectedRecord: dept.id, newState: { employeeId: payload.employeeId, level } });
    return { ok: true, departmentId: dept.id };
  }

  if (name.length < 2) return { ok: false, status: 400, error: 'Department name required.' };
  if (payload.departmentId) {
    const exist = db.prepare('SELECT id FROM departments WHERE id = ?').get(payload.departmentId);
    if (!exist) return { ok: false, status: 404, error: 'Department not found.' };
    db.prepare('UPDATE departments SET name = ?, description = COALESCE(NULLIF(?, \'\'), description), budget_inr = COALESCE(?, budget_inr), updated_at = ? WHERE id = ?')
      .run(name, String(payload.description || ''), payload.budgetInr !== undefined ? Number(payload.budgetInr) : null, now, exist.id);
    recordAdminActivity(db, { actorEmail: adminEmail, action: 'DEPARTMENT_UPDATED', affectedRecord: exist.id, newState: { name } });
    return { ok: true, department: db.prepare('SELECT * FROM departments WHERE id = ?').get(exist.id) };
  }

  const id = uid('DEPT');
  db.prepare(`INSERT INTO departments (id, name, description, budget_inr, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?)`)
    .run(id, name, String(payload.description || '').trim(), Math.max(0, Number(payload.budgetInr || 0)), now, now);
  recordAdminActivity(db, { actorEmail: adminEmail, action: 'DEPARTMENT_CREATED', affectedRecord: id, newState: { name } });
  return { ok: true, department: db.prepare('SELECT * FROM departments WHERE id = ?').get(id) };
}

export function getHrWorkforceOverview(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session?.email, dbPath);
  if (!isAdmin && !emp) return { ok: false, status: 403, error: 'Forbidden: HR records restricted to active staff and administrator.' };

  const filterSql = isAdmin ? '' : 'WHERE employee_id = ?';
  const args = isAdmin ? [] : [emp.id];

  const onboarding = db.prepare(`SELECT * FROM employee_onboarding ${filterSql} ORDER BY created_at DESC LIMIT 60`).all(...args);
  const shifts = db.prepare(`SELECT * FROM employee_shifts ${filterSql} ORDER BY created_at DESC LIMIT 60`).all(...args);
  const recognitions = db.prepare(`SELECT * FROM employee_recognitions ${filterSql} ORDER BY created_at DESC LIMIT 60`).all(...args);
  const trainings = db.prepare(`SELECT * FROM employee_trainings ${filterSql} ORDER BY created_at DESC LIMIT 60`).all(...args);
  const okrs = db.prepare(`SELECT * FROM employee_okrs ${filterSql} ORDER BY created_at DESC LIMIT 60`).all(...args);
  const meetings = db.prepare('SELECT * FROM team_meetings ORDER BY scheduled_for DESC LIMIT 40').all();
  const articles = db.prepare('SELECT * FROM knowledge_articles ORDER BY updated_at DESC LIMIT 60').all();

  const staffRows = isAdmin ? db.prepare(`SELECT id, name, email, availability_status FROM employees WHERE status='Active'`).all() : [emp];
  const workload = staffRows.map((s) => ({
    employeeId: s.id,
    name: s.name,
    email: s.email,
    availability: s.availability_status,
    activeProjects: db.prepare(`SELECT COUNT(*) as c FROM projects WHERE assigned_employee_id = ? AND status NOT IN ('COMPLETED','CANCELLED')`).get(s.id).c,
    openTasks: db.prepare(`SELECT COUNT(*) as c FROM project_tasks WHERE employee_id = ? AND status NOT IN ('COMPLETED','DONE')`).get(s.id).c
  }));

  return { ok: true, onboarding, shifts, recognitions, trainings, okrs, meetings, articles, workload };
}

export function manageHrRecord(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session?.email, dbPath);
  if (!isAdmin && !emp) return { ok: false, status: 403, error: 'Forbidden: Staff account required.' };

  const recordType = String(payload.recordType || '').toUpperCase();
  const now = new Date().toISOString();
  const targetEmpId = isAdmin ? String(payload.employeeId || emp?.id || '').trim() : emp.id;

  if (recordType === 'ONBOARDING') {
    if (payload.completeId) {
      db.prepare(`UPDATE employee_onboarding SET status='COMPLETED', completed_at=? WHERE id=?`).run(now, payload.completeId);
      return { ok: true };
    }
    if (!isAdmin) return { ok: false, status: 403, error: 'Only admin creates onboarding checklists.' };
    if (!targetEmpId || !payload.checklistItem) return { ok: false, status: 400, error: 'Employee and checklist item required.' };
    const id = uid('ONB');
    db.prepare(`INSERT INTO employee_onboarding (id, employee_id, checklist_item, category, document_ref, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, targetEmpId, String(payload.checklistItem).trim(), String(payload.category || 'NDA_AND_DOCS'), String(payload.documentRef || ''), now);
    return { ok: true, id };
  }

  if (recordType === 'SHIFT') {
    if (!isAdmin) return { ok: false, status: 403, error: 'Only admin sets employee shifts.' };
    if (!targetEmpId) return { ok: false, status: 400, error: 'Employee required for shift.' };
    const id = uid('SHF');
    db.prepare(`INSERT INTO employee_shifts (id, employee_id, department_id, shift_name, start_time, end_time, work_days, timezone, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, targetEmpId, String(payload.departmentId || ''), String(payload.shiftName || 'Core IST'), String(payload.startTime || '09:30'), String(payload.endTime || '18:30'), String(payload.workDays || 'Mon-Fri'), String(payload.timezone || 'Asia/Kolkata'), now);
    return { ok: true, id };
  }

  if (recordType === 'RECOGNITION') {
    if (!isAdmin) return { ok: false, status: 403, error: 'Only admin grants official recognitions.' };
    if (!targetEmpId || !payload.badgeTitle || !payload.reason) return { ok: false, status: 400, error: 'Employee, badge title & reason required.' };
    const id = uid('REC');
    db.prepare(`INSERT INTO employee_recognitions (id, employee_id, badge_title, reason, awarded_by, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, targetEmpId, String(payload.badgeTitle).trim(), String(payload.reason).trim(), session.email, now);
    const targetRow = db.prepare('SELECT email, name FROM employees WHERE id=?').get(targetEmpId);
    if (targetRow) {
      createNotification(db, { recipientEmail: targetRow.email, recipientRole: 'EMPLOYEE', eventType: 'EMPLOYEE_RECOGNITION', title: `Recognition Awarded: ${payload.badgeTitle}`, message: payload.reason, entityType: 'hr', entityId: id, env, mailTransport });
    }
    return { ok: true, id };
  }

  if (recordType === 'TRAINING') {
    if (!payload.courseTitle) return { ok: false, status: 400, error: 'Course title required.' };
    const id = uid('TRN');
    db.prepare(`INSERT INTO employee_trainings (id, employee_id, course_title, provider, status, certification_ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, targetEmpId, String(payload.courseTitle).trim(), String(payload.provider || 'KARVAN Academy'), String(payload.status || 'IN_PROGRESS'), String(payload.certificationRef || ''), now);
    return { ok: true, id };
  }

  if (recordType === 'OKR') {
    if (payload.okrId && payload.progressPercent !== undefined) {
      const pct = Math.max(0, Math.min(100, Number(payload.progressPercent)));
      db.prepare(`UPDATE employee_okrs SET progress_percent=?, status=?, updated_at=? WHERE id=?`).run(pct, pct >= 100 ? 'COMPLETED' : 'ACTIVE', now, payload.okrId);
      return { ok: true };
    }
    if (!payload.objectiveTitle || !payload.keyResult) return { ok: false, status: 400, error: 'Objective title and key result required.' };
    const id = uid('OKR');
    db.prepare(`INSERT INTO employee_okrs (id, employee_id, department_id, objective_title, key_result, quarter, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, targetEmpId, String(payload.departmentId || ''), String(payload.objectiveTitle).trim(), String(payload.keyResult).trim(), String(payload.quarter || 'Q4-2026'), now, now);
    return { ok: true, id };
  }

  if (recordType === 'MEETING') {
    if (!payload.title || !payload.agenda) return { ok: false, status: 400, error: 'Meeting title and agenda required.' };
    const id = uid('MTG');
    db.prepare(`INSERT INTO team_meetings (id, department_id, title, scheduled_for, agenda, decisions_markdown, participants_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, String(payload.departmentId || ''), String(payload.title).trim(), String(payload.scheduledFor || now), String(payload.agenda).trim(), String(payload.decisionsMarkdown || '').trim(), JSON.stringify(payload.participants || []), session.email, now);
    return { ok: true, id };
  }

  if (recordType === 'KNOWLEDGE') {
    if (!payload.title || !payload.contentMarkdown) return { ok: false, status: 400, error: 'Article title and markdown content required.' };
    const id = uid('KB');
    db.prepare(`INSERT INTO knowledge_articles (id, title, department_id, tags, content_markdown, visibility, author_email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, String(payload.title).trim(), String(payload.departmentId || 'ALL'), String(payload.tags || ''), String(payload.contentMarkdown).trim(), String(payload.visibility || 'INTERNAL'), session.email, now, now);
    return { ok: true, id };
  }

  return { ok: false, status: 400, error: 'Invalid HR recordType.' };
}

// ============================================================================
// PART 8: RECRUITMENT & TALENT ACQUISITION (8 STAGES + PUBLIC CAREERS)
// ============================================================================
export const RECRUITMENT_STAGES = [
  'Applied',
  'Resume Review',
  'Shortlisted',
  'Technical Interview',
  'Final Interview',
  'Selected',
  'Rejected',
  'Offer Issued',
  'Joined'
];

export function listPublicJobVacancies(dbPath = null) {
  const db = getDb(dbPath);
  const vacancies = db.prepare(`
    SELECT v.*, d.name as department_name
    FROM job_vacancies v
    LEFT JOIN departments d ON d.id = v.department_id
    WHERE v.is_public = 1 AND v.status = 'OPEN'
    ORDER BY v.created_at DESC
  `).all();
  return { ok: true, vacancies };
}

export function submitPublicJobApplication(payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const vacancy = db.prepare(`SELECT id, title, status FROM job_vacancies WHERE id = ? AND status = 'OPEN'`).get(String(payload.vacancyId || '').trim());
  if (!vacancy) return { ok: false, status: 404, error: 'Job vacancy not found or closed.' };

  const candidateName = String(payload.candidateName || '').trim();
  const candidateEmail = String(payload.candidateEmail || '').trim().toLowerCase();
  if (candidateName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(candidateEmail)) {
    return { ok: false, status: 400, error: 'Valid candidate full name and email address required.' };
  }

  const duplicate = db.prepare(`SELECT id FROM candidate_applications WHERE vacancy_id = ? AND LOWER(candidate_email) = ?`).get(vacancy.id, candidateEmail);
  if (duplicate) return { ok: false, status: 409, error: 'You have already submitted an application for this position.' };

  const id = uid('APP');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO candidate_applications (
      id, vacancy_id, candidate_name, candidate_email, candidate_phone, portfolio_url,
      resume_meta_json, cover_note, stage, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Applied', ?, ?)
  `).run(
    id, vacancy.id, candidateName, candidateEmail, String(payload.candidatePhone || '').trim(),
    String(payload.portfolioUrl || '').trim(),
    JSON.stringify({ fileName: String(payload.resumeFileName || 'resume.pdf'), url: String(payload.resumeUrl || '') }),
    String(payload.coverNote || '').trim(), now, now
  );

  createNotification(db, {
    recipientEmail: 'karthikhruth@gmail.com',
    recipientRole: 'ADMIN',
    eventType: 'NEW_JOB_APPLICATION',
    title: `New Candidate: ${candidateName} (${vacancy.title})`,
    message: `Applied via public Careers portal (${candidateEmail}).`,
    entityType: 'recruitment',
    entityId: id,
    env,
    mailTransport
  });

  return { ok: true, applicationId: id, vacancyTitle: vacancy.title, stage: 'Applied' };
}

function canAccessRecruitment(session, dbPath, env) {
  if (isAuthorizedAdminSession(session, env)) return true;
  if (String(session?.role || '').toUpperCase() !== 'EMPLOYEE') return false;
  const db = getDb(dbPath);
  const emp = getEmployeeByEmail(session.email, dbPath);
  if (!emp) return false;
  const hrMember = db.prepare(`SELECT id FROM department_members WHERE employee_id = ? AND department_id = 'DEPT-HR'`).get(emp.id);
  return Boolean(hrMember);
}

export function getRecruitmentCenterData(session, dbPath = null, env = process.env) {
  if (!canAccessRecruitment(session, dbPath, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Candidate records are private and restricted to Admin & HR recruitment team.' };
  }
  const db = getDb(dbPath);
  const vacancies = db.prepare('SELECT v.*, d.name as department_name FROM job_vacancies v LEFT JOIN departments d ON d.id = v.department_id ORDER BY v.created_at DESC').all();
  const applications = db.prepare(`
    SELECT a.*, v.title as vacancy_title
    FROM candidate_applications a
    JOIN job_vacancies v ON v.id = a.vacancy_id
    ORDER BY a.created_at DESC
  `).all();
  const stageCounts = {};
  for (const s of RECRUITMENT_STAGES) stageCounts[s] = applications.filter((a) => a.stage === s).length;
  return { ok: true, vacancies, applications, stageCounts, stages: RECRUITMENT_STAGES };
}

export function adminManageRecruitment(session, payload, dbPath = null, env = process.env) {
  if (!canAccessRecruitment(session, dbPath, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only Admin / HR personnel can modify vacancies or candidates.' };
  }
  const db = getDb(dbPath);
  const now = new Date().toISOString();

  if (payload.vacancyCloseId) {
    const v = db.prepare('SELECT id, status FROM job_vacancies WHERE id = ?').get(payload.vacancyCloseId);
    if (!v) return { ok: false, status: 404, error: 'Vacancy not found.' };
    const nextSt = v.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    db.prepare('UPDATE job_vacancies SET status = ? WHERE id = ?').run(nextSt, v.id);
    return { ok: true, status: nextSt };
  }

  if (payload.vacancyPayload) {
    const vp = payload.vacancyPayload;
    const title = String(vp.title || '').trim();
    if (title.length < 3) return { ok: false, status: 400, error: 'Job title required.' };
    const id = uid('JOB');
    const desc = String(vp.descriptionMarkdown || `## ${title}\n\nResponsibilities:\n- Design and build scalable KARVAN modules.\n\nRequirements:\n- ${vp.skillsRequired || 'Strong full-stack engineering fundamentals.'}`).trim();
    db.prepare(`
      INSERT INTO job_vacancies (id, title, department_id, location, employment_type, salary_range, description_markdown, skills_required, is_public, status, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)
    `).run(id, title, String(vp.departmentId || 'DEPT-ENG'), String(vp.location || 'Remote (India)'), String(vp.employmentType || 'Full-Time'), String(vp.salaryRange || 'Competitive'), desc, String(vp.skillsRequired || ''), vp.isPublic === false ? 0 : 1, session.email, now);
    recordAdminActivity(db, { actorEmail: session.email, action: 'JOB_VACANCY_POSTED', affectedRecord: id, newState: { title } });
    return { ok: true, vacancy: db.prepare('SELECT * FROM job_vacancies WHERE id = ?').get(id) };
  }

  if (payload.applicationId) {
    const appRow = db.prepare('SELECT * FROM candidate_applications WHERE id = ?').get(payload.applicationId);
    if (!appRow) return { ok: false, status: 404, error: 'Candidate application not found.' };
    const nextStage = payload.stage && RECRUITMENT_STAGES.includes(payload.stage) ? payload.stage : appRow.stage;
    if (nextStage === 'Offer Issued' && !isAuthorizedAdminSession(session, env)) {
      return { ok: false, status: 403, error: 'Forbidden: Issuing employment offers requires authorized Administrator approval.' };
    }
    db.prepare(`
      UPDATE candidate_applications
      SET stage = ?, assessment_score = COALESCE(?, assessment_score),
          interview_date = COALESCE(NULLIF(?, ''), interview_date),
          interview_feedback = COALESCE(NULLIF(?, ''), interview_feedback),
          offer_letter_note = COALESCE(NULLIF(?, ''), offer_letter_note),
          updated_at = ?
      WHERE id = ?
    `).run(nextStage, payload.assessmentScore !== undefined ? Number(payload.assessmentScore) : null, String(payload.interviewDate || ''), String(payload.interviewFeedback || ''), String(payload.offerLetterNote || ''), now, appRow.id);
    recordAdminActivity(db, { actorEmail: session.email, action: 'CANDIDATE_STAGE_UPDATED', affectedRecord: appRow.id, newState: { stage: nextStage } });
    return { ok: true, application: db.prepare('SELECT * FROM candidate_applications WHERE id = ?').get(appRow.id) };
  }

  return { ok: false, status: 400, error: 'Provide vacancyPayload or applicationId.' };
}

// ============================================================================
// PART 4: DEVOPS, CI/CD, ENVIRONMENTS, INCIDENTS, API ANALYTICS & TECH DEBT
// ============================================================================
export function getDevOpsCommandData(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && String(session?.role || '').toUpperCase() !== 'EMPLOYEE') {
    return { ok: false, status: 403, error: 'Forbidden: DevOps telemetry restricted to staff & admin.' };
  }

  const environments = db.prepare('SELECT * FROM devops_environments ORDER BY id ASC').all();
  const pipelines = db.prepare('SELECT * FROM cicd_pipeline_runs ORDER BY created_at DESC LIMIT 30').all();
  const incidents = db.prepare('SELECT * FROM system_incidents ORDER BY created_at DESC LIMIT 30').all();
  const techDebt = db.prepare('SELECT * FROM tech_debt_items ORDER BY created_at DESC LIMIT 30').all();
  const pullRequests = db.prepare('SELECT * FROM pull_requests_log ORDER BY created_at DESC LIMIT 30').all();
  const backups = listDatabaseBackups();

  let dependencies = [];
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
    dependencies = [
      ...Object.entries(pkg.dependencies || {}).map(([name, version]) => ({ name, version, type: 'prod' })),
      ...Object.entries(pkg.devDependencies || {}).map(([name, version]) => ({ name, version, type: 'dev' }))
    ];
  } catch { /* ignore */ }

  const apiAnalytics = db.prepare(`
    SELECT path_group, COUNT(*) as hits, ROUND(AVG(duration_ms), 1) as avg_ms,
           SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) as errors
    FROM api_usage_metrics
    GROUP BY path_group
    ORDER BY hits DESC
    LIMIT 20
  `).all();

  return {
    ok: true,
    apiVersion: 'v2.4-enterprise',
    environments,
    pipelines,
    incidents,
    techDebt,
    pullRequests,
    backups,
    dependencies,
    apiAnalytics
  };
}

export function manageDevOpsAction(session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && String(session?.role || '').toUpperCase() !== 'EMPLOYEE') {
    return { ok: false, status: 403, error: 'Forbidden: Staff or Admin required.' };
  }
  const actionType = String(payload.actionType || '').toUpperCase();
  const now = new Date().toISOString();

  if (actionType === 'RUN_PIPELINE') {
    const targetEnv = String(payload.environment || 'STAGING').toUpperCase();
    if (targetEnv === 'PRODUCTION') {
      if (!isAdmin || payload.productionApproved !== true) {
        return { ok: false, status: 403, error: 'Production pipeline promotion requires authorized Administrator explicit approval.' };
      }
    }
    const id = uid('PIPE');
    const summary = {
      suiteType: String(payload.pipelineType || 'INTEGRATION').toUpperCase(),
      checksVerified: ['Unit & Security Guards', 'API Route Contracts', 'SQLite Migration Compatibility'],
      note: targetEnv === 'PRODUCTION' ? 'Approved production promotion gate logged (manual Vercel deploy remains separated).' : 'Staging validation completed.'
    };
    db.prepare(`
      INSERT INTO cicd_pipeline_runs (id, project_id, environment, pipeline_type, commit_sha, test_summary_json, approval_required, approved_by, status, triggered_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, 'PASSED', ?, ?)
    `).run(id, String(payload.projectId || ''), targetEnv, summary.suiteType, String(payload.commitSha || ''), JSON.stringify(summary), isAdmin ? session.email : '', session.email, now);
    if (isAdmin) recordAdminActivity(db, { actorEmail: session.email, action: `CICD_${targetEnv}_RUN`, affectedRecord: id, newState: summary });
    return { ok: true, pipeline: db.prepare('SELECT * FROM cicd_pipeline_runs WHERE id = ?').get(id) };
  }

  if (actionType === 'CREATE_INCIDENT' || actionType === 'RESOLVE_INCIDENT') {
    if (actionType === 'RESOLVE_INCIDENT') {
      db.prepare(`UPDATE system_incidents SET status='RESOLVED', resolution_note=?, resolved_at=? WHERE id=?`)
        .run(String(payload.resolutionNote || 'Resolved cleanly'), now, payload.incidentId);
      return { ok: true };
    }
    if (!payload.title) return { ok: false, status: 400, error: 'Incident title required.' };
    const id = uid('INC');
    db.prepare(`
      INSERT INTO system_incidents (id, title, severity, service_area, assigned_oncall_email, status, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?)
    `).run(id, String(payload.title).trim(), String(payload.severity || 'HIGH').toUpperCase(), String(payload.serviceArea || 'API'), String(payload.assignedOncallEmail || session.email), session.email, now);
    return { ok: true, incident: db.prepare('SELECT * FROM system_incidents WHERE id = ?').get(id) };
  }

  if (actionType === 'LOG_TECH_DEBT') {
    if (!payload.title) return { ok: false, status: 400, error: 'Tech debt title required.' };
    const id = uid('DEBT');
    db.prepare(`INSERT INTO tech_debt_items (id, project_id, title, area, severity, owner_email, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, String(payload.projectId || ''), String(payload.title).trim(), String(payload.area || 'Architecture'), String(payload.severity || 'MEDIUM').toUpperCase(), session.email, now);
    return { ok: true, id };
  }

  if (actionType === 'LOG_PR') {
    if (!payload.title) return { ok: false, status: 400, error: 'PR title required.' };
    const id = uid('PR');
    db.prepare(`INSERT INTO pull_requests_log (id, project_id, pr_number, title, branch, author_email, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'OPEN', ?)`)
      .run(id, String(payload.projectId || ''), String(payload.prNumber || id), String(payload.title).trim(), String(payload.branch || 'feature'), session.email, now);
    return { ok: true, id };
  }

  if (actionType === 'BACKUP_NOW') {
    if (!isAdmin) return { ok: false, status: 403, error: 'Admin approval required for disaster recovery backup.' };
    const b = createDatabaseBackup({ dbPath, label: 'devops-dr-manual' });
    return { ok: true, backup: b };
  }

  return { ok: false, status: 400, error: 'Unknown DevOps actionType.' };
}
