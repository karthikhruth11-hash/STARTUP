import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Database,
  ExternalLink,
  FileText,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  Video
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  EnterpriseBadge,
  EnterpriseCard,
  EnterpriseEmptyState,
  EnterpriseField,
  EnterpriseSkeleton,
  EnterpriseStatCard,
  EnterpriseToast
} from '../ui/EnterpriseUi';

const WORKFLOW_STAGES = [
  { key: 'APPLICATION_RECEIVED', label: '1. Application Received' },
  { key: 'UNDER_REVIEW', label: '2. Under Review' },
  { key: 'SHORTLISTED', label: '3. Shortlisted' },
  { key: 'EXAM_ASSIGNED', label: '4. Examination Assigned' },
  { key: 'EXAM_COMPLETED', label: '5. Examination Completed' },
  { key: 'INTERVIEW_APPROVED', label: '6. Interview Approved' },
  { key: 'INTERVIEW_SCHEDULED', label: '7. Interview Scheduled' },
  { key: 'INTERVIEW_COMPLETED', label: '8. Interview Completed' },
  { key: 'SELECTED', label: '9. Selected' },
  { key: 'REJECTED', label: 'Rejected' }
];

const EVAL_CATEGORIES = [
  { key: 'technicalKnowledge', label: 'Technical Knowledge' },
  { key: 'programmingKnowledge', label: 'Programming Knowledge' },
  { key: 'communication', label: 'Communication' },
  { key: 'logicalReasoning', label: 'Logical Reasoning' },
  { key: 'problemSolving', label: 'Problem-Solving' },
  { key: 'practicalSkills', label: 'Practical Skills' },
  { key: 'professionalAttitude', label: 'Professional Attitude' }
];

const RECOMMENDATIONS = [
  'Strongly Recommended',
  'Recommended',
  'Further Evaluation Required',
  'Not Recommended'
];

