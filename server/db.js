import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { PRICING_PLANS, ADDONS_DATA } from '../src/data/plansData.js';
import { SERVICES_DATA } from '../src/data/servicesData.js';
import { TEMPLATES_DATA } from '../src/data/templatesData.js';
import { BUSINESS_CONFIG } from '../src/config/businessConfig.js';
import { initLifecycleTables } from './lifecycleDb.js';
import { initAiStudioTables } from './aiStudioDb.js';
import { ensureProductionIndexes } from './dbHealth.js';
import { resolveOtpHmacSecret, signTokenPayload, verifySignedTokenPayload } from './cryptoUtils.js';

const DEFAULT_DB_DIR = path.resolve(process.cwd(), 'data');

let dbInstance = null;
let currentDbPath = null;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  if (!storedHash.includes(':')) {
    return password === storedHash;
  }
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function getDb(customPath = null) {
  const targetPath = customPath || process.env.KAVRON_DB_PATH || path.join(DEFAULT_DB_DIR, 'kavron.db');
  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA temp_store = MEMORY;');
  db.exec('PRAGMA cache_size = -16000;');

  initSchema(db);
  seedDatabaseIfNeeded(db);
  ensureProductionIndexes(db);

  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function resetDbConnectionForTests() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore
    }
  }
  dbInstance = null;
  currentDbPath = null;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pricing_packages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      badge TEXT NOT NULL DEFAULT 'Standard',
      tagline TEXT NOT NULL DEFAULT '',
      price_inr INTEGER NOT NULL,
      price_usd INTEGER NOT NULL,
      discount_percent REAL NOT NULL DEFAULT 0,
      timeline TEXT NOT NULL DEFAULT '5 - 7 business days',
      billing_type TEXT NOT NULL DEFAULT 'one-time',
      accent TEXT NOT NULL DEFAULT '#2563EB',
      popular INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      features_json TEXT NOT NULL DEFAULT '[]',
      not_included_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS addons (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price_inr INTEGER NOT NULL,
      price_usd INTEGER NOT NULL,
      recurring INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      short_description TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'Globe',
      badge TEXT NOT NULL DEFAULT 'Service',
      hero_highlight TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Website Creation',
      starting_price_inr INTEGER NOT NULL,
      starting_price_usd INTEGER NOT NULL,
      timeline TEXT NOT NULL DEFAULT '5 - 7 days',
      enabled INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL DEFAULT '{}',
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT NOT NULL DEFAULT '',
      price_inr INTEGER NOT NULL,
      price_usd INTEGER NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      data_json TEXT NOT NULL DEFAULT '{}',
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT 'Individual',
      role TEXT NOT NULL DEFAULT 'USER',
      worker_id TEXT,
      department TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      is_verified INTEGER NOT NULL DEFAULT 1,
      phone_verified INTEGER NOT NULL DEFAULT 1,
      extra_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      last_login_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      name TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revoked_sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL,
      revoked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_challenges (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'login',
      user_name TEXT NOT NULL DEFAULT 'Client',
      otp_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      last_sent_at INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      verification_token TEXT,
      verification_expires_at INTEGER,
      delivery_provider TEXT,
      delivery_status TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL,
      consumed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_otp_challenges_email_status ON otp_challenges (email, status);
    CREATE INDEX IF NOT EXISTS idx_otp_challenges_verif_token ON otp_challenges (verification_token);

    CREATE TABLE IF NOT EXISTS otp_rate_limits (
      rate_key TEXT PRIMARY KEY,
      window_start INTEGER NOT NULL,
      count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS app_secrets (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_email TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      project_name TEXT NOT NULL,
      package_id TEXT,
      service_slug TEXT,
      template_id TEXT,
      plan_name TEXT NOT NULL,
      addon_ids_json TEXT NOT NULL DEFAULT '[]',
      base_amount_inr INTEGER NOT NULL,
      addons_amount_inr INTEGER NOT NULL DEFAULT 0,
      discount_amount_inr INTEGER NOT NULL DEFAULT 0,
      total_amount_inr INTEGER NOT NULL,
      total_amount_usd INTEGER NOT NULL,
      advance_rate INTEGER NOT NULL DEFAULT 10,
      advance_amount_inr INTEGER NOT NULL,
      advance_amount_usd INTEGER NOT NULL,
      balance_remaining_inr INTEGER NOT NULL,
      balance_remaining_usd INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'upi_qr',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      payment_reference TEXT NOT NULL,
      utr_number TEXT NOT NULL DEFAULT '',
      payer_name TEXT NOT NULL DEFAULT '',
      payment_proof TEXT,
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      status TEXT NOT NULL,
      progress_percent INTEGER NOT NULL DEFAULT 10,
      verification_note TEXT NOT NULL DEFAULT '',
      requirements_json TEXT NOT NULL DEFAULT '{}',
      milestones_json TEXT NOT NULL DEFAULT '[]',
      order_date TEXT NOT NULL,
      estimated_completion TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      gateway TEXT NOT NULL,
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      utr_number TEXT,
      amount_inr INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL,
      verified_by_server INTEGER NOT NULL DEFAULT 0,
      raw_payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT 'Individual',
      project_type_json TEXT NOT NULL DEFAULT '[]',
      budget TEXT NOT NULL DEFAULT '',
      timeline TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New',
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      timestamp TEXT NOT NULL
    );
  `);

  // Safe incremental migration for existing SQLite databases without losing any user records
  const userColumns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userColumns.includes('updated_at')) {
    db.exec('ALTER TABLE users ADD COLUMN updated_at TEXT;');
  }
  db.exec(`
    UPDATE users
    SET updated_at = COALESCE(updated_at, last_login_at, created_at)
    WHERE updated_at IS NULL;
  `);

  initLifecycleTables(db);
  initAiStudioTables(db);
}

function seedDatabaseIfNeeded(db) {
  const now = new Date().toISOString();

  const pkgCount = db.prepare('SELECT COUNT(*) as cnt FROM pricing_packages').get().cnt;
  if (pkgCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO pricing_packages (
        id, name, badge, tagline, price_inr, price_usd, discount_percent,
        timeline, billing_type, accent, popular, enabled, features_json, not_included_json, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    PRICING_PLANS.forEach((p, idx) => {
      stmt.run(
        p.id,
        p.name,
        p.badge || 'Standard',
        p.tagline || '',
        Math.round(Number(p.priceInr)),
        Math.round(Number(p.price)),
        Number(p.discountPercent || 0),
        p.timeline || '5 - 7 business days',
        p.billingType || 'one-time',
        p.accent || '#2563EB',
        p.popular ? 1 : 0,
        p.enabled === false ? 0 : 1,
        JSON.stringify(p.features || []),
        JSON.stringify(p.notIncluded || []),
        idx,
        now
      );
    });
  }

  const addonCount = db.prepare('SELECT COUNT(*) as cnt FROM addons').get().cnt;
  if (addonCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO addons (id, name, price_inr, price_usd, recurring, enabled, description, sort_order, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    ADDONS_DATA.forEach((a, idx) => {
      stmt.run(
        a.id,
        a.name,
        Math.round(Number(a.priceInr)),
        Math.round(Number(a.price)),
        a.recurring ? 1 : 0,
        1,
        a.description || '',
        idx,
        now
      );
    });
  }

  // Insert any missing services without overwriting existing admin edits
  const serviceInsert = db.prepare(`
    INSERT OR IGNORE INTO services (
      slug, title, short_description, icon, badge, hero_highlight, category,
      starting_price_inr, starting_price_usd, timeline, enabled, data_json, sort_order, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  SERVICES_DATA.forEach((s, idx) => {
    serviceInsert.run(
      s.slug,
      s.title,
      s.shortDescription,
      s.icon || 'Globe',
      s.badge || 'Service',
      s.heroHighlight || '',
      s.category || 'Website Creation',
      Math.round(Number(s.startingPriceInr || 4999)),
      Math.round(Number(s.startingPriceUsd || 59)),
      s.timeline || '5 - 7 days',
      s.enabled === false ? 0 : 1,
      JSON.stringify(s),
      idx,
      now
    );
  });

  const tplCount = db.prepare('SELECT COUNT(*) as cnt FROM templates').get().cnt;
  if (tplCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO templates (id, name, category, subcategory, price_inr, price_usd, enabled, data_json, sort_order, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    TEMPLATES_DATA.forEach((t, idx) => {
      stmt.run(
        t.id,
        t.name,
        t.category,
        t.subcategory || '',
        Math.round(Number(t.priceInr || t.price * 85)),
        Math.round(Number(t.price)),
        1,
        JSON.stringify(t),
        idx,
        now
      );
    });
  }

  // Purge known legacy dummy/demo seed accounts and duplicate records safely.
  // Preserves all genuine registrations, founder accounts, orders, and leads.
  try {
    const seedEmails = [
      'contact@almostfriends.in',
      'suresh.support@kavron.com',
      'ananya.rao@gmail.com',
      'vikram@reddyfoods.in'
    ];
    const seedEmailPlaceholders = seedEmails.map(() => '?').join(', ');
    db.prepare(`DELETE FROM users WHERE id IN ('usr_client_101', 'usr_wrk_101', 'usr_wrk_102') OR LOWER(email) IN (${seedEmailPlaceholders}) OR worker_id IN ('KAV-WRK-101', 'KAV-WRK-102')`).run(...seedEmails);
    db.prepare(`DELETE FROM employees WHERE id IN ('KAV-WRK-101', 'KAV-WRK-102') OR LOWER(email) IN (${seedEmailPlaceholders})`).run(...seedEmails);
    db.prepare(`DELETE FROM orders WHERE id = 'KX-2026-001' OR LOWER(customer_email) IN (${seedEmailPlaceholders})`).run(...seedEmails);
    db.prepare(`DELETE FROM enquiries WHERE id = 'LEAD-101' OR LOWER(email) IN (${seedEmailPlaceholders})`).run(...seedEmails);
    db.prepare(`DELETE FROM sessions WHERE LOWER(email) IN (${seedEmailPlaceholders})`).run(...seedEmails);

    // Prevent/clean duplicate user rows by normalized email (keep newest)
    db.exec(`
      DELETE FROM users
      WHERE rowid NOT IN (
        SELECT MAX(rowid) FROM users GROUP BY LOWER(TRIM(email))
      );
      DELETE FROM employees
      WHERE rowid NOT IN (
        SELECT MAX(rowid) FROM employees GROUP BY LOWER(TRIM(email))
      );
      DELETE FROM enquiries
      WHERE rowid NOT IN (
        SELECT MAX(rowid) FROM enquiries GROUP BY LOWER(TRIM(email)), LOWER(TRIM(description))
      );
    `);
  } catch { /* ignore if optional columns absent on first init */ }
}

// ============================================================================
// ROW SERIALIZERS
// ============================================================================
function serializePackage(row) {
  const priceInr = Number(row.price_inr);
  const discountPercent = Number(row.discount_percent || 0);
  const discountAmountInr = discountPercent > 0 ? Math.round((priceInr * discountPercent) / 100) : 0;
  const effectivePriceInr = Math.max(0, priceInr - discountAmountInr);

  return {
    id: row.id,
    name: row.name,
    badge: row.badge,
    tagline: row.tagline,
    price: Number(row.price_usd),
    priceUsd: Number(row.price_usd),
    priceInr: priceInr,
    discountPercent,
    discountAmountInr,
    effectivePriceInr,
    timeline: row.timeline,
    billingType: row.billing_type,
    accent: row.accent,
    popular: Boolean(row.popular),
    enabled: Boolean(row.enabled),
    features: JSON.parse(row.features_json || '[]'),
    notIncluded: JSON.parse(row.not_included_json || '[]'),
    sortOrder: row.sort_order,
    updatedAt: row.updated_at
  };
}

function serializeAddon(row) {
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price_usd),
    priceUsd: Number(row.price_usd),
    priceInr: Number(row.price_inr),
    recurring: Boolean(row.recurring),
    enabled: Boolean(row.enabled),
    description: row.description,
    updatedAt: row.updated_at
  };
}

function serializeService(row) {
  const base = JSON.parse(row.data_json || '{}');
  return {
    ...base,
    slug: row.slug,
    title: row.title,
    shortDescription: row.short_description,
    icon: row.icon,
    badge: row.badge,
    heroHighlight: row.hero_highlight,
    category: row.category,
    startingPriceInr: Number(row.starting_price_inr),
    startingPriceUsd: Number(row.starting_price_usd),
    indicativePrice: `From ₹${Number(row.starting_price_inr).toLocaleString('en-IN')} ($${Number(row.starting_price_usd)})`,
    timeline: row.timeline,
    enabled: Boolean(row.enabled),
    updatedAt: row.updated_at
  };
}

function serializeTemplate(row) {
  const base = JSON.parse(row.data_json || '{}');
  return {
    ...base,
    id: row.id,
    name: row.name,
    category: row.category,
    subcategory: row.subcategory,
    price: Number(row.price_usd),
    priceUsd: Number(row.price_usd),
    priceInr: Number(row.price_inr),
    enabled: Boolean(row.enabled),
    updatedAt: row.updated_at
  };
}

function serializeOrder(row) {
  return {
    id: row.id,
    customerEmail: row.customer_email,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    projectName: row.project_name,
    packageId: row.package_id,
    serviceSlug: row.service_slug,
    templateId: row.template_id,
    plan: row.plan_name,
    addonIds: JSON.parse(row.addon_ids_json || '[]'),
    baseAmountInr: Number(row.base_amount_inr),
    addonsAmountInr: Number(row.addons_amount_inr),
    discountAmountInr: Number(row.discount_amount_inr),
    totalAmountInr: Number(row.total_amount_inr),
    totalAmount: Number(row.total_amount_usd),
    advanceRate: Number(row.advance_rate),
    advanceAmountInr: Number(row.advance_amount_inr),
    advanceAmount: Number(row.advance_amount_usd),
    balanceRemainingInr: Number(row.balance_remaining_inr),
    balanceRemaining: Number(row.balance_remaining_usd),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paymentReference: row.payment_reference,
    utrNumber: row.utr_number,
    payerName: row.payer_name,
    paymentProofScreenshot: row.payment_proof,
    gatewayOrderId: row.gateway_order_id,
    gatewayPaymentId: row.gateway_payment_id,
    status: row.status,
    progressPercent: Number(row.progress_percent),
    verificationNote: row.verification_note,
    requirements: JSON.parse(row.requirements_json || '{}'),
    milestones: JSON.parse(row.milestones_json || '[]'),
    orderDate: row.order_date,
    estimatedCompletion: row.estimated_completion,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function getAuthorizedAdminEmail(env = process.env) {
  const raw = String(env?.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!raw || raw.length > 254 || /[\r\n]/.test(raw) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw)) {
    return '';
  }
  return raw;
}

export function isAuthorizedAdminEmail(email, env = process.env) {
  const adminEmail = getAuthorizedAdminEmail(env);
  if (!adminEmail) return false;
  return String(email || '').trim().toLowerCase() === adminEmail;
}

export function resolveEffectiveRole(email, env = process.env, db = null) {
  if (isAuthorizedAdminEmail(email, env)) return 'ADMIN';
  const cleanEmail = String(email || '').trim().toLowerCase();
  const activeDb = db || dbInstance;
  if (activeDb && cleanEmail) {
    try {
      const emp = activeDb.prepare(`SELECT id FROM employees WHERE LOWER(email) = ? AND status = 'Active'`).get(cleanEmail);
      if (emp) return 'EMPLOYEE';
      const u = activeDb.prepare(`SELECT role, status FROM users WHERE LOWER(email) = ?`).get(cleanEmail);
      if (u && (String(u.role || '').toUpperCase() === 'EMPLOYEE' || (String(u.role || '').toLowerCase() === 'worker' && String(u.status || '') === 'Active'))) {
        return 'EMPLOYEE';
      }
    } catch {
      // Fallback safely if called prior to schema init
    }
  }
  return 'CLIENT';
}

export function isAuthorizedAdminSession(session, env = process.env) {
  if (!session || !session.email) return false;
  const adminEmail = getAuthorizedAdminEmail(env);
  if (!adminEmail) return false;
  return String(session.role || '').toUpperCase() === 'ADMIN' && String(session.email).trim().toLowerCase() === adminEmail;
}

function serializeUser(row, env = process.env, db = null) {
  const extra = JSON.parse(row.extra_json || '{}');
  const effectiveRole = resolveEffectiveRole(row.email, env, db);
  const isStaff = Boolean(extra.staffWorker || row.worker_id || String(row.role || '').toLowerCase() === 'worker');
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    company: row.company,
    role: effectiveRole,
    staffWorker: isStaff,
    workerId: row.worker_id,
    department: row.department,
    status: row.status,
    isVerified: Boolean(row.is_verified),
    phoneVerified: Boolean(row.phone_verified),
    registeredAt: row.created_at,
    lastLoginAt: row.last_login_at,
    updatedAt: row.updated_at || row.last_login_at || row.created_at,
    ...extra
  };
}

// ============================================================================
// PUBLIC & ADMIN CATALOG QUERIES
// ============================================================================
export function getCatalog({ includeDisabled = false, dbPath = null } = {}) {
  const db = getDb(dbPath);
  const pkgSql = includeDisabled
    ? 'SELECT * FROM pricing_packages ORDER BY sort_order ASC, price_inr ASC'
    : 'SELECT * FROM pricing_packages WHERE enabled = 1 ORDER BY sort_order ASC, price_inr ASC';
  const addonSql = includeDisabled
    ? 'SELECT * FROM addons ORDER BY sort_order ASC'
    : 'SELECT * FROM addons WHERE enabled = 1 ORDER BY sort_order ASC';
  const srvSql = includeDisabled
    ? 'SELECT * FROM services ORDER BY sort_order ASC'
    : 'SELECT * FROM services WHERE enabled = 1 ORDER BY sort_order ASC';
  const tplSql = includeDisabled
    ? 'SELECT * FROM templates ORDER BY sort_order ASC'
    : 'SELECT * FROM templates WHERE enabled = 1 ORDER BY sort_order ASC';

  return {
    packages: db.prepare(pkgSql).all().map(serializePackage),
    addons: db.prepare(addonSql).all().map(serializeAddon),
    services: db.prepare(srvSql).all().map(serializeService),
    templates: db.prepare(tplSql).all().map(serializeTemplate)
  };
}

export function updatePackageInDb(id, payload, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM pricing_packages WHERE id = ?').get(id);
  if (!existing) {
    return { ok: false, status: 404, error: 'Package not found.' };
  }

  const priceInr = payload.priceInr !== undefined ? Number(payload.priceInr) : Number(existing.price_inr);
  const priceUsd = payload.priceUsd !== undefined
    ? Number(payload.priceUsd)
    : (payload.price !== undefined ? Number(payload.price) : Number(existing.price_usd));
  const discountPercent = payload.discountPercent !== undefined ? Number(payload.discountPercent) : Number(existing.discount_percent);

  if (!Number.isFinite(priceInr) || priceInr <= 0) {
    return { ok: false, status: 400, error: 'Price (INR) must be a positive number.' };
  }
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) {
    return { ok: false, status: 400, error: 'Price (USD) must be a positive number.' };
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 90) {
    return { ok: false, status: 400, error: 'Discount percentage must be between 0 and 90.' };
  }

  const exactInr = Math.round(priceInr);
  const exactUsd = Math.round(priceUsd);
  const name = (payload.name !== undefined ? String(payload.name) : existing.name).trim();
  const badge = (payload.badge !== undefined ? String(payload.badge) : existing.badge).trim();
  const tagline = (payload.tagline !== undefined ? String(payload.tagline) : existing.tagline).trim();
  const timeline = (payload.timeline !== undefined ? String(payload.timeline) : existing.timeline).trim();
  const enabled = payload.enabled !== undefined ? (payload.enabled ? 1 : 0) : existing.enabled;
  const popular = payload.popular !== undefined ? (payload.popular ? 1 : 0) : existing.popular;
  const featuresJson = Array.isArray(payload.features) ? JSON.stringify(payload.features) : existing.features_json;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE pricing_packages
    SET name = ?, badge = ?, tagline = ?, price_inr = ?, price_usd = ?, discount_percent = ?,
        timeline = ?, enabled = ?, popular = ?, features_json = ?, updated_at = ?
    WHERE id = ?
  `).run(name, badge, tagline, exactInr, exactUsd, discountPercent, timeline, enabled, popular, featuresJson, now, id);

  logAudit(db, actorEmail, 'UPDATE_PACKAGE_PRICE', `Updated package ${id} (${name}) -> ₹${exactInr} / $${exactUsd} (discount ${discountPercent}%, enabled=${enabled})`);
  const updated = db.prepare('SELECT * FROM pricing_packages WHERE id = ?').get(id);
  return { ok: true, data: serializePackage(updated) };
}

export function createPackageInDb(payload, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const name = String(payload.name || '').trim();
  const priceInr = Number(payload.priceInr);
  const priceUsd = Number(payload.priceUsd || payload.price || Math.max(1, Math.round(priceInr / 85)));

  if (!name) return { ok: false, status: 400, error: 'Package name is required.' };
  if (!Number.isFinite(priceInr) || priceInr <= 0) return { ok: false, status: 400, error: 'Valid INR price is required.' };

  const id = payload.id || `plan-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-3)}`;
  const now = new Date().toISOString();
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM pricing_packages').get().m;

  db.prepare(`
    INSERT INTO pricing_packages (
      id, name, badge, tagline, price_inr, price_usd, discount_percent,
      timeline, billing_type, accent, popular, enabled, features_json, not_included_json, sort_order, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    name,
    String(payload.badge || 'Custom Tier').trim(),
    String(payload.tagline || 'Bespoke digital engineering package by KAVRON.').trim(),
    Math.round(priceInr),
    Math.round(priceUsd),
    Number(payload.discountPercent || 0),
    String(payload.timeline || '5 - 7 business days').trim(),
    'one-time',
    '#2563EB',
    payload.popular ? 1 : 0,
    1,
    JSON.stringify(Array.isArray(payload.features) ? payload.features : ['100% Source Code Ownership', 'Responsive Design', 'Deployment & SSL']),
    '[]',
    maxSort + 1,
    now
  );

  logAudit(db, actorEmail, 'CREATE_PACKAGE', `Created package ${id} (${name}) at ₹${Math.round(priceInr)}`);
  return { ok: true, data: serializePackage(db.prepare('SELECT * FROM pricing_packages WHERE id = ?').get(id)) };
}

