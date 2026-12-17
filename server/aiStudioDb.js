import crypto from 'node:crypto';
import { getAuthorizedAdminEmail, getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { createNotification, getEmployeeByEmail, sanitizeAttachments } from './lifecycleDb.js';

const SECRET_LEAK_REGEX = /\b(sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|re_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{30,})\b/;

function containsSecretPattern(text) {
  return SECRET_LEAK_REGEX.test(String(text || ''));
}

export function initAiStudioTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_tools_directory (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      official_website TEXT NOT NULL DEFAULT '',
      capabilities TEXT NOT NULL DEFAULT '',
      supported_inputs TEXT NOT NULL DEFAULT '',
      supported_outputs TEXT NOT NULL DEFAULT '',
      pricing_info TEXT NOT NULL DEFAULT '',
      pricing_tier TEXT NOT NULL DEFAULT 'Freemium',
      api_available INTEGER NOT NULL DEFAULT 0,
      integration_docs TEXT NOT NULL DEFAULT '',
      limitations TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'Needs Testing',
      last_checked_date TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_service_requests (
      id TEXT PRIMARY KEY,
      client_user_id TEXT,
      client_email TEXT NOT NULL,
      client_name TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      request_type TEXT NOT NULL DEFAULT 'AI_SERVICE',
      selected_categories_json TEXT NOT NULL DEFAULT '[]',
      sub_services_json TEXT NOT NULL DEFAULT '[]',
      project_type TEXT NOT NULL DEFAULT 'Business',
      prompt_package_tier TEXT NOT NULL DEFAULT '',
      video_specs_json TEXT NOT NULL DEFAULT '{}',
      voice_consent_confirmed INTEGER NOT NULL DEFAULT 0,
      problem_or_goal TEXT NOT NULL,
      expected_result TEXT NOT NULL DEFAULT '',
      current_ai_tool TEXT NOT NULL DEFAULT '',
      has_existing_account INTEGER NOT NULL DEFAULT 0,
      has_reference_assets INTEGER NOT NULL DEFAULT 0,
      preferred_delivery_date TEXT NOT NULL DEFAULT '',
      expected_budget TEXT NOT NULL DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      troubleshooting_details_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
      feasibility_notes TEXT NOT NULL DEFAULT '',
      selected_tools_json TEXT NOT NULL DEFAULT '[]',
      recommended_tools_json TEXT NOT NULL DEFAULT '[]',
      estimated_hours REAL NOT NULL DEFAULT 0,
      service_charge_inr INTEGER NOT NULL DEFAULT 0,
      external_tool_cost_inr INTEGER NOT NULL DEFAULT 0,
      total_price_inr INTEGER NOT NULL DEFAULT 0,
      payment_terms TEXT NOT NULL DEFAULT 'FULL_ADVANCE',
      advance_percent REAL NOT NULL DEFAULT 100,
      advance_amount_inr INTEGER NOT NULL DEFAULT 0,
      collected_amount_inr INTEGER NOT NULL DEFAULT 0,
      external_cost_approved INTEGER NOT NULL DEFAULT 0,
      quotation_json TEXT NOT NULL DEFAULT '{}',
      assigned_employee_id TEXT,
      admin_instructions TEXT NOT NULL DEFAULT '',
      employee_status TEXT NOT NULL DEFAULT 'Unassigned',
      progress_percent INTEGER NOT NULL DEFAULT 5,
      employee_share_percent REAL NOT NULL DEFAULT 30,
      employee_share_inr INTEGER NOT NULL DEFAULT 0,
      company_share_inr INTEGER NOT NULL DEFAULT 0,
      employee_payout_status TEXT NOT NULL DEFAULT 'PENDING_COMPLETION',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_troubleshooting_tickets (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL UNIQUE,
      client_email TEXT NOT NULL,
      tool_name TEXT NOT NULL,
      tool_website TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      reproduction_steps TEXT NOT NULL DEFAULT '',
      possible_cause TEXT NOT NULL DEFAULT '',
      troubleshooting_actions TEXT NOT NULL DEFAULT '',
      solution_notes TEXT NOT NULL DEFAULT '',
      solution_attachments_json TEXT NOT NULL DEFAULT '[]',
      final_result TEXT NOT NULL DEFAULT '',
      confirmed_resolved INTEGER NOT NULL DEFAULT 0,
      ticket_status TEXT NOT NULL DEFAULT 'New Request',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_creative_workspace (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL UNIQUE,
      brief TEXT NOT NULL DEFAULT '',
      selected_tools_json TEXT NOT NULL DEFAULT '[]',
      prompt_drafts TEXT NOT NULL DEFAULT '',
      generation_attempts_json TEXT NOT NULL DEFAULT '[]',
      editing_notes TEXT NOT NULL DEFAULT '',
      versions_json TEXT NOT NULL DEFAULT '[]',
      revision_history_json TEXT NOT NULL DEFAULT '[]',
      final_deliverables_json TEXT NOT NULL DEFAULT '[]',
      limitation_disclosures TEXT NOT NULL DEFAULT '',
      client_feedback_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_prompt_library (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      prompt_text TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      version_number INTEGER NOT NULL DEFAULT 1,
      linked_request_id TEXT,
      approved_for_client_view INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_service_payments (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL,
      client_email TEXT NOT NULL,
      payment_stage TEXT NOT NULL DEFAULT 'ADVANCE',
      gateway TEXT NOT NULL DEFAULT 'upi_qr',
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      gateway_signature TEXT,
      utr_number TEXT NOT NULL DEFAULT '',
      idempotency_key TEXT UNIQUE,
      amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'CREATED',
      receipt_number TEXT,
      failure_reason TEXT NOT NULL DEFAULT '',
      refund_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      verified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ai_service_messages (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL,
      channel_type TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      body TEXT NOT NULL,
      attachments_json TEXT NOT NULL DEFAULT '[]',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ai_req_client ON ai_service_requests (client_email);
    CREATE INDEX IF NOT EXISTS idx_ai_req_emp ON ai_service_requests (assigned_employee_id);
    CREATE INDEX IF NOT EXISTS idx_ai_msg_req ON ai_service_messages (request_id, channel_type);
  `);

  const toolCount = db.prepare('SELECT COUNT(*) as cnt FROM ai_tools_directory').get().cnt;
  if (toolCount === 0) {
    const now = new Date().toISOString();
    const today = now.split('T')[0];
    const seedTools = [
      ['AIT-GEMINI', 'Google Gemini API', 'AI Chatbots', 'https://ai.google.dev', 'Multimodal reasoning, text, code, structured JSON', 'Text, Image, Audio, Video, PDF', 'Text, JSON, Code', 'Free tier + Pay-as-you-go', 'Freemium', 1, 'https://ai.google.dev/gemini-api/docs', 'Requires valid GEMINI_API_KEY; quota limits apply', 'Needs Testing'],
      ['AIT-OPENAI', 'OpenAI API (GPT / Whisper / Image)', 'AI Chatbots', 'https://platform.openai.com', 'Reasoning, RAG, Speech-to-Text, Image API', 'Text, Audio, Images', 'Text, Audio, PNG', 'Pay-per-token / image', 'Paid', 1, 'https://platform.openai.com/docs', 'Requires billed OpenAI API key; subject to usage policies', 'Needs Testing'],
      ['AIT-RUNWAY', 'AI Video Generation Studio', 'AI Video Generation', 'https://runwayml.com', 'Text-to-Video, Image-to-Video, Motion synthesis', 'Text, Images, Video', 'MP4 Video', 'Credit-based subscription', 'Paid', 0, '', 'Generation duration & resolution vary by tier; manual review needed', 'Needs Testing'],
      ['AIT-CAPCUT', 'AI Video Editing & Captions Suite', 'AI Video Editing', 'https://www.capcut.com', 'Auto captions, background removal, resizing, audio cleanup', 'MP4, MOV, Audio', 'MP4, SRT Captions', 'Free + Pro plan', 'Freemium', 0, '', 'Pro effects require paid plan', 'Needs Testing'],
      ['AIT-MJ', 'Midjourney / Flux Image Pipeline', 'AI Image Generation', 'https://www.midjourney.com', 'Commercial marketing visuals, portraits, product staging', 'Text prompts, Reference images', 'PNG, JPG', 'Monthly subscription / GPU credits', 'Paid', 0, '', 'Complex text rendering or exact logo lettering requires manual post-editing', 'Needs Testing'],
      ['AIT-ELEVEN', 'Licensed AI Voice & Audio Engine', 'AI Voice', 'https://elevenlabs.io', 'Multilingual voiceovers, TTS, dubbing with licensed voices', 'Text, Licensed voice samples', 'MP3, WAV', 'Character credit tiers', 'Freemium', 1, 'https://elevenlabs.io/docs', 'Voice likeness requires explicit written consent and commercial rights', 'Needs Testing'],
      ['AIT-N8N', 'n8n / Custom Python AI Automation', 'AI Automation', 'https://n8n.io', 'RAG workflows, WhatsApp/Email agents, webhook triggers', 'Webhooks, APIs, DB rows', 'Automated Actions, JSON', 'Self-hosted free or cloud paid', 'Freemium', 1, 'https://docs.n8n.io', 'Requires server hosting & external API credentials', 'Verified']
    ];
    const stmt = db.prepare(`
      INSERT INTO ai_tools_directory (
        id, name, category, official_website, capabilities, supported_inputs, supported_outputs,
        pricing_info, pricing_tier, api_available, integration_docs, limitations, verification_status, last_checked_date, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of seedTools) {
      stmt.run(...t, today, now);
    }
  }
}

export function getOptionalAiIntegrationStatus(env = process.env) {
  return {
    openaiConfigured: Boolean(String(env.OPENAI_API_KEY || '').trim()),
    geminiConfigured: Boolean(String(env.GEMINI_API_KEY || '').trim()),
    elevenLabsConfigured: Boolean(String(env.ELEVENLABS_API_KEY || '').trim()),
    manualAdminProcessingAvailable: true
  };
}

function serializeTool(r) {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    officialWebsite: r.official_website,
    capabilities: r.capabilities,
    supportedInputs: r.supported_inputs,
    supportedOutputs: r.supported_outputs,
    pricingInfo: r.pricing_info,
    pricingTier: r.pricing_tier,
    apiAvailable: Boolean(r.api_available),
    integrationDocs: r.integration_docs,
    limitations: r.limitations,
    verificationStatus: r.verification_status,
    lastCheckedDate: r.last_checked_date,
    updatedAt: r.updated_at
  };
}

function serializeAiRequest(r, db, viewerRole = 'ADMIN') {
  const ticket = db.prepare('SELECT * FROM ai_troubleshooting_tickets WHERE request_id = ?').get(r.id);
  const workspace = db.prepare('SELECT * FROM ai_creative_workspace WHERE request_id = ?').get(r.id);
  const payments = db.prepare('SELECT * FROM ai_service_payments WHERE request_id = ? ORDER BY created_at DESC').all(r.id);
  const assignedEmployee = r.assigned_employee_id
    ? (() => {
        const er = db.prepare('SELECT id, name, email, skills_json, availability_status, performance_rating FROM employees WHERE id = ?').get(r.assigned_employee_id);
        return er ? { id: er.id, name: er.name, skills: JSON.parse(er.skills_json || '[]'), availabilityStatus: er.availability_status, performanceRating: er.performance_rating } : null;
      })()
    : null;

  const approvedPrompts = db
    .prepare(
      `SELECT id, title, category, prompt_text, tags_json, version_number, updated_at
       FROM ai_prompt_library
       WHERE linked_request_id = ? AND approved_for_client_view = 1
       ORDER BY updated_at DESC`
    )
    .all(r.id)
    .map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      promptText: p.prompt_text,
      tags: JSON.parse(p.tags_json || '[]'),
      versionNumber: p.version_number,
      updatedAt: p.updated_at
    }));

  const base = {
    id: r.id,
    clientUserId: r.client_user_id,
    clientEmail: r.client_email,
    clientName: r.client_name,
    companyName: r.company_name,
    phone: r.phone,
    country: r.country,
    city: r.city,
    requestType: r.request_type,
    selectedCategories: JSON.parse(r.selected_categories_json || '[]'),
    subServices: JSON.parse(r.sub_services_json || '[]'),
    projectType: r.project_type,
    promptPackageTier: r.prompt_package_tier,
    videoSpecs: JSON.parse(r.video_specs_json || '{}'),
    voiceConsentConfirmed: Boolean(r.voice_consent_confirmed),
    problemOrGoal: r.problem_or_goal,
    expectedResult: r.expected_result,
    currentAiTool: r.current_ai_tool,
    hasExistingAccount: Boolean(r.has_existing_account),
    hasReferenceAssets: Boolean(r.has_reference_assets),
    preferredDeliveryDate: r.preferred_delivery_date,
    expectedBudget: r.expected_budget,
    attachments: JSON.parse(r.attachments_json || '[]'),
    troubleshootingDetails: JSON.parse(r.troubleshooting_details_json || '{}'),
    status: r.status,
    feasibilityNotes: r.feasibility_notes,
    selectedTools: JSON.parse(r.selected_tools_json || '[]'),
    recommendedTools: JSON.parse(r.recommended_tools_json || '[]'),
    estimatedHours: Number(r.estimated_hours || 0),
    serviceChargeInr: Number(r.service_charge_inr || 0),
    externalToolCostInr: Number(r.external_tool_cost_inr || 0),
    totalPriceInr: Number(r.total_price_inr || 0),
    paymentTerms: r.payment_terms,
    advancePercent: Number(r.advance_percent || 100),
    advanceAmountInr: Number(r.advance_amount_inr || 0),
    collectedAmountInr: Number(r.collected_amount_inr || 0),
    externalCostApproved: Boolean(r.external_cost_approved),
    quotation: JSON.parse(r.quotation_json || '{}'),
    assignedEmployeeId: r.assigned_employee_id,
    assignedEmployee,
    adminInstructions: r.admin_instructions,
    employeeStatus: r.employee_status,
    progressPercent: Number(r.progress_percent || 5),
    employeeSharePercent: Number(r.employee_share_percent || 30),
    employeeShareInr: Number(r.employee_share_inr || 0),
    companyShareInr: Number(r.company_share_inr || 0),
    employeePayoutStatus: r.employee_payout_status,
    troubleshootingTicket: ticket
      ? {
          id: ticket.id,
          toolName: ticket.tool_name,
          toolWebsite: ticket.tool_website,
          errorMessage: ticket.error_message,
          reproductionSteps: ticket.reproduction_steps,
          possibleCause: ticket.possible_cause,
          troubleshootingActions: ticket.troubleshooting_actions,
          solutionNotes: ticket.solution_notes,
          solutionAttachments: JSON.parse(ticket.solution_attachments_json || '[]'),
          finalResult: ticket.final_result,
          confirmedResolved: Boolean(ticket.confirmed_resolved),
          ticketStatus: ticket.ticket_status,
          updatedAt: ticket.updated_at
        }
      : null,
    workspace: workspace
      ? {
          id: workspace.id,
          brief: workspace.brief,
          selectedTools: JSON.parse(workspace.selected_tools_json || '[]'),
          promptDrafts: viewerRole === 'CLIENT' ? '' : workspace.prompt_drafts,
          generationAttempts: viewerRole === 'CLIENT' ? [] : JSON.parse(workspace.generation_attempts_json || '[]'),
          editingNotes: workspace.editing_notes,
          versions: JSON.parse(workspace.versions_json || '[]'),
          revisionHistory: JSON.parse(workspace.revision_history_json || '[]'),
          finalDeliverables: JSON.parse(workspace.final_deliverables_json || '[]'),
          limitationDisclosures: workspace.limitation_disclosures,
          clientFeedback: JSON.parse(workspace.client_feedback_json || '{}'),
          updatedAt: workspace.updated_at
        }
      : null,
    approvedPrompts,
    payments: payments.map((p) => ({
      id: p.id,
      paymentStage: p.payment_stage,
      gateway: p.gateway,
      gatewayOrderId: p.gateway_order_id,
      utrNumber: p.utr_number,
      amountInr: Number(p.amount_inr),
      status: p.status,
      receiptNumber: p.receipt_number,
      refundNote: p.refund_note,
      createdAt: p.created_at,
      verifiedAt: p.verified_at
    })),
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };

  if (viewerRole === 'EMPLOYEE') {
    const {
      clientEmail: _ce,
      clientUserId: _cu,
      clientName: _cn,
      phone: _ph,
      totalPriceInr: _tp,
      serviceChargeInr: _sc,
      externalToolCostInr: _ec,
      advanceAmountInr: _aa,
      collectedAmountInr: _ca,
      companyShareInr: _cs,
      quotation: _q,
      payments: _p,
      ...empSafe
    } = base;
    return { ...empSafe, viewerRole: 'EMPLOYEE' };
  }

  if (viewerRole === 'CLIENT') {
    const {
      employeeSharePercent: _esp,
      employeeShareInr: _esi,
      companyShareInr: _csi,
      employeePayoutStatus: _eps,
      adminInstructions: _ai,
      ...clientSafe
    } = base;
    // Also hide internal-only prompt drafts from client; approved prompts come separately
    return { ...clientSafe, viewerRole: 'CLIENT' };
  }

  return base;
}

// ============================================================================
// 1. SUBMIT AI SERVICE OR AI TROUBLESHOOTING REQUEST
// ============================================================================
export function submitAiServiceRequest(session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const clientName = String(payload.clientName || session?.name || '').trim();
  const clientEmail = String(session?.email || payload.clientEmail || '').trim().toLowerCase();
  const categories = Array.isArray(payload.selectedCategories)
    ? payload.selectedCategories.map((c) => String(c).trim()).filter(Boolean)
    : [];
  const problemOrGoal = String(payload.problemOrGoal || '').trim();

  if (!clientName || !clientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clientEmail)) {
    return { ok: false, status: 400, error: 'Valid name and email address are required.' };
  }
  if (categories.length === 0) {
    return { ok: false, status: 400, error: 'Please select at least one AI service category.' };
  }
  if (!problemOrGoal) {
    return { ok: false, status: 400, error: 'Please describe what you want to create or solve.' };
  }

  const combinedText = [
    problemOrGoal,
    payload.expectedResult,
    payload.troubleshootingDetails?.errorMessage,
    payload.troubleshootingDetails?.integrationDetails
  ].join(' ');
  if (containsSecretPattern(combinedText)) {
    return {
      ok: false,
      status: 400,
      error: 'Security check: Never submit API keys, passwords, OTPs, or private tokens inside forms. Please remove any secret keys before submitting.'
    };
  }

  const needsVoiceConsent = categories.some((c) => c.toLowerCase().includes('voice'));
  if (needsVoiceConsent && payload.requestsVoiceLikeness && !payload.voiceConsentConfirmed) {
    return { ok: false, status: 400, error: 'Explicit authorization & voice consent confirmation is required for voice cloning or likeness generation.' };
  }

  const attRes = sanitizeAttachments(payload.attachments || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

  const requestType =
    String(payload.requestType || '').toUpperCase() === 'TROUBLESHOOTING' ||
    categories.includes('AI Tool Troubleshooting')
      ? 'TROUBLESHOOTING'
      : 'AI_SERVICE';

  const id = `AIS-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const now = new Date().toISOString();

  // Compute tool recommendations cleanly from stored AI Tool Directory (never auto-claiming Verified)
  const allTools = db.prepare('SELECT * FROM ai_tools_directory').all();
  const catText = categories.join(' ').toLowerCase();
  const recTools = allTools
    .filter((t) => catText.includes(t.category.toLowerCase().replace('ai ', '')) || (payload.currentAiTool && t.name.toLowerCase().includes(String(payload.currentAiTool).toLowerCase())))
    .map((t) => ({ id: t.id, name: t.name, verificationStatus: t.verification_status, note: 'Recommendation only — admin verification required' }));

  const trb = payload.troubleshootingDetails || {};
  const sanitizedTrb = {
    toolName: String(trb.toolName || payload.currentAiTool || '').trim(),
    toolWebsite: String(trb.toolWebsite || '').trim(),
    errorMessage: String(trb.errorMessage || '').trim(),
    expectedResult: String(trb.expectedResult || payload.expectedResult || '').trim(),
    currentResult: String(trb.currentResult || '').trim(),
    deviceOs: String(trb.deviceOs || '').trim(),
    integrationDetails: String(trb.integrationDetails || '').trim(),
    urgency: String(trb.urgency || 'Standard').trim()
  };

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO ai_service_requests (
        id, client_user_id, client_email, client_name, company_name, phone, country, city,
        request_type, selected_categories_json, sub_services_json, project_type, prompt_package_tier,
        video_specs_json, voice_consent_confirmed, problem_or_goal, expected_result, current_ai_tool,
        has_existing_account, has_reference_assets, preferred_delivery_date, expected_budget,
        attachments_json, troubleshooting_details_json, status, recommended_tools_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_REVIEW', ?, ?, ?)
    `).run(
      id,
      session?.user_id || null,
      clientEmail,
      clientName,
      String(payload.companyName || '').trim(),
      String(payload.phone || '').trim(),
      String(payload.country || '').trim(),
      String(payload.city || '').trim(),
      requestType,
      JSON.stringify(categories),
      JSON.stringify(Array.isArray(payload.subServices) ? payload.subServices : []),
      String(payload.projectType || 'Business'),
      String(payload.promptPackageTier || ''),
      JSON.stringify(payload.videoSpecs || {}),
      payload.voiceConsentConfirmed ? 1 : 0,
      problemOrGoal,
      String(payload.expectedResult || '').trim(),
      String(payload.currentAiTool || '').trim(),
      payload.hasExistingAccount ? 1 : 0,
      payload.hasReferenceAssets ? 1 : 0,
      String(payload.preferredDeliveryDate || '').trim(),
      String(payload.expectedBudget || '').trim(),
      JSON.stringify(attRes.files),
      JSON.stringify(sanitizedTrb),
      JSON.stringify(recTools),
      now,
      now
    );

    if (requestType === 'TROUBLESHOOTING') {
      db.prepare(`
        INSERT INTO ai_troubleshooting_tickets (
          id, request_id, client_email, tool_name, tool_website, error_message, ticket_status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'New Request', ?)
      `).run(
        `TRB-${crypto.randomInt(1000, 9999)}`,
        id,
        clientEmail,
        sanitizedTrb.toolName || 'External AI Tool',
        sanitizedTrb.toolWebsite,
        sanitizedTrb.errorMessage || problemOrGoal,
        now
      );
    }

    db.prepare(`
      INSERT INTO ai_creative_workspace (id, request_id, brief, selected_tools_json, updated_at)
      VALUES (?, ?, ?, '[]', ?)
    `).run(`WS-${id}`, id, problemOrGoal, now);

    logAudit(db, clientEmail, 'AI_SERVICE_REQUESTED', `Submitted AI request ${id} (${categories.join(', ')})`);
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
      eventType: 'NEW_AI_REQUEST',
      title: `New AI Service Request: ${categories[0]} (${id})`,
      message: `${clientName} (${clientEmail}) requested ${categories.join(', ')}. Review feasibility & send quotation in AI Studio Admin.`,
      entityType: 'ai_request',
      entityId: id,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  createNotification(db, {
    recipientEmail: clientEmail,
    recipientRole: 'CLIENT',
    eventType: 'AI_REQUEST_SUBMITTED',
    title: `AI Request Received (${id})`,
    message: `Your AI service request for ${categories.join(', ')} is PENDING REVIEW.`,
    entityType: 'ai_request',
    entityId: id,
    recipientName: clientName,
    env,
    mailTransport
  });

  return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(id), db, 'CLIENT') };
}

