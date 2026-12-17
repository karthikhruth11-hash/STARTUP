import crypto from 'node:crypto';
import { getDb, isAuthorizedAdminSession } from './db.js';
import { getEmployeeByEmail } from './lifecycleDb.js';

const uid = (p) => `${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

// ============================================================================
// PART 12: KARVAN AI COMMAND CENTER (10 AGENTS, ORCHESTRATOR, WORKFLOWS, SAAS)
// ============================================================================
export function getAiCommandCenterData(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const role = isAdmin ? 'ADMIN' : String(session?.role || 'CLIENT').toUpperCase();

  const agents = db.prepare('SELECT * FROM ai_agent_configs ORDER BY id ASC').all().map((a) => ({
    ...a,
    allowedRoles: JSON.parse(a.allowed_roles_json || '[]'),
    authorizedSources: JSON.parse(a.authorized_sources_json || '[]')
  }));

  const recentRuns = isAdmin
    ? db.prepare('SELECT * FROM ai_agent_runs ORDER BY created_at DESC LIMIT 30').all()
    : db.prepare('SELECT * FROM ai_agent_runs WHERE LOWER(actor_email) = LOWER(?) ORDER BY created_at DESC LIMIT 20').all(String(session?.email || ''));

  const workflows = isAdmin || role === 'EMPLOYEE' ? db.prepare('SELECT * FROM workflow_automations ORDER BY created_at DESC LIMIT 30').all() : [];
  const totalAiSpendInr = Number(db.prepare('SELECT COALESCE(SUM(estimated_cost_inr), 0) as s FROM ai_agent_runs').get().s);

  return {
    ok: true,
    agents,
    permittedAgents: agents.filter((a) => a.allowedRoles.includes(role)),
    recentRuns: recentRuns.map((r) => ({ ...r, response: JSON.parse(r.response_json || '{}') })),
    workflows,
    totalAiSpendInr,
    integrations: {
      openaiConfigured: Boolean(String(env.OPENAI_API_KEY || '').trim()),
      geminiConfigured: Boolean(String(env.GEMINI_API_KEY || '').trim())
    }
  };
}

export async function executeSpecializedAiAgent(session, { agentId, promptText, projectId = '', orchestrationId = '' }, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const role = isAdmin ? 'ADMIN' : String(session?.role || 'USER').toUpperCase();
  const normalizedRole = role === 'USER' ? 'CLIENT' : role;

  const agent = db.prepare('SELECT * FROM ai_agent_configs WHERE id = ? AND is_active = 1').get(String(agentId || '').trim());
  if (!agent) return { ok: false, status: 404, error: 'AI agent not found.' };

  const allowedRoles = JSON.parse(agent.allowed_roles_json || '[]');
  if (!allowedRoles.includes(normalizedRole)) {
    return { ok: false, status: 403, error: `Forbidden: ${agent.name} is restricted to roles [${allowedRoles.join(', ')}].` };
  }

  const prompt = String(promptText || '').trim();
  if (prompt.length < 4 || /^(hi+|hii+|hello+|hey+|test+|ok)[!.,\s]*$/i.test(prompt)) {
    return { ok: false, status: 400, error: `Provide a valid operational instruction or question for ${agent.name} (minimum 4 chars, no greeting-only input).` };
  }

  const todayPrefix = new Date().toISOString().split('T')[0];
  const todayCalls = db.prepare(`SELECT COUNT(*) as c FROM ai_agent_runs WHERE agent_id = ? AND created_at LIKE ?`).get(agent.id, `${todayPrefix}%`).c;
  if (todayCalls >= Number(agent.daily_limit || 100)) {
    return { ok: false, status: 429, error: `Daily rate limit reached for ${agent.name} (${agent.daily_limit} runs/day).` };
  }

  // Strictly scoped authorized DB snapshot based on agent + caller role
  let contextFacts = `Agent=${agent.name}; Sources=${agent.authorized_sources_json}`;
  if (agent.id === 'AGT-PM') {
    const pCount = isAdmin
      ? db.prepare('SELECT COUNT(*) as c FROM projects').get().c
      : db.prepare('SELECT COUNT(*) as c FROM projects WHERE assigned_employee_id = ?').get(getEmployeeByEmail(session.email, dbPath)?.id || '').c;
    contextFacts += `; AuthorizedProjects=${pCount}`;
  } else if (agent.id === 'AGT-CS') {
    const ownCount = db.prepare('SELECT COUNT(*) as c FROM projects WHERE LOWER(client_email) = LOWER(?)').get(session.email).c;
    contextFacts += `; ClientOwnProjects=${ownCount}`;
  } else if (agent.id === 'AGT-FIN') {
    const rev = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM project_payments WHERE status='VERIFIED'`).get().s;
    const exp = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM company_expenses`).get().s;
    contextFacts += `; VerifiedRevenueINR=${rev}; ExpensesINR=${exp}`;
  } else if (agent.id === 'AGT-SLS') {
    const leads = db.prepare('SELECT COUNT(*) as c FROM crm_leads').get().c;
    contextFacts += `; TotalLeads=${leads}`;
  } else if (agent.id === 'AGT-SEC') {
    const inc = db.prepare(`SELECT COUNT(*) as c FROM system_incidents WHERE status='OPEN'`).get().c;
    contextFacts += `; OpenIncidents=${inc}`;
  }

  let providerMode = 'SCOPED_RULE_ENGINE';
  let summary = `[${agent.name}] Analyzed "${prompt.slice(0, 90)}" within strict scope (${contextFacts}). Human approval gate remains active.`;

  const openaiKey = String(env.OPENAI_API_KEY || '').trim();
  if (openaiKey) {
    try {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: String(env.OPENAI_MODEL || 'gpt-4o-mini'),
          temperature: 0.2,
          messages: [
            { role: 'system', content: `You are ${agent.name} (${agent.specialty}). Strict rule: never authorize payouts/refunds/prod deploys. Facts: ${contextFacts}` },
            { role: 'user', content: prompt }
          ]
        }),
        signal: AbortSignal.timeout(12000)
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j?.choices?.[0]?.message?.content) {
        providerMode = 'OPENAI_LIVE';
        summary = j.choices[0].message.content.trim();
      }
    } catch { /* fallback stays clean & truthful */ }
  }

  const runId = uid('ARUN');
  const estCost = providerMode === 'OPENAI_LIVE' ? 1.5 : 0;
  const responseObj = {
    agentId: agent.id,
    agentName: agent.name,
    specialty: agent.specialty,
    projectId: projectId || null,
    providerMode,
    humanApprovalRequired: Boolean(agent.human_approval_required),
    summary,
    scopedContextUsed: contextFacts
  };

  db.prepare(`
    INSERT INTO ai_agent_runs (id, agent_id, orchestration_id, actor_email, actor_role, prompt_text, provider_mode, response_json, estimated_cost_inr, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)
  `).run(runId, agent.id, orchestrationId, session.email, normalizedRole, prompt, providerMode, JSON.stringify(responseObj), estCost, new Date().toISOString());

  return { ok: true, runId, result: responseObj };
}

export async function runMultiAgentOrchestration(session, { agentIds = ['AGT-PM', 'AGT-SEC', 'AGT-DOC'], goalPrompt }, dbPath = null, env = process.env) {
  const cleanGoal = String(goalPrompt || '').trim();
  if (cleanGoal.length < 6) return { ok: false, status: 400, error: 'Provide a multi-agent orchestration goal (min 6 chars).' };
  const orchId = uid('ORCH');
  const steps = [];
  for (const aid of (agentIds || []).slice(0, 4)) {
    const res = await executeSpecializedAiAgent(session, { agentId: aid, promptText: `${cleanGoal} (Focus strictly as ${aid})`, orchestrationId: orchId }, dbPath, env);
    steps.push({ agentId: aid, ok: res.ok, error: res.error || null, result: res.result || null });
  }
  return { ok: true, orchestrationId: orchId, goalPrompt: cleanGoal, steps };
}

export function manageWorkflowAutomation(session, payload, dbPath = null, env = process.env) {
  const isAdmin = isAuthorizedAdminSession(session, env);
  if (!isAdmin && String(session?.role || '').toUpperCase() !== 'EMPLOYEE') {
    return { ok: false, status: 403, error: 'Forbidden: Workflow automations restricted to Admin/Staff.' };
  }
  const db = getDb(dbPath);
  const now = new Date().toISOString();

  if (payload.runWorkflowId) {
    const wf = db.prepare('SELECT * FROM workflow_automations WHERE id = ? AND is_enabled = 1').get(payload.runWorkflowId);
    if (!wf) return { ok: false, status: 404, error: 'Enabled workflow rule not found.' };
    db.prepare('UPDATE workflow_automations SET run_count = run_count + 1, last_run_at = ? WHERE id = ?').run(now, wf.id);
    return { ok: true, executedWorkflowId: wf.id, trigger: wf.trigger_event, action: wf.action_type, runCount: wf.run_count + 1 };
  }

  if (!payload.name || !payload.triggerEvent || !payload.actionType) {
    return { ok: false, status: 400, error: 'Workflow name, triggerEvent, and actionType required.' };
  }
  const id = uid('WF');
  db.prepare(`INSERT INTO workflow_automations (id, name, trigger_event, condition_expr, action_type, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(id, String(payload.name).trim(), String(payload.triggerEvent).trim(), String(payload.conditionExpr || 'ALWAYS'), String(payload.actionType).trim(), session.email, now);
  return { ok: true, workflow: db.prepare('SELECT * FROM workflow_automations WHERE id = ?').get(id) };
}