export function updateServiceInDb(slug, payload, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM services WHERE slug = ?').get(slug);
  if (!existing) return { ok: false, status: 404, error: 'Service not found.' };

  const startingPriceInr = payload.startingPriceInr !== undefined ? Number(payload.startingPriceInr) : Number(existing.starting_price_inr);
  const startingPriceUsd = payload.startingPriceUsd !== undefined ? Number(payload.startingPriceUsd) : Number(existing.starting_price_usd);

  if (!Number.isFinite(startingPriceInr) || startingPriceInr <= 0) {
    return { ok: false, status: 400, error: 'Service starting price (INR) must be positive.' };
  }
  if (!Number.isFinite(startingPriceUsd) || startingPriceUsd <= 0) {
    return { ok: false, status: 400, error: 'Service starting price (USD) must be positive.' };
  }

  const title = (payload.title !== undefined ? String(payload.title) : existing.title).trim();
  const shortDescription = (payload.shortDescription !== undefined ? String(payload.shortDescription) : existing.short_description).trim();
  const timeline = (payload.timeline !== undefined ? String(payload.timeline) : existing.timeline).trim();
  const enabled = payload.enabled !== undefined ? (payload.enabled ? 1 : 0) : existing.enabled;
  const exactInr = Math.round(startingPriceInr);
  const exactUsd = Math.round(startingPriceUsd);
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE services
    SET title = ?, short_description = ?, starting_price_inr = ?, starting_price_usd = ?, timeline = ?, enabled = ?, updated_at = ?
    WHERE slug = ?
  `).run(title, shortDescription, exactInr, exactUsd, timeline, enabled, now, slug);

  logAudit(db, actorEmail, 'UPDATE_SERVICE_PRICE', `Updated service ${slug} (${title}) -> ₹${exactInr}`);
  return { ok: true, data: serializeService(db.prepare('SELECT * FROM services WHERE slug = ?').get(slug)) };
}

export function updateAddonInDb(id, payload, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM addons WHERE id = ?').get(id);
  if (!existing) return { ok: false, status: 404, error: 'Add-on not found.' };

  const priceInr = payload.priceInr !== undefined ? Number(payload.priceInr) : Number(existing.price_inr);
  const priceUsd = payload.priceUsd !== undefined ? Number(payload.priceUsd) : Number(existing.price_usd);
  if (!Number.isFinite(priceInr) || priceInr <= 0) return { ok: false, status: 400, error: 'Add-on INR price must be positive.' };

  const name = (payload.name !== undefined ? String(payload.name) : existing.name).trim();
  const description = (payload.description !== undefined ? String(payload.description) : existing.description).trim();
  const enabled = payload.enabled !== undefined ? (payload.enabled ? 1 : 0) : existing.enabled;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE addons SET name = ?, description = ?, price_inr = ?, price_usd = ?, enabled = ?, updated_at = ? WHERE id = ?
  `).run(name, description, Math.round(priceInr), Math.round(priceUsd), enabled, now, id);

  logAudit(db, actorEmail, 'UPDATE_ADDON_PRICE', `Updated add-on ${id} -> ₹${Math.round(priceInr)}`);
  return { ok: true, data: serializeAddon(db.prepare('SELECT * FROM addons WHERE id = ?').get(id)) };
}

