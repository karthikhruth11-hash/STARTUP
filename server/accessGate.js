export const COORDINATION_WORKFLOW_STAGES = [
  'APPLICATION_RECEIVED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'EXAMINATION_ASSIGNED',
  'EXAMINATION_COMPLETED',
  'INTERVIEW_APPROVED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'REJECTED',
  'HIRED'
];

export const STAGE_TO_LEGACY_STATUS = {
  APPLICATION_RECEIVED: 'PENDING_REVIEW',
  UNDER_REVIEW: 'UNDER_REVIEW',
  SHORTLISTED: 'SHORTLISTED',
  EXAMINATION_ASSIGNED: 'APPROVED_FOR_TEST',
  EXAMINATION_COMPLETED: 'TEST_COMPLETED',
  INTERVIEW_APPROVED: 'TEST_COMPLETED',
  INTERVIEW_SCHEDULED: 'INTERVIEW_SCHEDULED',
  INTERVIEW_COMPLETED: 'INTERVIEW_COMPLETED',
  SELECTED: 'SELECTED',
  REJECTED: 'REJECTED',
  HIRED: 'HIRED'
};

export function inferWorkflowStageFromApp(app) {
  if (!app) return 'APPLICATION_RECEIVED';
  if (app.workflow_stage && COORDINATION_WORKFLOW_STAGES.includes(app.workflow_stage)) {
    return app.workflow_stage;
  }
  if (app.interview_approved && !['INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'SELECTED', 'REJECTED', 'HIRED', 'ONBOARDED'].includes(app.status)) {
    return 'INTERVIEW_APPROVED';
  }
  const map = {
    DRAFT: 'APPLICATION_RECEIVED',
    PENDING_REVIEW: 'APPLICATION_RECEIVED',
    UNDER_REVIEW: 'UNDER_REVIEW',
    SHORTLISTED: 'SHORTLISTED',
    ADDITIONAL_INFORMATION_REQUIRED: 'UNDER_REVIEW',
    APPROVED_FOR_TEST: 'EXAMINATION_ASSIGNED',
    TEST_COMPLETED: 'EXAMINATION_COMPLETED',
    INTERVIEW_SCHEDULED: 'INTERVIEW_SCHEDULED',
    INTERVIEW_COMPLETED: 'INTERVIEW_COMPLETED',
    SELECTED: 'SELECTED',
    REJECTED: 'REJECTED',
    HIRED: 'HIRED',
    ONBOARDED: 'HIRED'
  };
  return map[app.status] || 'APPLICATION_RECEIVED';
}

const EXAM_UNLOCK_STAGES = new Set([
  'SHORTLISTED',
  'EXAMINATION_ASSIGNED',
  'EXAMINATION_COMPLETED',
  'INTERVIEW_APPROVED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'HIRED'
]);

const INTERVIEW_UNLOCK_STAGES = new Set([
  'INTERVIEW_APPROVED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'HIRED'
]);

const SELECTED_OR_HIRED_STAGES = new Set(['SELECTED', 'HIRED']);

/**
 * Single Source of Truth for strict sequential candidate/employee gating:
 * 1. Application Submitted -> Locked (No exams, no interviews, no courses/materials/tasks)
 * 2. Admin Approves & Shortlists (SHORTLISTED) -> External Exam link unlocks
 * 3. Exam Completed & Admin Shortlists for Interview (INTERVIEW_APPROVED) -> Live Interview date/link unlocks
 * 4. Selected in Interview + Employee Account Activated -> Full Employee Portal unlocks (Courses, Materials, Tasks, Workspaces)
 */
export function computeSequentialAccessGate({ userRow = null, appRow = null, isAdmin = false, hasCompletedExternalExam = false } = {}) {
  if (isAdmin) {
    return {
      isAdmin: true,
      workflowStage: 'HIRED',
      applicationApprovedForExam: true,
      examCompleted: true,
      interviewAccessUnlocked: true,
      selectedInInterview: true,
      fullPortalUnlocked: true
    };
  }

  const roleUpper = String(userRow?.role || 'USER').toUpperCase();
  const statusUpper = String(userRow?.status || '').toUpperCase();
  const isActiveEmployee = roleUpper === 'EMPLOYEE' && statusUpper === 'ACTIVE';

  if (!appRow) {
    return {
      isAdmin: false,
      workflowStage: isActiveEmployee ? 'HIRED' : 'UNREGISTERED',
      applicationApprovedForExam: isActiveEmployee,
      examCompleted: isActiveEmployee,
      interviewAccessUnlocked: isActiveEmployee,
      selectedInInterview: isActiveEmployee,
      fullPortalUnlocked: isActiveEmployee
    };
  }

  const stage = inferWorkflowStageFromApp(appRow);
  const examCompleted = Boolean(
    hasCompletedExternalExam ||
    ['EXAMINATION_COMPLETED', 'INTERVIEW_APPROVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'SELECTED', 'HIRED'].includes(stage)
  );
  const applicationApprovedForExam = EXAM_UNLOCK_STAGES.has(stage);
  const interviewAccessUnlocked = Boolean(
    (appRow.interview_approved || INTERVIEW_UNLOCK_STAGES.has(stage)) &&
    stage !== 'REJECTED'
  );
  const selectedInInterview = SELECTED_OR_HIRED_STAGES.has(stage);
  const fullPortalUnlocked = Boolean(isActiveEmployee && selectedInInterview);

  return {
    isAdmin: false,
    workflowStage: stage,
    applicationApprovedForExam,
    examCompleted,
    interviewAccessUnlocked,
    selectedInInterview,
    fullPortalUnlocked
  };
}