export function getAiRequestsForSession(session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  if (isAuthorizedAdminSession(session, env)) {
    return db.prepare('SELECT * FROM ai_service_requests ORDER BY created_at DESC').all().map((r) => serializeAiRequest(r, db, 'ADMIN'));
  }
  const role = String(session?.role || '').toUpperCase();
  if (role === 'EMPLOYEE') {
    const emp = getEmployeeByEmail(session.email, dbPath);
    if (!emp) return [];
    return db.prepare('SELECT * FROM ai_service_requests WHERE assigned_employee_id = ? ORDER BY created_at DESC').all(emp.id).map((r) => serializeAiRequest(r, db, 'EMPLOYEE'));
  }
  return db.prepare('SELECT * FROM ai_service_requests WHERE LOWER(client_email) = LOWER(?) ORDER BY created_at DESC').all(String(session.email || '')).map((r) => serializeAiRequest(r, db, 'CLIENT'));
}

// ============================================================================
// 2. ADMIN REVIEW, QUOTATION (CUSTOM PAYMENT TERMS) & CLIENT ACCEPTANCE
// ============================================================================
export function adminReviewAiRequest(requestId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!existing) return { ok: false, status: 404, error: 'AI service request not found.' };

  const action = String(payload.action || '').toUpperCase();
  const now = new Date().toISOString();

  if (action === 'REJECT') {
    db.prepare(`UPDATE ai_service_requests SET status = 'REJECTED', feasibility_notes = ?, updated_at = ? WHERE id = ?`).run(
      String(payload.feasibilityNotes || 'Request declined after feasibility assessment.'),
      now,
      requestId
    );
    createNotification(db, {
      recipientEmail: existing.client_email,
      recipientRole: 'CLIENT',
      eventType: 'AI_REQUEST_REJECTED',
      title: `AI Request Update (${requestId})`,
      message: String(payload.feasibilityNotes || 'Your AI request could not be accepted.'),
      entityType: 'ai_request',
      entityId: requestId,
      recipientName: existing.client_name,
      env,
      mailTransport
    });
    return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'ADMIN') };
  }

  if (action === 'REQUEST_INFO') {
    db.prepare(`UPDATE ai_service_requests SET status = 'MORE_INFO_REQUESTED', feasibility_notes = ?, updated_at = ? WHERE id = ?`).run(
      String(payload.feasibilityNotes || 'Additional reference details requested.'),
      now,
      requestId
    );
    createNotification(db, {
      recipientEmail: existing.client_email,
      recipientRole: 'CLIENT',
      eventType: 'AI_INFO_REQUESTED',
      title: `Info Requested for AI Service (${requestId})`,
      message: String(payload.feasibilityNotes || 'Please reply with clarifications in My AI Services.'),
      entityType: 'ai_request',
      entityId: requestId,
      recipientName: existing.client_name,
      env,
      mailTransport
    });
    return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'ADMIN') };
  }

  if (action === 'QUOTE' || action === 'ACCEPT') {
    const serviceCharge = Math.round(Number(payload.serviceChargeInr || 0));
    const externalToolCost = Math.round(Number(payload.externalToolCostInr || 0));
    if (!Number.isFinite(serviceCharge) || serviceCharge <= 0 || !Number.isFinite(externalToolCost) || externalToolCost < 0) {
      return { ok: false, status: 400, error: 'Positive service charge and non-negative external tool cost are required.' };
    }

    const totalPrice = serviceCharge + externalToolCost;
    const allowedTerms = new Set(['FULL_ADVANCE', 'PARTIAL_ADVANCE', 'MILESTONE', 'CUSTOM_QUOTATION']);
    const terms = allowedTerms.has(String(payload.paymentTerms || '').toUpperCase())
      ? String(payload.paymentTerms).toUpperCase()
      : 'FULL_ADVANCE';
    const advPct = terms === 'FULL_ADVANCE' ? 100 : Math.max(10, Math.min(100, Number(payload.advancePercent ?? 50)));
    const advAmount = Math.round((totalPrice * advPct) / 100);

    const empSharePct = Number(existing.employee_share_percent || 30);
    // Employee share applies strictly on service charge unless agreed otherwise (or net revenue)
    const empShare = Math.round((serviceCharge * empSharePct) / 100);
    const compShare = totalPrice - empShare;

    const selectedTools = Array.isArray(payload.selectedTools)
      ? payload.selectedTools
      : typeof payload.selectedTools === 'string'
        ? payload.selectedTools.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

    const quotation = {
      serviceChargeInr: serviceCharge,
      externalToolCostInr: externalToolCost,
      totalPriceInr: totalPrice,
      paymentTerms: terms,
      advancePercent: advPct,
      advanceAmountInr: advAmount,
      remainingAmountInr: totalPrice - advAmount,
      limitationsNotice: String(payload.limitationsNotice || 'Outputs depend on selected AI tools and agreed source assets.').trim(),
      quotedBy: adminEmail,
      quotedAt: now
    };

    db.prepare(`
      UPDATE ai_service_requests
      SET status = 'QUOTED',
          feasibility_notes = ?,
          selected_tools_json = ?,
          estimated_hours = ?,
          service_charge_inr = ?,
          external_tool_cost_inr = ?,
          total_price_inr = ?,
          payment_terms = ?,
          advance_percent = ?,
          advance_amount_inr = ?,
          employee_share_inr = ?,
          company_share_inr = ?,
          quotation_json = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      String(payload.feasibilityNotes || '').trim(),
      JSON.stringify(selectedTools),
      Number(payload.estimatedHours || 0),
      serviceCharge,
      externalToolCost,
      totalPrice,
      terms,
      advPct,
      advAmount,
      empShare,
      compShare,
      JSON.stringify(quotation),
      now,
      requestId
    );

    db.prepare(`UPDATE ai_creative_workspace SET selected_tools_json = ?, limitation_disclosures = ?, updated_at = ? WHERE request_id = ?`).run(
      JSON.stringify(selectedTools),
      quotation.limitationsNotice,
      now,
      requestId
    );

    logAudit(db, adminEmail, 'AI_REQUEST_QUOTED', `Quoted ${requestId} total ₹${totalPrice} (${terms}, ${advPct}% due)`);
    createNotification(db, {
      recipientEmail: existing.client_email,
      recipientRole: 'CLIENT',
      eventType: 'AI_QUOTATION_RECEIVED',
      title: `AI Service Quotation Ready (${requestId})`,
      message: `Total: ₹${totalPrice.toLocaleString('en-IN')} (Service ₹${serviceCharge.toLocaleString('en-IN')} + External Tool Cost ₹${externalToolCost.toLocaleString('en-IN')}). Terms: ${terms} (${advPct}%). Review & accept in My AI Services.`,
      entityType: 'ai_request',
      entityId: requestId,
      recipientName: existing.client_name,
      env,
      mailTransport
    });

    return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'ADMIN') };
  }

  return { ok: false, status: 400, error: 'Invalid AI request review action.' };
}

export function clientRespondAiQuotation(requestId, session, { decision, approveExternalCosts = true }, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'AI request not found.' };
  if (reqRow.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Not your AI request.' };
  }

  const dec = String(decision || '').toUpperCase();
  const now = new Date().toISOString();
  if (dec === 'DECLINE') {
    db.prepare(`UPDATE ai_service_requests SET status = 'DECLINED', updated_at = ? WHERE id = ?`).run(now, requestId);
    return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'CLIENT') };
  }

  if (Number(reqRow.external_tool_cost_inr) > 0 && !approveExternalCosts) {
    return { ok: false, status: 400, error: 'Explicit approval of third-party AI tool usage costs is required before proceeding.' };
  }

  db.prepare(`UPDATE ai_service_requests SET status = 'ACCEPTED', external_cost_approved = 1, updated_at = ? WHERE id = ?`).run(now, requestId);
  logAudit(db, session.email, 'AI_QUOTATION_ACCEPTED', `Client accepted quotation on ${requestId}`);
  return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'CLIENT') };
}

// ============================================================================
// 3. AI PAYMENTS (CUSTOM PAYMENT TERMS + SERVER VERIFICATION)
// ============================================================================
export function createAiPaymentOrder(requestId, session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'AI service request not found.' };
  if (reqRow.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only owner can initiate payment.' };
  }
  if (reqRow.status !== 'ACCEPTED' && Number(reqRow.collected_amount_inr) >= Number(reqRow.total_price_inr)) {
    if (Number(reqRow.collected_amount_inr) >= Number(reqRow.total_price_inr)) {
      return { ok: false, status: 409, error: 'AI request has already been paid in full.' };
    }
  }
  if (['PENDING_REVIEW', 'REJECTED', 'QUOTED', 'DECLINED', 'MORE_INFO_REQUESTED'].includes(reqRow.status)) {
    return { ok: false, status: 403, error: 'Quotation must be accepted (and external costs approved) before making payment.' };
  }

  const stage = String(payload.paymentStage || 'ADVANCE').toUpperCase();
  const remaining = Math.max(0, Number(reqRow.total_price_inr) - Number(reqRow.collected_amount_inr));
  const payable = stage === 'BALANCE' || Number(reqRow.collected_amount_inr) > 0
    ? remaining
    : Number(reqRow.advance_amount_inr);

  if (payable <= 0) return { ok: false, status: 409, error: 'No payable amount due.' };

  const idempotencyKey = String(payload.idempotencyKey || `${requestId}:${stage}:${crypto.randomBytes(6).toString('hex')}`);
  const dup = db.prepare('SELECT * FROM ai_service_payments WHERE idempotency_key = ?').get(idempotencyKey);
  if (dup) return { ok: true, payment: dup, duplicateBlocked: true };

  const payId = `AIPAY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const gwOrderId = `ai_order_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO ai_service_payments (id, request_id, client_email, payment_stage, gateway, gateway_order_id, idempotency_key, amount_inr, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'CREATED', ?)
  `).run(payId, requestId, reqRow.client_email, stage, String(payload.gateway || 'upi_qr'), gwOrderId, idempotencyKey, payable, now);

  return { ok: true, payment: db.prepare('SELECT * FROM ai_service_payments WHERE id = ?').get(payId) };
}