export function updateTemplateInDb(id, payload, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
  if (!existing) return { ok: false, status: 404, error: 'Template not found.' };

  const priceInr = payload.priceInr !== undefined ? Number(payload.priceInr) : Number(existing.price_inr);
  const priceUsd = payload.priceUsd !== undefined ? Number(payload.priceUsd) : (payload.price !== undefined ? Number(payload.price) : Number(existing.price_usd));
  if (!Number.isFinite(priceInr) || priceInr <= 0) return { ok: false, status: 400, error: 'Template INR price must be positive.' };

  const baseData = JSON.parse(existing.data_json || '{}');
  const mergedData = { ...baseData, ...payload, priceInr: Math.round(priceInr), price: Math.round(priceUsd) };
  const name = (payload.name !== undefined ? String(payload.name) : existing.name).trim();
  const category = (payload.category !== undefined ? String(payload.category) : existing.category).trim();
  const subcategory = (payload.subcategory !== undefined ? String(payload.subcategory) : existing.subcategory).trim();
  const enabled = payload.enabled !== undefined ? (payload.enabled ? 1 : 0) : existing.enabled;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE templates SET name = ?, category = ?, subcategory = ?, price_inr = ?, price_usd = ?, enabled = ?, data_json = ?, updated_at = ? WHERE id = ?
  `).run(name, category, subcategory, Math.round(priceInr), Math.round(priceUsd), enabled, JSON.stringify(mergedData), now, id);

  logAudit(db, actorEmail, 'UPDATE_TEMPLATE_PRICE', `Updated template ${id} -> ₹${Math.round(priceInr)} / $${Math.round(priceUsd)}`);
  return { ok: true, data: serializeTemplate(db.prepare('SELECT * FROM templates WHERE id = ?').get(id)) };
}

export function createTemplateInDb(payload, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const name = String(payload.name || 'Custom Architecture').trim();
  const priceInr = Math.round(Number(payload.priceInr || 7999));
  const priceUsd = Math.round(Number(payload.price || payload.priceUsd || 99));
  const id = payload.id || `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
  const now = new Date().toISOString();
  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM templates').get().m;
  const data = { ...payload, id, name, priceInr, price: priceUsd };

  db.prepare(`
    INSERT INTO templates (id, name, category, subcategory, price_inr, price_usd, enabled, data_json, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `).run(id, name, String(payload.category || 'business-textile'), String(payload.subcategory || 'Custom Solution'), priceInr, priceUsd, JSON.stringify(data), maxSort + 1, now);

  logAudit(db, actorEmail, 'CREATE_TEMPLATE', `Added template ${id} (${name}) at ₹${priceInr}`);
  return { ok: true, data: serializeTemplate(db.prepare('SELECT * FROM templates WHERE id = ?').get(id)) };
}

