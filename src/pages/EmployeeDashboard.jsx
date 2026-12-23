import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  RefreshCw,
  Send,
  ShieldCheck,
  UploadCloud,
  User,
  Video
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/apiClient';
import ProjectPrivateChat from '../components/lifecycle/ProjectPrivateChat';
import { readFilesForUpload } from '../components/lifecycle/attachmentHelpers';
import EmployeeAiTasksPanel from '../components/ai-studio/EmployeeAiTasksPanel';
import EmployeeV2Panels from '../components/lifecycle/EmployeeV2Panels';
import EnterpriseEmployeeHub from '../components/enterprise/EnterpriseEmployeeHub';
import EmployeeDepartmentOs from '../components/os/EmployeeDepartmentOs';
import WorkspaceShell from '../components/workspace/WorkspaceShell';
import { getEmployeeNavigationGroups } from '../config/workspaceNavigation';
import { LuxuryScoreGauge, LuxuryBarChart } from '../components/charts/PremiumCharts';
import {
  EnterpriseBadge,
  EnterpriseCard,
  EnterpriseEmptyState,
  EnterpriseField,
  EnterpriseSkeleton,
  EnterpriseStatCard,
  EnterpriseToast
} from '../components/ui/EnterpriseUi';

const EMP_STATUS_OPTIONS = [
  'Assigned',
  'Planning',
  'In Development',
  'Testing',
  'Waiting for Admin Review'
];