export function submitAiPaymentUtr(session, { paymentId, utrNumber }, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const pay = db.prepare('SELECT * FROM ai_service_payments WHERE id = ?').get(String(paymentId || ''));
  if (!pay) return { ok: false, status: 404, error: 'AI payment order not found.' };
  if (pay.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Not your payment.' };
  }
  const utr = String(utrNumber || '').trim();
  if (utr.length < 8) return { ok: false, status: 400, error: 'Valid UTR/Transaction Ref (min 8 chars) required.' };

  db.prepare(`UPDATE ai_service_payments SET utr_number = ?, status = 'PENDING_VERIFICATION' WHERE id = ?`).run(utr, pay.id);
  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'AI_PAYMENT_SUBMITTED',
      title: `Verify AI Service Payment (${pay.request_id})`,
      message: `${pay.client_email} submitted UTR ${utr} for ₹${Number(pay.amount_inr).toLocaleString('en-IN')}.`,
      entityType: 'ai_request',
      entityId: pay.request_id,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }
  return { ok: true, payment: db.prepare('SELECT * FROM ai_service_payments WHERE id = ?').get(pay.id) };
}

export function verifyAiRazorpayOrAdminPayment({ paymentId = '', razorpay_order_id = '', razorpay_payment_id = '', razorpay_signature = '', action = 'APPROVE', actorEmail = '', env = process.env, dbPath = null, mailTransport = null }) {
  const db = getDb(dbPath);
  const pay = paymentId
    ? db.prepare('SELECT * FROM ai_service_payments WHERE id = ?').get(paymentId)
    : db.prepare('SELECT * FROM ai_service_payments WHERE gateway_order_id = ?').get(razorpay_order_id);
  if (!pay) return { ok: false, status: 404, error: 'Payment not found.' };

  const now = new Date().toISOString();
  if (razorpay_signature) {
    const secret = String(env.RAZORPAY_KEY_SECRET || '').trim();
    if (!secret) return { ok: false, status: 503, error: 'Razorpay secret not configured.' };
    const expected = crypto.createHmac('sha256', secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(String(razorpay_signature), 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, status: 400, error: 'Payment signature mismatch.' };
    }
  }

  const act = String(action || 'APPROVE').toUpperCase();
  if (act === 'REJECT') {
    db.prepare(`UPDATE ai_service_payments SET status = 'FAILED', failure_reason = 'Rejected by admin' WHERE id = ?`).run(pay.id);
    return { ok: true, payment: db.prepare('SELECT * FROM ai_service_payments WHERE id = ?').get(pay.id) };
  }

  if (pay.status === 'VERIFIED') return { ok: true, payment: pay, alreadyVerified: true };
  const rcpt = `AIRCPT-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`UPDATE ai_service_payments SET status = 'VERIFIED', gateway_payment_id = COALESCE(NULLIF(?, ''), gateway_payment_id), receipt_number = ?, verified_at = ? WHERE id = ? AND status != 'VERIFIED'`).run(
      razorpay_payment_id,
      rcpt,
      now,
      pay.id
    );
    const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(pay.request_id);
    const nextCollected = Number(reqRow.collected_amount_inr) + Number(pay.amount_inr);
    const nextStatus = reqRow.status === 'ACCEPTED' || reqRow.status === 'QUOTED' ? 'ACTIVE' : reqRow.status;
    db.prepare(`UPDATE ai_service_requests SET collected_amount_inr = ?, status = ?, progress_percent = MAX(progress_percent, 25), updated_at = ? WHERE id = ?`).run(
      nextCollected,
      nextStatus,
      now,
      reqRow.id
    );
    logAudit(db, actorEmail || pay.client_email, 'AI_PAYMENT_VERIFIED', `Verified AI payment ${pay.id} (₹${pay.amount_inr}) for ${reqRow.id}`);
    db.exec('COMMIT');

    createNotification(db, {
      recipientEmail: reqRow.client_email,
      recipientRole: 'CLIENT',
      eventType: 'AI_PAYMENT_VERIFIED',
      title: `AI Payment Verified (${rcpt})`,
      message: `₹${Number(pay.amount_inr).toLocaleString('en-IN')} confirmed for ${reqRow.id}. Production is now active.`,
      entityType: 'ai_request',
      entityId: reqRow.id,
      recipientName: reqRow.client_name,
      env,
      mailTransport
    });
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }

  return {
    ok: true,
    payment: db.prepare('SELECT * FROM ai_service_payments WHERE id = ?').get(pay.id),
    request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(pay.request_id), db, 'ADMIN')
  };
}

// ============================================================================
// 4. TOOL DIRECTORY, TROUBLESHOOTING WORKSPACE, CREATIVE VERSIONS & PROMPT LIBRARY
// ============================================================================
export function getAiToolsDirectory(dbPath = null) {
  const db = getDb(dbPath);
  return db.prepare('SELECT * FROM ai_tools_directory ORDER BY category ASC, name ASC').all().map(serializeTool);
}

export function adminUpsertAiTool(payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const name = String(payload.name || '').trim();
  const category = String(payload.category || '').trim();
  if (!name || !category) return { ok: false, status: 400, error: 'Tool name and category are required.' };

  const id = String(payload.id || `AIT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`);
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO ai_tools_directory (
      id, name, category, official_website, capabilities, supported_inputs, supported_outputs,
      pricing_info, pricing_tier, api_available, integration_docs, limitations, verification_status, last_checked_date, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      category = excluded.category,
      official_website = excluded.official_website,
      capabilities = excluded.capabilities,
      supported_inputs = excluded.supported_inputs,
      supported_outputs = excluded.supported_outputs,
      pricing_info = excluded.pricing_info,
      pricing_tier = excluded.pricing_tier,
      api_available = excluded.api_available,
      integration_docs = excluded.integration_docs,
      limitations = excluded.limitations,
      verification_status = excluded.verification_status,
      last_checked_date = excluded.last_checked_date,
      updated_at = excluded.updated_at
  `).run(
    id, name, category,
    String(payload.officialWebsite || '').trim(),
    String(payload.capabilities || '').trim(),
    String(payload.supportedInputs || '').trim(),
    String(payload.supportedOutputs || '').trim(),
    String(payload.pricingInfo || '').trim(),
    String(payload.pricingTier || 'Freemium'),
    payload.apiAvailable ? 1 : 0,
    String(payload.integrationDocs || '').trim(),
    String(payload.limitations || '').trim(),
    String(payload.verificationStatus || 'Needs Testing'),
    String(payload.lastCheckedDate || now.split('T')[0]),
    now
  );

  logAudit(db, adminEmail, 'AI_TOOL_SAVED', `Saved AI tool ${name} (${id}) status=${payload.verificationStatus || 'Needs Testing'}`);
  return { ok: true, tool: serializeTool(db.prepare('SELECT * FROM ai_tools_directory WHERE id = ?').get(id)) };
}

