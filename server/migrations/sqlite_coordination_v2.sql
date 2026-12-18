-- ============================================================================
-- KAVRON Coordination Platform Migration v2 (SQLite & PostgreSQL Reference)
-- Idempotent additive tables supporting External Exam Links, IST Interview
-- Coordination, 7-Category Evaluation, Founder Training, Tasks, Announcements,
-- Email Outbox & Admin Activity Diff Logs.
-- ============================================================================

CREATE TABLE IF NOT EXISTS external_examinations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '',
  external_url TEXT NOT NULL,
  deadline_at TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PUBLISHED',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS external_exam_assignments (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES external_examinations(id) ON DELETE CASCADE,
  application_id TEXT DEFAULT '',
  candidate_email TEXT NOT NULL,
  candidate_name TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ASSIGNED',
  opened_at TEXT DEFAULT '',
  admin_confirmed_at TEXT DEFAULT '',
  result_status TEXT NOT NULL DEFAULT 'PENDING',
  score_summary TEXT DEFAULT '',
  admin_remarks TEXT DEFAULT '',
  updated_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (exam_id, candidate_email)
);
CREATE INDEX IF NOT EXISTS idx_ext_exam_cand ON external_exam_assignments (LOWER(candidate_email), status);

CREATE TABLE IF NOT EXISTS coordination_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  instructions TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'MEDIUM',
  deadline_at TEXT DEFAULT '',
  assigned_to_email TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ASSIGNED',
  project_url TEXT DEFAULT '',
  deliverable_notes TEXT DEFAULT '',
  attachment_name TEXT DEFAULT '',
  attachment_data TEXT DEFAULT '',
  admin_feedback TEXT DEFAULT '',
  reviewed_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coord_tasks_emp ON coordination_tasks (LOWER(assigned_to_email), status);

CREATE TABLE IF NOT EXISTS company_announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'GENERAL',
  audience_type TEXT NOT NULL DEFAULT 'ALL',
  target_department TEXT DEFAULT '',
  target_emails_json TEXT NOT NULL DEFAULT '[]',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_outbox (
  id TEXT PRIMARY KEY,
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'SYSTEM',
  provider TEXT DEFAULT '',
  delivery_status TEXT NOT NULL DEFAULT 'PENDING',
  error_message TEXT DEFAULT '',
  related_id TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_outbox_status ON email_outbox (delivery_status, created_at DESC);

CREATE TABLE IF NOT EXISTS coordination_audit_log (
  id TEXT PRIMARY KEY,
  administrator_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  previous_value TEXT DEFAULT '',
  new_value TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coord_audit_created ON coordination_audit_log (created_at DESC);
