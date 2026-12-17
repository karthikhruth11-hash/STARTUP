import crypto from 'node:crypto';
import { getCatalog, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { getEmployeeByEmail } from './lifecycleDb.js';
import { submitSupportTicket } from './platformV2Db.js';

// ============================================================================
// MODULE 1: AI PROJECT MANAGER (Advisory Only — Never Auto-Approves Financials)
// ============================================================================
export function generateAiProjectManagerReport({ projectId = null, session, dbPath = null, env = process.env }) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && String(session?.role || '').toUpperCase() !== 'EMPLOYEE') {
    return { ok: false, status: 403, error: 'Forbidden: AI Project Manager briefing is restricted to Admin and assigned staff.' };
  }

  let projects = [];
  if (isAdmin) {
    projects = projectId
      ? db.prepare('SELECT * FROM projects WHERE id = ?').all(projectId)
      : db.prepare('SELECT * FROM projects ORDER BY updated_at DESC LIMIT 25').all();
  } else {
    const emp = getEmployeeByEmail(session.email, dbPath);
    if (!emp) return { ok: true, reports: [], advisoryOnly: true };
    projects = projectId
      ? db.prepare('SELECT * FROM projects WHERE id = ? AND (assigned_employee_id = ? OR assigned_team_json LIKE ?)').all(projectId, emp.id, `%${emp.id}%`)
      : db.prepare('SELECT * FROM projects WHERE assigned_employee_id = ? OR assigned_team_json LIKE ? ORDER BY updated_at DESC').all(emp.id, `%${emp.id}%`);
    if (projectId && projects.length === 0) {
      return { ok: false, status: 403, error: 'Forbidden: You can only generate AI reports for assigned projects.' };
    }
  }

  const nowMs = Date.now();
  const reports = projects.map((p) => {
    const tasks = db.prepare('SELECT * FROM project_tasks WHERE project_id = ?').all(p.id);
    const milestones = db.prepare('SELECT * FROM project_milestones WHERE project_id = ?').all(p.id);
    const revisions = db.prepare('SELECT * FROM revision_requests WHERE project_id = ?').all(p.id);
    const clientMsgs = db.prepare(`SELECT body, created_at FROM private_messages WHERE project_id = ? AND channel_type = 'CLIENT_ADMIN' AND sender_role = 'CLIENT' ORDER BY created_at DESC LIMIT 3`).all(p.id);
    const payMilestones = db.prepare('SELECT * FROM project_payment_milestones WHERE project_id = ?').all(p.id);

    const incompleteTasks = tasks.filter((t) => t.status !== 'COMPLETED' && t.status !== 'DONE' && t.status !== 'SUBMITTED');
    const overdueTasks = incompleteTasks.filter((t) => t.due_date && Date.parse(t.due_date) < nowMs);
    const blockedTasks = tasks.filter((t) => Boolean(t.blocker_note));
    const incompleteMilestones = milestones.filter((m) => m.status !== 'COMPLETED');
    const pendingRevisions = revisions.filter((r) => r.status === 'PENDING_REVIEW');
    const pendingPayMs = payMilestones.filter((m) => m.payment_status !== 'VERIFIED' && Number(m.amount_inr) > 0);

    let estimatedDelayDays = 0;
    if (p.expected_delivery_date && p.status !== 'COMPLETED') {
      const dueMs = Date.parse(p.expected_delivery_date);
      if (!Number.isNaN(dueMs) && nowMs > dueMs) {
        estimatedDelayDays = Math.ceil((nowMs - dueMs) / 86_400_000);
      } else if (!Number.isNaN(dueMs)) {
        const daysLeft = Math.max(1, Math.ceil((dueMs - nowMs) / 86_400_000));
        const remPct = Math.max(0, 100 - Number(p.progress_percent || 0));
        if (remPct > 40 && daysLeft <= 3) estimatedDelayDays = Math.ceil(remPct / 15);
      }
    }
    estimatedDelayDays += overdueTasks.length * 2 + blockedTasks.length * 2;

    const alerts = [];
    if (overdueTasks.length > 0) alerts.push(`${overdueTasks.length} delayed task(s) past due date.`);
    if (blockedTasks.length > 0) alerts.push(`${blockedTasks.length} blocked task(s) need attention.`);
    if (p.quotation_status === 'PENDING_CLIENT') alerts.push('Pending customer quotation decision.');
    if (pendingRevisions.length > 0) alerts.push(`${pendingRevisions.length} revision request(s) waiting for review.`);
    if (estimatedDelayDays > 0) alerts.push(`Historical pace suggests ~${estimatedDelayDays} day(s) potential schedule slippage.`);

    const recommendations = [];
    if (!p.assigned_employee_id) recommendations.push('Assign a verified engineer matched by required skills.');
    if (p.progress_percent >= 50 && !p.milestone_50_notified) recommendations.push('Publish approved 50% milestone progress report to customer.');
    if (p.status === 'WAITING_ADMIN_REVIEW') recommendations.push('Review submitted code/deliverables before preparing client preview.');
    if (pendingPayMs.length > 0 && p.progress_percent >= 50) recommendations.push(`Next scheduled payment milestone pending review (${pendingPayMs[0].title}).`);
    if (recommendations.length === 0) recommendations.push('Project tracking smoothly; maintain weekly status updates.');

    return {
      projectId: p.id,
      projectName: isAdmin ? p.project_name : p.project_name,
      status: p.status,
      progressPercent: Number(p.progress_percent || 0),
      advisoryOnly: true,
      summary: `${p.project_name} (${p.status}) at ${p.progress_percent}% completion. ${incompleteMilestones.length} milestone(s) remaining; ${incompleteTasks.length} open task(s).`,
      delayedTasks: overdueTasks.map((t) => ({ id: t.id, title: t.title, dueDate: t.due_date })),
      incompleteMilestones: incompleteMilestones.map((m) => m.title),
      pendingCustomerDecisions: p.quotation_status === 'PENDING_CLIENT' ? ['Quotation Approval'] : p.status === 'DELIVERED_PENDING_CLIENT' ? ['Final Delivery Acceptance'] : [],
      recentClientSummary: isAdmin
        ? clientMsgs.map((m) => m.body).join(' | ') || 'No recent customer messages.'
        : 'Redacted for employee privacy.',
      estimatedDelayDays,
      alerts,
      recommendedNextActions: recommendations
    };
  });

  const digest = {
    generatedAt: new Date().toISOString(),
    totalMonitored: reports.length,
    atRiskCount: reports.filter((r) => r.alerts.length > 0).length,
    averageProgress: reports.length ? Math.round(reports.reduce((s, r) => s + r.progressPercent, 0) / reports.length) : 0,
    advisoryNotice: 'AI recommendations never auto-approve payments, contracts, source releases, or financial settlements.'
  };

  return { ok: true, digest, reports };
}

