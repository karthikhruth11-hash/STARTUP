import { getDb } from './db.js';

export const APPLICATION_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'REJECTED',
  'ADDITIONAL_INFORMATION_REQUIRED',
  'APPROVED_FOR_TEST',
  'TEST_COMPLETED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'HIRED',
  'ONBOARDED'
];

/**
 * Safely creates all normalized Employee Recruitment, Examination, Live WebRTC
 * Interview, Onboarding & Audit tables without touching existing records.
 */
export function ensureRecruitmentSchema(dbPath = null) {
  const db = getDb(dbPath);
  const statusCheckList = APPLICATION_STATUSES.map((s) => `'${s}'`).join(',');

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS employee_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      applicant_email TEXT NOT NULL,
      is_draft INTEGER NOT NULL DEFAULT 0,
      full_name TEXT NOT NULL,
      profile_photo_doc_id TEXT DEFAULT '',
      dob TEXT DEFAULT '',
      gender TEXT DEFAULT '',
      mobile_number TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT DEFAULT '',
      verified_email INTEGER NOT NULL DEFAULT 0,
      current_address TEXT DEFAULT '',
      permanent_address TEXT DEFAULT '',
      city TEXT DEFAULT '',
      state TEXT DEFAULT '',
      emergency_contact TEXT DEFAULT '',
      portfolio_url TEXT DEFAULT '',
      github_url TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      preferred_department TEXT DEFAULT '',
      preferred_job_role TEXT DEFAULT '',
      expected_salary_inr INTEGER NOT NULL DEFAULT 0,
      availability TEXT DEFAULT 'Immediate',
      employment_type TEXT NOT NULL DEFAULT 'FULL_TIME',
      work_mode TEXT NOT NULL DEFAULT 'REMOTE',
      personal_intro TEXT DEFAULT '',
      why_join_karvan TEXT DEFAULT '',
      consent_accepted INTEGER NOT NULL DEFAULT 0,
      declaration_accepted INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW' CHECK (status IN (${statusCheckList})),
      admin_notes TEXT DEFAULT '',
      rejection_reason TEXT DEFAULT '',
      submitted_at TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_education (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL UNIQUE REFERENCES employee_applications(id) ON DELETE CASCADE,
      highest_qualification TEXT DEFAULT '',
      college_university TEXT DEFAULT '',
      degree_specialization TEXT DEFAULT '',
      graduation_year TEXT DEFAULT '',
      previous_education TEXT DEFAULT '',
      academic_achievements TEXT DEFAULT '',
      certifications TEXT DEFAULT '',
      relevant_courses TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS employee_experience (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL UNIQUE REFERENCES employee_applications(id) ON DELETE CASCADE,
      is_fresher INTEGER NOT NULL DEFAULT 1,
      previous_work_experience TEXT DEFAULT '',
      previous_company TEXT DEFAULT '',
      job_position TEXT DEFAULT '',
      experience_duration TEXT DEFAULT '',
      internship_details TEXT DEFAULT '',
      professional_achievements TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS employee_skills (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL UNIQUE REFERENCES employee_applications(id) ON DELETE CASCADE,
      programming_languages TEXT DEFAULT '',
      frontend_skills TEXT DEFAULT '',
      backend_skills TEXT DEFAULT '',
      database_skills TEXT DEFAULT '',
      ai_ml_skills TEXT DEFAULT '',
      cybersecurity_skills TEXT DEFAULT '',
      cloud_skills TEXT DEFAULT '',
      other_skills TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS employee_projects (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL UNIQUE REFERENCES employee_applications(id) ON DELETE CASCADE,
      projects_completed TEXT DEFAULT '',
      project_demo_links_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS employee_documents (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      storage_path TEXT NOT NULL,
      sha256_hash TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_status_history (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      from_status TEXT NOT NULL,
      to_status TEXT NOT NULL,
      changed_by TEXT NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS examinations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      department TEXT DEFAULT 'All',
      duration_minutes INTEGER NOT NULL DEFAULT 30,
      passing_marks INTEGER NOT NULL DEFAULT 60,
      negative_marking REAL NOT NULL DEFAULT 0,
      randomize_questions INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 0,
      available_from TEXT DEFAULT '',
      available_until TEXT DEFAULT '',
      instructions TEXT DEFAULT 'Answer honestly without external unfair aids. Timer starts on Begin Exam.',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS examination_questions (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'MCQ',
      difficulty TEXT NOT NULL DEFAULT 'MEDIUM',
      question_text TEXT NOT NULL,
      options_json TEXT NOT NULL DEFAULT '[]',
      correct_answer TEXT DEFAULT '',
      marks INTEGER NOT NULL DEFAULT 10,
      order_index INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS examination_attempts (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      applicant_email TEXT NOT NULL,
      question_order_json TEXT NOT NULL DEFAULT '[]',
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      submitted_at TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      auto_score REAL NOT NULL DEFAULT 0,
      manual_score REAL NOT NULL DEFAULT 0,
      total_score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0,
      UNIQUE (exam_id, application_id)
    );

    CREATE TABLE IF NOT EXISTS examination_answers (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES examination_attempts(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES examination_questions(id) ON DELETE CASCADE,
      answer_text TEXT DEFAULT '',
      is_correct INTEGER,
      marks_awarded REAL NOT NULL DEFAULT 0,
      evaluator_comment TEXT DEFAULT '',
      evaluated_by TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE (attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS examination_results (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL UNIQUE REFERENCES examination_attempts(id) ON DELETE CASCADE,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      exam_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
      score REAL NOT NULL,
      max_score REAL NOT NULL,
      percentage REAL NOT NULL,
      passed INTEGER NOT NULL DEFAULT 0,
      evaluator_email TEXT DEFAULT '',
      remarks TEXT DEFAULT '',
      finalized_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS examination_assignments (
      id TEXT PRIMARY KEY,
      exam_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
      employee_email TEXT NOT NULL,
      assigned_by TEXT NOT NULL,
      due_at TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ASSIGNED',
      created_at TEXT NOT NULL,
      UNIQUE (exam_id, employee_email)
    );

    CREATE TABLE IF NOT EXISTS interview_schedules (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      applicant_email TEXT NOT NULL,
      admin_email TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      scheduled_time TEXT NOT NULL,
      scheduled_at_iso TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'IST',
      invitation_message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'SCHEDULED',
      admin_private_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS interview_rooms (
      id TEXT PRIMARY KEY,
      schedule_id TEXT NOT NULL UNIQUE REFERENCES interview_schedules(id) ON DELETE CASCADE,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      room_code TEXT NOT NULL UNIQUE,
      admin_join_token TEXT NOT NULL,
      applicant_join_token TEXT NOT NULL,
      waiting_room_enabled INTEGER NOT NULL DEFAULT 1,
      recording_consent_admin INTEGER NOT NULL DEFAULT 0,
      recording_consent_applicant INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'WAITING',
      started_at TEXT DEFAULT '',
      ended_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS interview_evaluations (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      schedule_id TEXT NOT NULL REFERENCES interview_schedules(id) ON DELETE CASCADE,
      communication_score INTEGER NOT NULL DEFAULT 0,
      technical_score INTEGER NOT NULL DEFAULT 0,
      problem_solving_score INTEGER NOT NULL DEFAULT 0,
      practical_experience_score INTEGER NOT NULL DEFAULT 0,
      project_knowledge_score INTEGER NOT NULL DEFAULT 0,
      professional_behavior_score INTEGER NOT NULL DEFAULT 0,
      learning_ability_score INTEGER NOT NULL DEFAULT 0,
      teamwork_score INTEGER NOT NULL DEFAULT 0,
      overall_score REAL NOT NULL DEFAULT 0,
      strengths TEXT DEFAULT '',
      weaknesses TEXT DEFAULT '',
      interview_notes TEXT DEFAULT '',
      recommendation TEXT NOT NULL DEFAULT 'HOLD',
      evaluated_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_intro_video (
      id TEXT PRIMARY KEY,
      file_name TEXT DEFAULT '',
      mime_type TEXT DEFAULT '',
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      storage_path TEXT DEFAULT '',
      intro_message TEXT DEFAULT '',
      company_info TEXT DEFAULT '',
      company_expectations TEXT DEFAULT '',
      interview_procedure TEXT DEFAULT '',
      updated_by TEXT NOT NULL DEFAULT 'SYSTEM',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_profiles (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL UNIQUE REFERENCES employee_applications(id),
      user_id TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      department TEXT NOT NULL,
      job_title TEXT NOT NULL,
      reporting_manager TEXT DEFAULT 'Karthik C.',
      hired_by TEXT NOT NULL,
      hired_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS recruitment_onboarding (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL UNIQUE REFERENCES employee_applications(id) ON DELETE CASCADE,
      employee_id TEXT NOT NULL,
      joining_date TEXT DEFAULT '',
      department TEXT NOT NULL,
      job_title TEXT NOT NULL,
      reporting_manager TEXT DEFAULT 'Karthik C.',
      checklist_json TEXT NOT NULL DEFAULT '[]',
      completion_percent INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING_ONBOARDING',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_messages (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      message_text TEXT NOT NULL,
      is_read_by_admin INTEGER NOT NULL DEFAULT 0,
      is_read_by_applicant INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_notifications (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES employee_applications(id) ON DELETE CASCADE,
      recipient_email TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'RECRUITMENT',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_emp_app_email ON employee_applications (applicant_email);
    CREATE INDEX IF NOT EXISTS idx_emp_app_status ON employee_applications (status);
    CREATE INDEX IF NOT EXISTS idx_emp_docs_app ON employee_documents (application_id);
    CREATE INDEX IF NOT EXISTS idx_exam_q_exam ON examination_questions (exam_id);
    CREATE INDEX IF NOT EXISTS idx_exam_att_app ON examination_attempts (application_id, exam_id);
    CREATE INDEX IF NOT EXISTS idx_int_sch_app ON interview_schedules (application_id, scheduled_at_iso);
    CREATE INDEX IF NOT EXISTS idx_emp_msg_app ON employee_messages (application_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_emp_notif_rec ON employee_notifications (recipient_email, is_read);
  `);

  const alterExamCols = [
    `ALTER TABLE examinations ADD COLUMN subject TEXT DEFAULT 'General Engineering'`,
    `ALTER TABLE examinations ADD COLUMN difficulty TEXT DEFAULT 'MEDIUM'`,
    `ALTER TABLE examinations ADD COLUMN total_marks INTEGER NOT NULL DEFAULT 100`,
    `ALTER TABLE examinations ADD COLUMN passing_percentage INTEGER NOT NULL DEFAULT 50`,
    `ALTER TABLE examinations ADD COLUMN assigned_to_emails_json TEXT NOT NULL DEFAULT '[]'`
  ];
  for (const sql of alterExamCols) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR IGNORE INTO admin_intro_video
      (id, intro_message, company_info, company_expectations, interview_procedure, updated_by, updated_at)
    VALUES
      ('INTRO-MAIN',
       'Welcome to KARVAN Technologies. Watch this brief introduction before entering your live WebRTC interview.',
       'KAVRON engineers production websites, enterprise platforms, SaaS tools, and intelligent AI software.',
       'Strong ownership, clean production code, clear communication, and respect for client security and privacy.',
       '1. Verify mic and camera -> 2. Wait in Waiting Room -> 3. Live 1-on-1 WebRTC video call with Founder.',
       'SYSTEM', ?)
  `).run(now);

  return db;
}
