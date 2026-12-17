import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb, resetDbConnectionForTests } from './db.js';

function getBackupDir(dbPath = null) {
  const targetDb = dbPath || process.env.KAVRON_DB_PATH || path.resolve(process.cwd(), 'data', 'kavron.db');
  return path.join(path.dirname(targetDb), 'backups');
}

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function createDatabaseBackup({ dbPath = null, label = 'manual' } = {}) {
  const db = getDb(dbPath);
  const backupDir = getBackupDir(dbPath);
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeLabel = String(label || 'manual').replace(/[^a-zA-Z0-9_-]/g, '');
  const fileName = `kavron-backup-${safeLabel}-${stamp}.db`;
  const destPath = path.join(backupDir, fileName);

  // SQLite native atomic hot backup without locking out concurrent WAL readers
  const escapedPath = destPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escapedPath}';`);

  const stats = fs.statSync(destPath);
  const checksum = sha256File(destPath);
  const metaPath = `${destPath}.sha256.json`;
  const metadata = {
    fileName,
    createdAt: new Date().toISOString(),
    sizeBytes: stats.size,
    sha256: checksum,
    label: safeLabel
  };
  fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2));

  return metadata;
}

export function listDatabaseBackups(dbPath = null) {
  const backupDir = getBackupDir(dbPath);
  if (!fs.existsSync(backupDir)) return [];
  return fs
    .readdirSync(backupDir)
    .filter((f) => f.endsWith('.db'))
    .map((fileName) => {
      const fullPath = path.join(backupDir, fileName);
      const metaPath = `${fullPath}.sha256.json`;
      const stats = fs.statSync(fullPath);
      let sha256 = '';
      let label = 'manual';
      let verified = false;
      if (fs.existsSync(metaPath)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          sha256 = meta.sha256 || '';
          label = meta.label || 'manual';
          verified = Boolean(sha256 && sha256File(fullPath) === sha256);
        } catch {
          verified = false;
        }
      }
      return {
        fileName,
        label,
        sizeBytes: stats.size,
        createdAt: stats.mtime.toISOString(),
        sha256,
        checksumVerified: verified
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function verifyAndRestoreBackup({ fileName, dbPath = null }) {
  const safeName = path.basename(String(fileName || ''));
  if (!safeName.endsWith('.db')) {
    return { ok: false, status: 400, error: 'Invalid backup filename.' };
  }
  const targetDb = dbPath || process.env.KAVRON_DB_PATH || path.resolve(process.cwd(), 'data', 'kavron.db');
  const backupDir = getBackupDir(targetDb);
  const srcPath = path.join(backupDir, safeName);
  if (!fs.existsSync(srcPath)) {
    return { ok: false, status: 404, error: 'Backup snapshot not found.' };
  }

  const metaPath = `${srcPath}.sha256.json`;
  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const actualHash = sha256File(srcPath);
    if (meta.sha256 && actualHash !== meta.sha256) {
      return { ok: false, status: 422, error: 'Backup SHA-256 integrity verification failed.' };
    }
  }

  // Create pre-restore safety snapshot before swapping database file
  createDatabaseBackup({ dbPath: targetDb, label: 'pre-restore' });
  resetDbConnectionForTests();
  fs.copyFileSync(srcPath, targetDb);
  for (const suffix of ['-wal', '-shm']) {
    const wal = `${targetDb}${suffix}`;
    if (fs.existsSync(wal)) fs.unlinkSync(wal);
  }
  getDb(targetDb);
  return { ok: true, restoredFrom: safeName };
}