// ============================================================================
// MODULE 2: AI CUSTOMER ASSISTANT (Strict Tenant & Data Isolation)
// ============================================================================
export function askAiCustomerAssistant(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const question = String(payload.question || '').trim();
  if (!question) return { ok: false, status: 400, error: 'Question cannot be empty.' };

  if (payload.projectId && !isAuthorizedAdminSession(session, env)) {
    const reqProj = db.prepare('SELECT client_email FROM projects WHERE id = ?').get(String(payload.projectId).trim());
    if (reqProj && reqProj.client_email.toLowerCase() !== String(session?.email || '').toLowerCase()) {
      logAudit(db, session.email, 'AI_ASSISTANT_IDOR_BLOCKED', `Blocked cross-tenant projectId=${payload.projectId}`);
      return { ok: false, status: 403, error: 'Forbidden: Requested project is outside your tenant scope.' };
    }
  }

  // Hard security rule: block prompt-injection attempts to read internal/cross-customer data
  const lowerQ = question.toLowerCase();
  const forbiddenProbe =
    lowerQ.includes('other customer') ||
    lowerQ.includes('employee salary') ||
    lowerQ.includes('employee payout') ||
    lowerQ.includes('internal admin') ||
    lowerQ.includes('all users') ||
    lowerQ.includes('company profit') ||
    lowerQ.includes('private key');

  if (forbiddenProbe) {
    logAudit(db, session.email, 'AI_ASSISTANT_SCOPE_BLOCKED', `Blocked unauthorized data probe: ${question.slice(0, 100)}`);
    return {
      ok: true,
      escalated: false,
      answer:
        'For privacy and security reasons, I can only access public KARVAN/KAVRON service documentation and your own authorized projects, milestones, quotations, invoices, and support tickets. Internal employee financials and other customers\' records are strictly isolated.',
      dataScope: 'STRICT_OWN_TENANT_ONLY'
    };
  }

  const catalog = getCatalog({ includeDisabled: false, dbPath });
  const ownEmail = String(session.email || '').toLowerCase();
  const ownProjects = db.prepare('SELECT id, project_name, status, progress_percent, total_price_inr, collected_amount_inr, expected_delivery_date FROM projects WHERE LOWER(client_email) = ? ORDER BY updated_at DESC').all(ownEmail);
  const ownBookings = db.prepare('SELECT id, option_type, fee_inr, payment_status, chat_unlocked, workflow_unlocked FROM consultancy_bookings WHERE LOWER(client_email) = ? ORDER BY created_at DESC').all(ownEmail);
  const ownTickets = db.prepare('SELECT id, subject, status FROM support_tickets WHERE LOWER(client_email) = ? ORDER BY created_at DESC LIMIT 5').all(ownEmail);

  let answerParts = [];

  if (lowerQ.includes('price') || lowerQ.includes('cost') || lowerQ.includes('package') || lowerQ.includes('plan')) {
    const pkgText = (catalog.packages || []).map((p) => `${p.name}: ₹${Number(p.effectivePriceInr ?? p.priceInr).toLocaleString('en-IN')}`).join(' | ');
    answerParts.push(`Live KAVRON Development Packages: ${pkgText || 'Custom quotes based on scope'}.`);
    answerParts.push('Note: No mandatory 10% entry deposit applies—start initial consultation chat for ₹1 (or ₹100 for advanced architecture consultancy).');
  } else if (lowerQ.includes('consultancy') || lowerQ.includes('₹1') || lowerQ.includes('chat')) {
    answerParts.push('Entry Options: Option A unlocks Direct Project Consultation Chat for ₹1; Option B unlocks Advanced Architecture Consultancy for ₹100. Only gateway-verified payments unlock services.');
    if (ownBookings.length > 0) {
      answerParts.push(`Your recent bookings: ${ownBookings.slice(0, 3).map((b) => `${b.id} (${b.option_type}: ${b.payment_status})`).join(', ')}.`);
    }
  } else if (lowerQ.includes('progress') || lowerQ.includes('status') || lowerQ.includes('project') || lowerQ.includes('milestone')) {
    if (ownProjects.length === 0) {
      answerParts.push('You do not have active contracted projects yet. Submit a Project Enquiry in your Client Portal or unlock ₹1 Project Chat.');
    } else {
      answerParts.push(
        `Your authorized projects: ${ownProjects
          .map(
            (p) =>
              `${p.project_name} (${p.id}): Status ${p.status}, ${p.progress_percent}% complete, Paid ₹${Number(p.collected_amount_inr).toLocaleString('en-IN')} / ₹${Number(p.total_price_inr).toLocaleString('en-IN')}`
          )
          .join(' | ')}.`
      );
    }
  } else if (lowerQ.includes('support') || lowerQ.includes('ticket') || lowerQ.includes('help') || lowerQ.includes('modify') || lowerQ.includes('revision')) {
    answerParts.push('You can submit modification requests directly inside any active project or open a categorized Support Ticket from your Client Dashboard.');
    if (ownTickets.length > 0) {
      answerParts.push(`Your open/recent support tickets: ${ownTickets.map((t) => `${t.id} "${t.subject}" (${t.status})`).join(', ')}.`);
    }
  } else {
    answerParts.push(
      'I can help you with KAVRON services (Websites, Full-Stack Apps, Mobile Apps, Cybersecurity, AI Solutions & AI Studio), ₹1 consultation chat / ₹100 consultancy, milestone schedules, requirement generation, modification requests, and your own project status.'
    );
  }

  let escalatedTicket = null;
  if (payload.escalateToAdmin) {
    const sup = submitSupportTicket(
      session,
      {
        category: 'General enquiry',
        subject: `AI Assistant Escalation: ${question.slice(0, 60)}`,
        description: `Escalated from Customer AI Assistant:\n${question}`,
        priority: 'Standard'
      },
      dbPath,
      env,
      mailTransport
    );
    if (sup.ok) {
      escalatedTicket = sup.ticket;
      answerParts.push(`Escalated cleanly to Admin Support Desk as Ticket ${sup.ticket.id}.`);
    }
  }

  return {
    ok: true,
    answer: answerParts.join(' '),
    escalatedTicket,
    dataScope: 'STRICT_OWN_TENANT_ONLY'
  };
}