export function deleteTemplateInDb(id, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  db.prepare('DELETE FROM templates WHERE id = ?').run(id);
  logAudit(db, actorEmail, 'DELETE_TEMPLATE', `Deleted template ${id}`);
  return { ok: true };
}

// ============================================================================
// AUTHORITATIVE SERVER-SIDE QUOTE & ORDER ENGINE (NEVER TRUSTS BROWSER PRICES)
// ============================================================================
export function calculateAuthoritativeQuote({ packageId, serviceSlug, templateId, addonIds = [], advanceRate = 10 }, dbPath = null) {
  const db = getDb(dbPath);

  let baseAmountInr = 0;
  let baseAmountUsd = 0;
  let discountPercent = 0;
  let planName = 'Custom Engineering Scope';
  let resolvedPackageId = null;
  let resolvedServiceSlug = null;
  let resolvedTemplateId = null;

  if (packageId) {
    const pkg = db.prepare('SELECT * FROM pricing_packages WHERE id = ? AND enabled = 1').get(packageId);
    if (!pkg) {
      return { ok: false, status: 400, error: 'Selected package is unavailable or disabled.' };
    }
    resolvedPackageId = pkg.id;
    planName = pkg.name;
    baseAmountInr = Number(pkg.price_inr);
    baseAmountUsd = Number(pkg.price_usd);
    discountPercent = Number(pkg.discount_percent || 0);
  } else if (serviceSlug) {
    const srv = db.prepare('SELECT * FROM services WHERE slug = ? AND enabled = 1').get(serviceSlug);
    if (!srv) {
      return { ok: false, status: 400, error: 'Selected service is unavailable or disabled.' };
    }
    resolvedServiceSlug = srv.slug;
    planName = srv.title;
    baseAmountInr = Number(srv.starting_price_inr);
    baseAmountUsd = Number(srv.starting_price_usd);
  } else if (templateId) {
    const tpl = db.prepare('SELECT * FROM templates WHERE id = ? AND enabled = 1').get(templateId);
    if (!tpl) {
      return { ok: false, status: 400, error: 'Selected architecture is unavailable.' };
    }
    resolvedTemplateId = tpl.id;
    planName = tpl.name;
    baseAmountInr = Number(tpl.price_inr);
    baseAmountUsd = Number(tpl.price_usd);
  } else {
    // Fallback to Starter Launch package if nothing explicit supplied
    const fallbackPkg = db.prepare('SELECT * FROM pricing_packages WHERE enabled = 1 ORDER BY sort_order ASC LIMIT 1').get();
    if (!fallbackPkg) {
      return { ok: false, status: 400, error: 'No active packages configured.' };
    }
    resolvedPackageId = fallbackPkg.id;
    planName = fallbackPkg.name;
    baseAmountInr = Number(fallbackPkg.price_inr);
    baseAmountUsd = Number(fallbackPkg.price_usd);
    discountPercent = Number(fallbackPkg.discount_percent || 0);
  }

  const discountAmountInr = discountPercent > 0 ? Math.round((baseAmountInr * discountPercent) / 100) : 0;
  const discountAmountUsd = discountPercent > 0 ? Math.round((baseAmountUsd * discountPercent) / 100) : 0;

  let addonsAmountInr = 0;
  let addonsAmountUsd = 0;
  const validAddonIds = [];

  if (Array.isArray(addonIds) && addonIds.length > 0) {
    const stmt = db.prepare('SELECT * FROM addons WHERE id = ? AND enabled = 1');
    for (const aid of addonIds) {
      const addon = stmt.get(String(aid));
      if (addon) {
        validAddonIds.push(addon.id);
        addonsAmountInr += Number(addon.price_inr);
        addonsAmountUsd += Number(addon.price_usd);
      }
    }
  }

  const totalAmountInr = Math.max(0, baseAmountInr - discountAmountInr + addonsAmountInr);
  const totalAmountUsd = Math.max(0, baseAmountUsd - discountAmountUsd + addonsAmountUsd);

  const allowedRates = [10, 20, 30, 50, 100];
  const safeRate = allowedRates.includes(Number(advanceRate)) ? Number(advanceRate) : 10;
  const advanceAmountInr = safeRate === 100 ? totalAmountInr : Math.round((totalAmountInr * safeRate) / 100);
  const advanceAmountUsd = safeRate === 100 ? totalAmountUsd : Math.round((totalAmountUsd * safeRate) / 100);

  return {
    ok: true,
    quote: {
      packageId: resolvedPackageId,
      serviceSlug: resolvedServiceSlug,
      templateId: resolvedTemplateId,
      planName,
      addonIds: validAddonIds,
      baseAmountInr,
      baseAmountUsd,
      discountPercent,
      discountAmountInr,
      discountAmountUsd,
      addonsAmountInr,
      addonsAmountUsd,
      totalAmountInr,
      totalAmountUsd,
      advanceRate: safeRate,
      advanceAmountInr,
      advanceAmountUsd,
      balanceRemainingInr: totalAmountInr - advanceAmountInr,
      balanceRemainingUsd: totalAmountUsd - advanceAmountUsd
    }
  };
}

