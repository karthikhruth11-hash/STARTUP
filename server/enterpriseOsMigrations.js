/**
 * Additive Enterprise OS Schema Migrations (Parts 3–12, 16–20).
 * Strictly preserves all existing data via CREATE TABLE IF NOT EXISTS + idempotent seeding.
 */
export function initEnterpriseOsTables(db) {
  db.exec(`
    -- PART 3: DEPARTMENTS, ORG HIERARCHY & HR WORKFORCE
    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      head_employee_id TEXT DEFAULT '',
      lead_employee_id TEXT DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      budget_inr INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS department_members (
      id TEXT PRIMARY KEY,
      department_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      role_title TEXT NOT NULL DEFAULT 'Engineer',
      hierarchy_level TEXT NOT NULL DEFAULT 'EMPLOYEE',
      assigned_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(department_id, employee_id)
    );

    CREATE TABLE IF NOT EXISTS employee_onboarding (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      checklist_item TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'HR',
      status TEXT NOT NULL DEFAULT 'PENDING',
      document_ref TEXT NOT NULL DEFAULT '',
      completed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_shifts (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      department_id TEXT NOT NULL DEFAULT '',
      shift_name TEXT NOT NULL DEFAULT 'Core IST',
      start_time TEXT NOT NULL DEFAULT '09:30',
      end_time TEXT NOT NULL DEFAULT '18:30',
      work_days TEXT NOT NULL DEFAULT 'Mon-Fri',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_recognitions (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      badge_title TEXT NOT NULL,
      reason TEXT NOT NULL,
      awarded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_trainings (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      course_title TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'Internal Academy',
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      certification_ref TEXT NOT NULL DEFAULT '',
      completed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_okrs (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      department_id TEXT NOT NULL DEFAULT '',
      objective_title TEXT NOT NULL,
      key_result TEXT NOT NULL,
      quarter TEXT NOT NULL DEFAULT 'Q4-2026',
      progress_percent INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS team_meetings (
      id TEXT PRIMARY KEY,
      department_id TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      scheduled_for TEXT NOT NULL,
      agenda TEXT NOT NULL DEFAULT '',
      decisions_markdown TEXT NOT NULL DEFAULT '',
      participants_json TEXT NOT NULL DEFAULT '[]',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS knowledge_articles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      department_id TEXT NOT NULL DEFAULT 'ALL',
      tags TEXT NOT NULL DEFAULT '',
      content_markdown TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'INTERNAL',
      author_email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- PART 4: DEVOPS, CI/CD, ENVIRONMENTS, INCIDENTS, TECH DEBT & API ANALYTICS
    CREATE TABLE IF NOT EXISTS devops_environments (
      id TEXT PRIMARY KEY,
      env_name TEXT UNIQUE NOT NULL,
      env_type TEXT NOT NULL,
      base_url TEXT NOT NULL DEFAULT '',
      secret_keys_configured_json TEXT NOT NULL DEFAULT '[]',
      isolation_mode TEXT NOT NULL DEFAULT 'STRICT_SEPARATED',
      status TEXT NOT NULL DEFAULT 'HEALTHY',
      updated_by TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cicd_pipeline_runs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL DEFAULT '',
      environment TEXT NOT NULL DEFAULT 'STAGING',
      pipeline_type TEXT NOT NULL DEFAULT 'INTEGRATION',
      commit_sha TEXT NOT NULL DEFAULT '',
      test_summary_json TEXT NOT NULL DEFAULT '{}',
      approval_required INTEGER NOT NULL DEFAULT 1,
      approved_by TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PASSED',
      triggered_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_incidents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'MEDIUM',
      service_area TEXT NOT NULL DEFAULT 'API',
      assigned_oncall_email TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'OPEN',
      root_cause TEXT NOT NULL DEFAULT '',
      resolution_note TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS tech_debt_items (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      area TEXT NOT NULL DEFAULT 'Architecture',
      severity TEXT NOT NULL DEFAULT 'MEDIUM',
      status TEXT NOT NULL DEFAULT 'OPEN',
      owner_email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pull_requests_log (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL DEFAULT '',
      pr_number TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      branch TEXT NOT NULL DEFAULT 'feature',
      author_email TEXT NOT NULL,
      reviewer_email TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_usage_metrics (
      id TEXT PRIMARY KEY,
      method TEXT NOT NULL,
      path_group TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      actor_role TEXT NOT NULL DEFAULT 'ANON',
      created_at TEXT NOT NULL
    );

    -- PART 5: ENTERPRISE CRM & SALES PIPELINE (8 STAGES)
    CREATE TABLE IF NOT EXISTS crm_leads (
      id TEXT PRIMARY KEY,
      lead_name TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'Website',
      stage TEXT NOT NULL DEFAULT 'New Lead',
      qualification_score INTEGER NOT NULL DEFAULT 50,
      estimated_value_inr INTEGER NOT NULL DEFAULT 0,
      acquisition_cost_inr INTEGER NOT NULL DEFAULT 0,
      assigned_to_email TEXT DEFAULT '',
      follow_up_date TEXT DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      proposal_markdown TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS partners_referrals (
      id TEXT PRIMARY KEY,
      partner_name TEXT NOT NULL,
      partner_email TEXT NOT NULL DEFAULT '',
      referral_code TEXT UNIQUE NOT NULL,
      commission_percent REAL NOT NULL DEFAULT 10,
      leads_referred INTEGER NOT NULL DEFAULT 0,
      deals_won INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL
    );

    -- PART 6: CUSTOMER SUCCESS, MAINTENANCE, DOMAIN/HOSTING & SLA
    CREATE TABLE IF NOT EXISTS maintenance_packages (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      monthly_price_inr INTEGER NOT NULL,
      sla_response_hours INTEGER NOT NULL DEFAULT 24,
      included_hours INTEGER NOT NULL DEFAULT 5,
      features_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS maintenance_subscriptions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL DEFAULT '',
      package_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      cs_manager_email TEXT NOT NULL DEFAULT '',
      domain_name TEXT NOT NULL DEFAULT '',
      domain_renewal_date TEXT DEFAULT '',
      hosting_provider TEXT NOT NULL DEFAULT 'Vercel / Cloud',
      hosting_renewal_date TEXT DEFAULT '',
      warranty_until TEXT DEFAULT '',
      csat_score INTEGER DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      next_renewal_date TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- PART 8: RECRUITMENT & TALENT ACQUISITION (8 STAGES)
    CREATE TABLE IF NOT EXISTS job_vacancies (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      department_id TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT 'Remote (India)',
      employment_type TEXT NOT NULL DEFAULT 'Full-Time',
      salary_range TEXT NOT NULL DEFAULT 'Competitive',
      description_markdown TEXT NOT NULL,
      skills_required TEXT NOT NULL DEFAULT '',
      is_public INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS candidate_applications (
      id TEXT PRIMARY KEY,
      vacancy_id TEXT NOT NULL,
      candidate_name TEXT NOT NULL,
      candidate_email TEXT NOT NULL,
      candidate_phone TEXT NOT NULL DEFAULT '',
      portfolio_url TEXT NOT NULL DEFAULT '',
      resume_meta_json TEXT NOT NULL DEFAULT '{}',
      cover_note TEXT NOT NULL DEFAULT '',
      stage TEXT NOT NULL DEFAULT 'Applied',
      assessment_score INTEGER DEFAULT NULL,
      interview_date TEXT DEFAULT '',
      interview_feedback TEXT NOT NULL DEFAULT '',
      offer_letter_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- PART 9: ACCOUNTING (CLAIMS, SALARIES, VENDORS, POs, BUDGETS, GST)
    CREATE TABLE IF NOT EXISTS expense_claims (
      id TEXT PRIMARY KEY,
      claimant_email TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      claim_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
      approved_by TEXT DEFAULT '',
      decision_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS salary_records (
      id TEXT PRIMARY KEY,
      payee_email TEXT NOT NULL,
      payee_name TEXT NOT NULL,
      payee_type TEXT NOT NULL DEFAULT 'EMPLOYEE',
      pay_period TEXT NOT NULL,
      gross_amount_inr INTEGER NOT NULL,
      tax_tds_inr INTEGER NOT NULL DEFAULT 0,
      net_amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'APPROVED_PENDING_PAYOUT',
      approved_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      service_type TEXT NOT NULL,
      gstin TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      vendor_id TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      gst_percent REAL NOT NULL DEFAULT 18,
      status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
      approved_by TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- PART 10 & 11: CYBERSECURITY, COMPLIANCE & BI REPORTS
    CREATE TABLE IF NOT EXISTS compliance_records (
      id TEXT PRIMARY KEY,
      framework TEXT NOT NULL,
      control_title TEXT NOT NULL,
      owner_email TEXT NOT NULL DEFAULT '',
      evidence_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      legal_review_disclaimer TEXT NOT NULL DEFAULT 'Requires qualified Indian legal counsel sign-off before claiming formal statutory compliance.',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS legal_agreements_registry (
      id TEXT PRIMARY KEY,
      agreement_type TEXT NOT NULL,
      party_email TEXT NOT NULL,
      title TEXT NOT NULL,
      summary_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      signed_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS qbr_abr_reports (
      id TEXT PRIMARY KEY,
      report_type TEXT NOT NULL DEFAULT 'QBR',
      period_label TEXT NOT NULL,
      metrics_json TEXT NOT NULL DEFAULT '{}',
      executive_summary TEXT NOT NULL,
      generated_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- PART 12 & 17: AI COMMAND CENTER AGENTS, WORKFLOWS, MARKETPLACE, SAAS, CLOUD COST, NOTIF PREFS
    CREATE TABLE IF NOT EXISTS ai_agent_configs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      allowed_roles_json TEXT NOT NULL DEFAULT '[]',
      authorized_sources_json TEXT NOT NULL DEFAULT '[]',
      daily_limit INTEGER NOT NULL DEFAULT 100,
      human_approval_required INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ai_agent_runs (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      orchestration_id TEXT DEFAULT '',
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      prompt_text TEXT NOT NULL,
      provider_mode TEXT NOT NULL,
      response_json TEXT NOT NULL DEFAULT '{}',
      estimated_cost_inr REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workflow_automations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      trigger_event TEXT NOT NULL,
      condition_expr TEXT NOT NULL DEFAULT 'ALWAYS',
      action_type TEXT NOT NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      run_count INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_products (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'SaaS Template',
      product_type TEXT NOT NULL DEFAULT 'DIGITAL_PRODUCT',
      price_inr INTEGER NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'ONE_TIME',
      description TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saas_subscriptions (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
      payment_ref TEXT NOT NULL DEFAULT '',
      renews_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_preferences (
      user_email TEXT PRIMARY KEY,
      in_app_enabled INTEGER NOT NULL DEFAULT 1,
      email_enabled INTEGER NOT NULL DEFAULT 1,
      project_alerts INTEGER NOT NULL DEFAULT 1,
      payment_alerts INTEGER NOT NULL DEFAULT 1,
      security_alerts INTEGER NOT NULL DEFAULT 1,
      cicd_alerts INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_dept_members_dept ON department_members (department_id);
    CREATE INDEX IF NOT EXISTS idx_crm_stage ON crm_leads (stage);
    CREATE INDEX IF NOT EXISTS idx_cand_vacancy ON candidate_applications (vacancy_id, stage);
    CREATE INDEX IF NOT EXISTS idx_api_metrics_path ON api_usage_metrics (path_group, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_runs_agent ON ai_agent_runs (agent_id, created_at);

    CREATE TABLE IF NOT EXISTS ai_approval_policy (
      id TEXT PRIMARY KEY,
      approval_mode TEXT NOT NULL DEFAULT 'AI_AND_HUMAN',
      auto_run_continuous INTEGER NOT NULL DEFAULT 0,
      ai_auto_approve_payments INTEGER NOT NULL DEFAULT 1,
      ai_auto_approve_expenses INTEGER NOT NULL DEFAULT 1,
      ai_auto_approve_leaves INTEGER NOT NULL DEFAULT 1,
      ai_auto_approve_pos INTEGER NOT NULL DEFAULT 1,
      max_auto_payment_inr INTEGER NOT NULL DEFAULT 10000,
      max_auto_expense_inr INTEGER NOT NULL DEFAULT 5000,
      max_auto_po_inr INTEGER NOT NULL DEFAULT 10000,
      max_auto_leave_days INTEGER NOT NULL DEFAULT 3,
      updated_by TEXT NOT NULL DEFAULT 'SYSTEM',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_approval_runs (
      id TEXT PRIMARY KEY,
      trigger_mode TEXT NOT NULL,
      target_category TEXT NOT NULL,
      target_id TEXT NOT NULL,
      decision TEXT NOT NULL,
      decided_by TEXT NOT NULL,
      confidence_score INTEGER NOT NULL DEFAULT 95,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS company_share_snapshots (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      share_index_value REAL NOT NULL,
      valuation_inr INTEGER NOT NULL,
      collected_cash_inr INTEGER NOT NULL,
      net_profit_inr INTEGER NOT NULL,
      projects_total INTEGER NOT NULL DEFAULT 0,
      projects_healthy INTEGER NOT NULL DEFAULT 0,
      projects_rejected INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS external_ai_connectors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      provider_type TEXT NOT NULL,
      language_stack TEXT NOT NULL DEFAULT 'Node.js / Python / AWS',
      endpoint_url TEXT NOT NULL DEFAULT '',
      capabilities_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'CONFIGURED',
      last_checked_at TEXT DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();

  db.prepare(`
    INSERT OR IGNORE INTO ai_approval_policy
      (id, approval_mode, auto_run_continuous, ai_auto_approve_payments, ai_auto_approve_expenses, ai_auto_approve_leaves, ai_auto_approve_pos, max_auto_payment_inr, max_auto_expense_inr, max_auto_po_inr, max_auto_leave_days, updated_by, updated_at)
    VALUES ('POLICY-DEFAULT', 'AI_AND_HUMAN', 0, 1, 1, 1, 1, 10000, 5000, 10000, 3, 'SYSTEM', ?)
  `).run(now);

  // Seed 13 mandatory departments if empty
  if (db.prepare('SELECT COUNT(*) as c FROM departments').get().c === 0) {
    const depts = [
      ['DEPT-AIML', 'AI and Machine Learning', 'LLMs, Agents, Computer Vision & Applied ML Pipelines'],
      ['DEPT-WEB', 'Web Development', 'Full-Stack React, Next.js & SaaS Web Applications'],
      ['DEPT-MOBILE', 'Mobile Application Development', 'iOS, Android & Cross-Platform Mobile Engineering'],
      ['DEPT-ENG', 'Software Engineering', 'Core Backend Systems, APIs & Distributed Services'],
      ['DEPT-SEC', 'Cybersecurity', 'Zero-Trust, VAPT, Audit Trails & DPDP Compliance'],
      ['DEPT-DESIGN', 'UI/UX and Graphics Design', 'Product Design Systems, Wireframes & Brand Assets'],
      ['DEPT-RD', 'Research and Innovation', 'Prototyping, Benchmarking & Emerging Tech R&D'],
      ['DEPT-MKT', 'Marketing', 'SEO, Campaigns, Brand Growth & Lead Generation'],
      ['DEPT-SALES', 'Sales', 'Enterprise Proposals, Quotations & Deal Closing'],
      ['DEPT-CS', 'Customer Support', 'Customer Success, SLAs, Renewals & Escalations'],
      ['DEPT-HR', 'Human Resources', 'Talent Acquisition, Onboarding, Shifts & OKRs'],
      ['DEPT-FIN', 'Finance and Accounting', 'Payroll, Verified Ledger, GST & Runway'],
      ['DEPT-DEVOPS', 'DevOps and Infrastructure', 'CI/CD, GitHub/Vercel Ops, Uptime & Backups']
    ];
    const ins = db.prepare(`INSERT OR IGNORE INTO departments (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`);
    for (const [id, name, desc] of depts) ins.run(id, name, desc, now, now);
  }

  // Seed initial DevOps environments
  if (db.prepare('SELECT COUNT(*) as c FROM devops_environments').get().c === 0) {
    const ins = db.prepare(`INSERT OR IGNORE INTO devops_environments (id, env_name, env_type, base_url, secret_keys_configured_json, status, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'system', ?)`);
    ins.run('ENV-DEV', 'Development (Local)', 'DEVELOPMENT', 'http://localhost:5173', '["SQLite WAL","Vite Dev API"]', 'HEALTHY', now);
    ins.run('ENV-STG', 'Staging Environment', 'STAGING', 'https://staging.karvan.local', '["Separate Staging DB","Preview Tokens"]', 'STANDBY', now);
    ins.run('ENV-PROD', 'Production (Gated)', 'PRODUCTION', 'https://kavron.in', '["Admin Production Approval Required","VERCEL_TOKEN"]', 'APPROVAL_GATED', now);
  }

  // Seed Maintenance Packages
  if (db.prepare('SELECT COUNT(*) as c FROM maintenance_packages').get().c === 0) {
    const ins = db.prepare(`INSERT OR IGNORE INTO maintenance_packages (id, name, monthly_price_inr, sla_response_hours, included_hours, features_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    ins.run('MNT-BASIC', 'Essential Care Plan', 2499, 24, 4, '["Uptime Checks","Monthly DB Backup","Security Patches"]', now);
    ins.run('MNT-GROWTH', 'Growth Shield Plan', 5999, 8, 12, '["Weekly Releases","Performance Tuning","Priority Bugfixes","Domain/SSL Monitoring"]', now);
    ins.run('MNT-ENT', 'Enterprise 24/7 SLA', 14999, 2, 30, '["Dedicated Success Manager","Zero-Downtime Rollbacks","Security Audits"]', now);
  }

  // Seed Indian Compliance Evaluation Controls
  if (db.prepare('SELECT COUNT(*) as c FROM compliance_records').get().c === 0) {
    const ins = db.prepare(`INSERT OR IGNORE INTO compliance_records (id, framework, control_title, evidence_note, status, updated_at) VALUES (?, ?, ?, ?, ?, ?)`);
    ins.run('CMP-DPDP', 'India DPDP Act 2023', 'Purpose limitation, consent logging & tenant isolation', 'Server-side RBAC + client data isolation active', 'INTERNAL_CONTROLS_READY', now);
    ins.run('CMP-ITACT', 'India IT Act & CERT-In', '6-hour incident log retention & cryptographic audit trail', 'Hash-chained admin_activity_logs & security incident tracker', 'INTERNAL_CONTROLS_READY', now);
    ins.run('CMP-GST', 'GST & Indian Tax Rules', 'Tax invoice %PDF-1.4 numbering, TDS & GST ledger separation', 'Verified payment-only tax invoices implemented', 'LEGAL_COUNSEL_REVIEW_REQUIRED', now);
    ins.run('CMP-EMP', 'Employment & IP Protection', 'Employee confidentiality, NDA & work-for-hire IP ownership agreements', 'Legal registry & onboarding checklist tracked', 'LEGAL_COUNSEL_REVIEW_REQUIRED', now);
  }

  // Seed 10 Specialized AI Command Center Agents
  if (db.prepare('SELECT COUNT(*) as c FROM ai_agent_configs').get().c === 0) {
    const agents = [
      ['AGT-PM', 'AI Project Manager', 'Project schedules, overdue tasks & risk digest', ['ADMIN', 'EMPLOYEE'], ['projects', 'project_tasks', 'project_milestones'], 100, 1],
      ['AGT-CS', 'AI Customer Support Agent', 'Tenant-scoped client status, invoices & ticket replies', ['CLIENT', 'ADMIN', 'EMPLOYEE'], ['own_projects', 'own_tickets'], 200, 1],
      ['AGT-CR', 'AI Code Reviewer', 'Static AST/pattern security & quality scan', ['ADMIN', 'EMPLOYEE'], ['submitted_code_snapshots'], 150, 1],
      ['AGT-SEC', 'AI Security Analysis Agent', 'Vulnerability review, failed logins & audit chain check', ['ADMIN'], ['audit_logs', 'system_incidents', 'system_security_state'], 80, 1],
      ['AGT-SLS', 'AI Sales Assistant', 'Lead qualification, quotation drafts & pipeline prioritization', ['ADMIN', 'EMPLOYEE'], ['crm_leads', 'partners_referrals'], 120, 1],
      ['AGT-HR', 'AI HR Assistant', 'Onboarding, OKRs, workload balancing & JD drafting', ['ADMIN', 'EMPLOYEE'], ['departments', 'employee_okrs', 'job_vacancies'], 100, 1],
      ['AGT-FIN', 'AI Finance Analysis Assistant', 'Verified cashflow, expense anomalies & runway guidance', ['ADMIN'], ['project_payments_verified', 'company_expenses', 'salary_records'], 80, 1],
      ['AGT-BI', 'AI Business Intelligence Agent', 'QBR/ABR executive summaries & KPI trends', ['ADMIN'], ['department_metrics', 'revenue_charts', 'crm_conversion'], 60, 1],
      ['AGT-DOC', 'AI Documentation Assistant', 'Release notes, SOPs & internal knowledge articles', ['ADMIN', 'EMPLOYEE'], ['knowledge_articles', 'project_code_releases'], 150, 1],
      ['AGT-RES', 'AI Technical Research Assistant', 'Architecture options, dependency & tech-debt tradeoffs', ['ADMIN', 'EMPLOYEE'], ['tech_debt_items', 'package_dependencies'], 100, 1]
    ];
    const ins = db.prepare(`INSERT OR IGNORE INTO ai_agent_configs (id, name, specialty, allowed_roles_json, authorized_sources_json, daily_limit, human_approval_required) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    for (const [id, name, spec, roles, srcs, lim, appr] of agents) {
      ins.run(id, name, spec, JSON.stringify(roles), JSON.stringify(srcs), lim, appr);
    }
  }

  // Seed Digital Marketplace & SaaS Catalog starter entries
  if (db.prepare('SELECT COUNT(*) as c FROM marketplace_products').get().c === 0) {
    const ins = db.prepare(`INSERT OR IGNORE INTO marketplace_products (id, title, category, product_type, price_inr, billing_cycle, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    ins.run('PRD-SAAS-CRM', 'KARVAN B2B CRM Suite (Hosted SaaS)', 'SaaS Product', 'SAAS_SUBSCRIPTION', 4999, 'MONTHLY', 'Multi-stage sales pipeline, invoicing & customer portal SaaS license.', now);
    ins.run('PRD-KIT-AUTH', 'Zero-Trust OTP & RBAC Starter Kit', 'Developer Component', 'DIGITAL_PRODUCT', 2999, 'ONE_TIME', 'Production Node.js + SQLite/PostgreSQL authentication starter package.', now);
    ins.run('PRD-AI-WIDGET', 'KARVAN AI Support Copilot Add-on', 'AI Automation', 'SAAS_SUBSCRIPTION', 3499, 'MONTHLY', 'Tenant-isolated RAG support widget with human admin escalation.', now);
  }
}
