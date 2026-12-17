import fs from 'node:fs';
import { getDb, isAuthorizedAdminSession, logAudit } from './db.js';
import { createDatabaseBackup, listDatabaseBackups } from './backupService.js';

const INDEX_STATEMENTS = [
  'CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email))',
  'CREATE INDEX IF NOT EXISTS idx_users_role_status ON users (role, status)',
  'CREATE INDEX IF NOT EXISTS idx_sessions_email_exp ON sessions (LOWER(email), expires_at)',
  'CREATE INDEX IF NOT EXISTS idx_orders_cust_email ON orders (LOWER(customer_email), created_at)',
  'CREATE INDEX IF NOT EXISTS idx_orders_status_pay ON orders (status, payment_status)',
  'CREATE INDEX IF NOT EXISTS idx_enquiries_email_stat ON enquiries (LOWER(email), status, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_employees_email_stat ON employees (LOWER(email), status)',
  'CREATE INDEX IF NOT EXISTS idx_otp_chal_exp ON otp_challenges (expires_at, status)',
  'CREATE INDEX IF NOT EXISTS idx_api_metrics_ts ON api_usage_metrics (created_at)'
];

export function ensureProductionIndexes(db) {
  for (const sql of INDEX_STATEMENTS) {
    try {
      db.exec(sql);
    } catch {
      // Ignore only if target optional table hasn't been initialized on this connection yet
    }
  }
}

export function inspectDatabaseHealth(dbPath = null) {
  const db = getDb(dbPath);
  ensureProductionIndexes(db);

  const activePath = dbPath || process.env.KAVRON_DB_PATH || `${process.cwd()}/data/kavron.db`;
  const walPath = `${activePath}-wal`;
  const shmPath = `${activePath}-shm`;

  const integrityRow = db.prepare('PRAGMA integrity_check').get();
  const quickRow = db.prepare('PRAGMA quick_check').get();
  const fkCheck = db.prepare('PRAGMA foreign_key_check').all();

  const pragmas = {
    journalMode: db.prepare('PRAGMA journal_mode').get()?.journal_mode || 'unknown',
    foreignKeys: Boolean(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys),
    busyTimeoutMs: db.prepare('PRAGMA busy_timeout').get()?.timeout ?? 0,
    synchronous: db.prepare('PRAGMA synchronous').get()?.synchronous ?? 0,
    tempStore: db.prepare('PRAGMA temp_store').get()?.temp_store ?? 0,
    cacheSize: db.prepare('PRAGMA cache_size').get()?.cache_size ?? 0
  };

  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all();
  const indexCount = db
    .prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'")
    .get().c;

  const nonEmptyTables = [];
  let totalRows = 0;
  for (const t of tables) {
    const c = db.prepare(`SELECT COUNT(*) as c FROM "${t.name}"`).get().c;
    totalRows += c;
    if (c > 0) nonEmptyTables.push({ table: t.name, rows: c });
  }

  const nowMs = Date.now();
  const duplicateEnquiriesCount = db.prepare(`
    SELECT COALESCE(SUM(cnt - 1), 0) as dup_count
    FROM (
      SELECT COUNT(*) as cnt
      FROM enquiries
      GROUP BY LOWER(email), LOWER(description)
      HAVING cnt > 1
    )
  `).get().dup_count;

  const staleOtpChallengesCount = db.prepare(`
    SELECT COUNT(*) as c
    FROM otp_challenges
    WHERE status IN ('consumed', 'used', 'invalidated', 'delivery_failed')
       OR expires_at < ?
  `).get(nowMs).c;

  const expiredSessionsCount = db.prepare(`
    SELECT COUNT(*) as c FROM sessions WHERE expires_at < ?
  `).get(nowMs).c;

  const staleRateLimitsCount = db.prepare(`
    SELECT COUNT(*) as c FROM otp_rate_limits WHERE window_start < ?
  `).get(nowMs - 86_400_000).c;

  return {
    ok: true,
    checkedAt: new Date().toISOString(),
    integrityStatus: integrityRow?.integrity_check || 'unknown',
    quickCheckStatus: quickRow?.quick_check || 'unknown',
    foreignKeyViolations: fkCheck.length,
    pragmas,
    sizeBytes: fs.existsSync(activePath) ? fs.statSync(activePath).size : 0,
    walSizeBytes: fs.existsSync(walPath) ? fs.statSync(walPath).size : 0,
    shmSizeBytes: fs.existsSync(shmPath) ? fs.statSync(shmPath).size : 0,
    totalTables: tables.length,
    totalIndexes: indexCount,
    totalRows,
    nonEmptyTables,
    cleanliness: {
      duplicateEnquiriesCount: Number(duplicateEnquiriesCount || 0),
      staleOtpChallengesCount: Number(staleOtpChallengesCount || 0),
      expiredSessionsCount: Number(expiredSessionsCount || 0),
      staleRateLimitsCount: Number(staleRateLimitsCount || 0)
    },
    backupsCount: listDatabaseBackups(dbPath).length
  };
}