export function createAuthoritativeOrder(payload, dbPath = null) {
  const db = getDb(dbPath);

  const customerEmail = String(payload.customerEmail || '').trim().toLowerCase();
  const customerName = String(payload.customerName || '').trim();
  const customerPhone = String(payload.customerPhone || '').trim();

  if (!customerName || !customerEmail || !customerEmail.includes('@')) {
    return { ok: false, status: 400, error: 'Valid customer name and email are required.' };
  }

  // Strictly compute quote from database — ignore any client-supplied prices!
  const quoteRes = calculateAuthoritativeQuote({
    packageId: payload.packageId,
    serviceSlug: payload.serviceSlug,
    templateId: payload.templateId,
    addonIds: payload.addonIds || [],
    advanceRate: payload.advanceRate || 10
  }, dbPath);

  if (!quoteRes.ok) {
    return quoteRes;
  }

  const q = quoteRes.quote;
  const now = new Date().toISOString();
  const orderId = `KV-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
  const paymentReference = `TXN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const orderDate = now.split('T')[0];
  const estimatedCompletion = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const paymentMethod = String(payload.paymentMethod || 'upi_qr');
  const utrNumber = String(payload.utrNumber || '').trim();
  const hasUtr = utrNumber.length >= 8;

  const paymentStatus = hasUtr ? 'pending_verification' : 'pending';
  const orderStatus = hasUtr ? 'Payment submitted: pending verification' : 'Awaiting payment';
  const progressPercent = hasUtr ? 15 : 5;

  const milestones = [
    { name: 'Project Request & Specification Intake', completed: true, date: orderDate },
    {
      name: hasUtr ? 'Advance Payment Submitted (Pending Bank Verification)' : 'Awaiting Advance Payment',
      completed: hasUtr,
      date: hasUtr ? orderDate : 'Pending'
    },
    { name: 'Payment Verification & Kickoff by Karthik C.', completed: false, date: 'Awaiting Verification' },
    { name: 'Architecture & Interactive UI Review', completed: false, date: 'Pending' },
    { name: 'Full-Stack Engineering & QA', completed: false, date: 'Pending' },
    { name: 'Final Client Delivery & Source Handover', completed: false, date: 'Pending' }
  ];

  const projectName = String(payload.projectName || `${q.planName} Build`).trim();

  db.prepare(`
    INSERT INTO orders (
      id, customer_email, customer_name, customer_phone, project_name, package_id,
      service_slug, template_id, plan_name, addon_ids_json, base_amount_inr,
      addons_amount_inr, discount_amount_inr, total_amount_inr, total_amount_usd,
      advance_rate, advance_amount_inr, advance_amount_usd, balance_remaining_inr,
      balance_remaining_usd, payment_method, payment_status, payment_reference,
      utr_number, payer_name, payment_proof, gateway_order_id, gateway_payment_id,
      status, progress_percent, verification_note, requirements_json, milestones_json,
      order_date, estimated_completion, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orderId,
    customerEmail,
    customerName,
    customerPhone,
    projectName,
    q.packageId,
    q.serviceSlug,
    q.templateId,
    q.planName,
    JSON.stringify(q.addonIds),
    q.baseAmountInr,
    q.addonsAmountInr,
    q.discountAmountInr,
    q.totalAmountInr,
    q.totalAmountUsd,
    q.advanceRate,
    q.advanceAmountInr,
    q.advanceAmountUsd,
    q.balanceRemainingInr,
    q.balanceRemainingUsd,
    paymentMethod,
    paymentStatus,
    paymentReference,
    utrNumber,
    String(payload.payerName || customerName).trim(),
    payload.paymentProofScreenshot || null,
    null,
    null,
    orderStatus,
    progressPercent,
    hasUtr ? 'UTR logged — awaiting bank statement verification by Karthik C.' : 'Order created — awaiting payment.',
    JSON.stringify(payload.requirements || {}),
    JSON.stringify(milestones),
    orderDate,
    estimatedCompletion,
    now,
    now
  );

  if (hasUtr) {
    db.prepare(`
      INSERT INTO payment_transactions (id, order_id, gateway, utr_number, amount_inr, currency, status, verified_by_server, raw_payload_json, created_at)
      VALUES (?, ?, ?, ?, ?, 'INR', 'pending_verification', 0, ?, ?)
    `).run(paymentReference, orderId, 'upi_qr', utrNumber, q.advanceAmountInr, JSON.stringify({ utrNumber }), now);
  }

  logAudit(db, customerEmail, 'CREATE_ORDER', `Order ${orderId} created (${q.planName}) total=₹${q.totalAmountInr}, payable=₹${q.advanceAmountInr}`);
  const savedOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  return { ok: true, order: serializeOrder(savedOrder) };
}

export function submitOrderPaymentVerification({ orderId, utrNumber, payerName, paymentProofScreenshot }, dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!existing) return { ok: false, status: 404, error: 'Order not found.' };

  const cleanUtr = String(utrNumber || '').trim();
  if (cleanUtr.length < 8) {
    return { ok: false, status: 400, error: 'Please provide a valid UTR / transaction reference (at least 8 characters).' };
  }

  const now = new Date().toISOString();
  const milestones = JSON.parse(existing.milestones_json || '[]');
  if (milestones[1]) {
    milestones[1] = { ...milestones[1], name: 'Advance Payment Submitted (Pending Bank Verification)', completed: true, date: now.split('T')[0] };
  }

  db.prepare(`
    UPDATE orders
    SET utr_number = ?, payer_name = ?, payment_proof = COALESCE(?, payment_proof),
        payment_status = 'pending_verification', status = 'Payment submitted: pending verification',
        progress_percent = MAX(progress_percent, 15),
        verification_note = 'Pending bank statement verification by Karthik C.',
        milestones_json = ?, updated_at = ?
    WHERE id = ?
  `).run(cleanUtr, String(payerName || existing.customer_name).trim(), paymentProofScreenshot || null, JSON.stringify(milestones), now, orderId);

  const txId = existing.payment_reference || `TXN-${Date.now().toString(36).toUpperCase()}`;
  db.prepare(`
    INSERT INTO payment_transactions (id, order_id, gateway, utr_number, amount_inr, currency, status, verified_by_server, raw_payload_json, created_at)
    VALUES (?, ?, 'upi_qr', ?, ?, 'INR', 'pending_verification', 0, ?, ?)
  `).run(`${txId}-${Date.now().toString().slice(-4)}`, orderId, cleanUtr, existing.advance_amount_inr, JSON.stringify({ utrNumber: cleanUtr }), now);

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  return { ok: true, order: serializeOrder(updated) };
}

export function adminVerifyOrderPayment(orderId, { action, notes = '' }, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!existing) return { ok: false, status: 404, error: 'Order not found.' };

  const now = new Date().toISOString();
  const milestones = JSON.parse(existing.milestones_json || '[]');

  if (action === 'approve') {
    if (milestones[2]) {
      milestones[2] = { ...milestones[2], completed: true, date: now.split('T')[0] };
    }
    db.prepare(`
      UPDATE orders
      SET payment_status = 'verified', status = 'Advance received: project started',
          progress_percent = MAX(progress_percent, 25),
          verification_note = ?, milestones_json = ?, updated_at = ?
      WHERE id = ?
    `).run(notes || 'Verified against HDFC Bank statement by Karthik C.', JSON.stringify(milestones), now, orderId);

    db.prepare(`UPDATE payment_transactions SET status = 'verified', verified_by_server = 1 WHERE order_id = ?`).run(orderId);
    logAudit(db, actorEmail, 'APPROVE_PAYMENT', `Approved payment for order ${orderId}`);
  } else {
    db.prepare(`
      UPDATE orders
      SET payment_status = 'failed', status = 'Payment rejected: resubmission required',
          progress_percent = 10,
          verification_note = ?, updated_at = ?
      WHERE id = ?
    `).run(notes || 'UTR number or amount could not be matched on bank statement. Please resubmit.', now, orderId);

    db.prepare(`UPDATE payment_transactions SET status = 'failed', verified_by_server = 1 WHERE order_id = ?`).run(orderId);
    logAudit(db, actorEmail, 'REJECT_PAYMENT', `Rejected payment for order ${orderId}`);
  }

  return { ok: true, order: serializeOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)) };
}

export function adminUpdateOrderStatus(orderId, { status, progressPercent }, actorEmail = 'admin', dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!existing) return { ok: false, status: 404, error: 'Order not found.' };

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE orders SET status = ?, progress_percent = ?, updated_at = ? WHERE id = ?
  `).run(String(status || existing.status), Number(progressPercent ?? existing.progress_percent), now, orderId);

  logAudit(db, actorEmail, 'UPDATE_ORDER_STATUS', `Order ${orderId} -> ${status} (${progressPercent}%)`);
  return { ok: true, order: serializeOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)) };
}

export function getOrdersFromDb({ role, email }, dbPath = null) {
  const db = getDb(dbPath);
  if (String(role || '').toUpperCase() === 'ADMIN') {
    return db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all().map(serializeOrder);
  }
  if (!email) return [];
  return db.prepare('SELECT * FROM orders WHERE LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC').all(email).map(serializeOrder);
}

// ============================================================================
// AUTHENTICATION, RBAC & SESSIONS
// ============================================================================
export function getOrCreateAppSecret(key = 'otp_hmac_secret', dbPath = null) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT value FROM app_secrets WHERE key = ?').get(key);
  if (existing?.value) return existing.value;
  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(`
    INSERT OR IGNORE INTO app_secrets (key, value, created_at)
    VALUES (?, ?, ?)
  `).run(key, generated, new Date().toISOString());
  return db.prepare('SELECT value FROM app_secrets WHERE key = ?').get(key).value;
}

export { serializeUser };