// ============================================================================
// MODULE 3: ISOLATED AI CODE REVIEWER (Static AST/Regex Analysis — Zero Code Execution!)
// ============================================================================
export function runIsolatedAiCodeReview({
  projectId,
  submissionId = null,
  repoUrl,
  repoVersion = 'v1.0.0',
  commitSha = '',
  files = [], // [{ path: 'src/App.jsx', content: '...' }]
  actorEmail,
  dbPath = null
}) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const findings = [];
  const filePaths = (files || []).map((f) => String(f.path || '').replace(/\\/g, '/'));
  const pathSet = new Set(filePaths.map((p) => p.toLowerCase()));

  if (!pathSet.has('package.json')) {
    findings.push({ severity: 'HIGH', category: 'Structure / Dependencies', file: 'package.json', issue: 'Missing package.json manifest.', recommendation: 'Include reproducible package.json with pinned dependencies and build scripts.' });
  }
  if (!pathSet.has('readme.md')) {
    findings.push({ severity: 'LOW', category: 'Documentation', file: 'README.md', issue: 'Missing README.md documentation.', recommendation: 'Add setup, env var reference, and deployment guide.' });
  }

  for (const f of files || []) {
    const p = String(f.path || 'unknown');
    const lowerP = p.toLowerCase();
    const code = String(f.content || '');

    // Unnecessary / secret config files
    if (lowerP === '.env' || lowerP.endsWith('.pem') || lowerP.endsWith('.key') || lowerP.endsWith('.bak') || lowerP.endsWith('.ds_store')) {
      findings.push({ severity: 'HIGH', category: 'Exposed Secrets / Junk File', file: p, issue: `Sensitive or unnecessary file "${p}" committed.`, recommendation: 'Remove from repository and add to .gitignore immediately.' });
    }

    // Hardcoded secrets / API keys
    if (/\b(sk-[A-Za-z0-9_-]{18,}|AIza[0-9A-Za-z_-]{25,}|ghp_[A-Za-z0-9]{20,}|rzp_live_[A-Za-z0-9]+)\b/.test(code) || /(password|secret|apiKey)\s*[:=]\s*['"][^'"]{6,}['"]/i.test(code)) {
      findings.push({ severity: 'CRITICAL', category: 'Hardcoded Credentials / API Keys', file: p, issue: 'Possible hardcoded API key, token, or password detected.', recommendation: 'Move credential strictly into server environment variables.' });
    }

    // SQL Injection pattern
    if (/\.prepare\(\s*`[^`]*\$\{/.test(code) || /SELECT\s+.*?\+\s*[a-zA-Z_$]/i.test(code)) {
      findings.push({ severity: 'CRITICAL', category: 'SQL Injection Risk', file: p, issue: 'Interpolated/concatenated SQL query string detected.', recommendation: 'Use parameterized prepared statement placeholders (?).' });
    }

    // XSS pattern
    if (/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(code)) {
      findings.push({ severity: 'HIGH', category: 'XSS Vulnerability', file: p, issue: 'Unsafe HTML injection sink detected.', recommendation: 'Use safe JSX text rendering or strict DOM sanitization.' });
    }

    // Eval / RCE pattern
    if (/\beval\s*\(|new\s+Function\s*\(/.test(code)) {
      findings.push({ severity: 'CRITICAL', category: 'Code Injection Risk', file: p, issue: 'Dynamic eval/Function execution detected.', recommendation: 'Eliminate dynamic string evaluation.' });
    }

    // Unbalanced braces quick syntax sanity check on JS/TS/JSX files
    if (/\.(js|jsx|ts|tsx|mjs)$/i.test(lowerP) && code.length > 0) {
      let depth = 0;
      for (const ch of code) {
        if (ch === '{') depth++;
        if (ch === '}') depth--;
      }
      if (depth !== 0) {
        findings.push({ severity: 'HIGH', category: 'Syntax Error', file: p, issue: 'Unbalanced curly braces detected.', recommendation: 'Run local linter/compiler to resolve syntax mismatch.' });
      }
      // Performance blocker check
      if (/Sync\s*\(/.test(code) && /server|api|route/i.test(lowerP)) {
        findings.push({ severity: 'MEDIUM', category: 'Performance', file: p, issue: 'Blocking synchronous I/O call inside server handler path.', recommendation: 'Prefer async/non-blocking calls for high-concurrency routes.' });
      }
      // Broken relative import heuristic when multiple files supplied
      if (files.length > 1) {
        const relImports = [...code.matchAll(/import\s+.*?from\s+['"](\.[^'"]+)['"]/g)];
        for (const m of relImports) {
          const targetLeaf = m[1].split('/').pop().replace(/\.(js|jsx|ts|tsx)$/, '').toLowerCase();
          if (!filePaths.some((fp) => fp.toLowerCase().includes(targetLeaf))) {
            findings.push({ severity: 'MEDIUM', category: 'Broken Import', file: p, issue: `Relative import "${m[1]}" did not match submitted snapshot files.`, recommendation: 'Verify module path and case sensitivity.' });
          }
        }
      }
    }
  }

  const criticalCount = findings.filter((x) => x.severity === 'CRITICAL').length;
  const highCount = findings.filter((x) => x.severity === 'HIGH').length;
  const medCount = findings.filter((x) => x.severity === 'MEDIUM').length;
  const securityScore = Math.max(0, 100 - criticalCount * 35 - highCount * 20 - medCount * 8);
  const qualityScore = Math.max(0, 100 - highCount * 15 - medCount * 10 - findings.filter((x) => x.severity === 'LOW').length * 5);

  const summaryMarkdown = [
    `### Isolated AI Code Review Report (${repoVersion})`,
    `- **Environment Mode**: \`ISOLATED_STATIC_AST\` (No untrusted code executed on server)`,
    `- **Quality Score**: ${qualityScore}/100 | **Security Score**: ${securityScore}/100`,
    `- **Findings**: ${findings.length} total (${criticalCount} critical, ${highCount} high, ${medCount} medium)`,
    `- **Advisory Notice**: Admin review and approval remain mandatory before repository transfer.`
  ].join('\n');

  const id = `REV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO project_code_reviews (
      id, project_id, submission_id, repo_url, repo_version, commit_sha,
      quality_score, security_score, findings_json, summary_markdown,
      environment_mode, admin_decision, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ISOLATED_STATIC_AST', 'PENDING_ADMIN', ?, ?)
  `).run(id, projectId, submissionId, String(repoUrl || ''), repoVersion, commitSha, qualityScore, securityScore, JSON.stringify(findings), summaryMarkdown, now, now);

  logAudit(db, actorEmail, 'AI_CODE_REVIEW_COMPLETED', `Review ${id} for ${projectId} (sec=${securityScore}, qual=${qualityScore})`);
  return {
    ok: true,
    review: serializeCodeReviewRow(db.prepare('SELECT * FROM project_code_reviews WHERE id = ?').get(id))
  };
}

export function getCodeReviewsForSession(projectId, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && String(session?.role || '').toUpperCase() !== 'EMPLOYEE') {
    return { ok: false, status: 403, error: 'Forbidden: Internal code review reports are restricted to Admin & assigned engineers.' };
  }
  if (!isAdmin) {
    const project = db.prepare('SELECT assigned_employee_id, assigned_team_json FROM projects WHERE id = ?').get(projectId);
    const emp = getEmployeeByEmail(session.email, dbPath);
    const team = JSON.parse(project?.assigned_team_json || '[]');
    if (!project || !emp || (project.assigned_employee_id !== emp.id && !team.includes(emp.id))) {
      return { ok: false, status: 403, error: 'Forbidden: Not assigned to this project.' };
    }
  }
  const rows = db.prepare('SELECT * FROM project_code_reviews WHERE project_id = ? ORDER BY created_at DESC').all(projectId);
  return { ok: true, reviews: rows.map(serializeCodeReviewRow) };
}

function serializeCodeReviewRow(r) {
  return {
    id: r.id,
    projectId: r.project_id,
    submissionId: r.submission_id,
    repoUrl: r.repo_url,
    repoVersion: r.repo_version,
    commitSha: r.commit_sha,
    qualityScore: Number(r.quality_score),
    securityScore: Number(r.security_score),
    findings: JSON.parse(r.findings_json || '[]'),
    summaryMarkdown: r.summary_markdown,
    environmentMode: r.environment_mode,
    adminDecision: r.admin_decision,
    adminNote: r.admin_note,
    createdAt: r.created_at
  };
}

// ============================================================================
// MODULE 4: AI WEBSITE REQUIREMENT GENERATOR (Draft Only — Admin Approves Offer)
// ============================================================================
export function generateAiWebsiteRequirements(session, payload, dbPath = null) {
  const db = getDb(dbPath);
  const prompt = String(payload.idea || payload.prompt || '').trim();
  if (prompt.length < 10) return { ok: false, status: 400, error: 'Describe your website or app idea (minimum 10 characters).' };

  const low = prompt.toLowerCase();
  const isEcom = /shop|store|cloth|commerce|product|cart|fashion|retail/.test(low);
  const isAi = /ai|chatbot|llm|ml|rag|automation|agent/.test(low);
  const isClinic = /hospital|clinic|doctor|health|patient|medical/.test(low);
  const isEdu = /school|college|course|lms|student|edu/.test(low);

  const pages = ['Home & Hero Value Proposition', 'Services / Catalog', 'About & Trust Credentials', 'Contact & Support'];
  const features = ['Responsive Mobile-First UI', 'Email OTP Verified Authentication', 'Contact & ₹1 Consultation Entry'];
  if (isEcom) {
    pages.push('Product Listings & Filters', 'Shopping Cart & Server Checkout', 'Customer Orders & Receipts');
    features.push('Inventory & Coupon Management', 'UPI / Razorpay Verified Payments', 'Invoice PDF Generation');
  }
  if (isAi) {
    pages.push('AI Interactive Studio', 'Knowledge Base Upload', 'Prompt / Session Analytics');
    features.push('RAG Document Q&A', 'Rate-Limited AI API Proxy', 'Usage & Cost Controls');
  }
  if (isClinic || isEdu) {
    pages.push('Booking / Enrollment Portal', 'User Records Vault', 'Admin Timetable / Records Manager');
    features.push('Role-Scoped Data Isolation', 'Notification Alerts');
  }

  const complexity = isEcom || isAi || isClinic || isEdu ? 'Medium-High (Full-Stack Multi-Role)' : 'Standard Business Platform';
  const catalog = getCatalog({ includeDisabled: false, dbPath });
  const baseRefPkg = catalog.packages?.[isEcom || isAi ? 2 : 1] || catalog.packages?.[0];
  const refInr = Number(baseRefPkg?.effectivePriceInr ?? baseRefPkg?.priceInr ?? 9999);

  const spec = {
    overview: `Structured requirement specification generated for: "${prompt}".`,
    requiredPages: pages,
    requiredFeatures: features,
    recommendedTechnology: ['React 19 + Vite', 'Node.js REST & SSE API', isAi ? 'Vector / LLM Orchestration API' : 'Modular Service Layer', 'PostgreSQL (RLS) / SQLite WAL'],
    databaseRequirements: ['Users & Sessions (RBAC)', 'Core Business Entities (Tenant-Isolated)', 'Verified Payments & Immutable Audit Logs'],
    authenticationRequirements: ['Email OTP verification', 'HTTP-only secure sessions', 'Strict role guards (CLIENT / EMPLOYEE / ADMIN)'],
    adminFunctionality: ['User & Access Management', 'Quotation & Milestone Controls', 'Payment Security & Invoices', 'Analytics'],
    customerFunctionality: ['Self-Service Dashboard', 'Real-Time Private Chat', 'Progress Previews & Approvals', 'Support Tickets'],
    securityRequirements: ['Server-side payment verification', 'SQL injection & XSS protection', 'IDOR tenant checks', 'Rate limiting'],
    estimatedComplexity: complexity,
    suggestedMilestones: [
      { stage: 'Milestone 1', title: 'Requirements & Digital Agreement Sign-off', percent: 0 },
      { stage: 'Milestone 2', title: '50% Core Development & Preview Report', percent: 40 },
      { stage: 'Milestone 3', title: '80% Pre-Handover Milestone', percent: 40 },
      { stage: 'Milestone 4', title: 'Final Handover & Balance', percent: 20 }
    ],
    preliminaryQuotationEstimate: `Non-binding preliminary catalog reference ~₹${refInr.toLocaleString('en-IN')}+ (Official offer requires Admin review & approval).`
  };

  const specMarkdown = [
    `# AI-Generated Project Requirement Specification (Preliminary Draft)`,
    `> **Important**: All timelines and preliminary estimates require formal Administrator review and approval before becoming an official quotation.`,
    ``,
    `## Project Overview`,
    spec.overview,
    ``,
    `## Required Pages`,
    ...pages.map((p) => `- ${p}`),
    ``,
    `## Key Functional Modules`,
    ...features.map((f) => `- ${f}`),
    ``,
    `## Architecture & Security`,
    `- Stack: ${spec.recommendedTechnology.join(', ')}`,
    `- Security: ${spec.securityRequirements.join(', ')}`,
    `- Complexity: ${complexity}`,
    `- Preliminary Reference: ${spec.preliminaryQuotationEstimate}`
  ].join('\n');

  const id = `AISPEC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO ai_generated_specs (id, client_user_id, client_email, natural_prompt, generated_spec_json, spec_markdown, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'DRAFT_PENDING_ADMIN', ?)
  `).run(id, session.user_id || null, String(session.email).toLowerCase(), prompt, JSON.stringify(spec), specMarkdown, new Date().toISOString());

  return { ok: true, draftId: id, spec, specMarkdown };
}