export function adminUpdateTroubleshootingTicket(requestId, payload, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const ticket = db.prepare('SELECT * FROM ai_troubleshooting_tickets WHERE request_id = ?').get(requestId);
  if (!ticket) return { ok: false, status: 404, error: 'Troubleshooting ticket not found for this request.' };

  const attRes = sanitizeAttachments(payload.solutionAttachments || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };

  const now = new Date().toISOString();
  const ticketStatus = String(payload.ticketStatus || ticket.ticket_status);
  const confirmedResolved = Boolean(payload.confirmedResolved);

  // Never falsely mark Closed/Resolved as confirmed without testing confirmation
  if ((ticketStatus === 'Resolved' || ticketStatus === 'Closed') && !payload.solutionNotes?.trim() && !ticket.solution_notes) {
    return { ok: false, status: 400, error: 'Provide verified solution notes & testing result before marking Resolved/Closed.' };
  }

  db.prepare(`
    UPDATE ai_troubleshooting_tickets
    SET reproduction_steps = ?, possible_cause = ?, troubleshooting_actions = ?, solution_notes = ?,
        solution_attachments_json = ?, final_result = ?, confirmed_resolved = ?, ticket_status = ?, updated_at = ?
    WHERE request_id = ?
  `).run(
    String(payload.reproductionSteps ?? ticket.reproduction_steps),
    String(payload.possibleCause ?? ticket.possible_cause),
    String(payload.troubleshootingActions ?? ticket.troubleshooting_actions),
    String(payload.solutionNotes ?? ticket.solution_notes),
    attRes.files.length > 0 ? JSON.stringify(attRes.files) : ticket.solution_attachments_json,
    String(payload.finalResult ?? ticket.final_result),
    confirmedResolved ? 1 : 0,
    ticketStatus,
    now,
    requestId
  );

  if (confirmedResolved && (ticketStatus === 'Resolved' || ticketStatus === 'Closed')) {
    db.prepare(`UPDATE ai_service_requests SET status = 'DELIVERED_PENDING_CLIENT', progress_percent = 95, updated_at = ? WHERE id = ?`).run(now, requestId);
  }

  createNotification(db, {
    recipientEmail: ticket.client_email,
    recipientRole: 'CLIENT',
    eventType: 'AI_TROUBLESHOOT_UPDATE',
    title: `Troubleshooting Update (${requestId}): ${ticketStatus}`,
    message: String(payload.solutionNotes || `Ticket status updated to ${ticketStatus}.`),
    entityType: 'ai_request',
    entityId: requestId,
    recipientName: 'Client',
    env,
    mailTransport
  });

  logAudit(db, adminEmail, 'AI_TROUBLESHOOT_UPDATED', `${requestId} -> ${ticketStatus}`);
  return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'ADMIN') };
}