function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function createSessionForUser(db, user, priorTokenToRevoke = '', env = process.env, dbPath = null) {
  if (priorTokenToRevoke) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(priorTokenToRevoke);
    db.prepare(`
      INSERT OR IGNORE INTO revoked_sessions (token_hash, expires_at, revoked_at)
      VALUES (?, ?, ?)
    `).run(hashSessionToken(priorTokenToRevoke), Date.now() + 7 * 24 * 60 * 60 * 1000, new Date().toISOString());
  }
  const now = new Date().toISOString();
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const rawRole = String(user.role || '').toUpperCase();
  const normalizedRole = rawRole === 'ADMIN' ? 'ADMIN' : rawRole === 'EMPLOYEE' ? 'EMPLOYEE' : 'CLIENT';
  const cleanEmail = String(user.email || '').trim().toLowerCase();
  const secret = resolveOtpHmacSecret(env, dbPath);
  const token = signTokenPayload(secret, {
    t: 'sess',
    sid: crypto.randomBytes(16).toString('hex'),
    uid: user.id,
    email: cleanEmail,
    role: normalizedRole,
    name: user.name,
    exp: expiresAt
  });
  db.prepare(`
    INSERT INTO sessions (token, user_id, email, role, name, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(token, user.id, cleanEmail, normalizedRole, user.name, expiresAt, now);
  return token;
}

export function getSessionByToken(token, dbPath = null, env = process.env) {
  if (!token) return null;
  const db = getDb(dbPath);
  const isRevoked = db.prepare('SELECT 1 FROM revoked_sessions WHERE token_hash = ?').get(hashSessionToken(token));
  if (isRevoked) return null;

  let row = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!row) {
    const secret = resolveOtpHmacSecret(env, dbPath);
    const signed = verifySignedTokenPayload(secret, token);
    if (!signed || signed.t !== 'sess' || !signed.uid || !signed.email || Date.now() > Number(signed.exp)) {
      return null;
    }
    const cleanSignedEmail = String(signed.email).trim().toLowerCase();
    const signedRole = resolveEffectiveRole(cleanSignedEmail, env, db);
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT OR IGNORE INTO sessions (token, user_id, email, role, name, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(token, signed.uid, cleanSignedEmail, signedRole, String(signed.name || 'User'), Number(signed.exp), nowIso);
    row = {
      token,
      user_id: signed.uid,
      email: cleanSignedEmail,
      role: signedRole,
      name: String(signed.name || 'User'),
      expires_at: Number(signed.exp),
      created_at: nowIso
    };
  }

  if (Date.now() > Number(row.expires_at)) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  // Enforce active account status at session level (revokes suspended accounts immediately)
  const userRow = db.prepare('SELECT status FROM users WHERE LOWER(email) = LOWER(?)').get(row.email);
  if (userRow && userRow.status === 'Suspended' && !isAuthorizedAdminEmail(row.email, env)) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  // Always enforce exclusive ADMIN_EMAIL / EMPLOYEE / CLIENT role invariant dynamically
  const effectiveRole = resolveEffectiveRole(row.email, env, db);
  if (String(row.role || '').toUpperCase() === 'ADMIN' && effectiveRole !== 'ADMIN') {
    logAudit(db, row.email, 'SESSION_ROLE_DOWNGRADED', 'Enforced non-admin role on session failing ADMIN_EMAIL invariant');
  }

  return {
    ...row,
    role: effectiveRole
  };
}

export function deleteSessionByToken(token, dbPath = null) {
  if (!token) return;
  const db = getDb(dbPath);
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  db.prepare(`
    INSERT OR IGNORE INTO revoked_sessions (token_hash, expires_at, revoked_at)
    VALUES (?, ?, ?)
  `).run(hashSessionToken(token), Date.now() + 7 * 24 * 60 * 60 * 1000, new Date().toISOString());
}

export function authenticateUser({ emailOrPhone, password, priorToken = '' }, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const input = String(emailOrPhone || '').trim();
  const cleanEmail = input.includes('@') ? input.toLowerCase() : '';
  const configuredAdmin = getAuthorizedAdminEmail(env);

  // Never allow OTP bypass or static passwords for the administrator account
  if (cleanEmail && (cleanEmail === configuredAdmin || cleanEmail === BUSINESS_CONFIG.adminEmail.toLowerCase())) {
    logAudit(db, cleanEmail, 'ADMIN_PASSWORD_LOGIN_BLOCKED', 'Blocked password-only login for admin; Gmail OTP required');
    return {
      ok: false,
      status: 403,
      requiresOtp: true,
      error: 'Administrator login requires Gmail OTP verification. Request a 6-digit OTP code.'
    };
  }

  const digits = input.replace(/[^0-9]/g, '').slice(-10);
  let userRow = null;
  if (cleanEmail) {
    userRow = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  } else if (digits.length === 10) {
    const all = db.prepare('SELECT * FROM users').all();
    userRow = all.find((u) => (u.phone || '').replace(/[^0-9]/g, '').slice(-10) === digits) || null;
  } else {
    userRow = db.prepare('SELECT * FROM users WHERE LOWER(worker_id) = ? OR LOWER(id) = ?').get(input.toLowerCase(), input.toLowerCase());
  }

  if (!userRow) {
    return { ok: false, status: 401, error: 'Invalid credentials or account not registered.' };
  }

  if (!Number(userRow.is_verified)) {
    return {
      ok: false,
      status: 403,
      requiresVerification: true,
      error: 'Email address not verified. Please verify your email with a 6-digit OTP first.'
    };
  }

  const serializedCheck = serializeUser(userRow, env);
  if (serializedCheck.staffWorker && serializedCheck.status !== 'Active') {
    return { ok: false, status: 403, error: `Worker account status is "${serializedCheck.status}".` };
  }

  const validPass = verifyPassword(password, userRow.password_hash);
  if (!validPass) {
    return { ok: false, status: 401, error: 'Invalid credentials.' };
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, userRow.id);
  const user = serializeUser({ ...userRow, last_login_at: now, updated_at: now }, env);
  const token = createSessionForUser(db, user, priorToken, env, dbPath);
  logAudit(db, user.email, 'USER_LOGIN', `Logged in via password (${user.role})`);
  return { ok: true, user, token };
}

export function resetPasswordWithOtp(payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const cleanEmail = String(payload?.email || '').trim().toLowerCase();
  const verificationToken = String(payload?.verificationToken || '').trim();
  const newPassword = String(payload?.newPassword || '');

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return { ok: false, status: 400, error: 'A valid registered email address is required.' };
  }
  if (!verificationToken) {
    return { ok: false, status: 400, error: 'OTP verification token is required. Verify your 6-digit code first.' };
  }
  if (newPassword.length < 6) {
    return { ok: false, status: 400, error: 'New password must be at least 6 characters.' };
  }

  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const userRow = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (!userRow) {
    return { ok: false, status: 404, error: 'No account found with that email address.' };
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const tokenClaim = db.prepare(`
      UPDATE otp_challenges
      SET status = 'used'
      WHERE verification_token = ?
        AND LOWER(email) = ?
        AND purpose = 'password_reset'
        AND status = 'consumed'
        AND verification_expires_at > ?
    `).run(verificationToken, cleanEmail, nowMs);

    let verifiedBySignedToken = tokenClaim.changes === 1;
    if (!verifiedBySignedToken) {
      const secret = resolveOtpHmacSecret(env, dbPath);
      const signed = verifySignedTokenPayload(secret, verificationToken);
      if (
        signed &&
        signed.email === cleanEmail &&
        signed.purpose === 'password_reset' &&
        Number(signed.expiresAt) > nowMs
      ) {
        const usedCheck = db.prepare(`SELECT status FROM otp_challenges WHERE verification_token = ?`).get(verificationToken);
        if (!usedCheck) {
          db.prepare(`
            INSERT INTO otp_challenges (
              id, email, purpose, user_name, otp_hash, salt, expires_at, attempts, max_attempts,
              last_sent_at, consumed_at, verification_token, verification_expires_at, status, delivery_provider, delivery_status, ip_address, created_at
            ) VALUES (?, ?, 'password_reset', ?, 'signed_v1', 'signed', ?, 0, 5, ?, ?, ?, ?, 'used', 'signed_token', 'sent', '127.0.0.1', ?)
          `).run(
            `rst_${crypto.randomUUID()}`,
            cleanEmail,
            userRow.name || cleanEmail,
            Number(signed.expiresAt),
            nowMs,
            now,
            verificationToken,
            Number(signed.expiresAt),
            now
          );
          verifiedBySignedToken = true;
        }
      }
    }

    if (!verifiedBySignedToken) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        status: 403,
        error: 'Password reset verification code is invalid or expired. Please request a new OTP.'
      };
    }

    const nextHash = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, is_verified = 1, updated_at = ? WHERE id = ?')
      .run(nextHash, now, userRow.id);
    logAudit(db, cleanEmail, 'PASSWORD_RESET_OTP', 'Password reset using verified 6-digit email OTP');
    db.exec('COMMIT');
    return {
      ok: true,
      status: 200,
      message: 'Password updated successfully! You can now sign in with your new password.'
    };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    return { ok: false, status: 500, error: err?.message || 'Failed to reset password.' };
  }
}

export function registerUserInDb(payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const cleanName = String(payload.name || '').trim();
  const cleanEmail = String(payload.email || '').trim().toLowerCase();
  const cleanPhone = String(payload.phone || '').trim();
  const verificationToken = String(payload.verificationToken || '').trim();

  // Strictly block privilege escalation attempts during signup
  const requestedRoleRaw = String(payload.role || '').trim().toLowerCase();
  if (requestedRoleRaw && requestedRoleRaw !== 'customer' && requestedRoleRaw !== 'user' && requestedRoleRaw !== 'worker') {
    logAudit(db, cleanEmail || 'anonymous', 'PRIVILEGE_ESCALATION_BLOCKED', `Blocked role="${payload.role}" during registration`);
    return { ok: false, status: 403, error: 'Forbidden: Users cannot select or assign elevated roles.' };
  }

  if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return { ok: false, status: 400, error: 'Valid name and email address are required.' };
  }

  // Exclusive admin email cannot be hijacked through normal user registration
  const configuredAdmin = getAuthorizedAdminEmail(env);
  if (configuredAdmin && cleanEmail === configuredAdmin) {
    return { ok: false, status: 403, error: 'This email is reserved for administrator access. Use Gmail OTP Sign In.' };
  }

  if (!verificationToken) {
    return {
      ok: false,
      status: 403,
      requiresVerification: true,
      error: 'Email verification required. Verify the 6-digit OTP sent to your email first.'
    };
  }

  const isWorker = requestedRoleRaw === 'worker';
  const requestedEmpId = isWorker ? String(payload.employeeId || payload.workerId || '').trim().toUpperCase() : '';
  const id = isWorker ? `usr_wrk_${Date.now().toString().slice(-4)}_${crypto.randomInt(10, 99)}` : `usr_${crypto.randomInt(1000, 9999)}`;
  const workerId = isWorker ? (requestedEmpId || `KAV-WRK-${crypto.randomInt(100, 999)}`) : null;
  const status = isWorker ? 'Pending Approval' : 'Active';
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
    if (existing) {
      db.exec('ROLLBACK');
      return { ok: false, status: 409, error: `An account with ${cleanEmail} already exists.` };
    }
    if (workerId) {
      const dupEmpId = db.prepare('SELECT id FROM users WHERE UPPER(worker_id) = ?').get(workerId);
      if (dupEmpId) {
        db.exec('ROLLBACK');
        return { ok: false, status: 409, error: `Employee ID "${workerId}" is already assigned. Leave blank for automatic generation or choose another ID.` };
      }
    }

    const tokenClaim = db.prepare(`
      UPDATE otp_challenges
      SET status = 'used'
      WHERE verification_token = ?
        AND LOWER(email) = ?
        AND purpose = 'register'
        AND status = 'consumed'
        AND verification_expires_at > ?
    `).run(verificationToken, cleanEmail, nowMs);

    let verifiedBySignedToken = tokenClaim.changes === 1;
    if (!verifiedBySignedToken) {
      const secret = resolveOtpHmacSecret(env, dbPath);
      const signed = verifySignedTokenPayload(secret, verificationToken);
      if (
        signed &&
        signed.email === cleanEmail &&
        signed.purpose === 'register' &&
        Number(signed.expiresAt) > nowMs
      ) {
        const usedCheck = db.prepare(`SELECT status FROM otp_challenges WHERE verification_token = ?`).get(verificationToken);
        if (!usedCheck) {
          db.prepare(`
            INSERT INTO otp_challenges (
              id, email, purpose, user_name, otp_hash, salt, expires_at, attempts, max_attempts,
              last_sent_at, consumed_at, verification_token, verification_expires_at, status, delivery_provider, delivery_status, ip_address, created_at
            ) VALUES (?, ?, 'register', ?, 'signed_v1', 'signed', ?, 0, 5, ?, ?, ?, ?, 'used', 'signed_token', 'sent', '127.0.0.1', ?)
          `).run(
            `reg_${crypto.randomUUID()}`,
            cleanEmail,
            cleanName,
            Number(signed.expiresAt),
            nowMs,
            now,
            verificationToken,
            Number(signed.expiresAt),
            now
          );
          verifiedBySignedToken = true;
        }
      }
    }

    if (!verifiedBySignedToken) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        status: 403,
        requiresVerification: true,
        error: 'Email verification token is invalid or expired. Please request and verify a new OTP.'
      };
    }

    // All normal registered users strictly receive role = 'CLIENT'
    const extraMeta = {
      totalOrders: 0,
      location: payload.location || null,
      staffWorker: isWorker,
      designation: isWorker ? String(payload.designation || payload.workerSpecialization || '').trim() : '',
      qualification: isWorker ? String(payload.qualification || payload.highestQualification || '').trim() : '',
      experienceLevel: isWorker ? String(payload.experience || payload.experienceLevel || '').trim() : '',
      skills: Array.isArray(payload.skills)
        ? payload.skills
        : String(payload.skills || payload.technicalSkills || '').split(/[,;]+/).map((s) => s.trim()).filter(Boolean)
    };
    db.prepare(`
      INSERT INTO users (
        id, name, email, phone, password_hash, company, role, worker_id, department,
        status, is_verified, phone_verified, extra_json, created_at, last_login_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'CLIENT', ?, ?, ?, 1, 1, ?, ?, ?, ?)
    `).run(
      id,
      cleanName,
      cleanEmail,
      cleanPhone,
      hashPassword(payload.password || crypto.randomBytes(12).toString('hex')),
      String(payload.company || (isWorker ? 'KAVRON Operations' : 'Individual')).trim(),
      workerId,
      isWorker ? String(payload.workerDepartment || 'Customer Live Chat Support') : null,
      status,
      JSON.stringify(extraMeta),
      now,
      isWorker ? null : now,
      now
    );

    const user = serializeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id), env, db);
    const token = isWorker ? null : createSessionForUser(db, user, String(payload.priorToken || ''), env, dbPath);
    if (isWorker) {
      try {
        const hasAppTable = db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'employee_applications'`).get();
        if (hasAppTable) {
          const existingApp = db.prepare(`SELECT id FROM employee_applications WHERE LOWER(applicant_email) = ?`).get(cleanEmail);
          if (!existingApp) {
            const appId = `APP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
            db.prepare(`
              INSERT INTO employee_applications (
                id, user_id, applicant_email, is_draft, full_name, mobile_number, whatsapp_number,
                verified_email, preferred_department, preferred_job_role, personal_intro,
                consent_accepted, declaration_accepted, status, workflow_stage, submitted_at, created_at, updated_at
              ) VALUES (?, ?, ?, 0, ?, ?, ?, 1, ?, ?, ?, 1, 1, 'PENDING_REVIEW', 'APPLICATION_RECEIVED', ?, ?, ?)
            `).run(
              appId,
              id,
              cleanEmail,
              cleanName,
              cleanPhone,
              String(payload.whatsapp || cleanPhone).trim(),
              String(payload.workerDepartment || 'Engineering').trim(),
              String(payload.designation || payload.workerSpecialization || 'Software Engineer').trim(),
              String(payload.experience || '').trim(),
              now,
              now,
              now
            );
          }
        }
      } catch {
        // Backfilled automatically by listAdminCoordinationApplications
      }
    }
    logAudit(db, cleanEmail, 'REGISTER', `Registered verified ${user.role} (${isWorker ? 'staff-pending' : 'client'})`);
    db.exec('COMMIT');
    return { ok: true, user, token, pendingApproval: isWorker };
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }
}

export function createOtpSession() {
  return {
    ok: false,
    status: 410,
    error: 'Direct OTP session creation is disabled. Verify via POST /api/auth/verify-otp.'
  };
}

export function getOtpChallengeAuditMetadata(dbPath = null) {
  const db = getDb(dbPath);
  const now = Date.now();
  const active = db.prepare(`
    SELECT id, email, purpose, user_name, expires_at, attempts, max_attempts, last_sent_at, status, delivery_provider, created_at
    FROM otp_challenges
    WHERE status = 'pending' AND expires_at > ?
    ORDER BY last_sent_at DESC
    LIMIT 30
  `).all(now);

  const history = db.prepare(`
    SELECT id, email, purpose, user_name, expires_at, attempts, max_attempts, last_sent_at, status, delivery_provider, delivery_status, created_at, consumed_at
    FROM otp_challenges
    ORDER BY created_at DESC
    LIMIT 50
  `).all();

  const redact = (row) => ({
    id: row.id,
    email: row.email,
    purpose: row.purpose,
    userName: row.user_name,
    expiresAt: Number(row.expires_at),
    attempts: Number(row.attempts),
    maxAttempts: Number(row.max_attempts),
    sentAt: Number(row.last_sent_at),
    status: row.status,
    deliveryProvider: row.delivery_provider || 'server',
    deliveryStatus: row.delivery_status || 'dispatched',
    createdAt: row.created_at,
    consumedAt: row.consumed_at
  });

  return {
    active: active.map(redact),
    history: history.map(redact)
  };
}

export function getAllUsersFromDb(dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  return db.prepare('SELECT * FROM users ORDER BY created_at DESC').all().map((row) => serializeUser(row, env));
}

export function getUserProfileForSession(session, requestedTarget = '', dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const target = String(requestedTarget || '').trim();
  const isAdmin = isAuthorizedAdminSession(session, env);

  if (target && target.toLowerCase() !== String(session.email || '').toLowerCase() && target !== String(session.user_id || '')) {
    if (!isAdmin) {
      logAudit(db, session.email, 'UNAUTHORIZED_PROFILE_ACCESS', `Blocked access to user profile target=${target}`);
      return { ok: false, status: 403, error: 'Forbidden: You can only view your own account profile.' };
    }
  }

  const lookupEmail = target && isAdmin && target.includes('@') ? target.toLowerCase() : String(session.email || '').toLowerCase();
  const row = target && isAdmin && !target.includes('@')
    ? db.prepare('SELECT * FROM users WHERE id = ?').get(target)
    : db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(lookupEmail);

  if (!row) {
    if (isAdmin && isAuthorizedAdminEmail(lookupEmail, env)) {
      return {
        ok: true,
        user: {
          id: 'usr_admin_karthik',
          name: BUSINESS_CONFIG.founderName,
          email: getAuthorizedAdminEmail(env),
          phone: BUSINESS_CONFIG.phone,
          company: BUSINESS_CONFIG.companyName,
          role: 'ADMIN',
          status: 'Active',
          isVerified: true,
          phoneVerified: true
        }
      };
    }
    if (!target || target.toLowerCase() === String(session.email || '').toLowerCase()) {
      return {
        ok: true,
        user: {
          id: session.user_id,
          name: session.name || 'User',
          email: session.email,
          phone: '',
          company: 'Individual',
          role: resolveEffectiveRole(session.email, env, db),
          status: 'Active',
          isVerified: true,
          phoneVerified: true
        }
      };
    }
    return { ok: false, status: 404, error: 'User profile not found.' };
  }

  return { ok: true, user: serializeUser(row, env) };
}

export function updateOwnUserProfile(session, payload, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const forbiddenKeys = ['role', 'isVerified', 'is_verified', 'status', 'id', 'userId', 'workerId', 'worker_id', 'staffWorker'];
  for (const k of forbiddenKeys) {
    if (Object.prototype.hasOwnProperty.call(payload || {}, k)) {
      logAudit(db, session.email, 'PRIVILEGE_ESCALATION_BLOCKED', `User attempted to modify restricted field: ${k}`);
      return { ok: false, status: 403, error: `Forbidden: You are not permitted to modify "${k}".` };
    }
  }

  const cleanEmail = String(session.email || '').trim().toLowerCase();
  const existing = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (!existing) {
    return { ok: false, status: 404, error: 'User profile record not found.' };
  }

  const nextName = payload.name !== undefined ? String(payload.name).trim() : existing.name;
  const nextPhone = payload.phone !== undefined ? String(payload.phone).trim() : existing.phone;
  const nextCompany = payload.company !== undefined ? String(payload.company).trim() : existing.company;
  const existingExtra = JSON.parse(existing.extra_json || '{}');
  if (payload.location !== undefined) {
    existingExtra.location = String(payload.location).trim() || null;
  }

  if (!nextName || nextName.length < 2) {
    return { ok: false, status: 400, error: 'Valid name is required.' };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE users
    SET name = ?, phone = ?, company = ?, extra_json = ?, updated_at = ?
    WHERE id = ?
  `).run(nextName, nextPhone, nextCompany || 'Individual', JSON.stringify(existingExtra), now, existing.id);

  db.prepare('UPDATE sessions SET name = ? WHERE LOWER(email) = ?').run(nextName, cleanEmail);
  logAudit(db, cleanEmail, 'USER_PROFILE_UPDATED', 'Updated own account profile');

  return {
    ok: true,
    user: serializeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id), env)
  };
}