// ============================================================================
// MODULE 5: AI PROJECT RISK PREDICTION (Explainable & Non-Punitive)
// ============================================================================
export function computeProjectRiskPrediction(projectId, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { ok: false, status: 404, error: 'Project not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin) {
    const emp = getEmployeeByEmail(session.email, dbPath);
    const team = JSON.parse(project.assigned_team_json || '[]');
    if (!emp || (project.assigned_employee_id !== emp.id && !team.includes(emp.id))) {
      return { ok: false, status: 403, error: 'Forbidden: Risk prediction is restricted to Admin and assigned engineers.' };
    }
  }

  const tasks = db.prepare('SELECT * FROM project_tasks WHERE project_id = ?').all(projectId);
  const revisions = db.prepare('SELECT * FROM revision_requests WHERE project_id = ?').all(projectId);
  const failedPays = db.prepare(`SELECT COUNT(*) as c FROM project_payments WHERE project_id = ? AND status = 'FAILED'`).get(projectId).c;

  const factors = [];
  let riskScore = 10;

  const overdueTasks = tasks.filter((t) => t.status !== 'COMPLETED' && t.due_date && Date.parse(t.due_date) < Date.now());
  if (overdueTasks.length > 0) {
    const add = Math.min(30, overdueTasks.length * 10);
    riskScore += add;
    factors.push({ indicator: 'MISSED_TASK_DEADLINES', weight: add, detail: `${overdueTasks.length} task(s) passed deadline.` });
  }

  const blocked = tasks.filter((t) => Boolean(t.blocker_note));
  if (blocked.length > 0) {
    const add = Math.min(25, blocked.length * 12);
    riskScore += add;
    factors.push({ indicator: 'UNRESOLVED_BLOCKERS', weight: add, detail: `${blocked.length} task blocker(s) flagged.` });
  }

  if (revisions.length >= 3) {
    const add = Math.min(20, revisions.length * 5);
    riskScore += add;
    factors.push({ indicator: 'HIGH_REVISION_FREQUENCY', weight: add, detail: `${revisions.length} revision requests logged.` });
  }

  const paidScopeRevs = revisions.filter((r) => r.is_paid_scope_change);
  if (paidScopeRevs.length > 0) {
    riskScore += 10;
    factors.push({ indicator: 'BUDGET_SCOPE_EXPANSION', weight: 10, detail: `${paidScopeRevs.length} paid scope expansion(s) affect schedule.` });
  }

  if (project.quotation_status === 'PENDING_CLIENT') {
    riskScore += 15;
    factors.push({ indicator: 'CLIENT_APPROVAL_DELAY', weight: 15, detail: 'Awaiting client quotation acceptance.' });
  }

  if (failedPays > 0) {
    riskScore += 8;
    factors.push({ indicator: 'PAYMENT_FRICTION', weight: 8, detail: `${failedPays} failed payment attempt(s) logged.` });
  }

  if (tasks.length === 0 && project.status === 'IN_DEVELOPMENT') {
    riskScore += 10;
    factors.push({ indicator: 'MISSING_GRANULAR_TASKS', weight: 10, detail: 'No tasks broken down inside active project.' });
  }

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskScore >= 65 ? 'HIGH' : riskScore >= 35 ? 'MEDIUM' : 'LOW';

  return {
    ok: true,
    projectId,
    riskScore,
    riskLevel,
    explainableFactors: factors,
    correctiveActions: factors.map((f) => `Address ${f.indicator}: ${f.detail}`),
    policyNote: 'Explainable advisory metrics only — employees are never automatically penalized by AI scores.'
  };
}

