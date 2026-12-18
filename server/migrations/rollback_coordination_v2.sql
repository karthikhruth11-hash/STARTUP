-- ============================================================================
-- ROLLBACK SCRIPT for KAVRON Coordination Platform Migration v2
-- WARNING: Dropping coordination tables deletes records created after v2 rollout.
-- Take a SQLite snapshot (VACUUM INTO backup) before running rollback.
-- ============================================================================

DROP TABLE IF EXISTS coordination_audit_log;
DROP TABLE IF EXISTS email_outbox;
DROP TABLE IF EXISTS company_announcements;
DROP TABLE IF EXISTS coordination_tasks;
DROP TABLE IF EXISTS external_exam_assignments;
DROP TABLE IF EXISTS external_examinations;