export function deleteUserByAdmin(userId, actorEmail, dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!existing) return { ok: false, status: 404, error: 'User not found.' };
  if (isAuthorizedAdminEmail(existing.email, env)) {
    return { ok: false, status: 403, error: 'Cannot delete the exclusive administrator account.' };
  }
  db.prepare('DELETE FROM sessions WHERE LOWER(email) = LOWER(?)').run(existing.email);
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  logAudit(db, actorEmail, 'ADMIN_DELETE_USER', `Deleted user ${existing.email} (${userId})`);
  return { ok: true };
}

export function updateWorkerStatusInDb(id, { status, workerId, department }, actorEmail = 'admin', dbPath = null, env = process.env) {
  const db = getDb(dbPath);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return { ok: false, status: 404, error: 'User not found.' };

  const now = new Date().toISOString();
  const nextRole = String(status) === 'Active' ? 'EMPLOYEE' : existing.role;
  db.prepare(`
    UPDATE users SET status = ?, role = ?, worker_id = COALESCE(?, worker_id), department = COALESCE(?, department), updated_at = ? WHERE id = ?
  `).run(status, nextRole, workerId || null, department || null, now, id);

  if (String(status) === 'Active') {
    const uRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (uRow) {
      let extra = {};
      try { extra = JSON.parse(uRow.extra_json || '{}'); } catch { extra = {}; }
      const empId = uRow.worker_id || `EMP-${crypto.randomInt(1000, 9999)}`;
      const existingEmp = db.prepare('SELECT id FROM employees WHERE LOWER(email) = LOWER(?)').get(uRow.email);
      if (!existingEmp) {
        db.prepare(`
          INSERT OR IGNORE INTO employees (id, user_id, name, email, phone, skills_json, qualifications, availability_status, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', 'Active', ?, ?)
        `).run(empId, uRow.id, uRow.name, uRow.email.toLowerCase(), uRow.phone || '', JSON.stringify(extra.skills || []), String(extra.qualification || uRow.department || 'Engineering'), now, now);
      } else {
        db.prepare(`UPDATE employees SET status = 'Active', updated_at = ? WHERE LOWER(email) = LOWER(?)`).run(now, uRow.email);
      }
    }
    db.prepare(`UPDATE sessions SET role = 'EMPLOYEE' WHERE LOWER(email) = LOWER(?)`).run(existing.email);
    try {
      db.prepare(`
        UPDATE employee_applications
        SET status = CASE WHEN status IN ('DRAFT', 'PENDING_REVIEW', 'UNDER_REVIEW') THEN 'SHORTLISTED' ELSE status END,
            workflow_stage = CASE WHEN COALESCE(workflow_stage, '') IN ('', 'APPLICATION_RECEIVED', 'UNDER_REVIEW') THEN 'SHORTLISTED' ELSE workflow_stage END,
            updated_at = ?
        WHERE LOWER(applicant_email) = LOWER(?)
      `).run(now, existing.email);
    } catch { /* table may not exist yet */ }
  } else if (String(status) === 'Suspended' || String(status) === 'Rejected') {
    db.prepare(`UPDATE employees SET status = ? , updated_at = ? WHERE LOWER(email) = LOWER(?)`).run(String(status), now, existing.email);
    db.prepare(`DELETE FROM sessions WHERE LOWER(email) = LOWER(?)`).run(existing.email);
    if (String(status) === 'Rejected') {
      try {
        db.prepare(`UPDATE employee_applications SET status = 'REJECTED', workflow_stage = 'REJECTED', updated_at = ? WHERE LOWER(applicant_email) = LOWER(?)`).run(now, existing.email);
      } catch { /* table may not exist yet */ }
    }
  }

  logAudit(db, actorEmail, 'WORKER_STATUS', `Worker ${id} -> ${status}`);
  return { ok: true, user: serializeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id), env, db) };
}