export function updateAiWorkspaceAndVersions(requestId, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'AI request not found.' };

  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session.email, dbPath);
  const isAssignedEmp = Boolean(emp && reqRow.assigned_employee_id === emp.id);
  if (!isAdmin && !isAssignedEmp) {
    return { ok: false, status: 403, error: 'Forbidden: Only administrator or assigned employee can update workspace.' };
  }

  const ws = db.prepare('SELECT * FROM ai_creative_workspace WHERE request_id = ?').get(requestId);
  const versions = JSON.parse(ws?.versions_json || '[]');
  const now = new Date().toISOString();

  if (payload.newVersion) {
    const attRes = sanitizeAttachments(payload.newVersion.files || []);
    if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };
    versions.push({
      id: `VER-${Date.now().toString(36).toUpperCase()}`,
      label: String(payload.newVersion.label || `Version ${versions.length + 1}`),
      notes: String(payload.newVersion.notes || '').trim(),
      resolution: String(payload.newVersion.resolution || '').trim(),
      duration: String(payload.newVersion.duration || '').trim(),
      outputFormat: String(payload.newVersion.outputFormat || '').trim(),
      isFinalApproved: Boolean(isAdmin && payload.newVersion.isFinalApproved),
      files: attRes.files,
      createdBy: session.email,
      createdAt: now
    });
  }

  db.prepare(`
    UPDATE ai_creative_workspace
    SET prompt_drafts = ?, editing_notes = ?, versions_json = ?, limitation_disclosures = ?, updated_at = ?
    WHERE request_id = ?
  `).run(
    String(payload.promptDrafts ?? ws?.prompt_drafts ?? ''),
    String(payload.editingNotes ?? ws?.editing_notes ?? ''),
    JSON.stringify(versions),
    String(payload.limitationDisclosures ?? ws?.limitation_disclosures ?? ''),
    now,
    requestId
  );

  let nextStatus = reqRow.status;
  const nextProgress = payload.progressPercent !== undefined ? Math.max(0, Math.min(100, Number(payload.progressPercent))) : Number(reqRow.progress_percent);
  if (!isAdmin) {
    nextStatus = payload.submitForReview ? 'WAITING_ADMIN_REVIEW' : 'ACTIVE';
    db.prepare(`UPDATE ai_service_requests SET status = ?, employee_status = ?, progress_percent = ?, updated_at = ? WHERE id = ?`).run(
      nextStatus,
      payload.submitForReview ? 'Waiting for Admin Review' : 'In Development',
      nextProgress,
      now,
      requestId
    );
  } else if (payload.deliverToClient) {
    db.prepare(`UPDATE ai_service_requests SET status = 'DELIVERED_PENDING_CLIENT', employee_status = 'Delivered to Client', progress_percent = 95, updated_at = ? WHERE id = ?`).run(
      now,
      requestId
    );
    createNotification(db, {
      recipientEmail: reqRow.client_email,
      recipientRole: 'CLIENT',
      eventType: 'AI_WORK_DELIVERED',
      title: `AI Deliverables Ready (${requestId})`,
      message: `Preview versions & approved outputs for ${requestId} are ready for review and download in My AI Services.`,
      entityType: 'ai_request',
      entityId: requestId,
      recipientName: reqRow.client_name,
      env,
      mailTransport
    });
  } else {
    db.prepare(`UPDATE ai_service_requests SET progress_percent = ?, updated_at = ? WHERE id = ?`).run(nextProgress, now, requestId);
  }

  return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, isAdmin ? 'ADMIN' : 'EMPLOYEE') };
}