export default function AdminRecruitmentCenter() {
  const [subTab, setSubTab] = useState('pipeline');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Overview + Pipeline state
  const [overview, setOverview] = useState(null);
  const [apps, setApps] = useState([]);
  const [selectedApp, setSelectedApp] = useState(null);
  const [filters, setFilters] = useState({ q: '', department: 'ALL', stage: 'ALL' });
  const [stageNote, setStageNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  // Employee Activation (single account upgrade)
  const [activateForm, setActivateForm] = useState({
    employeeId: '',
    department: 'Engineering',
    designation: 'Software Engineer',
    joiningDate: new Date().toISOString().slice(0, 10)
  });

  // External Exam Links
  const [examsData, setExamsData] = useState({ exams: [], assignments: [] });
  const [showQuestionBuilder, setShowQuestionBuilder] = useState(false);
  const [examForm, setExamForm] = useState({
    id: '',
    title: '',
    externalUrl: '',
    instructions: 'Complete all questions honestly. Scoring 50% or more automatically shortlists you for the interview.',
    deadlineAt: '',
    passingPercent: 50,
    assignAllApproved: false,
    candidateAppIds: [],
    candidateEmails: [],
    questions: []
  });
  const [newQuestion, setNewQuestion] = useState({
    prompt: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctIndex: 0,
    marks: 1
  });
  const [resultDraft, setResultDraft] = useState({});

  // Interviews (IST + Approval Gate + Conflicts)
  const [scheduleForm, setScheduleForm] = useState({
    scheduleId: '',
    applicationId: '',
    scheduledDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    scheduledTime: '11:00',
    durationMinutes: 30,
    meetingPlatform: 'GOOGLE_MEET',
    meetingUrl: '',
    invitationMessage: 'Join via Google Meet / Zoom 5 minutes before scheduled IST slot.'
  });

  // 7-Category Private Interview Evaluation
  const [evalForm, setEvalForm] = useState({
    scheduleId: '',
    technicalKnowledge: 8,
    programmingKnowledge: 8,
    communication: 8,
    logicalReasoning: 8,
    problemSolving: 8,
    practicalSkills: 8,
    professionalAttitude: 9,
    strengths: '',
    weaknesses: '',
    interviewNotes: '',
    recommendation: 'Recommended',
    selectCandidate: false
  });

  // Directory
  const [dirSearch, setDirSearch] = useState('');
  const [dirDept, setDirDept] = useState('ALL');
  const [employees, setEmployees] = useState([]);
  const [dirDrafts, setDirDrafts] = useState({});
  const selectedAppId = selectedApp?.id;

  const loadAll = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (filters.q) qs.set('q', filters.q);
      if (filters.department !== 'ALL') qs.set('department', filters.department);
      if (filters.stage !== 'ALL') qs.set('stage', filters.stage);

      const dirQs = new URLSearchParams();
      if (dirSearch) dirQs.set('q', dirSearch);
      if (dirDept !== 'ALL') dirQs.set('department', dirDept);

      const [ovRes, appsRes, exRes, dirRes] = await Promise.all([
        apiRequest('/api/coordination/admin/overview').catch(() => null),
        apiRequest(`/api/coordination/admin/applications?${qs.toString()}`),
        apiRequest('/api/coordination/admin/examinations').catch(() => ({ exams: [], assignments: [] })),
        apiRequest(`/api/coordination/admin/directory?${dirQs.toString()}`).catch(() => ({ employees: [] }))
      ]);

      setError('');
      setOverview(ovRes);
      if (!Array.isArray(appsRes?.applications)) {
        throw new Error('The server returned an invalid application list.');
      }
      const list = appsRes.applications;
      setApps(list);
      setExamsData({ exams: exRes?.exams || [], assignments: exRes?.assignments || [] });
      setEmployees(dirRes?.employees || []);

      if (selectedAppId) {
        const refreshed = list.find((a) => a.id === selectedAppId);
        if (refreshed) setSelectedApp(refreshed);
      } else if (list.length > 0) {
        setSelectedApp(list[0]);
      }
    } catch (err) {
      setError(err.message || 'Unable to load recruitment coordination data.');
    } finally {
      setLoading(false);
    }
  }, [filters, dirSearch, dirDept, selectedAppId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadAll();
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [loadAll]);

  const handleStageTransition = async (appId, targetStage) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest(`/api/coordination/admin/applications/${encodeURIComponent(appId)}/stage`, {
        method: 'POST',
        body: JSON.stringify({
          stage: targetStage,
          note: stageNote,
          rejectionReason: targetStage === 'REJECTED' ? rejectReason : ''
        })
      });
      setStageNote('');
      setRejectReason('');
      setNotice(`Application ${appId} moved to ${res.stage}. Notification email dispatched (${res.emailResult?.status || 'RECORDED'}).`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to update stage.');
    } finally {
      setBusy(false);
    }
  };

  const handleFounderDecision = async (appId, decision) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest(`/api/coordination/admin/applications/${encodeURIComponent(appId)}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          ...activateForm,
          note: stageNote,
          rejectionReason: decision === 'REJECT' ? (rejectReason || stageNote) : ''
        })
      });
      setStageNote('');
      setRejectReason('');
      const label = decision === 'DIRECT_EMPLOY' || decision === 'PROMOTE_TO_WORK'
        ? `Work Access Unlocked (${res.employeeId || 'HIRED'})`
        : decision === 'PUSH_TO_TRAINING'
          ? `Assigned to Zoom Training Track (${res.employeeId || 'TRAINING'})`
          : 'Application Rejected';
      setNotice(`Founder Decision Saved: ${label}.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to save decision.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveExternalExam = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/coordination/admin/examinations', {
        method: 'POST',
        body: JSON.stringify({
          action: examForm.id ? 'UPDATE' : 'CREATE',
          ...examForm
        })
      });
      setNotice(
        examForm.id
          ? `Examination updated (${res?.assignedCount ?? 0} recipient(s) synced).`
          : `Examination & question paper published and assigned to ${res?.assignedCount ?? 0} employee(s)/candidate(s).`
      );
      setExamForm({ id: '', title: '', externalUrl: '', instructions: 'Complete all questions honestly. Scoring 50% or more automatically shortlists you for the interview.', deadlineAt: '', passingPercent: 50, assignAllApproved: false, candidateAppIds: [], candidateEmails: [], questions: [] });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to save examination.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseExam = async (examId) => {
    setBusy(true);
    try {
      await apiRequest('/api/coordination/admin/examinations', {
        method: 'POST',
        body: JSON.stringify({ action: 'CLOSE', id: examId })
      });
      setNotice('Examination link closed.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordExamResult = async (assignmentId) => {
    const draft = resultDraft[assignmentId] || {};
    setBusy(true);
    setError('');
    try {
      await apiRequest('/api/coordination/admin/examinations', {
        method: 'POST',
        body: JSON.stringify({
          action: 'RECORD_RESULT',
          assignmentId,
          score: draft.score !== undefined && draft.score !== '' ? Number(draft.score) : null,
          maxScore: Number(draft.maxScore || 100),
          resultStatus: draft.resultStatus || 'PASSED',
          adminRemarks: draft.adminRemarks || ''
        })
      });
      setNotice('Examination result confirmed and candidate stage updated to EXAM_COMPLETED.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to record result.');
    } finally {
      setBusy(false);
    }
  };

  const handleInterviewAction = async (actionPayload) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/coordination/admin/interviews', {
        method: 'POST',
        body: JSON.stringify(actionPayload)
      });
      setNotice(`Interview action "${actionPayload.action || 'SCHEDULE'}" completed${res.emailResult ? ` (Email: ${res.emailResult.status})` : ''}.`);
      setScheduleForm((prev) => ({ ...prev, scheduleId: '' }));
      await loadAll();
    } catch (err) {
      setError(err.message || 'Interview scheduling error.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/coordination/admin/evaluations', {
        method: 'POST',
        body: JSON.stringify(evalForm)
      });
      setNotice(`Private 7-category evaluation saved. Candidate status: ${res.nextStage}.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to save evaluation.');
    } finally {
      setBusy(false);
    }
  };

  const handleDirectoryAction = async (empEmail, action) => {
    const draft = dirDrafts[empEmail] || {};
    setBusy(true);
    setError('');
    try {
      await apiRequest('/api/coordination/admin/directory', {
        method: 'POST',
        body: JSON.stringify({
          action,
          email: empEmail,
          department: draft.department,
          designation: draft.designation
        })
      });
      setNotice(`Updated employee ${empEmail} (${action}).`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Directory update failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !overview) {
    return <EnterpriseSkeleton rows={5} />;
  }

  const stats = overview?.stats || {};
  const interviews = overview?.upcomingInterviews || [];
  const emailOutbox = overview?.emailOutbox || [];
  const auditLogs = overview?.auditLogs || [];
  const dbHealth = overview?.dbHealth || {};

  return (
    <div className="kav-ent-compat" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Real SQLite Statistics Banner */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem' }}>
        <EnterpriseStatCard label="Total Applications" value={stats.totalApplications ?? apps.length} hint={`${stats.pendingApplications ?? 0} pending review`} icon={FileText} tone="blue" />
        <EnterpriseStatCard label="Shortlisted" value={stats.shortlistedCandidates ?? 0} hint={`${stats.examinationsPending ?? 0} exams pending`} icon={CheckCircle2} tone="emerald" />
        <EnterpriseStatCard label="Interviews IST" value={stats.interviewsScheduled ?? 0} hint="Approved & scheduled" icon={CalendarClock} tone="violet" />
        <EnterpriseStatCard label="Selected" value={stats.selectedCandidates ?? 0} hint="Ready for activation" icon={Award} tone="amber" />
        <EnterpriseStatCard label="Active Employees" value={stats.activeEmployees ?? employees.length} hint={`${stats.upcomingClasses ?? 0} classes • ${stats.pendingTasks ?? 0} tasks`} icon={Users} tone="emerald" />
      </div>

      {/* Step-by-Step Recruitment Navigation */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          {[
            { id: 'pipeline', label: `Step 1: Approve Candidates (${apps.length})`, icon: ShieldCheck },
            { id: 'exams', label: `Step 2: Create & Send Exam (${examsData.exams.length})`, icon: ExternalLink },
            { id: 'interviews', label: `Step 3: Interviews IST (${interviews.length})`, icon: Video },
            { id: 'directory', label: `Step 4: Active Employees (${employees.length})`, icon: Users }
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`kav-ent-btn ${active ? 'kav-ent-btn-primary' : 'kav-ent-btn-ghost'}`}
                style={{ fontSize: '0.9rem', fontWeight: 700, padding: '0.65rem 1.05rem' }}
              >
                <Icon size={16} /> {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={loadAll} className="kav-ent-btn kav-ent-btn-ghost" style={{ fontSize: '0.75rem' }}>
          <RefreshCw size={13} /> Refresh DB
        </button>
      </div>

      {error && <EnterpriseToast type="error" message={error} onDismiss={() => setError('')} />}
      {notice && <EnterpriseToast type="success" message={notice} onDismiss={() => setNotice('')} />}

      {/* TAB 1: CANDIDATE PIPELINE & 10 STAGES & ACTIVATION */}
      {subTab === 'pipeline' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) minmax(380px, 1.45fr)', gap: '1rem', alignItems: 'start' }}>
          <EnterpriseCard
            title="Candidate Applications"
            subtitle="Search verified applications & inspect 10-stage recruitment pipeline"
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.85rem' }}>
              <input
                className="kav-ent-input"
                placeholder="Search name / ID / email..."
                value={filters.q}
                onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
              />
              <select
                className="kav-ent-select"
                value={filters.stage}
                onChange={(e) => setFilters((p) => ({ ...p, stage: e.target.value }))}
              >
                <option value="ALL">All Workflow Stages</option>
                {WORKFLOW_STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                <option value="HIRED">Hired / Employee Activated</option>
              </select>
            </div>

            {apps.length === 0 ? (
              <EnterpriseEmptyState icon={Search} title="No Candidate Applications Match" description="Submitted applications appear here immediately." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '620px', overflowY: 'auto' }}>
                {apps.map((a) => {
                  const isSel = selectedApp?.id === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setSelectedApp(a);
                        setScheduleForm((prev) => ({ ...prev, applicationId: a.id }));
                        setActivateForm((prev) => ({
                          ...prev,
                          department: a.preferred_department || 'Engineering',
                          designation: a.preferred_job_role || 'Software Engineer'
                        }));
                      }}
                      className="kav-ent-card-soft"
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        borderColor: isSel ? '#3b82f6' : undefined,
                        backgroundColor: isSel ? 'rgba(37, 99, 235, 0.14)' : undefined
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <strong style={{ color: '#fff', fontSize: '0.96rem' }}>{a.fullName || a.full_name || a.applicantEmail || 'Candidate'}</strong>
                        <EnterpriseBadge tone={a.workflowStage === 'REJECTED' ? 'rose' : ['SELECTED', 'HIRED'].includes(a.workflowStage) ? 'emerald' : 'blue'}>
                          {a.workflowStage}
                        </EnterpriseBadge>
                      </div>
                      <div style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '0.3rem' }}>
                        {a.id} • {a.applicantEmail || a.applicant_email}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#cbd5e1', marginTop: '0.25rem' }}>
                        {a.preferredJobRole || a.preferred_job_role || 'Candidate'} • {a.preferredDepartment || a.preferred_department || 'Engineering'}
                        {a.interviewApproved ? ' • Interview Approved' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </EnterpriseCard>

          <EnterpriseCard
            title={selectedApp ? `${selectedApp.fullName || selectedApp.full_name || 'Candidate'} — ${selectedApp.id}` : 'Select a Candidate'}
            subtitle={selectedApp ? `${selectedApp.applicantEmail || selectedApp.applicant_email || ''} • Stage: ${selectedApp.workflowStage}` : 'Choose a candidate row to review documents and control workflow'}
          >
            {!selectedApp ? (
              <EnterpriseEmptyState icon={ClipboardCheck} title="Select a Candidate Profile" description="Inspect resume, portfolio, skills, 10-stage actions, and employee activation." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.75rem', fontSize: '0.88rem' }}>
                  <div className="kav-ent-card-soft"><span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Mobile / Location</span><div style={{ color: '#fff', fontWeight: 700, marginTop: '0.2rem' }}>{selectedApp.mobileNumber || selectedApp.mobile_number || 'N/A'} {selectedApp.city ? `• ${selectedApp.city}` : ''}</div></div>
                  <div className="kav-ent-card-soft"><span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Education</span><div style={{ color: '#fff', fontWeight: 700, marginTop: '0.2rem' }}>{selectedApp.education?.highest_qualification || 'N/A'} ({selectedApp.education?.graduation_year || '-'})</div></div>
                  <div className="kav-ent-card-soft"><span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Languages &amp; Skills</span><div style={{ color: '#fff', fontWeight: 700, marginTop: '0.2rem' }}>{selectedApp.skills?.programming_languages || selectedApp.skills?.frontend_skills || 'N/A'}</div></div>
                  <div className="kav-ent-card-soft"><span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Portfolio / GitHub</span><div style={{ color: '#93c5fd', fontWeight: 700, marginTop: '0.2rem', wordBreak: 'break-word' }}>{selectedApp.github_url || selectedApp.githubUrl || selectedApp.portfolio_url || selectedApp.portfolioUrl || 'N/A'}</div></div>
                </div>

                {selectedApp.documents?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {selectedApp.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={`/api/recruitment/documents/${encodeURIComponent(doc.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="kav-ent-btn kav-ent-btn-ghost"
                        style={{ fontSize: '0.74rem', textDecoration: 'none' }}
                      >
                        <FileText size={13} /> {doc.doc_type}: {doc.file_name}
                      </a>
                    ))}
                  </div>
                )}

                {/* 10-Stage Controls */}
                <div className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f8fafc' }}>Recruitment Stage Transition & Audit Note</div>
                  <input
                    className="kav-ent-input"
                    placeholder="Administrator review note (recorded in audit timeline)..."
                    value={stageNote}
                    onChange={(e) => setStageNote(e.target.value)}
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button disabled={busy} type="button" onClick={() => handleStageTransition(selectedApp.id, 'SHORTLISTED')} className="kav-ent-btn kav-ent-btn-primary" style={{ fontSize: '0.73rem' }}>
                      1. Shortlist &amp; Send Browser Exam
                    </button>
                    <button disabled={busy} type="button" onClick={() => handleStageTransition(selectedApp.id, 'INTERVIEW_APPROVED')} className="kav-ent-btn kav-ent-btn-cyan" style={{ fontSize: '0.73rem' }}>
                      2. Approve Exam Passer for Google Meet / Zoom Interview
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      className="kav-ent-input"
                      placeholder="Rejection reason (if rejecting)..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                    />
                    <button disabled={busy} type="button" onClick={() => handleFounderDecision(selectedApp.id, 'REJECT')} className="kav-ent-btn kav-ent-btn-danger" style={{ fontSize: '0.73rem', whiteSpace: 'nowrap' }}>
                      Reject Candidate
                    </button>
                  </div>
                </div>

                {/* Founder Post-Interview 2-Portal Decision: Direct Employee Portal | Training Employee Portal (First 20 Free -> ₹3000/mo) */}
                {['INTERVIEW_APPROVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'TRAINING', 'SELECTED'].includes(selectedApp.workflowStage) && (
                  <div className="kav-ent-card-soft" style={{ borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#6ee7b7', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <UserCheck size={15} /> Founder Portal Assignment After Interview (Direct Employee vs Training Employee)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.55rem' }}>
                      <EnterpriseField label="Employee ID (optional auto)">
                        <input className="kav-ent-input" placeholder="e.g. KAV-WRK-104" value={activateForm.employeeId} onChange={(e) => setActivateForm((p) => ({ ...p, employeeId: e.target.value }))} />
                      </EnterpriseField>
                      <EnterpriseField label="Department">
                        <input className="kav-ent-input" value={activateForm.department} onChange={(e) => setActivateForm((p) => ({ ...p, department: e.target.value }))} />
                      </EnterpriseField>
                      <EnterpriseField label="Designation">
                        <input className="kav-ent-input" value={activateForm.designation} onChange={(e) => setActivateForm((p) => ({ ...p, designation: e.target.value }))} />
                      </EnterpriseField>
                      <EnterpriseField label="Joining Date">
                        <input type="date" className="kav-ent-input" value={activateForm.joiningDate} onChange={(e) => setActivateForm((p) => ({ ...p, joiningDate: e.target.value }))} />
                      </EnterpriseField>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginTop: '0.75rem' }}>
                      {selectedApp.workflowStage === 'TRAINING' ? (
                        <button
                          disabled={busy}
                          type="button"
                          onClick={() => handleFounderDecision(selectedApp.id, 'PROMOTE_TO_WORK')}
                          className="kav-ent-btn kav-ent-btn-emerald"
                          style={{ fontSize: '0.78rem' }}
                        >
                          <UserCheck size={14} /> Promote Trainee to Direct Employee Portal
                        </button>
                      ) : (
                        <>
                          <button
                            disabled={busy}
                            type="button"
                            onClick={() => handleFounderDecision(selectedApp.id, 'DIRECT_EMPLOY')}
                            className="kav-ent-btn kav-ent-btn-emerald"
                            style={{ fontSize: '0.78rem' }}
                          >
                            <UserCheck size={14} /> Direct Employee Portal (Assign Work Immediately)
                          </button>
                          <button
                            disabled={busy}
                            type="button"
                            onClick={() => handleFounderDecision(selectedApp.id, 'PUSH_TO_TRAINING')}
                            className="kav-ent-btn kav-ent-btn-primary"
                            style={{ fontSize: '0.78rem' }}
                          >
                            Training Employee Portal (First 20 Free ₹0 • ₹3,000/mo after 20)
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Candidate Audit Timeline */}
                {selectedApp.history?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.4rem' }}>Application Timeline History</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '180px', overflowY: 'auto' }}>
                      {selectedApp.history.map((h) => (
                        <div key={h.id} style={{ fontSize: '0.73rem', padding: '0.45rem 0.65rem', borderRadius: '8px', backgroundColor: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(148,163,184,0.15)' }}>
                          <strong style={{ color: '#93c5fd' }}>{h.to_status}</strong> — <span style={{ color: '#cbd5e1' }}>{h.note}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </EnterpriseCard>
        </div>
      )}

      {/* TAB 2: CREATE & SEND EXAM + AI 50% AUTO-DECISION (CLEAN FULL-WIDTH FLOW) */}
      {subTab === 'exams' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="kav-ent-card-soft" style={{ padding: '1rem 1.25rem', borderColor: 'rgba(56,189,248,0.4)', background: 'rgba(14,165,233,0.08)' }}>
            <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#38bdf8', marginBottom: '0.4rem' }}>
              How to Send an Exam (3 Simple Steps)
            </div>
            <div style={{ fontSize: '0.94rem', color: '#f1f5f9', lineHeight: 1.65 }}>
              <strong>1.</strong> Enter the <strong>Exam Title</strong> and paste your <strong>Exam Link</strong> (or add in-website questions). &nbsp;
              <strong>2.</strong> Tick the <strong>Employee(s) / Candidate(s)</strong> who should take it. &nbsp;
              <strong>3.</strong> Click <strong>Publish &amp; Send Exam Now</strong> — it appears immediately in their <strong>Employee Dashboard → My Examinations</strong>.
            </div>
          </div>

          <EnterpriseCard title="1. Create & Send Examination" subtitle="Send an external exam link or an in-website question paper. Scoring 50% or more automatically shortlists the candidate for interview.">
            <form onSubmit={handleSaveExternalExam} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.9rem' }}>
                <EnterpriseField label="Exam Title *">
                  <input required className="kav-ent-input" style={{ fontSize: '0.95rem', padding: '0.7rem 0.85rem' }} value={examForm.title} onChange={(e) => setExamForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Technical Screening Test" />
                </EnterpriseField>
                <EnterpriseField label="Exam Link (https://...)">
                  <input type="url" className="kav-ent-input" style={{ fontSize: '0.95rem', padding: '0.7rem 0.85rem' }} value={examForm.externalUrl} onChange={(e) => setExamForm((p) => ({ ...p, externalUrl: e.target.value }))} placeholder="https://forms.gle/... (optional if adding questions below)" />
                </EnterpriseField>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.9rem' }}>
                <EnterpriseField label="Deadline (IST)">
                  <input className="kav-ent-input" style={{ fontSize: '0.92rem' }} value={examForm.deadlineAt} onChange={(e) => setExamForm((p) => ({ ...p, deadlineAt: e.target.value }))} placeholder="e.g. 2026-12-28 18:00 IST" />
                </EnterpriseField>
                <EnterpriseField label="AI Auto-Shortlist Pass %">
                  <input type="number" min={1} max={100} className="kav-ent-input" style={{ fontSize: '0.92rem' }} value={examForm.passingPercent} onChange={(e) => setExamForm((p) => ({ ...p, passingPercent: Number(e.target.value) || 50 }))} />
                </EnterpriseField>
                <EnterpriseField label="Instructions for Employee">
                  <input className="kav-ent-input" style={{ fontSize: '0.92rem' }} value={examForm.instructions} onChange={(e) => setExamForm((p) => ({ ...p, instructions: e.target.value }))} />
                </EnterpriseField>
              </div>

              {/* Optional Collapsible Question Paper Builder */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowQuestionBuilder((v) => !v)}
                  className="kav-ent-btn kav-ent-btn-ghost"
                  style={{ fontSize: '0.88rem', padding: '0.55rem 0.9rem' }}
                >
                  {showQuestionBuilder ? 'Hide Question Paper Builder' : `+ Add In-Website Questions (Optional — ${examForm.questions.length} added)`}
                </button>
              </div>

              {showQuestionBuilder && (
                <div className="kav-ent-card-soft" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#93c5fd' }}>
                    In-Website Question Paper ({examForm.questions.length} Questions)
                  </div>
                  {examForm.questions.map((q, idx) => (
                    <div key={q.id} style={{ fontSize: '0.88rem', color: '#e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem', background: 'rgba(15,23,42,0.6)', borderRadius: 8 }}>
                      <span><strong>{idx + 1}.</strong> {q.prompt} <span style={{ color: '#6ee7b7' }}>(Answer: {q.options[q.correctIndex]})</span></span>
                      <button type="button" onClick={() => setExamForm((p) => ({ ...p, questions: p.questions.filter((_, i) => i !== idx) }))} className="kav-ent-btn kav-ent-btn-danger" style={{ padding: '0.25rem 0.6rem', fontSize: '0.8rem' }}>Remove</button>
                    </div>
                  ))}
                  <input className="kav-ent-input" style={{ fontSize: '0.92rem' }} placeholder="Type your question here..." value={newQuestion.prompt} onChange={(e) => setNewQuestion((p) => ({ ...p, prompt: e.target.value }))} />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem' }}>
                    <input className="kav-ent-input" placeholder="Option A" value={newQuestion.optA} onChange={(e) => setNewQuestion((p) => ({ ...p, optA: e.target.value }))} />
                    <input className="kav-ent-input" placeholder="Option B" value={newQuestion.optB} onChange={(e) => setNewQuestion((p) => ({ ...p, optB: e.target.value }))} />
                    <input className="kav-ent-input" placeholder="Option C (optional)" value={newQuestion.optC} onChange={(e) => setNewQuestion((p) => ({ ...p, optC: e.target.value }))} />
                    <input className="kav-ent-input" placeholder="Option D (optional)" value={newQuestion.optD} onChange={(e) => setNewQuestion((p) => ({ ...p, optD: e.target.value }))} />
                  </div>
                  <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <select className="kav-ent-select" style={{ maxWidth: '220px' }} value={newQuestion.correctIndex} onChange={(e) => setNewQuestion((p) => ({ ...p, correctIndex: Number(e.target.value) }))}>
                      <option value={0}>Correct: Option A</option>
                      <option value={1}>Correct: Option B</option>
                      <option value={2}>Correct: Option C</option>
                      <option value={3}>Correct: Option D</option>
                    </select>
                    <button
                      type="button"
                      className="kav-ent-btn kav-ent-btn-secondary"
                      style={{ whiteSpace: 'nowrap', fontSize: '0.88rem' }}
                      onClick={() => {
                        const opts = [newQuestion.optA, newQuestion.optB, newQuestion.optC, newQuestion.optD].map((s) => s.trim()).filter(Boolean);
                        if (!newQuestion.prompt.trim() || opts.length < 2) return;
                        setExamForm((p) => ({
                          ...p,
                          questions: [...p.questions, {
                            id: `Q${Date.now()}`,
                            prompt: newQuestion.prompt.trim(),
                            options: opts,
                            correctIndex: Math.min(newQuestion.correctIndex, opts.length - 1),
                            marks: 1
                          }]
                        }));
                        setNewQuestion({ prompt: '', optA: '', optB: '', optC: '', optD: '', correctIndex: 0, marks: 1 });
                      }}
                    >
                      + Add Question
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2: Select Recipients */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.96rem', color: '#6ee7b7', fontWeight: 800, cursor: 'pointer', padding: '0.7rem 0.9rem', borderRadius: '10px', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)' }}>
                  <input
                    type="checkbox"
                    style={{ width: '18px', height: '18px' }}
                    checked={Boolean(examForm.assignAllApproved)}
                    onChange={(e) => setExamForm((p) => ({ ...p, assignAllApproved: e.target.checked }))}
                  />
                  <span>Send to ALL Approved Employees &amp; Shortlisted Candidates</span>
                </label>

                <EnterpriseField label="Or Pick Specific Employees / Candidates Below">
                  {(() => {
                    const byEmail = new Map();
                    for (const a of apps.filter((x) => !['APPLICATION_RECEIVED', 'UNDER_REVIEW', 'REJECTED'].includes(x.workflowStage))) {
                      const em = String(a.applicantEmail || a.applicant_email || '').trim().toLowerCase();
                      if (!em) continue;
                      const name = a.fullName || a.full_name || em;
                      byEmail.set(em, { key: em, email: em, name, roleLabel: a.workflowStage, appId: a.id });
                    }
                    for (const emp of employees.filter((x) => x.status === 'Active')) {
                      const em = String(emp.email || '').trim().toLowerCase();
                      if (!em || byEmail.has(em)) continue;
                      byEmail.set(em, { key: em, email: em, name: emp.name || em, roleLabel: 'Active Employee', appId: null });
                    }
                    const examinees = Array.from(byEmail.values());
                    return (
                      <div style={{ maxHeight: '230px', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '0.55rem', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(148,163,184,0.25)', background: 'rgba(15,23,42,0.45)' }}>
                        {examinees.length === 0 ? (
                          <div style={{ fontSize: '0.9rem', color: '#94a3b8', padding: '0.35rem' }}>No active employees or shortlisted candidates found yet. Approve candidates in Step 1 first.</div>
                        ) : examinees.map((person) => {
                          const checked = (person.appId && examForm.candidateAppIds.includes(person.appId)) || (examForm.candidateEmails || []).includes(person.email);
                          return (
                            <label key={person.key} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.92rem', color: '#f8fafc', cursor: 'pointer', padding: '0.55rem 0.75rem', borderRadius: '8px', background: checked ? 'rgba(37,99,235,0.22)' : 'rgba(30,41,59,0.55)', border: `1px solid ${checked ? 'rgba(59,130,246,0.6)' : 'rgba(148,163,184,0.18)'}` }}>
                              <input
                                type="checkbox"
                                style={{ width: '17px', height: '17px' }}
                                checked={Boolean(checked)}
                                onChange={(e) => {
                                  setExamForm((p) => {
                                    const prevEmails = Array.isArray(p.candidateEmails) ? p.candidateEmails : [];
                                    const nextEmails = e.target.checked
                                      ? Array.from(new Set([...prevEmails, person.email]))
                                      : prevEmails.filter((x) => x !== person.email);
                                    const nextAppIds = person.appId
                                      ? (e.target.checked ? Array.from(new Set([...p.candidateAppIds, person.appId])) : p.candidateAppIds.filter((x) => x !== person.appId))
                                      : p.candidateAppIds;
                                    return { ...p, candidateAppIds: nextAppIds, candidateEmails: nextEmails };
                                  });
                                }}
                              />
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 700, color: '#fff' }}>{person.name}</div>
                                <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{person.email} • {person.roleLabel}</div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    );
                  })()}
                </EnterpriseField>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                <button disabled={busy} type="submit" className="kav-ent-btn kav-ent-btn-primary" style={{ fontSize: '0.96rem', fontWeight: 800, padding: '0.75rem 1.4rem' }}>
                  <Send size={16} /> {examForm.id ? 'Save Exam Changes' : 'Publish & Send Exam Now'}
                </button>
                {examForm.id && (
                  <button type="button" onClick={() => setExamForm({ id: '', title: '', externalUrl: '', instructions: 'Complete all questions honestly. Scoring 50% or more automatically shortlists you for the interview.', deadlineAt: '', passingPercent: 50, assignAllApproved: false, candidateAppIds: [], candidateEmails: [], questions: [] })} className="kav-ent-btn kav-ent-btn-ghost" style={{ fontSize: '0.9rem' }}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </EnterpriseCard>

          <EnterpriseCard title="2. Sent Exams & Employee Results" subtitle="Every exam published above and the exact employees/candidates who received it.">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {examsData.exams.map((ex) => (
                <div key={ex.id} className="kav-ent-card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '0.9rem 1rem' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, color: '#fff', fontSize: '1rem' }}>{ex.title}</div>
                    {ex.external_url && <div style={{ fontSize: '0.88rem', color: '#93c5fd', wordBreak: 'break-all', marginTop: '0.2rem' }}>{ex.external_url}</div>}
                    <div style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                      Pass Threshold: {ex.passing_percent || 50}% {Array.isArray(ex.questions) && ex.questions.length > 0 ? `• ${ex.questions.length} Question(s)` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <EnterpriseBadge tone={ex.status === 'CLOSED' ? 'rose' : 'emerald'}>{ex.status}</EnterpriseBadge>
                    <button
                      type="button"
                      onClick={() => {
                        setExamForm({
                          id: ex.id,
                          title: ex.title,
                          externalUrl: ex.external_url || '',
                          instructions: ex.instructions || '',
                          deadlineAt: ex.deadline_at || '',
                          passingPercent: ex.passing_percent || 50,
                          assignAllApproved: false,
                          candidateAppIds: [],
                          candidateEmails: [],
                          questions: Array.isArray(ex.questions) ? ex.questions : []
                        });
                        if (Array.isArray(ex.questions) && ex.questions.length > 0) setShowQuestionBuilder(true);
                      }}
                      className="kav-ent-btn kav-ent-btn-ghost"
                      style={{ fontSize: '0.84rem', padding: '0.45rem 0.8rem' }}
                    >
                      Edit
                    </button>
                    {ex.status !== 'CLOSED' && (
                      <button type="button" onClick={() => handleCloseExam(ex.id)} className="kav-ent-btn kav-ent-btn-danger" style={{ fontSize: '0.84rem', padding: '0.45rem 0.8rem' }}>Close</button>
                    )}
                  </div>
                </div>
              ))}

              <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#f8fafc', marginTop: '0.4rem' }}>
                Employees Who Received Exams ({examsData.assignments.length})
              </div>
              {examsData.assignments.length === 0 ? (
                <EnterpriseEmptyState icon={Award} title="No Exam Assignments Yet" description="Pick an employee above and click Publish & Send Exam Now." />
              ) : (
                examsData.assignments.map((asg) => {
                  const d = resultDraft[asg.id] || { score: asg.score ?? '', maxScore: asg.max_score || 100, resultStatus: asg.result_status || 'PASSED', adminRemarks: asg.admin_remarks || '' };
                  return (
                    <div key={asg.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.9rem 1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#fff' }}>
                            {asg.applicant_name || asg.candidate_name || asg.candidate_email} — {asg.exam_title}
                          </div>
                          <div style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                            {asg.candidate_email} {asg.score_summary ? `• Score: ${asg.score_summary}` : ''}
                          </div>
                        </div>
                        <EnterpriseBadge tone={asg.status === 'COMPLETED' ? 'emerald' : asg.status === 'OPENED' ? 'blue' : 'amber'}>{asg.status}</EnterpriseBadge>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.6rem', alignItems: 'center' }}>
                        <input type="number" className="kav-ent-input" placeholder="Score" value={d.score} onChange={(e) => setResultDraft((p) => ({ ...p, [asg.id]: { ...d, score: e.target.value } }))} />
                        <input type="number" className="kav-ent-input" placeholder="Max (100)" value={d.maxScore} onChange={(e) => setResultDraft((p) => ({ ...p, [asg.id]: { ...d, maxScore: e.target.value } }))} />
                        <select className="kav-ent-select" value={d.resultStatus} onChange={(e) => setResultDraft((p) => ({ ...p, [asg.id]: { ...d, resultStatus: e.target.value } }))}>
                          <option value="PASSED">PASSED</option>
                          <option value="FAILED">FAILED</option>
                          <option value="REVIEW">NEEDS REVIEW</option>
                        </select>
                        <input className="kav-ent-input" placeholder="Remarks..." value={d.adminRemarks} onChange={(e) => setResultDraft((p) => ({ ...p, [asg.id]: { ...d, adminRemarks: e.target.value } }))} />
                        <button disabled={busy} type="button" onClick={() => handleRecordExamResult(asg.id)} className="kav-ent-btn kav-ent-btn-emerald" style={{ fontSize: '0.86rem', padding: '0.55rem 0.9rem' }}>
                          Confirm Result
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </EnterpriseCard>
        </div>
      )}

      {/* TAB 3: IST INTERVIEWS + 7-CATEGORY PRIVATE EVALUATION */}
      {subTab === 'interviews' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(360px, 1.25fr)', gap: '1rem', alignItems: 'start' }}>
          <EnterpriseCard title="Schedule Video Interview (Asia/Kolkata IST)" subtitle="Requires Admin Interview Approval & checks IST slot conflicts automatically.">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <EnterpriseField label="Select Interview-Approved Candidate *">
                <select
                  className="kav-ent-select"
                  value={scheduleForm.applicationId}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, applicationId: e.target.value }))}
                >
                  <option value="">-- Choose Shortlisted Candidate --</option>
                  {apps.filter((a) => a.interview_approved || ['INTERVIEW_APPROVED', 'INTERVIEW_SCHEDULED', 'INTERVIEW_COMPLETED', 'SELECTED'].includes(a.workflowStage)).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.full_name} ({a.id}) — {a.workflowStage}
                    </option>
                  ))}
                </select>
              </EnterpriseField>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <EnterpriseField label="Date (IST)">
                  <input type="date" className="kav-ent-input" value={scheduleForm.scheduledDate} onChange={(e) => setScheduleForm((p) => ({ ...p, scheduledDate: e.target.value }))} />
                </EnterpriseField>
                <EnterpriseField label="Time (IST 24h)">
                  <input type="time" className="kav-ent-input" value={scheduleForm.scheduledTime} onChange={(e) => setScheduleForm((p) => ({ ...p, scheduledTime: e.target.value }))} />
                </EnterpriseField>
                <EnterpriseField label="Duration (min)">
                  <input type="number" min={10} max={180} className="kav-ent-input" value={scheduleForm.durationMinutes} onChange={(e) => setScheduleForm((p) => ({ ...p, durationMinutes: e.target.value }))} />
                </EnterpriseField>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.5rem' }}>
                <EnterpriseField label="Platform">
                  <select className="kav-ent-select" value={scheduleForm.meetingPlatform} onChange={(e) => setScheduleForm((p) => ({ ...p, meetingPlatform: e.target.value }))}>
                    <option value="ZOOM">Zoom</option>
                    <option value="GOOGLE_MEET">Google Meet</option>
                    <option value="TEAMS">Microsoft Teams</option>
                  </select>
                </EnterpriseField>
                <EnterpriseField label="Video Meeting URL (Optional now — or share on interview date)">
                <input type="url" className="kav-ent-input" placeholder="Leave blank to set date first, or paste https://zoom.us/j/..." value={scheduleForm.meetingUrl} onChange={(e) => setScheduleForm((p) => ({ ...p, meetingUrl: e.target.value }))} />
              </EnterpriseField>
              </div>

              <EnterpriseField label="Interview Instructions">
                <textarea rows={2} className="kav-ent-textarea" value={scheduleForm.invitationMessage} onChange={(e) => setScheduleForm((p) => ({ ...p, invitationMessage: e.target.value }))} />
              </EnterpriseField>

              <button
                disabled={busy}
                type="button"
                onClick={() => handleInterviewAction({
                  action: scheduleForm.scheduleId ? 'RESCHEDULE' : 'SCHEDULE',
                  ...scheduleForm
                })}
                className="kav-ent-btn kav-ent-btn-primary"
              >
                <CalendarClock size={14} /> {scheduleForm.scheduleId ? 'Confirm Reschedule (IST)' : 'Confirm Interview Schedule (IST)'}
              </button>

              {/* Active Interviews Lifecycle Controls */}
              <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {interviews.map((iv) => (
                  <div key={iv.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#fff', fontSize: '0.82rem' }}>{iv.applicant_name || iv.applicant_email}</strong>
                      <EnterpriseBadge tone={iv.status === 'CANCELLED' || iv.status === 'NO_SHOW' ? 'rose' : 'blue'}>{iv.status}</EnterpriseBadge>
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>
                      {iv.scheduled_date} {iv.scheduled_time} IST ({iv.duration_minutes}m) • {iv.meeting_platform}
                      {iv.external_meeting_url ? ' • Link Shared' : ' • Date Shared (Awaiting Link)'}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {scheduleForm.meetingUrl && (
                        <button type="button" onClick={() => handleInterviewAction({ action: 'PUBLISH_LINK', scheduleId: iv.id, meetingUrl: scheduleForm.meetingUrl, meetingPlatform: scheduleForm.meetingPlatform, invitationMessage: scheduleForm.invitationMessage })} className="kav-ent-btn kav-ent-btn-cyan" style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem' }}>
                          Share Meeting URL Above
                        </button>
                      )}
                      <button type="button" onClick={() => setScheduleForm({ scheduleId: iv.id, applicationId: iv.application_id, scheduledDate: iv.scheduled_date, scheduledTime: iv.scheduled_time, durationMinutes: iv.duration_minutes || 30, meetingPlatform: iv.meeting_platform || 'ZOOM', meetingUrl: iv.external_meeting_url || '', invitationMessage: iv.invitation_message || '' })} className="kav-ent-btn kav-ent-btn-ghost" style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem' }}>Reschedule / Edit Link</button>
                      <button type="button" onClick={() => handleInterviewAction({ action: 'SEND_REMINDER', scheduleId: iv.id })} className="kav-ent-btn kav-ent-btn-ghost" style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem' }}>Send Reminder</button>
                      <button type="button" onClick={() => handleInterviewAction({ action: 'COMPLETE', scheduleId: iv.id })} className="kav-ent-btn kav-ent-btn-emerald" style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem' }}>Mark Completed</button>
                      <button type="button" onClick={() => handleInterviewAction({ action: 'NO_SHOW', scheduleId: iv.id })} className="kav-ent-btn kav-ent-btn-danger" style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem' }}>No-Show</button>
                      <button type="button" onClick={() => handleInterviewAction({ action: 'CANCEL', scheduleId: iv.id })} className="kav-ent-btn kav-ent-btn-danger" style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem' }}>Cancel</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </EnterpriseCard>

          {/* Private 7-Category Evaluation Panel */}
          <EnterpriseCard title="Private 7-Category Interview Evaluation" subtitle="Only authorized Administrators can view or record private interview evaluations.">
            <form onSubmit={handleSaveEvaluation} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <EnterpriseField label="Select Interview Record *">
                <select required className="kav-ent-select" value={evalForm.scheduleId} onChange={(e) => setEvalForm((p) => ({ ...p, scheduleId: e.target.value }))}>
                  <option value="">-- Choose Interview Session --</option>
                  {interviews.map((iv) => (
                    <option key={iv.id} value={iv.id}>{iv.applicant_name || iv.applicant_email} — {iv.scheduled_date} {iv.scheduled_time} IST</option>
                  ))}
                </select>
              </EnterpriseField>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.55rem' }}>
                {EVAL_CATEGORIES.map((cat) => (
                  <EnterpriseField key={cat.key} label={`${cat.label} (1-10)`}>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      className="kav-ent-input"
                      value={evalForm[cat.key]}
                      onChange={(e) => setEvalForm((p) => ({ ...p, [cat.key]: Number(e.target.value) }))}
                    />
                  </EnterpriseField>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
                <EnterpriseField label="Strengths">
                  <textarea rows={2} className="kav-ent-textarea" value={evalForm.strengths} onChange={(e) => setEvalForm((p) => ({ ...p, strengths: e.target.value }))} />
                </EnterpriseField>
                <EnterpriseField label="Weaknesses / Areas to Coach">
                  <textarea rows={2} className="kav-ent-textarea" value={evalForm.weaknesses} onChange={(e) => setEvalForm((p) => ({ ...p, weaknesses: e.target.value }))} />
                </EnterpriseField>
              </div>

              <EnterpriseField label="Private Interview Notes">
                <textarea rows={2} className="kav-ent-textarea" value={evalForm.interviewNotes} onChange={(e) => setEvalForm((p) => ({ ...p, interviewNotes: e.target.value }))} />
              </EnterpriseField>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.6rem', alignItems: 'end' }}>
                <EnterpriseField label="Final Recommendation">
                  <select className="kav-ent-select" value={evalForm.recommendation} onChange={(e) => setEvalForm((p) => ({ ...p, recommendation: e.target.value }))}>
                    {RECOMMENDATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </EnterpriseField>
                <button disabled={busy} type="submit" className="kav-ent-btn kav-ent-btn-emerald">
                  Save Private Evaluation
                </button>
              </div>
            </form>
          </EnterpriseCard>
        </div>
      )}

      {/* TAB 4: EMPLOYEE DIRECTORY */}
      {subTab === 'directory' && (
        <EnterpriseCard title="Official Employee Directory" subtitle="Search active/inactive employees, update department or designation, and manage access.">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '0.6rem', marginBottom: '1rem' }}>
            <input className="kav-ent-input" placeholder="Search by employee ID, name, or email..." value={dirSearch} onChange={(e) => setDirSearch(e.target.value)} />
            <select className="kav-ent-select" value={dirDept} onChange={(e) => setDirDept(e.target.value)}>
              <option value="ALL">All Departments</option>
              <option value="Engineering">Engineering</option>
              <option value="AI & ML">AI & ML</option>
              <option value="Operations">Operations</option>
              <option value="Design">Design</option>
            </select>
          </div>

          {employees.length === 0 ? (
            <EnterpriseEmptyState icon={Users} title="No Employees Match Search" description="Approved candidates converted to employees appear here." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {employees.map((emp) => {
                const draft = dirDrafts[emp.email] || { department: emp.department || 'Engineering', designation: emp.designation || 'Software Engineer' };
                return (
                  <div key={emp.email} className="kav-ent-card-soft" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr auto', gap: '0.6rem', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 800, color: '#fff', fontSize: '0.86rem' }}>{emp.name} <span style={{ color: '#93c5fd' }}>({emp.employeeId})</span></div>
                      <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{emp.email} • Joined {emp.joiningDate || 'N/A'}</div>
                      <div style={{ marginTop: '0.25rem' }}>
                        <EnterpriseBadge tone={emp.status === 'Active' ? 'emerald' : 'rose'}>{emp.status}</EnterpriseBadge>
                      </div>
                    </div>
                    <input className="kav-ent-input" value={draft.department} onChange={(e) => setDirDrafts((p) => ({ ...p, [emp.email]: { ...draft, department: e.target.value } }))} placeholder="Department" />
                    <input className="kav-ent-input" value={draft.designation} onChange={(e) => setDirDrafts((p) => ({ ...p, [emp.email]: { ...draft, designation: e.target.value } }))} placeholder="Designation" />
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button disabled={busy} type="button" onClick={() => handleDirectoryAction(emp.email, 'UPDATE_ROLE')} className="kav-ent-btn kav-ent-btn-primary" style={{ fontSize: '0.72rem' }}>Save</button>
                      <button disabled={busy} type="button" onClick={() => handleDirectoryAction(emp.email, emp.status === 'Active' ? 'DEACTIVATE' : 'ACTIVATE')} className={`kav-ent-btn ${emp.status === 'Active' ? 'kav-ent-btn-danger' : 'kav-ent-btn-emerald'}`} style={{ fontSize: '0.72rem' }}>
                        {emp.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </EnterpriseCard>
      )}

      {/* TAB 5: EMAIL OUTBOX, AUDIT LOG & DB HEALTH */}
      {subTab === 'telemetry' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'start' }}>
          <EnterpriseCard title="Automated Email Delivery Outbox" subtitle="Real SMTP/Resend delivery records (only SENT after transport confirmation).">
            <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.6rem' }}>
              SQLite Engine: <strong style={{ color: '#fff' }}>{dbHealth.dbExists ? 'Healthy' : 'Missing'}</strong> ({dbHealth.dbSizeKb || 0} KB) • Backups: <strong style={{ color: '#6ee7b7' }}>Pre-migration & daily snapshot ready</strong>
            </div>
            {emailOutbox.length === 0 ? (
              <EnterpriseEmptyState icon={Mail} title="No Outbox Records Yet" description="Stage transitions, exam links, interviews, and employee activation emails log delivery here." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '420px', overflowY: 'auto' }}>
                {emailOutbox.map((em) => (
                  <div key={em.id} className="kav-ent-card-soft" style={{ fontSize: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#fff' }}>{em.recipient_email}</strong>
                      <EnterpriseBadge tone={em.delivery_status === 'SENT' ? 'emerald' : 'rose'}>{em.delivery_status}</EnterpriseBadge>
                    </div>
                    <div style={{ color: '#cbd5e1', marginTop: '0.2rem' }}>{em.subject}</div>
                    {em.error_message && <div style={{ color: '#fca5a5', marginTop: '0.15rem' }}>Error: {em.error_message}</div>}
                  </div>
                ))}
              </div>
            )}
          </EnterpriseCard>

          <EnterpriseCard title="Administrative Activity Audit Log" subtitle="Immutable trail recording previous values, new values, and IST timestamps.">
            {auditLogs.length === 0 ? (
              <EnterpriseEmptyState icon={Activity} title="No Audit Actions Recorded Yet" description="Every candidate approval, exam confirmation, interview schedule, and activation logs here." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '450px', overflowY: 'auto' }}>
                {auditLogs.map((log) => (
                  <div key={log.id} className="kav-ent-card-soft" style={{ fontSize: '0.74rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#93c5fd', fontWeight: 700 }}>
                      <span>{log.action} ({log.target_type}:{log.target_id})</span>
                      <span style={{ color: '#64748b' }}>{log.created_at_ist || log.created_at}</span>
                    </div>
                    <div style={{ color: '#cbd5e1', marginTop: '0.2rem' }}>By: {log.admin_email}</div>
                    {log.new_value_json && <div style={{ color: '#94a3b8', fontSize: '0.71rem', marginTop: '0.15rem' }}>{log.new_value_json}</div>}
                  </div>
                ))}
              </div>
            )}
          </EnterpriseCard>
        </div>
      )}
    </div>
  );
}
