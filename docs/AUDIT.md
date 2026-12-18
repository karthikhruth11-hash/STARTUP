# KAVRON — Complete System Audit & Implementation Plan (M0)

**Audit Date:** 2026-12-18  
**Project:** KAVRON — Beyond Limits (`C:\Users\karthik\OneDrive\Desktop\STARTUP`)  
**Authoritative Runtime DB:** Node `node:sqlite` (`data/kavron.db` local; `/tmp/kavron.db` serverless fallback)  

---

## 1. Executive Summary & Architectural Reality Check

### Frontend & Backend Stack
- **Frontend:** React 19 (`react` ^19.3.1), Vite 8 (`vite` ^8.3.4), `lucide-react`, custom CSS ([src/index.css](src/index.css) + [src/styles/enterpriseWorkspace.css](src/styles/enterpriseWorkspace.css)). **Tailwind CSS is NOT installed.**
- **Backend:** Custom Node 24 HTTP router ([server/apiHandler.js](server/apiHandler.js)) mounted inside Vite middleware ([vite.config.js](vite.config.js)) locally and [api/index.js](api/index.js) on Vercel.
- **Database Status (SQLite vs. Supabase):**
  - Local SQLite database `data/kavron.db` currently holds **135 tables** (`users`: 6, `employees`: 3, `employee_applications`: 1, `audit_logs`: 66, etc.).
  - **No Supabase client, Supabase Auth, or Supabase RLS environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_URL`) are present** in `.env`, `package.json`, or Vercel environment variables. Only a template SQL file exists at `server/migrations/postgres_001_rls_schema.sql`.
  - All real data operations run against SQLite (`node:sqlite`), while migrations are documented symmetrically for SQLite + future PostgreSQL/Supabase RLS rollout.

---

## 2. Identified Problems, Root Causes & Affected Files

| # | Problem Area | Root Cause | Affected Files | Severity |
|---|---|---|---|---|
| 1 | **Employee Registration & Login Failures Across Serverless Containers** | Early builds stored OTP challenges and sessions strictly inside ephemeral `/tmp/kavron.db` per Vercel container, causing `401 Invalid or expired verification code` and post-login redirect loops when requests hit different containers. Also `/employee-apply` lacked full multi-step privacy/consent/profile parity and passwordless/password unified conversion. | `server/otpEngine.js`, `server/db.js`, `server/cryptoUtils.js`, `src/utils/otpService.js`, `src/context/AppContext.jsx`, `src/pages/EmployeeRegistrationPage.jsx`, `src/pages/AuthPages.jsx` | Critical |
| 2 | **Employee Dashboard Missing Coordination Workflows / Cluttered with Unwanted Internal Modules** | `EmployeeDashboard.jsx` combined internal mock exam runners and built-in WebRTC classroom clones with fragmented tabs (`CandidatePortalPage` vs `EmployeeDashboard`) rather than coordinating the founder's real workflow: **External Exam Links**, **External Zoom/Meet Links**, **Study Materials**, **Assigned Tasks**, **Announcements**, and **Profile Updates**. | `src/pages/EmployeeDashboard.jsx`, `src/pages/CandidatePortalPage.jsx`, `src/components/training/EmployeeTrainingAcademy.jsx`, `src/config/workspaceNavigation.js` | High |
| 3 | **Admin Recruitment & Interview Scheduling Workflow Gaps** | `AdminRecruitmentCenter.jsx` was styled with unbacked Tailwind classes, used generic internal exam builders instead of simple external examination link assignment + manual result confirmation, lacked strict **Approve Interview -> Schedule (IST) with conflict checks -> Reschedule / Cancel / No-Show -> 7-Category Private Evaluation** flow, and mixed statuses inconsistently. | `src/components/recruitment/AdminRecruitmentCenter.jsx`, `server/recruitmentDb.js`, `server/recruitmentMigrations.js`, `server/recruitmentRoutes.js` | High |
| 4 | **Training Academy Broken Layout & Unwanted Internal Zoom/Fee Complexity** | `AdminTrainingAcademy.jsx` rendered broken/unstyled form fields where Tailwind utility classes failed without Tailwind installed, and centered on internal WebRTC video streaming + Founding 10 seat pricing instead of **Founder-led Zoom class link publishing, material sharing, edits, and cancellations**. | `src/components/training/AdminTrainingAcademy.jsx`, `src/components/training/EmployeeTrainingAcademy.jsx`, `server/trainingAcademyDb.js` | High |
| 5 | **Database Coordination Tables Missing (`announcements`, `email_outbox`, external exam assignments, structured task submissions)** | No persistent `email_outbox` log tracked whether SMTP/Resend succeeded or failed; no dedicated `company_announcements` table or simple `coordination_tasks` workflow; `audit_logs` lacked structured before/after columns (`previous_value`, `new_value`) on HR actions. | `server/db.js`, `server/otpEngine.js`, `server/recruitmentMigrations.js` | High |
| 6 | **Environment Variable Secret Hygiene Risk** | `.env` defines `VITE_GMAIL_APP_PASSWORD` and `VITE_RESEND_API_KEY`. Even when unused by client bundles, `VITE_*` prefixes risk accidental exposure if ever referenced via `import.meta.env`. | `.env`, `.env.example`, `server/otpEngine.js` | Medium |

---

## 3. Database & Security Analysis

1. **Duplicate Auth Prevention:** Selecting a candidate and activating their employee account (`ACTIVATE_EMPLOYEE`) must mutate their existing `users` record (`role = 'EMPLOYEE'`, `worker_id = 'EMP-XXXX'`, `department`, `status = 'Active'`) and link `employee_profiles` / `employees` rather than inserting a second auth user.
2. **External Exam Completion Integrity:** Opening an external examination URL logs `opened_at` (`OPENED`) strictly as engagement telemetry—never `COMPLETED`. Only an authorized Administrator can confirm completion and record score/result (`PASSED` / `FAILED`).
3. **Private Record Isolation (RBAC / Row Scoping):**
   - All `/api/coordination/admin/*` endpoints strictly enforce `isAuthorizedAdminSession(session, env)` using server-verified HMAC tokens + `ADMIN_EMAIL` invariant (never editable client claims).
   - Employee directory endpoints restrict full profile/resume/evaluation access to Admins; Employees receive strictly their own profile, tasks, assigned classes, external exam assignments, interviews, announcements, and notifications.
   - Interview evaluations (`interview_evaluations`) are strictly Admin-only.
4. **Email Outbox Integrity:** Every automated notification writes a row to `email_outbox` (`QUEUED` -> `SENT` or `FAILED` with provider/error details). No endpoint reports delivered email unless transport returned `ok: true`.

---

## 4. Phased Implementation Plan (M1–M11)

- **M1 (`server/coordinationMigrations.js` & SQL docs):** Add idempotent schema upgrades (`external_examinations`, `external_exam_candidates`, `coordination_tasks`, `company_announcements`, `email_outbox`, `admin_activity_logs` before/after columns) + rollback SQL.
- **M2–M9 (`server/coordinationDb.js` & `server/coordinationRoutes.js`):** Build complete backend APIs for:
  - Tracked `deliverTrackedEmail` outbox & `recordAdminActivity` diff log
  - Multi-step candidate registration & admin 10-stage recruitment pipeline
  - External examination link assignment & admin-confirmed grading
  - IST (`Asia/Kolkata`) interview approval, scheduling with conflict check, reschedule, cancel, reminder, completion, no-show & 7-category private evaluation
  - One-account Candidate -> Employee activation & Directory management
  - Founder-led Training Academy (Zoom link classes + study materials)
  - Employee Task Management (`Assigned`, `In Progress`, `Submitted`, `Under Review`, `Completed`, `Revisions Required`) & Company Announcements
  - Real SQLite Admin Dashboard aggregations
- **M10 (Enterprise UI/UX):** Upgrade Employee Dashboard (`Overview`, `My Profile`, `My Application`, `My Examinations`, `My Interviews`, `My Training`, `My Tasks`, `Notifications`), Candidate Registration & Portal, Admin Recruitment + External Exams + Interviews + Evaluation + Directory + Tasks + Announcements + Training Coordination + Outbox/Audit monitors using dark-navy/blue enterprise components cleanly.
- **M11 (Verification):** Run local E2E verification (`verify_otp_auth.mjs`, `verify_recruitment_e2e.mjs`, `verify_coordination_e2e.mjs`), verify lint + Vite build + local routes (`http://localhost:5173/`), produce final changelog/security/test/deployment reports, and **await explicit user approval before any Git/Vercel deployment**.
