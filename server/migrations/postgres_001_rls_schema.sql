-- ============================================================================
-- KAVRON / KARVAN — Production Multi-Tenant PostgreSQL Schema with RLS (v2)
-- Supports 100,000+ users via UUIDs, composite indexes, and strict RLS.
-- Execution assumes session sets: SET LOCAL app.current_user_id, app.current_user_role, app.current_user_email
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email CITEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('CLIENT', 'EMPLOYEE', 'ADMIN')),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS consultancy_bookings (
  id TEXT PRIMARY KEY,
  client_user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
  client_email CITEXT NOT NULL,
  option_type TEXT NOT NULL CHECK (option_type IN ('STANDARD_CHAT', 'ADVANCED_CONSULTANCY')),
  fee_inr INTEGER NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'CREATED',
  requirements_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'AWAITING_PAYMENT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS company_projects (
  id TEXT PRIMARY KEY,
  client_user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
  client_email CITEXT NOT NULL,
  assigned_employee_id UUID REFERENCES app_users(id),
  project_name TEXT NOT NULL,
  project_category TEXT NOT NULL,
  total_price_inr INTEGER NOT NULL,
  collected_amount_inr INTEGER NOT NULL DEFAULT 0,
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  status TEXT NOT NULL,
  quotation_status TEXT NOT NULL DEFAULT 'PENDING_CLIENT',
  milestone_50_notified BOOLEAN NOT NULL DEFAULT FALSE,
  company_repo_url TEXT NOT NULL DEFAULT '',
  vercel_preview_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pg_projects_client ON company_projects (client_user_id, status);
CREATE INDEX IF NOT EXISTS idx_pg_projects_emp ON company_projects (assigned_employee_id, status);

CREATE TABLE IF NOT EXISTS project_payment_milestones (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES company_projects(id) ON DELETE CASCADE,
  client_user_id UUID NOT NULL,
  stage_code TEXT NOT NULL,
  title TEXT NOT NULL,
  percentage REAL NOT NULL,
  amount_inr INTEGER NOT NULL,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS private_messages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('CLIENT_ADMIN', 'ADMIN_EMPLOYEE', 'CONSULTATION_CHAT')),
  sender_user_id UUID NOT NULL,
  recipient_user_id UUID,
  body TEXT NOT NULL,
  attachments_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pg_messages_thread ON private_messages (project_id, channel_type, created_at);

CREATE TABLE IF NOT EXISTS project_repo_submissions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES company_projects(id) ON DELETE CASCADE,
  employee_user_id UUID NOT NULL REFERENCES app_users(id),
  repo_url TEXT NOT NULL,
  branch TEXT NOT NULL,
  commit_sha TEXT NOT NULL DEFAULT '',
  submission_version TEXT NOT NULL DEFAULT 'v1.0.0',
  access_verified BOOLEAN NOT NULL DEFAULT FALSE,
  admin_review_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  transfer_status TEXT NOT NULL DEFAULT 'NONE',
  company_repo_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Strict Row-Level Security (RLS)
ALTER TABLE consultancy_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_payment_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_repo_submissions ENABLE ROW LEVEL SECURITY;

-- Policy: Admin full access OR Client own rows OR Assigned Employee strictly scoped rows
CREATE POLICY consultancy_tenant_policy ON consultancy_bookings
  USING (
    current_setting('app.current_user_role', true) = 'ADMIN'
    OR client_user_id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY projects_tenant_policy ON company_projects
  USING (
    current_setting('app.current_user_role', true) = 'ADMIN'
    OR (current_setting('app.current_user_role', true) = 'CLIENT' AND client_user_id::text = current_setting('app.current_user_id', true))
    OR (current_setting('app.current_user_role', true) = 'EMPLOYEE' AND assigned_employee_id::text = current_setting('app.current_user_id', true))
  );

CREATE POLICY milestones_tenant_policy ON project_payment_milestones
  USING (
    current_setting('app.current_user_role', true) = 'ADMIN'
    OR client_user_id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY messages_isolation_policy ON private_messages
  USING (
    current_setting('app.current_user_role', true) = 'ADMIN'
    OR (
      channel_type IN ('CLIENT_ADMIN', 'CONSULTATION_CHAT')
      AND current_setting('app.current_user_role', true) = 'CLIENT'
      AND (sender_user_id::text = current_setting('app.current_user_id', true) OR recipient_user_id::text = current_setting('app.current_user_id', true))
    )
    OR (
      channel_type = 'ADMIN_EMPLOYEE'
      AND current_setting('app.current_user_role', true) = 'EMPLOYEE'
      AND (sender_user_id::text = current_setting('app.current_user_id', true) OR recipient_user_id::text = current_setting('app.current_user_id', true))
    )
  );

CREATE POLICY repo_submissions_isolation_policy ON project_repo_submissions
  USING (
    current_setting('app.current_user_role', true) = 'ADMIN'
    OR employee_user_id::text = current_setting('app.current_user_id', true)
  );