export function clientApproveAiDelivery(requestId, session, { decision = 'APPROVE', rating = 5, feedback = '' }, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'AI request not found.' };
  if (reqRow.client_email.toLowerCase() !== String(session.email || '').toLowerCase() && !isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Forbidden: Only owning client can approve delivery.' };
  }

  const now = new Date().toISOString();
  const ws = db.prepare('SELECT * FROM ai_creative_workspace WHERE request_id = ?').get(requestId);

  if (String(decision).toUpperCase() === 'REVISION') {
    const revHist = JSON.parse(ws?.revision_history_json || '[]');
    revHist.unshift({ id: `AREV-${Date.now().toString(36).toUpperCase()}`, feedback, requestedAt: now });
    db.prepare(`UPDATE ai_creative_workspace SET revision_history_json = ?, updated_at = ? WHERE request_id = ?`).run(JSON.stringify(revHist), now, requestId);
    db.prepare(`UPDATE ai_service_requests SET status = 'REVISION_REQUIRED', updated_at = ? WHERE id = ?`).run(now, requestId);
  } else {
    db.prepare(`UPDATE ai_creative_workspace SET client_feedback_json = ?, updated_at = ? WHERE request_id = ?`).run(JSON.stringify({ rating, feedback, approvedAt: now }), now, requestId);
    db.prepare(`UPDATE ai_service_requests SET status = 'COMPLETED', progress_percent = 100, employee_payout_status = 'ELIGIBLE', updated_at = ? WHERE id = ?`).run(now, requestId);
  }

  const adminEmail = getAuthorizedAdminEmail(env);
  if (adminEmail) {
    createNotification(db, {
      recipientEmail: adminEmail,
      recipientRole: 'ADMIN',
      eventType: 'AI_CLIENT_DECISION',
      title: `AI Delivery ${decision} (${requestId})`,
      message: `${reqRow.client_name}: ${decision} — ${feedback || 'No comment'}`,
      entityType: 'ai_request',
      entityId: requestId,
      recipientName: 'Administrator',
      env,
      mailTransport
    });
  }

  return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'CLIENT') };
}