export default function EmployeeDashboard() {
  const { currentUser, logout, navigateTo, refreshSession } = useApp();
  const [portal, setPortal] = useState(null);
  const [coord, setCoord] = useState(null);
  const [projects, setProjects] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [examAnswers, setExamAnswers] = useState({});

  // Project delivery state
  const [empStatus, setEmpStatus] = useState('In Development');
  const [progressPct, setProgressPct] = useState(40);
  const [deliverableNotes, setDeliverableNotes] = useState('');
  const [deploymentUrl, setDeploymentUrl] = useState('');
  const [deliverableFiles, setDeliverableFiles] = useState([]);
  const [saving, setSaving] = useState(false);

  // Daily client project updates state
  const [clientProjects, setClientProjects] = useState([]);
  const [dailyForm, setDailyForm] = useState({ projectId: '', stageLabel: '', summary: '', progressPercent: 25, previewUrl: '' });

  // Task submission state
  const [taskSubmissions, setTaskSubmissions] = useState({});

  // Profile & Settings state
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', designation: '', qualification: '', location: '', bio: '', skillsText: '', profilePhotoDataUrl: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    try {
      const [overviewRes, coordRes, prjRes, payRes, cliPrjRes] = await Promise.all([
        apiRequest('/api/employee/portal-overview').catch(() => null),
        apiRequest('/api/coordination/employee/portal').catch(() => null),
        apiRequest('/api/lifecycle/projects').catch(() => ({ projects: [] })),
        apiRequest('/api/lifecycle/payouts').catch(() => ({ payouts: [] })),
        apiRequest('/api/coordination/employee/client-projects').catch(() => ({ projects: [] }))
      ]);
      if (overviewRes?.ok) {
        setPortal(overviewRes);
        const p = overviewRes.profile || {};
        setProfileForm({
          name: p.name || '',
          phone: p.phone || '',
          designation: p.designation || '',
          qualification: p.qualification || '',
          location: p.location || '',
          bio: p.bio || '',
          skillsText: Array.isArray(p.skills) ? p.skills.join(', ') : '',
          profilePhotoDataUrl: p.profilePhotoDataUrl || ''
        });
      }
      if (coordRes?.ok) {
        setCoord(coordRes);
      }
      const assignedList = Array.isArray(cliPrjRes?.projects) ? cliPrjRes.projects : [];
      setClientProjects(assignedList);
      if (assignedList.length > 0) {
        setDailyForm((prev) => ({
          ...prev,
          projectId: prev.projectId && assignedList.some((x) => x.id === prev.projectId) ? prev.projectId : assignedList[0].id,
          progressPercent: prev.projectId ? prev.progressPercent : Number(assignedList[0].progressPercent || 25)
        }));
      }
      const list = prjRes?.projects || [];
      setProjects(list);
      setPayouts(payRes?.payouts || []);
      if (list.length > 0) {
        setSelectedId((prev) => {
          const picked = prev && list.some((x) => x.id === prev) ? list.find((x) => x.id === prev) : list[0];
          setEmpStatus(picked.employeeStatus || 'Assigned');
          setProgressPct(Number(picked.progressPercent || 35));
          return picked.id;
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to load employee portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const roleUpper = String(currentUser?.role || '').toUpperCase();
  if (!currentUser) {
    return (
      <div style={{ paddingTop: '6rem', paddingBottom: '8rem', color: '#fff', textAlign: 'center' }}>
        <div className="kav-ent-card" style={{ maxWidth: '460px', margin: '0 auto', borderColor: 'rgba(56,189,248,0.35)' }}>
          <Lock size={34} color="#38bdf8" style={{ margin: '0 auto 1rem auto' }} />
          <h3>Employee Portal Sign In</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginBottom: '1.5rem' }}>
            Sign in with your KARVAN employee or candidate account to view registration status, browser exams, Google Meet interviews, Training Portal, or Direct Employee Portal.
          </p>
          <button type="button" onClick={() => navigateTo('worker-auth')} className="kav-ent-btn kav-ent-btn-primary">Sign In to Employee Portal</button>
        </div>
      </div>
    );
  }

  const profile = portal?.profile || {};
  const coordUser = coord?.user || {};
  const trainingEnrollment = coord?.trainingEnrollment || null;
  const trainingPolicy = coord?.trainingPolicy || { freeSlotsLimit: 20, freeSeatsUsed: 0, freeSeatsRemaining: 20, postLimitFeeInr: 3000 };
  const accessState = coord?.accessState || portal?.accessState || {
    fullPortalUnlocked: roleUpper === 'ADMIN',
    trainingUnlocked: roleUpper === 'ADMIN',
    workUnlocked: roleUpper === 'ADMIN',
    applicationApprovedForExam: roleUpper === 'ADMIN',
    interviewAccessUnlocked: roleUpper === 'ADMIN'
  };
  const workUnlocked = Boolean(accessState.workUnlocked ?? accessState.fullPortalUnlocked);
  const fullPortalUnlocked = workUnlocked;
  const trainingUnlocked = Boolean(accessState.trainingUnlocked && !workUnlocked);
  const examUnlocked = Boolean(accessState.applicationApprovedForExam || workUnlocked);
  const interviewUnlocked = Boolean(accessState.interviewAccessUnlocked || workUnlocked);

  const application = coord?.application || null;
  const appHistory = coord?.history || [];
  const externalExams = (examUnlocked || (coord?.externalExams || []).length > 0) ? (coord?.externalExams || []) : [];

  const handleSubmitQuestionPaper = async (ex) => {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const answers = examAnswers[ex.id] || {};
      const res = await apiRequest(`/api/coordination/candidate/examinations/${encodeURIComponent(ex.id)}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers })
      });
      if (res?.success) {
        setNotice(
          res.passed
            ? `✓ Exam Passed (${res.score}/${res.maxScore} = ${res.percentage}% >= 50%)! AI shortlisted you directly for the Interview.`
            : `Exam Submitted (${res.score}/${res.maxScore} = ${res.percentage}% < 50%). Application auto-terminated.`
        );
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.message || 'Unable to submit examination.');
    } finally {
      setSaving(false);
    }
  };
  const interviews = interviewUnlocked ? (coord?.interviews || []) : [];
  const classes = trainingUnlocked ? ((coord?.classes && coord.classes.length > 0) ? coord.classes : (portal?.training?.classes || [])) : [];
  const materials = trainingUnlocked ? ((coord?.materials && coord.materials.length > 0) ? coord.materials : (portal?.training?.sources || [])) : [];
  const tasks = workUnlocked ? (coord?.tasks || []) : [];
  const announcements = workUnlocked ? (coord?.announcements || []) : [];
  const notifications = (coord?.notifications && coord.notifications.length > 0) ? coord.notifications : (portal?.notifications || []);
  const activeProject = workUnlocked ? (projects.find((p) => p.id === selectedId) || projects[0] || null) : null;

  const handlePostDailyWorkUpdate = async (e) => {
    e.preventDefault();
    if (!dailyForm.projectId) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/coordination/employee/client-projects/${encodeURIComponent(dailyForm.projectId)}/daily-update`, {
        method: 'POST',
        body: JSON.stringify({
          stageLabel: dailyForm.stageLabel || `Daily Update • ${new Date().toISOString().slice(0, 10)}`,
          explanation: dailyForm.summary,
          progressPercent: Number(dailyForm.progressPercent),
          previewUrl: dailyForm.previewUrl
        })
      });
      if (res?.success) {
        setNotice(`✓ Daily update submitted & synced to Client Dashboard${res.emailSent ? ' (Email sent to client)' : ''}.`);
        setDailyForm((prev) => ({ ...prev, stageLabel: '', summary: '', previewUrl: '' }));
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.message || 'Unable to post daily project update.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenExternalExam = async (ex) => {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const res = await apiRequest(`/api/coordination/candidate/examinations/${encodeURIComponent(ex.id)}/open`, {
        method: 'POST',
        body: '{}'
      });
      const url = res.externalUrl || ex.external_url;
      if (url && /^https?:\/\//i.test(url)) window.open(url, '_blank', 'noopener,noreferrer');
      setNotice(res.note || 'Examination link opened. Final completion & scores are recorded by Administrator.');
      await loadWorkspace();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleJoinLiveInterview = async (iv) => {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const res = await apiRequest(`/api/coordination/candidate/interviews/${encodeURIComponent(iv.id)}/open`, {
        method: 'POST',
        body: '{}'
      });
      const url = res.externalUrl || iv.external_meeting_url;
      if (url && /^https?:\/\//i.test(url)) window.open(url, '_blank', 'noopener,noreferrer');
      setNotice(res.note || 'Live interview joined and marked attended. Awaiting Administrator final selection.');
      await loadWorkspace();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTaskUpdate = async (task, nextStatus) => {
    const draft = taskSubmissions[task.id] || {};
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/coordination/employee/tasks/${encodeURIComponent(task.id)}`, {
        method: 'POST',
        body: JSON.stringify({
          status: nextStatus || draft.status || task.status,
          submissionUrl: draft.submissionUrl !== undefined ? draft.submissionUrl : task.submission_url,
          deliverableNote: draft.deliverableNote !== undefined ? draft.deliverableNote : task.deliverable_note
        })
      });
      setNotice(`Task "${task.title}" updated to ${nextStatus || draft.status}.`);
      await loadWorkspace();
    } catch (err) {
      setError(err.message || 'Unable to update task.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProgress = async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = { employeeStatus: empStatus, progressPercent: progressPct };
      if (deliverableNotes.trim() || deploymentUrl.trim() || deliverableFiles.length > 0) {
        payload.deliverables = { notes: deliverableNotes.trim(), deploymentUrl: deploymentUrl.trim(), files: deliverableFiles };
      }
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/progress`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      if (res?.success) {
        setNotice('Progress & deliverables submitted cleanly.');
        setDeliverableNotes('');
        setDeliverableFiles([]);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.message || 'Failed to update progress.');
    } finally {
      setSaving(false);
    }
  };

  const handleProjectTaskToggle = async (taskId, nextStatus) => {
    if (!activeProject) return;
    try {
      await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ taskUpdate: { id: taskId, status: nextStatus } })
      });
      await loadWorkspace();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/employee/account', {
        method: 'PUT',
        body: JSON.stringify({
          name: profileForm.name,
          phone: profileForm.phone,
          designation: profileForm.designation,
          qualification: profileForm.qualification,
          location: profileForm.location,
          bio: profileForm.bio,
          skills: profileForm.skillsText,
          profilePhotoDataUrl: profileForm.profilePhotoDataUrl
        })
      });
      if (res?.ok) {
        setPortal(res);
        setNotice('Employee profile saved in database.');
        refreshSession?.();
      }
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Profile picture must be PNG, JPEG, or WEBP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setProfileForm((p) => ({ ...p, profilePhotoDataUrl: String(ev.target?.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/employee/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword })
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setNotice(res.message || 'Password updated successfully.');
    } catch (err) {
      setError(err.message || 'Failed to change password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ paddingTop: '1.5rem', paddingBottom: '5rem', color: '#f8fafc', width: '100%' }}>
      <div style={{ width: '100%', maxWidth: '100%', padding: '0 clamp(0.75rem, 1.8vw, 1.75rem)', boxSizing: 'border-box' }}>
        {/* Executive Header Hero Card */}
        <div className="kav-ent-hero" style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '18px',
                background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.35), rgba(56, 189, 248, 0.2))',
                border: '1.5px solid rgba(96, 165, 250, 0.55)',
                boxShadow: '0 10px 25px -8px rgba(37, 99, 235, 0.55)',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#e0f2fe',
                fontSize: '1.15rem',
                fontWeight: 800
              }}>
                {profile.profilePhotoDataUrl ? (
                  <img src={profile.profilePhotoDataUrl} alt={profile.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (coordUser.name || profile.name || currentUser.name || 'E').slice(0, 2).toUpperCase()
                )}
              </div>
              <span
                title="Verified Active Session"
                style={{
                  position: 'absolute',
                  bottom: '-2px',
                  right: '-2px',
                  width: '14px',
                  height: '14px',
                  borderRadius: '9999px',
                  backgroundColor: '#10b981',
                  border: '2px solid #09101f'
                }}
              />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                <EnterpriseBadge tone={workUnlocked ? 'emerald' : trainingUnlocked ? 'blue' : 'cyan'}>
                  {workUnlocked
                    ? 'DIRECT EMPLOYEE PORTAL'
                    : trainingUnlocked
                      ? 'TRAINING EMPLOYEE PORTAL'
                      : 'EMPLOYEE REGISTRATION & SELECTION'}
                </EnterpriseBadge>
                <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: '#38bdf8', fontWeight: 700, padding: '0.18rem 0.55rem', borderRadius: '8px', backgroundColor: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                  {coordUser.employeeId || profile.employeeId || currentUser.workerId || 'PENDING-ID'}
                </span>
                <EnterpriseBadge tone="emerald">
                  <ShieldCheck size={12} /> {coordUser.status || profile.status || 'Active'}
                </EnterpriseBadge>
              </div>
              <h1 style={{ fontSize: 'clamp(1.35rem, 2.4vw, 1.95rem)', color: '#fff', fontWeight: 800, margin: '0.15rem 0', letterSpacing: '-0.02em' }}>
                Welcome back, {coordUser.name || profile.name || currentUser.name}
              </h1>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <span>Department: <strong style={{ color: '#e2e8f0' }}>{coordUser.department || profile.department || 'Engineering'}</strong></span>
                <span style={{ color: '#475569' }}>•</span>
                <span>Role: <strong style={{ color: '#e2e8f0' }}>{coordUser.designation || profile.designation || 'Software Engineer'}</strong></span>
                <span style={{ color: '#475569' }}>•</span>
                <span>Joined: <strong style={{ color: '#cbd5e1' }}>{coordUser.joiningDate || profile.joiningDate || 'Verified'}</strong></span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            {workUnlocked ? (
              <>
                <button type="button" onClick={() => setTab('daily-work')} className="kav-ent-btn kav-ent-btn-cyan" style={{ fontSize: '0.78rem' }}>
                  <Briefcase size={14} /> Daily Project Updates ({clientProjects.length})
                </button>
                <button type="button" onClick={() => setTab('tasks')} className="kav-ent-btn kav-ent-btn-primary" style={{ fontSize: '0.78rem' }}>
                  <ClipboardList size={14} /> My Tasks ({tasks.filter((t) => t.status !== 'COMPLETED').length})
                </button>
              </>
            ) : trainingUnlocked ? (
              <button type="button" onClick={() => setTab('training')} className="kav-ent-btn kav-ent-btn-primary" style={{ fontSize: '0.78rem' }}>
                <Video size={14} /> Open Zoom Training Classes ({classes.length})
              </button>
            ) : !application ? (
              <button type="button" onClick={() => navigateTo('employee-apply')} className="kav-ent-btn kav-ent-btn-primary" style={{ fontSize: '0.78rem' }}>
                <FileText size={14} /> Complete Common Employee Registration
              </button>
            ) : (
              <EnterpriseBadge tone="amber">
                <Lock size={12} /> Stage: {String(accessState.workflowStage || 'APPLICATION_RECEIVED').replace(/_/g, ' ')}
              </EnterpriseBadge>
            )}
            <button type="button" onClick={loadWorkspace} className="kav-ent-btn kav-ent-btn-ghost" style={{ fontSize: '0.78rem' }}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1rem' }}>
          {error && <EnterpriseToast type="error" message={error} onDismiss={() => setError('')} />}
          {notice && <EnterpriseToast type="success" message={notice} onDismiss={() => setNotice('')} />}
        </div>

        {loading && !portal && !coord ? (
          <EnterpriseSkeleton rows={4} />
        ) : (
          <WorkspaceShell
            groups={getEmployeeNavigationGroups({
              projectsCount: projects.length + clientProjects.length,
              payoutsCount: payouts.length,
              examsCount: externalExams.length,
              classesCount: classes.length,
              interviewsCount: interviews.length,
              tasksCount: tasks.filter((t) => t.status !== 'COMPLETED').length,
              notificationsCount: notifications.filter((n) => !n.is_read).length + announcements.length,
              accessState
            })}
            activeId={tab}
            onSelect={setTab}
            quickSummary={
              workUnlocked ? (
                <div className="kav-ent-kpi-strip">
                  <div className="kav-ent-kpi-pill">
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assigned Client Projects</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>{clientProjects.length} Active</div>
                    <div style={{ fontSize: '0.72rem', color: '#38bdf8', marginTop: '0.15rem' }}>Post daily progress updates</div>
                  </div>
                  <div className="kav-ent-kpi-pill">
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Zoom Training</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>{classes.filter((c) => c.status !== 'CANCELLED').length} Sessions</div>
                    <div style={{ fontSize: '0.72rem', color: '#34d399', marginTop: '0.15rem' }}>Founder-led live training</div>
                  </div>
                  <div className="kav-ent-kpi-pill">
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assigned Tasks</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>{tasks.filter((t) => t.status !== 'COMPLETED').length} Pending</div>
                    <div style={{ fontSize: '0.72rem', color: '#fbbf24', marginTop: '0.15rem' }}>{tasks.filter((t) => t.status === 'COMPLETED').length} verified completed</div>
                  </div>
                </div>
              ) : trainingUnlocked ? (
                <div className="kav-ent-kpi-strip">
                  <div className="kav-ent-kpi-pill">
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Training Seat</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>
                      {trainingEnrollment ? `Seat #${trainingEnrollment.seat_number}` : 'Enrolled'}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#34d399', marginTop: '0.15rem' }}>
                      First {trainingPolicy.freeSlotsLimit || 20} Members Free (₹0)
                    </div>
                  </div>
                  <div className="kav-ent-kpi-pill">
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Monthly Training Fee</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>
                      {Number(trainingEnrollment?.fee_amount_inr || 0) === 0 ? '₹0 (Free Tier)' : `₹${Number(trainingEnrollment.fee_amount_inr).toLocaleString('en-IN')}/mo`}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#fbbf24', marginTop: '0.15rem' }}>
                      After {trainingPolicy.freeSlotsLimit || 20} members: ₹{Number(trainingPolicy.postLimitFeeInr || 3000).toLocaleString('en-IN')}/person/month
                    </div>
                  </div>
                  <div className="kav-ent-kpi-pill">
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Founder-Led Zoom Classes</div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>{classes.filter((c) => c.status !== 'CANCELLED').length} Live Sessions</div>
                    <div style={{ fontSize: '0.72rem', color: '#38bdf8', marginTop: '0.15rem' }}>Frontend &amp; Backend Training</div>
                  </div>
                </div>
              ) : (
                <div className="kav-ent-card-soft" style={{ borderColor: 'rgba(245, 158, 11, 0.35)' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Lock size={14} /> Common Registration -&gt; Browser Exam -&gt; Google Meet Interview -&gt; Portal Unlock
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: '0.3rem' }}>
                    Current Stage: <strong>{String(accessState.workflowStage || (application ? 'APPLICATION_RECEIVED' : 'REGISTRATION_REQUIRED')).replace(/_/g, ' ')}</strong>. After passing your browser exam and Google Meet / Zoom interview, Administrator assigns either Direct Employee Portal (Work) or Training Employee Portal.
                  </div>
                </div>
              )
            }
          >
            {/* 1. OVERVIEW */}
            {tab === 'overview' && (
              <>
                {externalExams.some((ex) => ex.status !== 'COMPLETED') && (
                  <div className="kav-ent-card-soft" style={{ marginBottom: '1rem', borderColor: 'rgba(56,189,248,0.45)', background: 'rgba(14,165,233,0.12)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: '0.9rem' }}>
                        Examination Assigned — Ready to Write ({externalExams.filter((ex) => ex.status !== 'COMPLETED').length} Pending)
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#e2e8f0', marginTop: '0.15rem' }}>
                        Open your assigned examination link or complete the question paper. Scoring 50% or more automatically shortlists you for the interview.
                      </div>
                    </div>
                    <button type="button" onClick={() => setTab('examinations')} className="kav-ent-btn kav-ent-btn-primary">
                      <Award size={14} /> Go to My Examinations
                    </button>
                  </div>
                )}
                {trainingUnlocked ? (
                <EnterpriseCard
                  title="Training Employee Portal — Full-Stack Curriculum Taught Personally by Karthik C."
                  subtitle={`Founding Policy: First ${trainingPolicy.freeSlotsLimit || 20} trainees train at ₹0 (Free). Members joining after 20 pay ₹${Number(trainingPolicy.postLimitFeeInr || 3000).toLocaleString('en-IN')}/month.`}
                  actions={
                    <button type="button" onClick={() => setTab('training')} className="kav-ent-btn kav-ent-btn-primary">
                      <Video size={14} /> Go to Zoom Classes &amp; Materials
                    </button>
                  }
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                    <div className="kav-ent-card-soft">
                      <strong style={{ color: '#fff', fontSize: '0.86rem' }}>Personal Founder Training</strong>
                      <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: '0.25rem' }}>
                        All backend, frontend, architecture &amp; live project training is taught personally by Karthik C. via scheduled Zoom classes.
                      </div>
                    </div>
                    <div className="kav-ent-card-soft">
                      <strong style={{ color: '#fff', fontSize: '0.86rem' }}>Fee Policy Applied</strong>
                      <div style={{ fontSize: '0.76rem', color: Number(trainingEnrollment?.fee_amount_inr || 0) === 0 ? '#6ee7b7' : '#fbbf24', marginTop: '0.25rem' }}>
                        {trainingEnrollment
                          ? `Your Seat #${trainingEnrollment.seat_number} — ${Number(trainingEnrollment.fee_amount_inr || 0) === 0 ? '₹0 Free (Within First 20)' : `₹${Number(trainingEnrollment.fee_amount_inr).toLocaleString('en-IN')}/month`}`
                          : `Free seats remaining: ${trainingPolicy.freeSeatsRemaining ?? 20} / ${trainingPolicy.freeSlotsLimit || 20}`}
                      </div>
                    </div>
                    <div className="kav-ent-card-soft">
                      <strong style={{ color: '#fff', fontSize: '0.86rem' }}>Next Step: Direct Work</strong>
                      <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                        Client projects &amp; paid tasks stay locked until Karthik C. promotes you from Training to Direct Employee Portal.
                      </div>
                    </div>
                  </div>
                </EnterpriseCard>
              ) : !fullPortalUnlocked ? (
                <EnterpriseCard
                  title="Common Employee Registration & Sequential Selection"
                  subtitle="Step 1: Register with resume & valid details -> Step 2: Browser Exam -> Step 3: Google Meet / Zoom Interview -> Step 4: Direct Employee Portal or Training Employee Portal."
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.75rem' }}>
                    <div className="kav-ent-card-soft" style={{ borderColor: application ? 'rgba(16,185,129,0.4)' : undefined }}>
                      <strong style={{ color: '#fff', fontSize: '0.82rem' }}>1. Common Registration</strong>
                      <div style={{ fontSize: '0.74rem', color: application ? '#6ee7b7' : '#fbbf24', marginTop: '0.25rem' }}>
                        {application ? `Submitted (${application.id})` : 'Submit registration & resume'}
                      </div>
                    </div>
                    <div className="kav-ent-card-soft" style={{ borderColor: examUnlocked ? 'rgba(16,185,129,0.4)' : undefined }}>
                      <strong style={{ color: '#fff', fontSize: '0.82rem' }}>2. Browser Examination</strong>
                      <div style={{ fontSize: '0.74rem', color: accessState.examCompleted ? '#6ee7b7' : examUnlocked ? '#38bdf8' : '#94a3b8', marginTop: '0.25rem' }}>
                        {accessState.examCompleted ? 'Passed — Exam Confirmed' : examUnlocked ? 'Shortlisted — Open Exam Link' : 'Pending Resume Shortlist'}
                      </div>
                    </div>
                    <div className="kav-ent-card-soft" style={{ borderColor: interviewUnlocked ? 'rgba(56,189,248,0.45)' : undefined }}>
                      <strong style={{ color: '#fff', fontSize: '0.82rem' }}>3. Google Meet / Zoom Interview</strong>
                      <div style={{ fontSize: '0.74rem', color: interviewUnlocked ? '#93c5fd' : '#94a3b8', marginTop: '0.25rem' }}>
                        {interviewUnlocked ? 'Approved — Open Interview Link' : 'Unlocks for Exam Passers'}
                      </div>
                    </div>
                    <div className="kav-ent-card-soft">
                      <strong style={{ color: '#fff', fontSize: '0.82rem' }}>4. Portal Assignment</strong>
                      <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                        Founder grants Direct Employee Portal or Training Employee Portal
                      </div>
                    </div>
                  </div>
                </EnterpriseCard>
              ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
                  <EnterpriseStatCard label="Upcoming Zoom Classes" value={classes.filter((c) => c.status !== 'CANCELLED').length} hint="Click My Training to join" icon={Video} tone="blue" />
                  <EnterpriseStatCard label="External Exams" value={externalExams.length} hint={`${externalExams.filter((e) => e.status === 'COMPLETED').length} confirmed`} icon={Award} tone="amber" />
                  <EnterpriseStatCard label="IST Interviews" value={interviews.length} hint="Scheduled video slots" icon={CalendarClock} tone="violet" />
                  <EnterpriseStatCard label="Active Tasks" value={tasks.filter((t) => t.status !== 'COMPLETED').length} hint={`${tasks.filter((t) => t.status === 'COMPLETED').length} completed`} icon={ClipboardList} tone="emerald" />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
                  <EnterpriseCard title="Upcoming Zoom Training Classes" subtitle="Live training classes led directly by Karthik C. (IST)">
                    {classes.filter((c) => c.status !== 'CANCELLED').length === 0 ? (
                      <EnterpriseEmptyState icon={Video} title="No Upcoming Classes" description="Zoom class invitations appear here when published by Founder." />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        {classes.filter((c) => c.status !== 'CANCELLED').slice(0, 4).map((c) => (
                          <div key={c.id} className="kav-ent-card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                            <div>
                              <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.84rem' }}>{c.title}</div>
                              <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{c.class_date} • {c.start_time} IST</div>
                            </div>
                            {c.external_meeting_url && (
                              <a href={c.external_meeting_url} target="_blank" rel="noreferrer" className="kav-ent-btn kav-ent-btn-emerald" style={{ fontSize: '0.72rem', textDecoration: 'none' }}>
                                Join Class
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </EnterpriseCard>

                  <EnterpriseCard title="Company Announcements & Notifications" subtitle="Recent company notices and account alerts.">
                    {announcements.length === 0 && notifications.length === 0 ? (
                      <EnterpriseEmptyState icon={Megaphone} title="All Caught Up" description="No recent announcements or alerts." />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        {announcements.slice(0, 3).map((a) => (
                          <div key={a.id} className="kav-ent-card-soft" style={{ fontSize: '0.77rem' }}>
                            <strong style={{ color: '#93c5fd' }}>[{a.category}] {a.title}</strong>
                            <div style={{ color: '#cbd5e1', marginTop: '0.2rem' }}>{a.content}</div>
                          </div>
                        ))}
                        {notifications.slice(0, 3).map((n) => (
                          <div key={n.id} className="kav-ent-card-soft" style={{ fontSize: '0.76rem' }}>
                            <strong style={{ color: '#fff' }}>{n.title}</strong>
                            <div style={{ color: '#94a3b8', marginTop: '0.15rem' }}>{n.message}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </EnterpriseCard>
                </div>
              </div>
              )}
              </>
            )}

            {/* 2. MY PROFILE & SETTINGS */}
            {tab === 'profile' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                <EnterpriseCard title="Employee Profile & Qualifications" subtitle="Update personal information, technical skills, and profile photograph.">
                  <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <EnterpriseField label="Profile Picture (PNG/JPG)">
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="kav-ent-input" onChange={handlePhotoUpload} />
                    </EnterpriseField>
                    <EnterpriseField label="Full Name">
                      <input className="kav-ent-input" value={profileForm.name} onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))} />
                    </EnterpriseField>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
                      <EnterpriseField label="Mobile Number">
                        <input className="kav-ent-input" value={profileForm.phone} onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))} />
                      </EnterpriseField>
                      <EnterpriseField label="Location">
                        <input className="kav-ent-input" value={profileForm.location} onChange={(e) => setProfileForm((p) => ({ ...p, location: e.target.value }))} />
                      </EnterpriseField>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
                      <EnterpriseField label="Designation">
                        <input className="kav-ent-input" value={profileForm.designation} onChange={(e) => setProfileForm((p) => ({ ...p, designation: e.target.value }))} />
                      </EnterpriseField>
                      <EnterpriseField label="Education Qualification">
                        <input className="kav-ent-input" value={profileForm.qualification} onChange={(e) => setProfileForm((p) => ({ ...p, qualification: e.target.value }))} />
                      </EnterpriseField>
                    </div>
                    <EnterpriseField label="Technical Skills (comma-separated)">
                      <input className="kav-ent-input" value={profileForm.skillsText} onChange={(e) => setProfileForm((p) => ({ ...p, skillsText: e.target.value }))} />
                    </EnterpriseField>
                    <button disabled={saving} type="submit" className="kav-ent-btn kav-ent-btn-primary">
                      <User size={14} /> Save Profile Details
                    </button>
                  </form>
                </EnterpriseCard>

                <EnterpriseCard title="Security, Portfolio & Password" subtitle="Portfolio links from your verified dossier and credential rotation.">
                  {application && (
                    <div className="kav-ent-card-soft" style={{ marginBottom: '1rem', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div><strong style={{ color: '#93c5fd' }}>GitHub:</strong> {application.github_url || 'Not provided'}</div>
                      <div><strong style={{ color: '#93c5fd' }}>LinkedIn:</strong> {application.linkedin_url || 'Not provided'}</div>
                      <div><strong style={{ color: '#93c5fd' }}>Portfolio:</strong> {application.portfolio_url || 'Not provided'}</div>
                    </div>
                  )}
                  <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <EnterpriseField label="Current Password">
                      <input required type="password" className="kav-ent-input" value={pwForm.currentPassword} onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))} />
                    </EnterpriseField>
                    <EnterpriseField label="New Password (min 6 chars)">
                      <input required type="password" minLength={6} className="kav-ent-input" value={pwForm.newPassword} onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))} />
                    </EnterpriseField>
                    <EnterpriseField label="Confirm New Password">
                      <input required type="password" minLength={6} className="kav-ent-input" value={pwForm.confirmPassword} onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))} />
                    </EnterpriseField>
                    <button type="submit" disabled={saving} className="kav-ent-btn kav-ent-btn-emerald">
                      <KeyRound size={14} /> Update Password
                    </button>
                  </form>
                  <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid rgba(148,163,184,0.16)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Sign out cleanly:</span>
                    <button type="button" onClick={logout} className="kav-ent-btn kav-ent-btn-danger">
                      <LogOut size={14} /> Logout
                    </button>
                  </div>
                </EnterpriseCard>
              </div>
            )}

            {/* 3. MY APPLICATION */}
            {tab === 'application' && (
              <EnterpriseCard title="My Recruitment & Application History" subtitle={application ? `Application ID: ${application.id} • Current Stage: ${application.workflow_stage || application.status}` : 'Preserved candidate history'}>
                {!application ? (
                  <EnterpriseEmptyState icon={FileText} title="Direct Employee Account" description="This employee account was provisioned directly by Administrator." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div className="kav-ent-card-soft" style={{ fontSize: '0.82rem' }}>
                      <strong>Position:</strong> {application.preferred_job_role || 'Engineering'} • <strong>Department:</strong> {application.preferred_department || 'Engineering'} • <strong>Status:</strong> {application.workflow_stage || application.status}
                    </div>
                    {appHistory.map((h) => (
                      <div key={h.id} className="kav-ent-card-soft" style={{ fontSize: '0.76rem' }}>
                        <strong style={{ color: '#93c5fd' }}>{h.to_status}</strong> — {h.note}
                        <div style={{ color: '#64748b', marginTop: '0.2rem' }}>{new Date(h.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</div>
                      </div>
                    ))}
                  </div>
                )}
              </EnterpriseCard>
            )}

            {/* 4. MY EXAMINATIONS (QUESTION PAPER & EXTERNAL LINKS) */}
            {tab === 'examinations' && (
              <EnterpriseCard title="My Assigned Examinations" subtitle="Write assigned question papers directly here or open the provided external exam link. Scoring 50% or higher automatically shortlists you for the next step.">
                {externalExams.length === 0 ? (
                  <EnterpriseEmptyState icon={Award} title="No Examinations Assigned" description="When Administrator assigns an examination link or question paper to you, it appears here." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {externalExams.map((ex) => {
                      const hasQuestions = Array.isArray(ex.questions) && ex.questions.length > 0;
                      const ansMap = examAnswers[ex.id] || {};
                      return (
                        <div key={ex.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.1rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div>
                              <strong style={{ color: '#fff', fontSize: '1rem' }}>{ex.title}</strong>
                              <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                                Passing Threshold: {ex.passing_percent || 50}% (AI Auto-Decision)
                                {ex.deadline_at ? ` • Deadline: ${ex.deadline_at}` : ''}
                              </div>
                            </div>
                            <EnterpriseBadge tone={ex.result_status === 'PASSED' ? 'emerald' : ex.result_status === 'FAILED' ? 'rose' : ex.status === 'COMPLETED' ? 'emerald' : 'blue'}>
                              {ex.result_status && ex.result_status !== 'PENDING' ? ex.result_status : ex.status}
                            </EnterpriseBadge>
                          </div>

                          {ex.instructions && <p style={{ fontSize: '0.8rem', color: '#cbd5e1', margin: 0 }}>{ex.instructions}</p>}

                          {ex.status === 'COMPLETED' && (
                            <div style={{
                              padding: '0.65rem 0.85rem',
                              borderRadius: '10px',
                              backgroundColor: ex.result_status === 'FAILED' ? 'rgba(239,68,68,0.14)' : 'rgba(16,185,129,0.14)',
                              border: `1px solid ${ex.result_status === 'FAILED' ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.4)'}`,
                              fontSize: '0.8rem',
                              color: ex.result_status === 'FAILED' ? '#fca5a5' : '#6ee7b7'
                            }}>
                              <strong>AI Decision:</strong> {ex.result_status} {ex.score_summary ? `• Score: ${ex.score_summary}` : ''} {ex.admin_remarks ? `— ${ex.admin_remarks}` : ''}
                            </div>
                          )}

                          {ex.external_url && ex.exam_status !== 'CLOSED' && (
                            <button type="button" disabled={saving} onClick={() => handleOpenExternalExam(ex)} className="kav-ent-btn kav-ent-btn-cyan" style={{ alignSelf: 'flex-start', fontSize: '0.78rem' }}>
                              <ExternalLink size={13} /> Open External Examination Link
                            </button>
                          )}

                          {hasQuestions && ex.status !== 'COMPLETED' && ex.exam_status !== 'CLOSED' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.35rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(148,163,184,0.18)' }}>
                              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#93c5fd' }}>Question Paper ({ex.questions.length} Questions)</div>
                              {ex.questions.map((q, qi) => (
                                <div key={q.id} style={{ padding: '0.75rem', borderRadius: '10px', background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(148,163,184,0.15)' }}>
                                  <div style={{ fontSize: '0.84rem', color: '#fff', fontWeight: 600, marginBottom: '0.45rem' }}>
                                    {qi + 1}. {q.prompt} <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>({q.marks || 1} mark)</span>
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                    {(q.options || []).map((opt, oi) => (
                                      <label key={oi} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: '#cbd5e1', cursor: 'pointer' }}>
                                        <input
                                          type="radio"
                                          name={`q_${ex.id}_${q.id}`}
                                          checked={Number(ansMap[q.id]) === oi}
                                          onChange={() => setExamAnswers((prev) => ({
                                            ...prev,
                                            [ex.id]: { ...(prev[ex.id] || {}), [q.id]: oi }
                                          }))}
                                        />
                                        <span>{opt}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ))}
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleSubmitQuestionPaper(ex)}
                                className="kav-ent-btn kav-ent-btn-emerald"
                                style={{ alignSelf: 'flex-start' }}
                              >
                                <CheckCircle2 size={14} /> {saving ? 'Evaluating...' : 'Submit Exam (AI Auto-Evaluate >= 50%)'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </EnterpriseCard>
            )}

            {/* 5. MY INTERVIEWS */}
            {tab === 'interviews' && (
              <EnterpriseCard title="My Video Interviews (Asia/Kolkata IST)" subtitle="Scheduled Zoom / Google Meet interview links and history.">
                {interviews.length === 0 ? (
                  <EnterpriseEmptyState icon={Video} title="No Video Interviews Recorded" description="Approved interview dates, IST times, and meeting links appear here." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                    {interviews.map((iv) => (
                      <div key={iv.id} className="kav-ent-card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                        <div>
                          <div style={{ fontWeight: 800, color: '#fff', fontSize: '0.9rem' }}>{iv.scheduled_date} at {iv.scheduled_time} IST ({iv.duration_minutes || 30} min)</div>
                          <div style={{ fontSize: '0.75rem', color: '#93c5fd', marginTop: '0.2rem' }}>{iv.meeting_platform} • Status: {iv.status}</div>
                          {iv.invitation_message && <div style={{ fontSize: '0.75rem', color: '#cbd5e1', marginTop: '0.2rem' }}>{iv.invitation_message}</div>}
                        </div>
                        {iv.opened_at ? (
                          <EnterpriseBadge tone="emerald">One-Time Interview Link Used — Awaiting Founder Decision</EnterpriseBadge>
                        ) : iv.external_meeting_url && ['SCHEDULED', 'RESCHEDULED'].includes(String(iv.status || '').toUpperCase()) ? (
                          <button type="button" disabled={saving} onClick={() => handleJoinLiveInterview(iv)} className="kav-ent-btn kav-ent-btn-emerald" style={{ fontSize: '0.78rem' }}>
                            <Video size={14} /> {saving ? 'Opening...' : 'Join 1-Time Live Interview'}
                          </button>
                        ) : ['SCHEDULED', 'RESCHEDULED'].includes(String(iv.status || '').toUpperCase()) ? (
                          <EnterpriseBadge tone="amber">Date Shared — Live Link Coming on Interview Date</EnterpriseBadge>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </EnterpriseCard>
            )}

            {/* 6. MY TRAINING (ZOOM CLASSES & STUDY MATERIALS) */}
            {tab === 'training' && (!trainingUnlocked ? (
              <EnterpriseCard title="Training & Courses Locked">
                <EnterpriseEmptyState icon={Lock} title="Training Unlocks After Interview Decision" description="Attend your scheduled 1-time interview. Administrator will unlock Training or Direct Work after review." />
              </EnterpriseCard>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                <EnterpriseCard title="Zoom Live Classes (Founder-Led)" subtitle="Upcoming and past training sessions coordinated by Karthik C.">
                  {classes.length === 0 ? (
                    <EnterpriseEmptyState icon={Video} title="No Classes Assigned Yet" description="Upcoming Zoom classes scheduled for your department or email appear here." />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      {classes.map((cls) => (
                        <div key={cls.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ color: '#fff', fontSize: '0.88rem' }}>{cls.title}</strong>
                            <EnterpriseBadge tone={cls.status === 'CANCELLED' ? 'rose' : 'emerald'}>{cls.status}</EnterpriseBadge>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>
                            {cls.subject || cls.topic} • {cls.class_date} {cls.start_time} IST • Instructor: {cls.instructor_name || 'Karthik C.'}
                          </div>
                          {cls.description && <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{cls.description}</div>}
                          {cls.external_meeting_url && cls.status !== 'CANCELLED' && (
                            <a href={cls.external_meeting_url} target="_blank" rel="noreferrer" className="kav-ent-btn kav-ent-btn-primary" style={{ alignSelf: 'flex-start', textDecoration: 'none', fontSize: '0.75rem' }}>
                              <ExternalLink size={13} /> Join Class on {cls.meeting_platform || 'Zoom'}
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </EnterpriseCard>

                <EnterpriseCard title="Shared Study Materials & Learning Links" subtitle="PDFs, GitHub repositories, syllabus guides & reference URLs.">
                  {materials.length === 0 ? (
                    <EnterpriseEmptyState icon={BookOpen} title="No Study Resources Yet" description="Documents and study links published by Karthik C. appear here." />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      {materials.map((m) => (
                        <div key={m.id} className="kav-ent-card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.84rem' }}>{m.title}</div>
                            <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{m.source_type} • {m.description || 'Study Resource'}</div>
                          </div>
                          {m.url && (
                            <a href={m.url} target="_blank" rel="noreferrer" className="kav-ent-btn kav-ent-btn-ghost" style={{ textDecoration: 'none', fontSize: '0.73rem' }}>
                              <ExternalLink size={12} /> Open
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </EnterpriseCard>
              </div>
            ))}

            {/* 6B. DAILY PROJECT UPDATES (ASSIGNED CLIENT PROJECTS) */}
            {tab === 'daily-work' && (
              !workUnlocked ? (
                <EnterpriseCard title="Project Work Locked">
                  <EnterpriseEmptyState icon={Lock} title="Full Work Access Locked" description="Work access unlocks only when Administrator accepts you directly or promotes you from Training." />
                </EnterpriseCard>
              ) : clientProjects.length === 0 ? (
                <EnterpriseCard title="Daily Project Updates">
                  <EnterpriseEmptyState icon={Briefcase} title="No Assigned Client Projects Yet" description="When Administrator assigns a verified client project to your email, you can post daily updates and view its GitHub Repository here." />
                </EnterpriseCard>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                  <EnterpriseCard title="Post Today's Daily Project Update" subtitle="Your summary updates the client's live dashboard immediately and emails them.">
                    <form onSubmit={handlePostDailyWorkUpdate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.8rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Assigned Client Project</label>
                        <select
                          className="kav-ent-select"
                          value={dailyForm.projectId}
                          onChange={(e) => {
                            const found = clientProjects.find((x) => x.id === e.target.value);
                            setDailyForm((prev) => ({
                              ...prev,
                              projectId: e.target.value,
                              progressPercent: found ? Number(found.progressPercent || 25) : prev.progressPercent
                            }));
                          }}
                        >
                          {clientProjects.map((cp) => (
                            <option key={cp.id} value={cp.id}>{cp.projectName} ({cp.progressPercent}%)</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Milestone / Focus Today</label>
                        <input
                          className="kav-ent-input"
                          placeholder="e.g. Built Dashboard & API Integration"
                          value={dailyForm.stageLabel}
                          onChange={(e) => setDailyForm((p) => ({ ...p, stageLabel: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Progress ({dailyForm.progressPercent}%)</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="kav-ent-input"
                          value={dailyForm.progressPercent}
                          onChange={(e) => setDailyForm((p) => ({ ...p, progressPercent: Number(e.target.value) }))}
                        />
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>What I Completed Today *</label>
                        <textarea
                          rows={3}
                          required
                          className="kav-ent-textarea"
                          placeholder="Describe completed features, commits, or fixes today..."
                          value={dailyForm.summary}
                          onChange={(e) => setDailyForm((p) => ({ ...p, summary: e.target.value }))}
                        />
                      </div>
                      <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                        <button type="submit" disabled={saving} className="kav-ent-btn kav-ent-btn-primary">
                          <Send size={14} /> {saving ? 'Publishing...' : 'Publish Daily Update'}
                        </button>
                      </div>
                    </form>
                  </EnterpriseCard>

                  <EnterpriseCard title={`Assigned Client Projects (${clientProjects.length})`}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {clientProjects.map((cp) => (
                        <div key={cp.id} className="kav-ent-card-soft" style={{ padding: '0.9rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div>
                              <strong style={{ color: '#fff', fontSize: '0.95rem' }}>{cp.projectName}</strong>
                              <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>{cp.projectCategory} • Progress: {cp.progressPercent}%</div>
                            </div>
                            {cp.companyRepoUrl && (
                              <a href={cp.companyRepoUrl} target="_blank" rel="noreferrer" className="kav-ent-btn kav-ent-btn-secondary" style={{ fontSize: '0.75rem', textDecoration: 'none' }}>
                                <ExternalLink size={12} /> Open Repository
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </EnterpriseCard>
                </div>
              )
            )}

            {/* 7. MY TASKS */}
            {tab === 'tasks' && (!fullPortalUnlocked ? (
              <EnterpriseCard title="Tasks Locked">
                <EnterpriseEmptyState icon={Lock} title="Tasks Unlock After Selection" description="Tasks unlock once Administrator selects you after your live interview." />
              </EnterpriseCard>
            ) : (
              <EnterpriseCard title="My Assigned Tasks & Deliverables" subtitle="Update task status, submit project URLs or deliverables, and review Administrator feedback.">
                {tasks.length === 0 ? (
                  <EnterpriseEmptyState icon={ClipboardList} title="No Assigned Tasks" description="Engineering and training assignments from Administrator appear here." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {tasks.map((t) => {
                      const d = taskSubmissions[t.id] || {
                        submissionUrl: t.submission_url || '',
                        deliverableNote: t.deliverable_note || ''
                      };
                      return (
                        <div key={t.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div>
                              <strong style={{ color: '#fff', fontSize: '0.92rem' }}>{t.title}</strong>
                              <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>Priority: {t.priority} • Deadline: {t.deadline_at || 'N/A'}</div>
                            </div>
                            <EnterpriseBadge tone={t.status === 'COMPLETED' ? 'emerald' : t.status === 'REVISIONS_REQUIRED' ? 'rose' : 'blue'}>{t.status}</EnterpriseBadge>
                          </div>
                          {t.description && <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>{t.description}</div>}
                          {t.admin_feedback && (
                            <div style={{ padding: '0.55rem', borderRadius: '8px', backgroundColor: 'rgba(59,130,246,0.12)', fontSize: '0.76rem', color: '#bfdbfe' }}>
                              <strong>Admin Feedback:</strong> {t.admin_feedback}
                            </div>
                          )}
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                              className="kav-ent-input"
                              placeholder="Project / GitHub / Deliverable URL..."
                              value={d.submissionUrl}
                              onChange={(e) => setTaskSubmissions((p) => ({ ...p, [t.id]: { ...d, submissionUrl: e.target.value } }))}
                            />
                            <input
                              className="kav-ent-input"
                              placeholder="Submission note..."
                              value={d.deliverableNote}
                              onChange={(e) => setTaskSubmissions((p) => ({ ...p, [t.id]: { ...d, deliverableNote: e.target.value } }))}
                            />
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button disabled={saving} type="button" onClick={() => handleTaskUpdate(t, 'IN_PROGRESS')} className="kav-ent-btn kav-ent-btn-ghost" style={{ fontSize: '0.73rem' }}>In Progress</button>
                              <button disabled={saving} type="button" onClick={() => handleTaskUpdate(t, 'SUBMITTED')} className="kav-ent-btn kav-ent-btn-emerald" style={{ fontSize: '0.73rem' }}>Submit Deliverable</button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </EnterpriseCard>
            ))}

            {/* 8. NOTIFICATIONS & ANNOUNCEMENTS */}
            {tab === 'notifications' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                <EnterpriseCard title="Company & Training Announcements" subtitle="Broadcast updates published by KARVAN Founder.">
                  {announcements.length === 0 ? (
                    <EnterpriseEmptyState icon={Megaphone} title="No Announcements" description="Company-wide notices appear here." />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      {announcements.map((a) => (
                        <div key={a.id} className="kav-ent-card-soft" style={{ fontSize: '0.8rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ color: '#fff' }}>{a.title}</strong>
                            <EnterpriseBadge tone="blue">{a.category}</EnterpriseBadge>
                          </div>
                          <div style={{ color: '#cbd5e1', marginTop: '0.35rem', whiteSpace: 'pre-line' }}>{a.content}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </EnterpriseCard>

                <EnterpriseCard title="Account & Activity Alerts" subtitle="Real-time alerts for interviews, exams, classes, and tasks.">
                  {notifications.length === 0 ? (
                    <EnterpriseEmptyState icon={Bell} title="No Alerts Yet" description="All personal notifications appear here." />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      {notifications.map((n) => (
                        <div key={n.id} className="kav-ent-card-soft" style={{ fontSize: '0.78rem' }}>
                          <div style={{ fontWeight: 700, color: '#fff' }}>{n.title}</div>
                          <div style={{ color: '#cbd5e1', marginTop: '0.2rem' }}>{n.message}</div>
                          <div style={{ color: '#64748b', fontSize: '0.71rem', marginTop: '0.25rem' }}>{new Date(n.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</div>
                        </div>
                      ))}
                    </div>
                  )}
                </EnterpriseCard>
              </div>
            )}

            {/* EXISTING PROJECT ENGINEERING & COMPANY OS TABS (UNLOCKED AFTER SELECTION ONLY!) */}
            {tab === 'workspace' && (!fullPortalUnlocked ? (
              <EnterpriseCard title="Project Workspace Locked">
                <EnterpriseEmptyState icon={Lock} title="Workspace Unlocks After Selection" description="Engineering workspaces unlock once Administrator marks you Selected after your live interview." />
              </EnterpriseCard>
            ) : (
              projects.length === 0 ? (
                <EnterpriseEmptyState icon={Briefcase} title="No Projects Assigned Yet" description="You will be notified when Administrator assigns a client build." />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {projects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(p.id);
                          setEmpStatus(p.employeeStatus || 'Assigned');
                          setProgressPct(Number(p.progressPercent || 35));
                        }}
                        className={p.id === activeProject?.id ? 'kav-ent-btn kav-ent-btn-primary' : 'kav-ent-btn kav-ent-btn-ghost'}
                      >
                        {p.projectName} ({p.status})
                      </button>
                    ))}
                  </div>

                  {activeProject && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                        <LuxuryScoreGauge
                          label="Current Build Completion"
                          valueText={`${Number(activeProject.progressPercent || 0)}%`}
                          score={Number(activeProject.progressPercent || 0)}
                          sublabel={`Stage: ${activeProject.employeeStatus || activeProject.status}`}
                          color="#2563EB"
                          theme="light"
                        />
                        <LuxuryBarChart
                          title="Assigned Task & Share Metrics"
                          subtitle={`30% Developer Share: ₹${Number(activeProject.employeeShareInr || 0).toLocaleString('en-IN')}`}
                          theme="light"
                          items={[
                            { label: 'Submitted Tasks', value: (activeProject.tasks || []).filter((t) => t.status === 'SUBMITTED').length, color: '#10B981' },
                            { label: 'In Progress Tasks', value: (activeProject.tasks || []).filter((t) => t.status === 'IN_PROGRESS').length, color: '#2563EB' },
                            { label: 'Pending TODO Tasks', value: (activeProject.tasks || []).filter((t) => t.status === 'TODO').length, color: '#F59E0B' }
                          ]}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                        <div className="kav-ent-card">
                          <h4 style={{ color: '#fff', fontSize: '1.02rem', marginBottom: '0.85rem' }}>Assigned Tasks & Progress Update</h4>
                          {(activeProject.tasks || []).length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem' }}>
                              {activeProject.tasks.map((t) => (
                                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0.75rem', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '8px', fontSize: '0.8rem' }}>
                                  <span style={{ color: '#fff' }}>{t.title}</span>
                                  <select className="kav-ent-select" style={{ width: '140px' }} value={t.status} onChange={(e) => handleProjectTaskToggle(t.id, e.target.value)}>
                                    <option value="TODO">TODO</option>
                                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                                    <option value="SUBMITTED">SUBMITTED</option>
                                  </select>
                                </div>
                              ))}
                            </div>
                          )}

                          <form onSubmit={handleUpdateProgress} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <EnterpriseField label="Development Stage">
                              <select className="kav-ent-select" value={empStatus} onChange={(e) => setEmpStatus(e.target.value)}>
                                {EMP_STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                              </select>
                            </EnterpriseField>
                            <EnterpriseField label={`Progress (${progressPct}%)`}>
                              <input type="range" min={0} max={95} value={progressPct} onChange={(e) => setProgressPct(Number(e.target.value))} style={{ width: '100%' }} />
                            </EnterpriseField>
                            <input className="kav-ent-input" placeholder="Staging / Deployment URL (optional)" value={deploymentUrl} onChange={(e) => setDeploymentUrl(e.target.value)} />
                            <textarea rows={2} className="kav-ent-textarea" placeholder="Deliverable summary or technical difficulty report..." value={deliverableNotes} onChange={(e) => setDeliverableNotes(e.target.value)} />
                            <label className="kav-ent-btn kav-ent-btn-ghost" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
                              <UploadCloud size={14} /> Upload Development Files ({deliverableFiles.length})
                              <input
                                type="file"
                                multiple
                                accept=".pdf,.png,.jpg,.jpeg,.webp,.zip,.txt"
                                style={{ display: 'none' }}
                                onChange={async (e) => {
                                  const { files } = await readFilesForUpload(e.target.files, 6);
                                  setDeliverableFiles(files);
                                }}
                              />
                            </label>
                            <button type="submit" disabled={saving} className="kav-ent-btn kav-ent-btn-primary">
                              <Send size={14} /> {saving ? 'Submitting...' : 'Save Progress & Submit Work for Review'}
                            </button>
                          </form>
                        </div>

                        <ProjectPrivateChat
                          projectId={activeProject.id}
                          channelType="ADMIN_EMPLOYEE"
                          title="Private Internal Chat: You ↔ Admin"
                          currentUserEmail={currentUser.email}
                        />
                      </div>

                      <EmployeeV2Panels activeProject={activeProject} projects={projects} onUpdated={loadWorkspace} />
                    </>
                  )}
                </div>
              )
            ))}

            {fullPortalUnlocked && tab === 'ai-tasks' && <EmployeeAiTasksPanel currentUserEmail={currentUser.email} />}
            {fullPortalUnlocked && tab === 'enterprise-hub' && <EnterpriseEmployeeHub projects={projects} />}
            {fullPortalUnlocked && tab === 'department-os' && <EmployeeDepartmentOs />}

            {fullPortalUnlocked && tab === 'payments' && (
              <EnterpriseCard title="My Payment Records (30% Policy Share)">
                {payouts.length === 0 ? (
                  <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>No payout disbursements recorded yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {payouts.map((pay) => (
                      <div key={pay.id} className="kav-ent-card-soft" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.84rem' }}>
                        <div>
                          <strong style={{ color: '#fff' }}>₹{Number(pay.payout_amount_inr).toLocaleString('en-IN')}</strong>
                          <span style={{ color: '#94a3b8', marginLeft: '0.5rem' }}>({pay.project_id} • {pay.employee_share_percent}% share)</span>
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{pay.transaction_reference}</span>
                        <EnterpriseBadge tone="emerald"><CheckCircle2 size={12} /> {pay.payout_status}</EnterpriseBadge>
                      </div>
                    ))}
                  </div>
                )}
              </EnterpriseCard>
            )}
          </WorkspaceShell>
        )}
      </div>
    </div>
  );
}
