import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { decryptSensitiveText, maskSecretTail } from './cryptoUtils.js';

export function normalizeOllamaBaseUrl(rawUrl) {
  const cleaned = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) return 'http://localhost:11434';
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fallback below
  }
  return 'http://localhost:11434';
}

export function resolveOllamaConfig(db, env = process.env, dbPath = null) {
  let row = null;
  try {
    row = db.prepare(`
      SELECT ollama_enabled, ollama_base_url, ollama_model, ollama_api_key_enc
      FROM automation_settings
      WHERE id = 'GLOBAL'
    `).get();
  } catch {
    row = null;
  }

  const dbKey = row?.ollama_api_key_enc
    ? decryptSensitiveText(row.ollama_api_key_enc, env, dbPath)
    : '';
  const envKey = String(env.OLLAMA_API_KEY || '').trim();
  const apiKey = dbKey || envKey || '';

  const baseUrl = normalizeOllamaBaseUrl(
    row?.ollama_base_url || env.OLLAMA_BASE_URL || (apiKey && env.VERCEL ? 'https://ollama.com' : 'http://localhost:11434')
  );
  const model = String(row?.ollama_model || env.OLLAMA_MODEL || 'qwen2.5:3b').trim() || 'qwen2.5:3b';
  const enabled = row?.ollama_enabled !== undefined ? Boolean(row.ollama_enabled) : true;

  return {
    enabled,
    baseUrl,
    model,
    apiKey,
    hasApiKey: Boolean(apiKey),
    maskedApiKey: apiKey ? maskSecretTail(apiKey, 4) : '',
    keySource: dbKey ? 'admin_encrypted_db' : (envKey ? 'environment' : 'none')
  };
}

function buildHeaders(apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  return headers;
}

export async function testOllamaConnection(db, env = process.env, dbPath = null, timeoutMs = 5000) {
  const cfg = resolveOllamaConfig(db, env, dbPath);
  const t0 = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(`${cfg.baseUrl}/api/tags`, {
      method: 'GET',
      headers: buildHeaders(cfg.apiKey),
      signal: controller.signal
    });
    const latencyMs = Date.now() - t0;
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      return {
        ok: false,
        status: resp.status,
        baseUrl: cfg.baseUrl,
        model: cfg.model,
        hasApiKey: cfg.hasApiKey,
        maskedApiKey: cfg.maskedApiKey,
        latencyMs,
        installedModels: [],
        error: `Ollama HTTP ${resp.status}: ${txt.slice(0, 140) || resp.statusText}`
      };
    }
    const data = await resp.json().catch(() => ({}));
    const models = Array.isArray(data.models) ? data.models.map((m) => m.name).filter(Boolean) : [];
    return {
      ok: true,
      status: 200,
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      hasApiKey: cfg.hasApiKey,
      maskedApiKey: cfg.maskedApiKey,
      latencyMs,
      installedModels: models
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      hasApiKey: cfg.hasApiKey,
      maskedApiKey: cfg.maskedApiKey,
      latencyMs: Date.now() - t0,
      installedModels: [],
      error: err?.name === 'AbortError' ? `Timed out after ${timeoutMs}ms connecting to ${cfg.baseUrl}` : (err?.message || 'Connection failed')
    };
  } finally {
    clearTimeout(timer);
  }
}

function cleanHumanText(raw) {
  return String(raw || '')
    .replace(/\*\*/g, '')
    .replace(/__+/g, '')
    .replace(/AUTO_WHEN_OFFLINE|ALWAYS_AI_CO_PILOT|FOUNDER_ONLINE/g, '')
    .trim();
}