export function adminAssignAiRequest(requestId, { employeeId, adminInstructions = '' }, adminEmail, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'AI request not found.' };
  const emp = db.prepare(`SELECT * FROM employees WHERE id = ? AND status = 'Active'`).get(String(employeeId || ''));
  if (!emp) return { ok: false, status: 404, error: 'Active employee not found.' };

  const now = new Date().toISOString();
  db.prepare(`UPDATE ai_service_requests SET assigned_employee_id = ?, admin_instructions = ?, employee_status = 'Assigned', status = CASE WHEN status IN ('PENDING_REVIEW','ACCEPTED','QUOTED') THEN 'ACTIVE' ELSE status END, updated_at = ? WHERE id = ?`).run(
    emp.id, String(adminInstructions || '').trim(), now, requestId
  );

  createNotification(db, {
    recipientEmail: emp.email,
    recipientRole: 'EMPLOYEE',
    eventType: 'AI_PROJECT_ASSIGNED',
    title: `New AI Project Assigned (${requestId})`,
    message: `Assigned AI task (${JSON.parse(reqRow.selected_categories_json || '[]').join(', ')}). Check Employee Workspace.`,
    entityType: 'ai_request',
    entityId: requestId,
    recipientName: emp.name,
    env,
    mailTransport
  });
  logAudit(db, adminEmail, 'AI_REQUEST_ASSIGNED', `Assigned ${requestId} to ${emp.id}`);
  return { ok: true, request: serializeAiRequest(db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId), db, 'ADMIN') };
}

// ============================================================================
// 5. PROMPT LIBRARY (STRICTLY ADMIN INTERNAL UNLESS EXPLICITLY APPROVED)
// ============================================================================
export function adminGetPrompts(dbPath = null) {
  const db = getDb(dbPath);
  return db.prepare('SELECT * FROM ai_prompt_library ORDER BY updated_at DESC').all().map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    promptText: p.prompt_text,
    tags: JSON.parse(p.tags_json || '[]'),
    versionNumber: Number(p.version_number || 1),
    linkedRequestId: p.linked_request_id,
    approvedForClientView: Boolean(p.approved_for_client_view),
    createdAt: p.created_at,
    updatedAt: p.updated_at
  }));
}