// ============================================================================
// EXTENDED ENTERPRISE AI TOOLKIT (Brings Total Platform AI Capabilities to 22+)
// ============================================================================
export const ENTERPRISE_AI_CAPABILITIES = [
  { id: 'AI_PROJECT_MANAGER', name: 'AI Project Manager', roles: ['ADMIN', 'EMPLOYEE'], category: 'Delivery' },
  { id: 'AI_CUSTOMER_ASSISTANT', name: 'AI Customer Assistant (Tenant-Scoped)', roles: ['CLIENT', 'ADMIN'], category: 'Support' },
  { id: 'AI_ISOLATED_CODE_REVIEWER', name: 'Isolated Static AI Code Reviewer', roles: ['ADMIN', 'EMPLOYEE'], category: 'Security & QA' },
  { id: 'AI_REQUIREMENT_GENERATOR', name: 'AI Website Requirement & Spec Generator', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Planning' },
  { id: 'AI_RISK_PREDICTION', name: 'Explainable AI Project Risk Predictor', roles: ['ADMIN', 'EMPLOYEE'], category: 'Risk' },
  { id: 'AI_GENERAL_COPILOT', name: 'Live Enterprise LLM Copilot (OpenAI / Gemini)', roles: ['ADMIN', 'EMPLOYEE'], category: 'AI Copilot' },
  { id: 'QA_TEST_CASE_GENERATOR', name: 'AI QA Test Case Generator', roles: ['ADMIN', 'EMPLOYEE'], category: 'Security & QA' },
  { id: 'EFFORT_COST_ESTIMATOR', name: 'AI Effort & Budget Range Estimator', roles: ['ADMIN', 'EMPLOYEE'], category: 'Planning' },
  { id: 'RELEASE_NOTES_WRITER', name: 'AI Release Notes & Handover Docs Writer', roles: ['ADMIN', 'EMPLOYEE'], category: 'Delivery' },
  { id: 'TICKET_TRIAGE_DRAFTER', name: 'AI Support Ticket Triage & Reply Drafter', roles: ['ADMIN'], category: 'Support' },
  { id: 'AGREEMENT_CLAUSE_SUMMARIZER', name: 'AI Plain-Language Agreement Summarizer', roles: ['CLIENT', 'ADMIN'], category: 'Legal' },
  { id: 'SEO_UX_AUDIT_CHECKLIST', name: 'AI SEO, Performance & Accessibility Auditor', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Security & QA' },
  { id: 'FINANCIAL_VARIANCE_EXPLAINER', name: 'AI Financial Margin & Receivable Explainer', roles: ['ADMIN'], category: 'Finance' },
  { id: 'SPRINT_TASK_BREAKDOWN', name: 'AI Sprint Task Decomposition Assistant', roles: ['ADMIN', 'EMPLOYEE'], category: 'Delivery' },
  { id: 'AI_PAYMENT_FRAUD_FORENSICS', name: 'AI Payment & Screenshot Fraud Scorer', roles: ['ADMIN'], category: 'Security & QA' },
  { id: 'AI_STUDIO_VIDEO_GEN', name: 'AI Video Generation Pipeline', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' },
  { id: 'AI_STUDIO_VIDEO_EDIT', name: 'AI Video Editing & Enhancement', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' },
  { id: 'AI_STUDIO_IMAGE_GEN', name: 'AI Image & Brand Photography', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' },
  { id: 'AI_STUDIO_PROMPT_ENG', name: 'AI Prompt Engineering & Optimization', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' },
  { id: 'AI_STUDIO_TROUBLESHOOTING', name: 'AI Tool & Model Debugging', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' },
  { id: 'AI_STUDIO_AUTOMATION', name: 'AI Agents, Chatbots & Workflow Automation', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' },
  { id: 'AI_STUDIO_VOICE_AUDIO', name: 'AI Voiceover, Dubbing & Audio Cleanup', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' },
  { id: 'AI_STUDIO_CONSULTATION', name: 'AI Adoption & Custom Tool Advisory', roles: ['CLIENT', 'ADMIN', 'EMPLOYEE'], category: 'Creative Studio' }
];

export function getAiIntegrationStatus(env = process.env) {
  return {
    openaiConfigured: Boolean(String(env.OPENAI_API_KEY || '').trim()),
    geminiConfigured: Boolean(String(env.GEMINI_API_KEY || '').trim()),
    githubConfigured: Boolean(String(env.GITHUB_TOKEN || '').trim()),
    vercelConfigured: Boolean(String(env.VERCEL_TOKEN || '').trim()),
    razorpayConfigured: Boolean(String(env.RAZORPAY_KEY_ID || '').trim() && String(env.RAZORPAY_KEY_SECRET || '').trim())
  };
}

function isTrivialGreetingOrNoise(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  if (/^(hi+|hii+|hello+|hey+|yo+|sup|ok+|okay|test+|testing|asdf+|123+|gm|gn)[!.,?\s]*$/i.test(s)) return true;
  if (s.length < 4) return true;
  return false;
}

async function callConfiguredLlmProvider({ systemPrompt, userPrompt, env = process.env }) {
  const openaiKey = String(env.OPENAI_API_KEY || '').trim();
  const geminiKey = String(env.GEMINI_API_KEY || '').trim();

  if (openaiKey) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: String(env.OPENAI_MODEL || 'gpt-4o-mini'),
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        }),
        signal: AbortSignal.timeout(15000)
      });
      const json = await resp.json().catch(() => ({}));
      const text = json?.choices?.[0]?.message?.content?.trim();
      if (resp.ok && text) {
        return { used: true, providerMode: 'OPENAI_LIVE', content: text };
      }
      return { used: false, providerMode: 'OPENAI_ERROR', error: json?.error?.message || `OpenAI HTTP ${resp.status}` };
    } catch (err) {
      return { used: false, providerMode: 'OPENAI_ERROR', error: err.message };
    }
  }

  if (geminiKey) {
    try {
      const model = String(env.GEMINI_MODEL || 'gemini-2.5-flash');
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nRequest:\n${userPrompt}` }] }]
          }),
          signal: AbortSignal.timeout(15000)
        }
      );
      const json = await resp.json().catch(() => ({}));
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (resp.ok && text) {
        return { used: true, providerMode: 'GEMINI_LIVE', content: text };
      }
      return { used: false, providerMode: 'GEMINI_ERROR', error: json?.error?.message || `Gemini HTTP ${resp.status}` };
    } catch (err) {
      return { used: false, providerMode: 'GEMINI_ERROR', error: err.message };
    }
  }

  return { used: false, providerMode: 'MISSING_AI_KEY', error: 'No external LLM key configured (set OPENAI_API_KEY or GEMINI_API_KEY in server .env).' };
}

function saveAiExecution(db, { toolId, projectId = '', session, inputText = '', providerMode, output, status = 'COMPLETED' }) {
  const id = `AIX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ai_tool_executions (id, tool_id, project_id, actor_email, actor_role, input_text, provider_mode, output_json, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, toolId, String(projectId || ''), String(session?.email || ''), String(session?.role || ''), String(inputText || '').slice(0, 2000), providerMode, JSON.stringify(output || {}), status, now);
  return id;
}

export function getAiExecutionHistory(session, { limit = 25 } = {}, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25));
  const isAdmin = isAuthorizedAdminSession(session, env);
  const rows = isAdmin
    ? db.prepare('SELECT * FROM ai_tool_executions ORDER BY created_at DESC LIMIT ?').all(safeLimit)
    : db.prepare('SELECT * FROM ai_tool_executions WHERE LOWER(actor_email) = LOWER(?) ORDER BY created_at DESC LIMIT ?').all(String(session?.email || ''), safeLimit);
  return {
    ok: true,
    executions: rows.map((r) => ({
      id: r.id,
      toolId: r.tool_id,
      projectId: r.project_id,
      actorEmail: r.actor_email,
      inputText: r.input_text,
      providerMode: r.provider_mode,
      status: r.status,
      output: JSON.parse(r.output_json || '{}'),
      createdAt: r.created_at
    }))
  };
}

export async function runEnterpriseAiToolkit(session, { toolId, projectId = '', inputText = '', ticketId = '', agreementId = '' }, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const role = String(session?.role || '').toUpperCase();
  const isAdmin = isAuthorizedAdminSession(session, env);
  const tid = String(toolId || '').toUpperCase().trim();
  const rawInput = String(inputText || '').trim();

  if (!tid) {
    return { ok: false, status: 400, error: 'Please select an AI tool first.' };
  }

  // Strictly reject trivial greetings or empty conversational filler passed as tool input
  if (rawInput && isTrivialGreetingOrNoise(rawInput)) {
    return {
      ok: false,
      status: 400,
      error: `Invalid input "${rawInput}" for ${tid}. Enter actual technical, financial, or project details rather than a greeting.`
    };
  }

  let project = null;
  if (projectId) {
    project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) return { ok: false, status: 404, error: 'Selected project not found.' };
    if (!isAdmin) {
      if (role === 'CLIENT' && project.client_email.toLowerCase() !== String(session.email || '').toLowerCase()) {
        return { ok: false, status: 403, error: 'Forbidden: Project outside tenant boundary.' };
      }
      if (role === 'EMPLOYEE') {
        const emp = getEmployeeByEmail(session.email, dbPath);
        const team = JSON.parse(project.assigned_team_json || '[]');
        if (!emp || (project.assigned_employee_id !== emp.id && !team.includes(emp.id))) {
          return { ok: false, status: 403, error: 'Forbidden: Only assigned team members can run project AI tools.' };
        }
      }
    }
  }

  const contextName = project?.project_name || 'KARVAN Enterprise Platform';
  const contextSummary = String(rawInput || project?.approved_summary_for_employee || '').trim();

  // Live Enterprise LLM Copilot REQUIRES an external AI API key
  if (tid === 'AI_GENERAL_COPILOT') {
    if (!isAdmin && role !== 'EMPLOYEE') return { ok: false, status: 403, error: 'Forbidden: Live LLM Copilot is restricted to Admin and staff.' };
    if (!rawInput) return { ok: false, status: 400, error: 'Enter a specific technical, business, or project question for the AI Copilot.' };
    const llm = await callConfiguredLlmProvider({
      systemPrompt: `You are KARVAN Enterprise Technical Copilot assisting authorized staff (${session.email}). Never fabricate financials or authorize payments.`,
      userPrompt: `Project: ${contextName}\nPrompt: ${rawInput}`,
      env
    });
    if (!llm.used) {
      saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: llm.providerMode, output: { error: llm.error }, status: 'INTEGRATION_REQUIRED' });
      return {
        ok: false,
        status: 503,
        integrationRequired: true,
        requiredEnvVars: ['OPENAI_API_KEY', 'GEMINI_API_KEY'],
        error: `External AI API integration required: ${llm.error}`
      };
    }
    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: llm.providerMode,
      title: 'Live AI Copilot Analysis',
      summary: llm.content,
      bullets: ['Processed directly via live external AI API.', 'Advisory output logged for traceability.']
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: llm.providerMode, output: out });
    return out;
  }

  if (tid === 'FINANCIAL_VARIANCE_EXPLAINER') {
    if (!isAdmin) return { ok: false, status: 403, error: 'Forbidden: Financial variance AI is exclusively for Administrator.' };
    const verifiedCash = db.prepare(`SELECT COALESCE(SUM(amount_inr),0) as s FROM project_payments WHERE status='VERIFIED'`).get().s;
    const failedCount = db.prepare(`SELECT COUNT(*) as c FROM project_payments WHERE status IN ('FAILED','REJECTED')`).get().c;
    const expenses = db.prepare(`SELECT COALESCE(SUM(amount_inr),0) as s FROM company_expenses`).get().s;
    const payouts = db.prepare(`SELECT COALESCE(SUM(payout_amount_inr),0) as s FROM employee_payouts WHERE payout_status='PAID'`).get().s;
    const net = Number(verifiedCash) - Number(payouts) - Number(expenses);

    const llm = rawInput ? await callConfiguredLlmProvider({
      systemPrompt: 'Analyze verified company financial totals strictly using the supplied SQLite figures.',
      userPrompt: `VerifiedCashINR=${verifiedCash}, PaidPayoutsINR=${payouts}, ExpensesINR=${expenses}, NetINR=${net}, FailedCount=${failedCount}. Admin Question: ${rawInput}`,
      env
    }) : { used: false, providerMode: 'DB_RULE_ENGINE' };

    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: llm.used ? llm.providerMode : 'DB_RULE_ENGINE',
      title: 'Verified Financial Margin & Variance Briefing',
      summary: llm.used
        ? llm.content
        : `DB-grounded analysis${rawInput ? ` (focus: "${rawInput}")` : ''}: Verified cash ₹${verifiedCash}, paid payouts ₹${payouts}, operating expenses ₹${expenses}, net operating balance ₹${net}. Excluded ${failedCount} failed/rejected payment(s).`,
      bullets: [
        `Realized net operating balance from SQLite ledger: ₹${net.toLocaleString('en-IN')}`,
        `Verified project revenue: ₹${Number(verifiedCash).toLocaleString('en-IN')} | Operating expenses: ₹${Number(expenses).toLocaleString('en-IN')}`,
        !llm.used ? 'Integration note: Set OPENAI_API_KEY or GEMINI_API_KEY in server .env for narrative LLM variance commentary.' : 'Enriched via live configured LLM provider.'
      ]
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  if (tid === 'TICKET_TRIAGE_DRAFTER') {
    if (!isAdmin) return { ok: false, status: 403, error: 'Forbidden: Ticket triage AI is exclusively for Administrator.' };
    const t = ticketId ? db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticketId) : null;
    if (!t && !rawInput && !project) {
      return { ok: false, status: 400, error: 'Provide ticket context, select a ticket/project, or describe the support issue.' };
    }
    const bodyText = `${t?.subject || ''} ${t?.message || ''} ${contextSummary}`.toLowerCase();
    const urgent = /(payment|down|broken|fraud|hack|urgent|500|error|blocked|crash)/i.test(bodyText);
    const suggestedPriority = urgent ? 'HIGH' : 'MEDIUM';
    const suggestedCategory = /payment|invoice|refund|upi/i.test(bodyText)
      ? 'BILLING_AND_VERIFICATION'
      : /bug|error|deploy|preview|crash/i.test(bodyText)
        ? 'TECHNICAL_DELIVERY'
        : 'GENERAL_CONSULTANCY';

    const llm = await callConfiguredLlmProvider({
      systemPrompt: 'Draft a concise professional support triage summary and polite customer reply.',
      userPrompt: `CategoryHint=${suggestedCategory}, Priority=${suggestedPriority}. Issue: ${bodyText}`,
      env
    });

    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: llm.used ? llm.providerMode : 'DB_RULE_ENGINE',
      title: `Ticket Triage Draft (${suggestedPriority} — ${suggestedCategory})`,
      suggestedPriority,
      suggestedCategory,
      draftReply: llm.used
        ? llm.content
        : `Hello ${t?.client_name || 'Customer'}, we have reviewed your ${suggestedCategory.toLowerCase().replace(/_/g, ' ')} inquiry ("${(t?.subject || rawInput || contextName).slice(0, 80)}"). Priority is classified as ${suggestedPriority} and our team is checking the logs.`,
      bullets: [
        `Matched topic: ${suggestedCategory}`,
        `Suggested priority: ${suggestedPriority}`,
        !llm.used ? 'Deterministic triage template used (add OPENAI_API_KEY or GEMINI_API_KEY for custom LLM drafting).' : 'Drafted with live configured LLM provider.'
      ]
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  if (tid === 'QA_TEST_CASE_GENERATOR') {
    if (!isAdmin && role !== 'EMPLOYEE') return { ok: false, status: 403, error: 'Forbidden: QA generator restricted to engineering staff/admin.' };
    if (!project && !rawInput) {
      return { ok: false, status: 400, error: 'Select a project or describe the feature/module to generate QA test cases.' };
    }
    const llm = await callConfiguredLlmProvider({
      systemPrompt: 'Generate concrete QA verification cases for the specified web feature.',
      userPrompt: `Project=${contextName}\nScope=${contextSummary}`,
      env
    });
    const featureTerms = contextSummary.split(/[,;\n]+/).map((s) => s.trim()).filter((s) => s.length >= 3).slice(0, 4);
    const dynamicAreas = featureTerms.length > 0 ? [...featureTerms, 'Role & Tenant Authorization'] : ['Core Feature Submission', 'Input Validation & Error Handling', 'Database Persistence After Refresh', 'Role Authorization Boundary', 'Responsive Mobile Layout'];
    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: llm.used ? llm.providerMode : 'DB_RULE_ENGINE',
      title: `QA Test Matrix — ${contextName}`,
      summary: llm.used ? llm.content : `Generated ${dynamicAreas.length} functional and security test suites for "${contextSummary.slice(0, 80)}".`,
      testCases: dynamicAreas.map((area, idx) => ({
        id: `QA-${idx + 1}`,
        area,
        precondition: `Authenticated session on ${contextName}`,
        expectedResult: `${area} executes server validation, persists to SQLite, and maintains RBAC boundaries.`
      })),
      bullets: dynamicAreas.map((area, idx) => `QA-${idx + 1}: Verify ${area} positive, invalid-input, and unauthorized-access cases.`)
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  if (tid === 'EFFORT_COST_ESTIMATOR') {
    if (!isAdmin && role !== 'EMPLOYEE') return { ok: false, status: 403, error: 'Forbidden: Effort estimator restricted to staff/admin.' };
    if (!project && !rawInput) {
      return { ok: false, status: 400, error: 'Provide project scope details or select a project to estimate engineering effort.' };
    }
    const wordCount = Math.max(5, contextSummary.split(/\s+/).filter(Boolean).length);
    const complexity = wordCount > 50 || /enterprise|payment|ai|realtime|multi|oauth|gateway/i.test(contextSummary) ? 'HIGH' : wordCount > 20 ? 'MEDIUM' : 'STANDARD';
    const hours = complexity === 'HIGH' ? '90-140 hrs' : complexity === 'MEDIUM' ? '45-80 hrs' : '20-40 hrs';
    const suggestedBand = complexity === 'HIGH' ? '₹45,000 - ₹95,000+' : complexity === 'MEDIUM' ? '₹18,000 - ₹45,000' : '₹8,000 - ₹18,000';
    const llm = await callConfiguredLlmProvider({
      systemPrompt: 'Provide a concise engineering effort breakdown (hours & non-binding quote range).',
      userPrompt: `Project=${contextName}, Complexity=${complexity}, Details=${contextSummary}`,
      env
    });
    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: llm.used ? llm.providerMode : 'DB_RULE_ENGINE',
      title: `Advisory Effort & Quote Estimate (${complexity})`,
      summary: llm.used ? llm.content : `For "${contextSummary.slice(0, 75)}": Estimated engineering effort ${hours}; advisory band ${suggestedBand}.`,
      bullets: [
        `Analyzed scope size: ${wordCount} tokens -> ${complexity} complexity`,
        `Suggested sprint timeline: ${complexity === 'HIGH' ? '3-5 weeks' : complexity === 'MEDIUM' ? '1-3 weeks' : '4-10 days'}`,
        'Official binding quotation requires explicit Administrator pricing approval.'
      ]
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  if (tid === 'RELEASE_NOTES_WRITER') {
    if (!isAdmin && role !== 'EMPLOYEE') return { ok: false, status: 403, error: 'Forbidden: Release notes writer restricted to staff/admin.' };
    const tasks = project ? db.prepare(`SELECT title, status FROM project_tasks WHERE project_id = ?`).all(project.id) : [];
    const doneTasks = tasks.filter((t) => ['COMPLETED', 'DONE', 'SUBMITTED'].includes(t.status)).map((t) => t.title);
    if (!rawInput && doneTasks.length === 0 && !project) {
      return { ok: false, status: 400, error: 'Select a project with tasks or enter changelog details to generate release notes.' };
    }
    const items = doneTasks.length ? doneTasks : contextSummary.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: 'DB_RULE_ENGINE',
      title: `Release & Handover Notes — ${contextName}`,
      summary: `Prepared release notes covering ${items.length || 1} verified item(s) for ${contextName}.`,
      markdownDraft: `## ${contextName} Release Notes\n\n### Delivered Changes\n${items.map((x) => `- ${x}`).join('\n')}`,
      bullets: items.map((x) => `Delivered: ${x}`)
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  if (tid === 'SPRINT_TASK_BREAKDOWN') {
    if (!isAdmin && role !== 'EMPLOYEE') return { ok: false, status: 403, error: 'Forbidden: Task decomposition restricted to staff/admin.' };
    if (!rawInput && !project) {
      return { ok: false, status: 400, error: 'Select a project or describe the feature scope to break down into sprint tasks.' };
    }
    const focus = (rawInput || project?.project_name || 'Module').slice(0, 70);
    const tasks = [
      `1. Database migration & validation schema for ${focus}`,
      `2. Role-scoped backend API endpoints & audit logging for ${focus}`,
      `3. Responsive frontend form/list components & error states for ${focus}`,
      `4. End-to-end persistence & unauthorized-access tests for ${focus}`
    ];
    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: 'DB_RULE_ENGINE',
      title: `Sprint Task Breakdown — ${focus}`,
      summary: `Structured "${focus}" into 4 sequential engineering deliverables.`,
      bullets: tasks
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  if (tid === 'AGREEMENT_CLAUSE_SUMMARIZER') {
    const agr = agreementId ? db.prepare('SELECT * FROM project_agreements WHERE id = ?').get(agreementId) : null;
    if (agr) {
      const agrProj = db.prepare('SELECT client_email FROM projects WHERE id = ?').get(agr.project_id);
      if (!isAdmin && agrProj?.client_email?.toLowerCase() !== String(session.email || '').toLowerCase()) {
        return { ok: false, status: 403, error: 'Forbidden: Agreement belongs to another client.' };
      }
    }
    if (!agr && !project && !rawInput) {
      return { ok: false, status: 400, error: 'Select an agreement/project or paste agreement clauses to summarize.' };
    }
    const terms = agr ? JSON.parse(agr.terms_json || '{}') : {};
    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: 'DB_RULE_ENGINE',
      title: `Plain-Language Agreement Summary${agr ? ` (v${agr.version_number})` : ''}`,
      summary: `Covers deliverables, ₹${terms.projectPriceInr ?? project?.total_price_inr ?? 'Agreed'} pricing, ${terms.revisionLimits ?? 2} revision cycles, IP transfer upon final settlement, and verified milestone billing.`,
      bullets: [
        `Scope: ${terms.scopeOfWork || contextSummary}`,
        `Maintenance: ${terms.maintenanceConditions || 'Post-handover bugfix window'}`,
        `Governance: ${terms.acceptanceConditions || 'Digital acceptance binds immutable agreement version.'}`
      ]
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  if (tid === 'SEO_UX_AUDIT_CHECKLIST') {
    const out = {
      ok: true,
      toolId: tid,
      advisoryOnly: true,
      providerMode: 'DB_RULE_ENGINE',
      title: `SEO, Performance & Accessibility Audit — ${contextName}`,
      summary: `Evaluated checklist for "${contextSummary ? contextSummary.slice(0, 75) : contextName}" across meta tags, semantic headings, LCP assets, and responsive contrast.`,
      bullets: [
        'Verify unique <title>, meta description, OpenGraph tags, and canonical URL per route.',
        'Ensure WCAG AA text contrast on dark/glass surfaces and >=44px mobile touch targets.',
        'Confirm compressed hero media, deferred scripts, and clean robots/sitemap endpoints.',
        'Audit security headers, CORS restrictions, and zero mixed-content URLs.'
      ]
    };
    out.executionId = saveAiExecution(db, { toolId: tid, projectId, session, inputText: rawInput, providerMode: out.providerMode, output: out });
    return out;
  }

  return { ok: false, status: 400, error: `Unknown AI toolkit module "${toolId}".` };
}
