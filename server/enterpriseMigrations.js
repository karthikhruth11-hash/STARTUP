import { initEnterpriseOsTables } from './enterpriseOsMigrations.js';

/**
 * Backward-compatible schema migrations for Enterprise Modules 1–26.
 * Never deletes existing rows; extends schema safely via IF NOT EXISTS + ALTER TABLE guards.
 */
export function initEnterpriseTables(db) {
  db.exec(`
    -- Module 3: Safe Isolated AI Code Review Reports
    CREATE TABLE IF NOT EXISTS project_code_reviews (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      submission_id TEXT,
      repo_url TEXT NOT NULL,
      repo_version TEXT NOT NULL DEFAULT 'v1.0.0',
      commit_sha TEXT NOT NULL DEFAULT '',
      quality_score INTEGER NOT NULL DEFAULT 0,
      security_score INTEGER NOT NULL DEFAULT 0,
      findings_json TEXT NOT NULL DEFAULT '[]',
      summary_markdown TEXT NOT NULL DEFAULT '',
      environment_mode TEXT NOT NULL DEFAULT 'ISOLATED_STATIC_AST',
      admin_decision TEXT NOT NULL DEFAULT 'PENDING_ADMIN',
      admin_note TEXT NOT NULL DEFAULT '',
      reviewed_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Module 4: AI Website Requirement Generator Drafts (Advisory until Admin Quotes)
    CREATE TABLE IF NOT EXISTS ai_generated_specs (
      id TEXT PRIMARY KEY,
      client_user_id TEXT,
      client_email TEXT NOT NULL,
      natural_prompt TEXT NOT NULL,
      generated_spec_json TEXT NOT NULL DEFAULT '{}',
      spec_markdown TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'DRAFT_PENDING_ADMIN',
      linked_enquiry_id TEXT,
      created_at TEXT NOT NULL
    );

    -- Module 6: Secure Live Website Previews
    CREATE TABLE IF NOT EXISTS project_previews (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      preview_token TEXT UNIQUE NOT NULL,
      version_label TEXT NOT NULL DEFAULT 'v1.0',
      target_url TEXT NOT NULL,
      is_published INTEGER NOT NULL DEFAULT 0,
      passcode_hash TEXT NOT NULL DEFAULT '',
      expires_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_by_email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS preview_feedback (
      id TEXT PRIMARY KEY,
      preview_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      viewport TEXT NOT NULL DEFAULT 'desktop',
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Module 7: Visual 16-Stage Timeline & Audit Events
    CREATE TABLE IF NOT EXISTS project_timeline_events (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      stage_key TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      visible_to_client INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    -- Module 8: Versioned Digital Project Agreements
    CREATE TABLE IF NOT EXISTS project_agreements (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      version_number INTEGER NOT NULL DEFAULT 1,
      agreement_title TEXT NOT NULL,
      terms_json TEXT NOT NULL DEFAULT '{}',
      terms_markdown TEXT NOT NULL DEFAULT '',
      terms_sha256 TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING_CLIENT_APPROVAL',
      accepted_by_email TEXT,
      accepted_by_name TEXT,
      signature_text TEXT DEFAULT '',
      acceptance_ip TEXT DEFAULT '',
      accepted_at TEXT,
      created_by_email TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Module 9: Multi-Metric Verified Customer Feedback & Ratings
    CREATE TABLE IF NOT EXISTS project_feedback_reviews (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      client_user_id TEXT,
      client_email TEXT NOT NULL,
      client_name TEXT NOT NULL,
      overall_rating INTEGER NOT NULL,
      design_rating INTEGER NOT NULL,
      development_rating INTEGER NOT NULL,
      communication_rating INTEGER NOT NULL,
      delivery_rating INTEGER NOT NULL,
      written_feedback TEXT NOT NULL DEFAULT '',
      screenshots_json TEXT NOT NULL DEFAULT '[]',
      admin_response TEXT NOT NULL DEFAULT '',
      public_visible INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(project_id, client_email)
    );

    -- Module 10: Support Ticket History
    CREATE TABLE IF NOT EXISTS support_ticket_history (
      id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      action TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- Module 11: Employee Attendance & Leave Requests (Server Timestamps Only)
    CREATE TABLE IF NOT EXISTS employee_attendance (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      employee_email TEXT NOT NULL,
      work_date TEXT NOT NULL,
      check_in_at TEXT NOT NULL,
      check_out_at TEXT,
      working_minutes INTEGER NOT NULL DEFAULT 0,
      availability_status TEXT NOT NULL DEFAULT 'AVAILABLE',
      notes TEXT NOT NULL DEFAULT '',
      admin_approved INTEGER NOT NULL DEFAULT 0,
      approved_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_leave_requests (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      employee_email TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      admin_note TEXT NOT NULL DEFAULT '',
      reviewed_by TEXT,
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );

    -- Module 12: Task History
    CREATE TABLE IF NOT EXISTS task_history (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      action TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    -- Module 13: Company Repo Releases & Rollback Registry
    CREATE TABLE IF NOT EXISTS project_code_releases (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      submission_id TEXT,
      version_tag TEXT NOT NULL,
      branch TEXT NOT NULL DEFAULT 'main',
      commit_sha TEXT NOT NULL DEFAULT '',
      pr_reference TEXT NOT NULL DEFAULT '',
      release_notes TEXT NOT NULL DEFAULT '',
      deployment_url TEXT NOT NULL DEFAULT '',
      rollback_target_id TEXT,
      is_active_release INTEGER NOT NULL DEFAULT 0,
      approved_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Module 15: Tamper-Evident Hash-Chained Admin Activity Log
    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id TEXT PRIMARY KEY,
      seq_no INTEGER NOT NULL,
      correlation_id TEXT NOT NULL,
      actor_id TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      affected_record TEXT NOT NULL DEFAULT '',
      previous_state_json TEXT NOT NULL DEFAULT '{}',
      new_state_json TEXT NOT NULL DEFAULT '{}',
      prev_hash TEXT NOT NULL,
      entry_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Module 16: Verified Tax Invoices & Credit Notes
    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT UNIQUE NOT NULL,
      record_type TEXT NOT NULL DEFAULT 'TAX_INVOICE',
      parent_invoice_id TEXT,
      customer_user_id TEXT,
      customer_email TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      project_id TEXT NOT NULL,
      payment_id TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL,
      subtotal_inr INTEGER NOT NULL,
      tax_percent REAL NOT NULL DEFAULT 0,
      tax_amount_inr INTEGER NOT NULL DEFAULT 0,
      total_amount_inr INTEGER NOT NULL,
      remaining_balance_inr INTEGER NOT NULL DEFAULT 0,
      gateway_ref TEXT NOT NULL DEFAULT '',
      payment_status TEXT NOT NULL DEFAULT 'VERIFIED',
      verification_source TEXT NOT NULL DEFAULT 'VERIFIED',
      issued_at TEXT NOT NULL
    );

    -- Module 17: Admin-Controlled Refund Requests
    CREATE TABLE IF NOT EXISTS refund_requests (
      id TEXT PRIMARY KEY,
      payment_id TEXT UNIQUE NOT NULL,
      project_id TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      reason TEXT NOT NULL,
      eligibility_status TEXT NOT NULL DEFAULT 'ELIGIBLE',
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      admin_note TEXT NOT NULL DEFAULT '',
      gateway_refund_id TEXT NOT NULL DEFAULT '',
      refund_reference TEXT NOT NULL DEFAULT '',
      credit_note_number TEXT,
      reviewed_by TEXT,
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );

    -- Module 19: Company Expenses Tracking (Real Net Profit Calculation)
    CREATE TABLE IF NOT EXISTS company_expenses (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      expense_date TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Module 20: Emergency Security Lock State
    CREATE TABLE IF NOT EXISTS system_security_state (
      id TEXT PRIMARY KEY,
      payments_frozen INTEGER NOT NULL DEFAULT 0,
      file_uploads_frozen INTEGER NOT NULL DEFAULT 0,
      api_lockdown_mode INTEGER NOT NULL DEFAULT 0,
      blocked_ips_json TEXT NOT NULL DEFAULT '[]',
      lock_reason TEXT NOT NULL DEFAULT '',
      updated_by TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    -- Enterprise AI Toolkit Execution History
    CREATE TABLE IF NOT EXISTS ai_tool_executions (
      id TEXT PRIMARY KEY,
      tool_id TEXT NOT NULL,
      project_id TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      input_text TEXT NOT NULL DEFAULT '',
      provider_mode TEXT NOT NULL DEFAULT 'DB_RULE_ENGINE',
      output_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_code_reviews_proj ON project_code_reviews (project_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_previews_token ON project_previews (preview_token);
    CREATE INDEX IF NOT EXISTS idx_timeline_proj ON project_timeline_events (project_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_agreements_proj ON project_agreements (project_id, version_number);
    CREATE INDEX IF NOT EXISTS idx_att_emp_date ON employee_attendance (employee_id, work_date);
    CREATE INDEX IF NOT EXISTS idx_admin_log_seq ON admin_activity_logs (seq_no);
    CREATE INDEX IF NOT EXISTS idx_invoices_cust ON invoices (customer_email, project_id);
    CREATE INDEX IF NOT EXISTS idx_ai_exec_actor ON ai_tool_executions (actor_email, created_at);
  `);

  const ensureCol = (table, col, def) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def};`);
  };

  ensureCol('support_tickets', 'assigned_to_email', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('project_tasks', 'priority', `TEXT NOT NULL DEFAULT 'Medium'`);
  ensureCol('project_tasks', 'instructions', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('project_tasks', 'progress_percent', 'INTEGER NOT NULL DEFAULT 0');
  ensureCol('project_tasks', 'blocker_note', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('project_tasks', 'admin_review_status', `TEXT NOT NULL DEFAULT 'PENDING'`);
  ensureCol('project_previews', 'deployment_status', `TEXT NOT NULL DEFAULT 'SAVED'`);
  ensureCol('project_previews', 'provider_status', `TEXT NOT NULL DEFAULT 'UNVERIFIED'`);
  ensureCol('project_previews', 'last_checked_at', `TEXT`);
  ensureCol('project_code_releases', 'provider_status', `TEXT NOT NULL DEFAULT 'MANUAL_REGISTRY'`);
  ensureCol('project_code_releases', 'verification_detail', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('project_code_releases', 'github_repo_url', `TEXT NOT NULL DEFAULT ''`);
  ensureCol('project_code_releases', 'vercel_deployment_id', `TEXT NOT NULL DEFAULT ''`);

  const sec = db.prepare(`SELECT id FROM system_security_state WHERE id = 'global'`).get();
  if (!sec) {
    db.prepare(`INSERT INTO system_security_state (id, updated_at) VALUES ('global', ?)`).run(new Date().toISOString());
  }

  initEnterpriseOsTables(db);
}