function safeParseModelJson(rawContent) {
  const txt = String(rawContent || '').trim();
  if (!txt) return null;
  try {
    return JSON.parse(txt);
  } catch {
    const start = txt.indexOf('{');
    const end = txt.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(txt.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function generateHumanOllamaReply({
  message,
  history = [],
  customerName = '',
  channel = 'concierge',
  language = 'en',
  ml,
  packages = [],
  services = [],
  openRoles = 0,
  config,
  timeoutMs = 35000
}) {
  if (!config?.enabled || !config?.baseUrl) {
    return { ok: false, reason: 'ollama_disabled' };
  }

  const pkgCompact = (packages || [])
    .slice(0, 4)
    .map((p) => `${p.name} ₹${Number(p.price_inr || 0).toLocaleString('en-IN')}`)
    .join(', ');

  const svcCompact = (services || [])
    .slice(0, 5)
    .map((s) => s.title)
    .join(', ');

  const isSupportChannel = channel === 'customer_support' || channel === 'support_ticket';
  const rolePersona = isSupportChannel
    ? `You are ${BUSINESS_CONFIG.brandName}'s warm, empathetic Senior Customer Support Engineer representing Sole Founder ${BUSINESS_CONFIG.founderName}. Listen carefully to the customer's issue, reassure them calmly, and give concrete actionable help immediately (such as asking for their 12-digit UTR / Order / Ticket ID or reminding them they can reach Karthik on WhatsApp +${BUSINESS_CONFIG.whatsappNumber}; never say "give me a moment to check"). Reply in 2-4 natural human sentences with zero ** markdown.`
    : `You are ${BUSINESS_CONFIG.brandName}'s warm, natural human AI Architect assisting Sole Founder ${BUSINESS_CONFIG.founderName}. Chat like a real friendly engineer texting one-on-one (2-4 crisp natural sentences, zero robotic lists, no ** markdown).`;

  const langHint = language === 'te' ? 'Respond in natural conversational Telugu (or clear English-Telugu mix if easier).'
    : language === 'hi' ? 'Respond in natural conversational Hindi.'
    : language === 'ta' ? 'Respond in natural conversational Tamil.' : '';

  const systemPrompt = [
    rolePersona,
    langHint,
    `Facts: Sole Founder Karthik C. (zero outsourcing), WhatsApp +${BUSINESS_CONFIG.whatsappNumber}, Email ${BUSINESS_CONFIG.contactEmail}, INR ₹ primary currency ("10k" = ₹10,000), ₹1 project chat / ₹100 consultancy entry, UPI milestone pay, 100% source code ownership, 3-14 day delivery, ${openRoles} open job roles (exam + live video interview).`,
    pkgCompact ? `Packages: ${pkgCompact}.` : '',
    svcCompact ? `Services: ${svcCompact}.` : '',
    ml ? `Hint: ${ml.predictedDomain} (${ml.recommendedPackage}).` : '',
    customerName && customerName !== 'Website Visitor' ? `Visitor: ${customerName}.` : '',
    `Reply ONLY as JSON: {"reply":"human response text","steps":[{"step":"Step 1","title":"Title","summary":"1 short line"}],"intent":"CASUAL_CONVERSATION|CUSTOMER_SUPPORT|PROJECT_SCOPING|PRICING_AND_PAYMENT|CAREERS_AND_RECRUITMENT|FULL_PLATFORM_AND_AI_FACILITIES"}. Set "steps":[] for casual chat or normal support replies; use 2-4 steps ONLY if troubleshooting steps or a roadmap/pricing breakdown genuinely help.`
  ].filter(Boolean).join('\n');

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-4)
        .filter((m) => m && typeof m.content === 'string' && m.content.trim())
        .map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: cleanHumanText(m.content).slice(0, 300)
        }))
    : [];

  const messages = [
    { role: 'system', content: systemPrompt },
    ...safeHistory,
    { role: 'user', content: String(message || '').slice(0, 800) }
  ];

  const t0 = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(`${config.baseUrl}/api/chat`, {
      method: 'POST',
      headers: buildHeaders(config.apiKey),
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        stream: false,
        keep_alive: '15m',
        format: 'json',
        options: {
          temperature: 0.72,
          top_p: 0.9,
          num_predict: 240
        },
        messages
      })
    });

    const latencyMs = Date.now() - t0;
    if (!resp.ok) {
      return { ok: false, status: resp.status, latencyMs, reason: `http_${resp.status}` };
    }

    const data = await resp.json().catch(() => null);
    const rawContent = data?.message?.content || data?.response || '';
    const parsed = safeParseModelJson(rawContent);

    if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
      const steps = Array.isArray(parsed.steps)
        ? parsed.steps
            .slice(0, 4)
            .filter((s) => s && (s.title || s.summary))
            .map((s, idx) => ({
              step: String(s.step || `Step ${idx + 1}`).slice(0, 24),
              title: cleanHumanText(s.title || `Step ${idx + 1}`).slice(0, 90),
              summary: cleanHumanText(s.summary || '').slice(0, 240)
            }))
        : [];

      return {
        ok: true,
        reply: cleanHumanText(parsed.reply),
        steps,
        detectedIntent: String(parsed.intent || 'CONVERSATIONAL_AI').slice(0, 60),
        model: data?.model || config.model,
        latencyMs
      };
    }

    const plainFallback = cleanHumanText(rawContent);
    if (plainFallback && !plainFallback.startsWith('{')) {
      return {
        ok: true,
        reply: plainFallback,
        steps: [],
        detectedIntent: 'CONVERSATIONAL_AI',
        model: data?.model || config.model,
        latencyMs
      };
    }

    return { ok: false, latencyMs, reason: 'unparseable_ollama_output' };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - t0,
      reason: err?.name === 'AbortError' ? 'ollama_timeout' : (err?.message || 'ollama_unreachable')
    };
  } finally {
    clearTimeout(timer);
  }
}