// ============================================================================
// DIGITAL MARKETPLACE, SAAS SUBSCRIPTIONS & NOTIFICATION PREFERENCES
// ============================================================================
export function getMarketplaceAndSaasData(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const products = db.prepare('SELECT * FROM marketplace_products WHERE is_active = 1 ORDER BY created_at DESC').all();
  const subscriptions = !session
    ? []
    : isAdmin
      ? db.prepare('SELECT s.*, p.title as product_title, p.price_inr FROM saas_subscriptions s JOIN marketplace_products p ON p.id = s.product_id ORDER BY s.created_at DESC').all()
      : db.prepare('SELECT s.*, p.title as product_title, p.price_inr FROM saas_subscriptions s JOIN marketplace_products p ON p.id = s.product_id WHERE LOWER(s.customer_email) = LOWER(?) ORDER BY s.created_at DESC').all(String(session.email || ''));
  return { ok: true, products, subscriptions };
}

export function manageMarketplaceOrSaas(session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const isAdmin = isAuthorizedAdminSession(session, env);
  const now = new Date().toISOString();

  if (payload.productPayload) {
    if (!isAdmin) return { ok: false, status: 403, error: 'Only Admin adds marketplace/SaaS products.' };
    const pp = payload.productPayload;
    const price = Math.round(Number(pp.priceInr || 0));
    if (!pp.title || price <= 0) return { ok: false, status: 400, error: 'Product title & positive price required.' };
    const id = uid('PRD');
    db.prepare(`INSERT INTO marketplace_products (id, title, category, product_type, price_inr, billing_cycle, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, String(pp.title).trim(), String(pp.category || 'SaaS'), String(pp.productType || 'DIGITAL_PRODUCT'), price, String(pp.billingCycle || 'ONE_TIME'), String(pp.description || ''), now);
    return { ok: true, product: db.prepare('SELECT * FROM marketplace_products WHERE id = ?').get(id) };
  }

  const prod = db.prepare('SELECT * FROM marketplace_products WHERE id = ? AND is_active = 1').get(String(payload.productId || ''));
  if (!prod) return { ok: false, status: 404, error: 'Product/SaaS plan not found.' };
  const id = uid('SUB');
  const renew = prod.billing_cycle === 'MONTHLY' ? new Date(Date.now() + 30 * 86_400_000).toISOString().split('T')[0] : '';
  db.prepare(`INSERT INTO saas_subscriptions (id, product_id, customer_email, status, renews_at, created_at) VALUES (?, ?, ?, 'PENDING_PAYMENT', ?, ?)`)
    .run(id, prod.id, String(session.email).toLowerCase(), renew, now);
  return { ok: true, subscription: db.prepare('SELECT * FROM saas_subscriptions WHERE id = ?').get(id) };
}

export function getOrUpdateNotificationPreferences(session, payload = null, dbPath = null) {
  const db = getDb(dbPath);
  const email = String(session?.email || '').toLowerCase();
  const now = new Date().toISOString();
  if (payload) {
    db.prepare(`
      INSERT INTO notification_preferences (user_email, in_app_enabled, email_enabled, project_alerts, payment_alerts, security_alerts, cicd_alerts, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_email) DO UPDATE SET
        in_app_enabled = excluded.in_app_enabled,
        email_enabled = excluded.email_enabled,
        project_alerts = excluded.project_alerts,
        payment_alerts = excluded.payment_alerts,
        security_alerts = excluded.security_alerts,
        cicd_alerts = excluded.cicd_alerts,
        updated_at = excluded.updated_at
    `).run(
      email,
      payload.inAppEnabled !== false ? 1 : 0,
      payload.emailEnabled !== false ? 1 : 0,
      payload.projectAlerts !== false ? 1 : 0,
      payload.paymentAlerts !== false ? 1 : 0,
      payload.securityAlerts !== false ? 1 : 0,
      payload.cicdAlerts !== false ? 1 : 0,
      now
    );
  }
  const prefs = db.prepare('SELECT * FROM notification_preferences WHERE user_email = ?').get(email) || {
    user_email: email, in_app_enabled: 1, email_enabled: 1, project_alerts: 1, payment_alerts: 1, security_alerts: 1, cicd_alerts: 1
  };
  return { ok: true, preferences: prefs };
}