export function createEnquiryInDb(payload, dbPath = null) {
  const db = getDb(dbPath);
  const cleanEmail = String(payload.email || '').trim().toLowerCase();
  const cleanDesc = String(payload.description || '').trim();
  const existingDup = cleanEmail
    ? db.prepare(`SELECT * FROM enquiries WHERE LOWER(TRIM(email)) = ? AND LOWER(TRIM(description)) = ? ORDER BY created_at DESC LIMIT 1`).get(cleanEmail, cleanDesc.toLowerCase())
    : null;
  if (existingDup) {
    return {
      id: existingDup.id,
      name: existingDup.name,
      email: existingDup.email,
      phone: existingDup.phone,
      company: existingDup.company,
      projectType: JSON.parse(existingDup.project_type_json || '[]'),
      budget: existingDup.budget,
      timeline: existingDup.timeline,
      description: existingDup.description,
      status: existingDup.status,
      date: existingDup.date
    };
  }
  const id = `LEAD-${crypto.randomInt(100, 999)}`;
  const now = new Date().toISOString();
  const date = now.split('T')[0];

  db.prepare(`
    INSERT INTO enquiries (id, name, email, phone, company, project_type_json, budget, timeline, description, status, date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?, ?)
  `).run(
    id,
    String(payload.name || '').trim(),
    String(payload.email || '').trim(),
    String(payload.phone || 'Not provided').trim(),
    String(payload.company || 'Individual').trim(),
    JSON.stringify(payload.projectTypes || payload.projectType || ['Website Development']),
    String(payload.budget || ''),
    String(payload.timeline || ''),
    String(payload.description || '').trim(),
    date,
    now
  );

  return {
    id,
    name: String(payload.name || '').trim(),
    email: String(payload.email || '').trim(),
    phone: String(payload.phone || 'Not provided').trim(),
    company: String(payload.company || 'Individual').trim(),
    projectType: payload.projectTypes || payload.projectType || ['Website Development'],
    budget: String(payload.budget || ''),
    timeline: String(payload.timeline || ''),
    description: String(payload.description || '').trim(),
    status: 'New',
    date
  };
}

export function getEnquiriesFromDb(dbPath = null) {
  const db = getDb(dbPath);
  return db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC').all().map((e) => ({
    id: e.id,
    name: e.name,
    email: e.email,
    phone: e.phone,
    company: e.company,
    projectType: JSON.parse(e.project_type_json || '[]'),
    budget: e.budget,
    timeline: e.timeline,
    description: e.description,
    status: e.status,
    date: e.date
  }));
}

export function updateEnquiryStatusInDb(id, status, dbPath = null) {
  const db = getDb(dbPath);
  db.prepare('UPDATE enquiries SET status = ? WHERE id = ?').run(String(status), id);
  return { ok: true };
}

export function getAuditLogsFromDb(dbPath = null) {
  const db = getDb(dbPath);
  return db.prepare('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 100').all();
}

export function logAudit(db, actorEmail, action, details) {
  const id = `AUD-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
  db.prepare('INSERT INTO audit_logs (id, actor_email, action, details, timestamp) VALUES (?, ?, ?, ?, ?)').run(
    id,
    String(actorEmail || 'system'),
    action,
    details,
    new Date().toISOString()
  );
}