export function optimizeAndCleanDatabase(session, options = {}, dbPath = null, env = process.env) {
  if (!isAuthorizedAdminSession(session, env)) {
    return { ok: false, status: 403, error: 'Administrator privileges required to optimize database.' };
  }

  const db = getDb(dbPath);
  const healthBefore = inspectDatabaseHealth(dbPath);
  const backup = createDatabaseBackup({ dbPath, label: 'pre-optimize' });

  const {
    cleanDuplicates = true,
    cleanStaleOtps = true,
    cleanExpiredSessions = true,
    runVacuum = true
  } = options || {};

  let duplicatesRemoved = 0;
  let staleOtpsRemoved = 0;
  let expiredSessionsRemoved = 0;
  let staleRateLimitsRemoved = 0;

  db.exec('BEGIN');
  try {
    if (cleanDuplicates) {
      duplicatesRemoved = db.prepare(`
        DELETE FROM enquiries
        WHERE id NOT IN (
          SELECT id FROM (
            SELECT id, ROW_NUMBER() OVER (
              PARTITION BY LOWER(email), LOWER(description)
              ORDER BY created_at DESC, rowid DESC
            ) as rn
            FROM enquiries
          ) WHERE rn = 1
        )
      `).run().changes;
    }

    const nowMs = Date.now();
    if (cleanStaleOtps) {
      staleOtpsRemoved = db.prepare(`
        DELETE FROM otp_challenges
        WHERE status IN ('consumed', 'used', 'invalidated', 'delivery_failed')
           OR expires_at < ?
      `).run(nowMs).changes;

      staleRateLimitsRemoved = db.prepare(`
        DELETE FROM otp_rate_limits WHERE window_start < ?
      `).run(nowMs - 86_400_000).changes;
    }

    if (cleanExpiredSessions) {
      expiredSessionsRemoved = db.prepare(`
        DELETE FROM sessions WHERE expires_at < ?
      `).run(nowMs).changes;
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return { ok: false, status: 500, error: err?.message || 'Database cleanup transaction failed.' };
  }

  ensureProductionIndexes(db);

  let walCheckpointed = false;
  let analyzed = false;
  let vacuumed = false;
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    walCheckpointed = true;
  } catch {
    // Non-fatal under active concurrent reader
  }
  try {
    db.exec('ANALYZE;');
    db.exec('PRAGMA optimize;');
    analyzed = true;
  } catch {
    // Non-fatal
  }
  if (runVacuum) {
    try {
      db.exec('VACUUM;');
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      vacuumed = true;
    } catch {
      // Fallback safely when another transaction holds a read snapshot
    }
  }

  const cleanupReport = {
    duplicatesRemoved,
    staleOtpsRemoved,
    expiredSessionsRemoved,
    staleRateLimitsRemoved,
    walCheckpointed,
    analyzed,
    vacuumed
  };

  logAudit(
    db,
    session.email,
    'DATABASE_HEALTH_OPTIMIZED',
    `Backup ${backup.fileName}; cleaned duplicates=${duplicatesRemoved}, otps=${staleOtpsRemoved}, sessions=${expiredSessionsRemoved}`
  );

  const healthAfter = inspectDatabaseHealth(dbPath);
  return { ok: true, backup, cleanupReport, healthBefore, healthAfter };
}
