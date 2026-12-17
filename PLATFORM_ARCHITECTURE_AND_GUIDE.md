# KAVRON / KARVAN — Business Platform Architecture, Security & Operations Guide

## 1. Platform Architecture Overview

This platform connects **Clients**, **Employees**, and the **Company Owner (Admin)** across three isolated role-based dashboards powered by React 19, Vite 8, and an authenticated Node.js REST + SSE API backed by SQLite (WAL mode) with a production PostgreSQL Row-Level Security (RLS) schema migration.

- **Client Dashboard (`/dashboard`)**:
  - Configurable Entry Access (**Standard Project Chat ₹1** vs **Advanced Consultancy ₹100** — separate optional bookings unlocked strictly via server-verified payment).
  - Flexible Project Lifecycle (**Enquiries -> Quotation Approval/Rejection -> Agreed Milestone Payments -> Form 2 Specifications -> 50% Milestone Approved Progress Reports -> Delivery & Support Tickets**).
  - Live Real-Time WhatsApp-Style Chat (`CLIENT_ADMIN` + `CON-...` consultation rooms) with attachments, typing indicators, and read receipts (`✓✓`).
- **Admin Control Center (`/admin`)**:
  - Restricted exclusively to `ADMIN_EMAIL` (`karthikhruth@gmail.com`) via Gmail OTP verification + server-side session checks.
  - Manages Entry Pricing (`₹1`/`₹100`), Customer Access (`Active`/`Suspended`), Quotations & Per-Project Payment Milestones, 50% Milestone Reports, GitHub Repository Code Review & Company Transfer, Vercel Deployments, Employee Payout Requests, Support Tickets, AI Studio Division, Real SQLite Analytics, and Database Backups.
- **Employee Workspace (`/employee`)**:
  - Scoped strictly to assigned projects (no client PII, no client pricing, no `CLIENT_ADMIN` chat access).
  - Supports task updates, progress uploads, verified GitHub repository submissions, payout requests with encrypted destination details, AI Studio tasks, and isolated `ADMIN_EMPLOYEE` real-time chat.

---

## 2. Database Schema & Tenant Isolation

### Active Local / Self-Hosted Runtime (`server/db.js`, `server/lifecycleDb.js`, `server/platformV2Db.js`, `server/aiStudioDb.js`)
- Engine: Node SQLite (`WAL` mode + `PRAGMA foreign_keys = ON`) with composite indexes across high-frequency tenant queries (`projects(client_email, status)`, `projects(assigned_employee_id, status)`, `private_messages(project_id, channel_type, created_at)`, `notifications(recipient_email, is_read, created_at)`).
- Tenant Enforcement: Every read/write route verifies authenticated session state, account active status (`status !== 'Suspended'`), role (`ADMIN`, `CLIENT`, `EMPLOYEE`), and resource ownership at the query level (`serializeProjectForViewer` strips PII/margins per role).
- Field Encryption: Sensitive payout details are encrypted at rest via AES-256-GCM (`server/cryptoUtils.js`).

### Production PostgreSQL RLS Migration (`server/migrations/postgres_001_rls_schema.sql`)
When deploying to managed PostgreSQL for multi-instance 100k+ user scaling, apply `server/migrations/postgres_001_rls_schema.sql` which defines normalized tables (`app_users`, `consultancy_bookings`, `company_projects`, `project_payment_milestones`, `private_messages`, `project_repo_submissions`) and activates `ENABLE ROW LEVEL SECURITY` tenant policies (`consultancy_tenant_policy`, `projects_tenant_policy`, `messages_isolation_policy`, `repo_submissions_isolation_policy`).

---

## 3. Environment Variables Reference (`.env`)

Configure secrets exclusively on the backend (do NOT prefix server secrets with `VITE_`):

- `ADMIN_EMAIL`: Exclusive authorized owner Gmail (`karthikhruth@gmail.com`).
- `OTP_SENDER_EMAIL` / `GMAIL_APP_PASSWORD` or `RESEND_API_KEY`: Real-time OTP and email notification transport.
- `OTP_HASH_SECRET`: HMAC key for OTP hashes (auto-generated in SQLite if omitted).
- `ENCRYPTION_SECRET`: AES-256-GCM secret for encrypting sensitive payout fields at rest.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`: Authoritative server-side payment order, HMAC verification, and webhook replay validation.
- `GITHUB_TOKEN`, `GITHUB_COMPANY_ORG`: Enables authenticated private repo inspection and real organization transfer / commit-preserving mirror import. Without these set, repo transfer returns an explicit `503 PENDING_CONFIG` rather than simulating transfer.
- `VERCEL_TOKEN`, `VERCEL_TEAM_ID`: Enables Admin-triggered Vercel deployment creation.
- `POSTGRES_URL`: Target connection string when running against PostgreSQL RLS.

---

## 4. Database Backup & Recovery Strategy (`server/backupService.js`)

- **Atomic Hot Backups**: Uses SQLite `VACUUM INTO` so live WAL readers/writers are never blocked, storing timestamped `.db` snapshots in `data/backups/` alongside `.sha256.json` integrity manifests.
- **On-Demand Admin Backups**: Accessible via **Admin Control Center -> V2 Controls -> SQLite Backups** (`POST /api/admin/system/backups`).
- **Verified Recovery**: `verifyAndRestoreBackup()` validates the snapshot SHA-256 checksum against its manifest, takes an automatic `pre-restore` safety backup of the current DB, swaps the snapshot cleanly, and clears stale `-wal`/`-shm` sidecars.

---

## 5. Local Development & Verification Commands

```powershell
# 1. Start local full-stack Vite + SQLite API server
npm run dev

# 2. Run all verification suites
node scripts/verify_platform_v2.mjs
node scripts/verify_lifecycle.mjs
node scripts/verify_ai_studio.mjs
node scripts/verify_rbac.mjs
node scripts/verify_otp_auth.mjs
node scripts/verify_system.mjs

# 3. Static lint & production bundle check
npx vite build
```