export function adminSavePrompt(payload, adminEmail, dbPath = null) {
  const db = getDb(dbPath);
  const title = String(payload.title || '').trim();
  const category = String(payload.category || '').trim();
  const promptText = String(payload.promptText || '').trim();
  if (!title || !category || !promptText) return { ok: false, status: 400, error: 'Title, category, and prompt text are required.' };

  const id = String(payload.id || `PRM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`);
  const now = new Date().toISOString();
  const tags = Array.isArray(payload.tags) ? payload.tags : String(payload.tags || '').split(',').map((s) => s.trim()).filter(Boolean);

  db.prepare(`
    INSERT INTO ai_prompt_library (id, title, category, prompt_text, tags_json, version_number, linked_request_id, approved_for_client_view, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      category = excluded.category,
      prompt_text = excluded.prompt_text,
      tags_json = excluded.tags_json,
      version_number = excluded.version_number,
      linked_request_id = excluded.linked_request_id,
      approved_for_client_view = excluded.approved_for_client_view,
      updated_at = excluded.updated_at
  `).run(id, title, category, promptText, JSON.stringify(tags), Number(payload.versionNumber || 1), payload.linkedRequestId || null, payload.approvedForClientView ? 1 : 0, now, now);

  logAudit(db, adminEmail, 'AI_PROMPT_SAVED', `Saved prompt ${id} (${title})`);
  return { ok: true, prompt: adminGetPrompts(dbPath).find((x) => x.id === id) };
}

// ============================================================================
// 6. PRIVATE AI SERVICE CHAT (CLIENT_ADMIN vs ADMIN_EMPLOYEE)
// ============================================================================
export function sendAiPrivateMessage(requestId, channelType, session, payload, dbPath = null, env = process.env, mailTransport = null) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'AI request not found.' };

  const chan = String(channelType || '').toUpperCase();
  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session.email, dbPath);
  const isAssignedEmp = Boolean(emp && reqRow.assigned_employee_id === emp.id);
  const isClient = reqRow.client_email.toLowerCase() === String(session.email || '').toLowerCase();

  if (chan === 'CLIENT_ADMIN' && !isAdmin && !isClient) {
    return { ok: false, status: 403, error: 'Forbidden: Client-Admin AI conversation is private.' };
  }
  if (chan === 'ADMIN_EMPLOYEE' && !isAdmin && !isAssignedEmp) {
    return { ok: false, status: 403, error: 'Forbidden: Admin-Employee AI chat is restricted.' };
  }

  const attRes = sanitizeAttachments(payload.attachments || []);
  if (!attRes.ok) return { ok: false, status: 400, error: attRes.error };
  const body = String(payload.body || '').trim();
  if (!body && attRes.files.length === 0) return { ok: false, status: 400, error: 'Message or attachment required.' };
  if (containsSecretPattern(body)) return { ok: false, status: 400, error: 'Never send API keys, passwords, or secrets in chat.' };

  const id = `AIMSG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ai_service_messages (id, request_id, channel_type, sender_email, sender_role, sender_name, body, attachments_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, requestId, chan, session.email, session.role, session.name, body, JSON.stringify(attRes.files), now);

  if (chan === 'CLIENT_ADMIN' && isAdmin) {
    createNotification(db, { recipientEmail: reqRow.client_email, recipientRole: 'CLIENT', eventType: 'AI_MESSAGE', title: `AI Studio Message (${requestId})`, message: body.slice(0, 120), entityType: 'ai_request', entityId: requestId, env, mailTransport });
  }
  return { ok: true, message: db.prepare('SELECT * FROM ai_service_messages WHERE id = ?').get(id) };
}

export function getAiPrivateMessages(requestId, channelType, session, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const reqRow = db.prepare('SELECT * FROM ai_service_requests WHERE id = ?').get(requestId);
  if (!reqRow) return { ok: false, status: 404, error: 'AI request not found.' };

  const chan = String(channelType || '').toUpperCase();
  const isAdmin = isAuthorizedAdminSession(session, env);
  const emp = getEmployeeByEmail(session.email, dbPath);
  const isAssignedEmp = Boolean(emp && reqRow.assigned_employee_id === emp.id);
  const isClient = reqRow.client_email.toLowerCase() === String(session.email || '').toLowerCase();

  if (chan === 'CLIENT_ADMIN' && !isAdmin && !isClient) {
    return { ok: false, status: 403, error: 'Forbidden: Client-Admin AI conversation is private.' };
  }
  if (chan === 'ADMIN_EMPLOYEE' && !isAdmin && !isAssignedEmp) {
    return { ok: false, status: 403, error: 'Forbidden: Admin-Employee AI chat is restricted.' };
  }

  const rows = db.prepare(`SELECT * FROM ai_service_messages WHERE request_id = ? AND channel_type = ? ORDER BY created_at ASC`).all(requestId, chan);
  return {
    ok: true,
    messages: rows.map((m) => ({
      id: m.id,
      senderEmail: m.sender_email,
      senderRole: m.sender_role,
      senderName: m.sender_name,
      body: m.body,
      attachments: JSON.parse(m.attachments_json || '[]'),
      createdAt: m.created_at
    }))
  };
}

// ============================================================================
// 7. REAL DATABASE AI SERVICE ANALYTICS
// ============================================================================
export function getAiStudioAnalytics(dbPath = null) {
  const db = getDb(dbPath);
  const allReqs = db.prepare('SELECT * FROM ai_service_requests').all();
  const totalAiRequests = allReqs.length;
  const pendingRequests = allReqs.filter((r) => ['PENDING_REVIEW', 'UNDER_REVIEW', 'MORE_INFO_REQUESTED'].includes(r.status)).length;
  const acceptedRequests = allReqs.filter((r) => ['QUOTED', 'ACCEPTED', 'ACTIVE', 'WAITING_ADMIN_REVIEW', 'DELIVERED_PENDING_CLIENT', 'COMPLETED'].includes(r.status)).length;
  const completedAiProjects = allReqs.filter((r) => r.status === 'COMPLETED').length;

  const hasCat = (r, kw) => JSON.parse(r.selected_categories_json || '[]').some((c) => c.toLowerCase().includes(kw));
  const aiVideoProjects = allReqs.filter((r) => hasCat(r, 'video')).length;
  const aiImageProjects = allReqs.filter((r) => hasCat(r, 'image') || hasCat(r, 'photo')).length;
  const aiAutomationProjects = allReqs.filter((r) => hasCat(r, 'automation') || hasCat(r, 'chatbot')).length;
  const aiConsultationRequests = allReqs.filter((r) => hasCat(r, 'consultation') || hasCat(r, 'training')).length;

  const troubleshootingCount = db.prepare('SELECT COUNT(*) as c FROM ai_troubleshooting_tickets').get().c;
  const resolvedIssues = db.prepare(`SELECT COUNT(*) as c FROM ai_troubleshooting_tickets WHERE confirmed_resolved = 1 AND ticket_status IN ('Resolved','Closed')`).get().c;

  const totalCollectedRevenueInr = db.prepare(`SELECT COALESCE(SUM(amount_inr), 0) as s FROM ai_service_payments WHERE status = 'VERIFIED'`).get().s;
  const externalAiToolCostsInr = allReqs.reduce((sum, r) => sum + Number(r.external_tool_cost_inr || 0), 0);
  const employeePaymentsInr = allReqs.filter((r) => r.status === 'COMPLETED').reduce((sum, r) => sum + Number(r.employee_share_inr || 0), 0);

  return {
    metrics: {
      totalAiRequests,
      pendingRequests,
      acceptedRequests,
      completedAiProjects,
      aiTroubleshootingRequests: Number(troubleshootingCount),
      resolvedIssues: Number(resolvedIssues),
      aiVideoProjects,
      aiImageProjects,
      aiAutomationProjects,
      aiConsultationRequests,
      aiServiceRevenueInr: Number(totalCollectedRevenueInr),
      externalAiToolCostsInr,
      netAiServiceRevenueInr: Math.max(0, Number(totalCollectedRevenueInr) - externalAiToolCostsInr),
      employeePaymentsInr
    }
  };
}
