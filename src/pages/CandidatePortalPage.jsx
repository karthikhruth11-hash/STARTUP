import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  ShieldCheck,
  Video
} from 'lucide-react';
import { apiRequest } from '../utils/apiClient';
import { EnterpriseEmptyState, EnterpriseSkeleton } from '../components/ui/EnterpriseUi';

const TEN_STAGES = [
  { key: 'APPLICATION_RECEIVED', label: '1. Application Received' },
  { key: 'UNDER_REVIEW', label: '2. Under Review' },
  { key: 'SHORTLISTED', label: '3. Shortlisted' },
  { key: 'EXAM_ASSIGNED', label: '4. Exam Assigned' },
  { key: 'EXAM_COMPLETED', label: '5. Exam Completed' },
  { key: 'INTERVIEW_APPROVED', label: '6. Interview Approved' },
  { key: 'INTERVIEW_SCHEDULED', label: '7. Interview Scheduled' },
  { key: 'INTERVIEW_COMPLETED', label: '8. Interview Completed' },
  { key: 'SELECTED', label: '9. Selected' },
  { key: 'HIRED', label: '10. Employee Activated' }
];

const STAGE_ORDER = TEN_STAGES.map((s) => s.key);

function stageBadgeClass(stage) {
  const s = String(stage || '').toUpperCase();
  if (s === 'REJECTED') return 'bg-rose-500/20 text-rose-200 border-rose-400/40';
  if (['SELECTED', 'HIRED', 'ONBOARDED'].includes(s)) return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40';
  if (['INTERVIEW_SCHEDULED', 'INTERVIEW_APPROVED', 'EXAM_ASSIGNED'].includes(s)) return 'bg-blue-500/20 text-blue-200 border-blue-400/40';
  return 'bg-amber-500/20 text-amber-200 border-amber-400/40';
}

export default function CandidatePortalPage({ onNavigate }) {
  const [loading, setLoading] = useState(true);
  const [coordPortal, setCoordPortal] = useState(null);
  const [recPortal, setRecPortal] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [coordRes, recRes] = await Promise.all([
        apiRequest('/api/coordination/employee/portal').catch(() => null),
        apiRequest('/api/recruitment/portal').catch(() => null)
      ]);
      setCoordPortal(coordRes);
      setRecPortal(recRes);
      if (!coordRes && !recRes) {
        setError('Sign in with your verified candidate email to view your application timeline.');
      }
    } catch (err) {
      setError(err.message || 'Unable to load candidate portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleOpenExternalExam = async (assignment) => {
    setError('');
    setNotice('');
    setBusyId(assignment.id);
    try {
      const res = await apiRequest(`/api/coordination/candidate/examinations/${encodeURIComponent(assignment.id)}/open`, {
        method: 'POST',
        body: '{}'
      });
      const url = res.externalUrl || assignment.external_url;
      if (url && /^https?:\/\//i.test(url)) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      setNotice(res.note || 'External examination opened. Final completion & scores are recorded by KAVRON Administrator.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to open examination link.');
    } finally {
      setBusyId('');
    }
  };

  const handleJoinLiveInterview = async (iv) => {
    setError('');
    setNotice('');
    setBusyId(iv.id);
    try {
      const res = await apiRequest(`/api/coordination/candidate/interviews/${encodeURIComponent(iv.id)}/open`, {
        method: 'POST',
        body: '{}'
      });
      const url = res.externalUrl || iv.external_meeting_url;
      if (url && /^https?:\/\//i.test(url)) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      setNotice(res.note || 'Live interview joined! Status recorded as Interview Completed, awaiting Administrator final selection.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to open live interview link.');
    } finally {
      setBusyId('');
    }
  };

  if (loading) {
    return (
      <div className="kav-ent-compat min-h-screen bg-slate-950 pt-28 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <EnterpriseSkeleton rows={4} />
        </div>
      </div>
    );
  }

  const app = coordPortal?.application || recPortal?.application;
  if (!app) {
    return (
      <div className="kav-ent-compat min-h-screen bg-slate-950 pt-28 px-4">
        <div className="max-w-2xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-white shadow-xl">
          <h1 className="text-2xl font-extrabold">No Active KAVRON Application Found</h1>
          <p className="text-sm text-slate-300 mt-2">
            Submit your candidate application to receive a unique Application ID, external examination links, IST interview invitations, and real-time hiring updates.
          </p>
          {error && <div className="mt-4 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 font-semibold">{error}</div>}
          <button
            type="button"
            onClick={() => onNavigate?.('/employee-apply')}
            className="mt-6 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold"
          >
            Start Candidate Application
          </button>
        </div>
      </div>
    );
  }

  const workflowStage = String(app.workflow_stage || recPortal?.application?.workflow_stage || 'APPLICATION_RECEIVED').toUpperCase();
  const currentIdx = STAGE_ORDER.indexOf(workflowStage);
  const externalExams = coordPortal?.externalExams || [];
  const interviews = coordPortal?.interviews || recPortal?.interviews || [];
  const notifications = coordPortal?.notifications || recPortal?.notifications || [];
  const history = coordPortal?.history || recPortal?.application?.history || [];
  const documents = recPortal?.application?.documents || [];
  const accessState = coordPortal?.accessState || {};
  const isActivatedEmployee = Boolean(accessState.fullPortalUnlocked);

  return (
    <div className="kav-ent-compat min-h-screen bg-slate-950 pt-24 pb-16 px-4 sm:px-6 lg:px-8 text-slate-100">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Candidate Dossier Header */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-blue-400">
              KAVRON Recruitment & Coordination Portal • {app.id}
            </div>
            <h1 className="text-2xl font-extrabold text-white">{app.full_name || app.fullName}</h1>
            <div className="text-xs text-slate-300">
              Applied For: <strong className="text-white">{app.preferred_job_role || app.preferredJobRole || 'Candidate'}</strong> •{' '}
              Department: <strong className="text-white">{app.preferred_department || app.preferredDepartment || 'Engineering'}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border ${stageBadgeClass(workflowStage)}`}>
              {workflowStage.replace(/_/g, ' ')}
            </span>
            {isActivatedEmployee && (
              <button
                type="button"
                onClick={() => onNavigate?.('/employee-dashboard')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Briefcase className="w-3.5 h-3.5" /> Open Employee Dashboard
              </button>
            )}
          </div>
        </div>

        {/* 10-Stage Recruitment Pipeline Tracker */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            10-Stage Enterprise Recruitment Progress
          </div>
          {workflowStage === 'REJECTED' ? (
            <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 font-semibold">
              Application Status: REJECTED. Thank you for applying to KAVRON. Check notifications below for Administrator notes.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {TEN_STAGES.map((st, idx) => {
                const reached = currentIdx >= idx;
                const active = currentIdx === idx;
                return (
                  <div
                    key={st.key}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                      active
                        ? 'bg-blue-600/20 border-blue-400 text-white'
                        : reached
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                          : 'bg-slate-950/60 border-slate-800 text-slate-500'
                    }`}
                  >
                    {reached ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    )}
                    <span className="truncate">{st.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Application & Timeline', icon: FileText },
            { id: 'exams', label: `External Examinations (${externalExams.length})`, icon: Award },
            { id: 'interviews', label: `Video Interviews IST (${interviews.length})`, icon: Video },
            { id: 'notifications', label: `Notifications (${notifications.filter((n) => !n.is_read).length})`, icon: Bell }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>

        {error && <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-semibold">{error}</div>}
        {notice && <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-semibold">{notice}</div>}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-400" /> Verified Candidate Dossier
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block">Email Address</span>
                  <strong className="text-white">{app.applicant_email || app.applicantEmail}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block">Mobile Number</span>
                  <strong className="text-white">{app.mobile_number || app.mobileNumber || 'N/A'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block">Interview Approval</span>
                  <strong className={app.interview_approved ? 'text-emerald-400' : 'text-amber-300'}>
                    {app.interview_approved ? 'Approved by Administrator' : 'Pending Review / Approval'}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block">Submitted Date</span>
                  <strong className="text-white">{app.submitted_at ? new Date(app.submitted_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'Draft'}</strong>
                </div>
              </div>

              {documents.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Uploaded Documents</h3>
                  <div className="flex flex-wrap gap-2">
                    {documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={`/api/recruitment/documents/${encodeURIComponent(doc.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-blue-300 flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" /> {doc.doc_type}: {doc.file_name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-base font-extrabold text-white mb-4">Audit Status Timeline</h2>
              {history.length === 0 ? (
                <div className="text-xs text-slate-400">Application recorded. Timeline updates appear here as KAVRON reviews your profile.</div>
              ) : (
                <div className="space-y-3">
                  {history.map((h) => (
                    <div key={h.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                      <div className="font-bold text-blue-300">{String(h.to_status || '').replace(/_/g, ' ')}</div>
                      {h.note && <div className="text-slate-300 mt-1">{h.note}</div>}
                      <div className="text-[11px] text-slate-500 mt-1">{new Date(h.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EXTERNAL EXAMINATIONS */}
        {activeTab === 'exams' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-white">Assigned External Examinations</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Examinations unlock strictly after Administrator approves and shortlists your application.
                </p>
              </div>
            </div>
            {!accessState.applicationApprovedForExam ? (
              <EnterpriseEmptyState
                icon={Lock}
                title="Examinations Locked — Awaiting Admin Approval & Shortlist"
                description="Direct access is restricted. Once Administrator reviews, approves, and shortlists your application, your examination link will unlock here."
              />
            ) : externalExams.length === 0 ? (
              <EnterpriseEmptyState
                icon={Award}
                title="No External Examinations Assigned Yet"
                description="Once Administrator shortlists your profile and assigns an external assessment link, it will appear here with instructions and deadline."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {externalExams.map((ex) => (
                  <div key={ex.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-bold text-white">{ex.title}</div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        ex.status === 'COMPLETED'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : ex.status === 'OPENED'
                            ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                            : 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                      }`}>
                        {ex.status}
                      </span>
                    </div>
                    {ex.instructions && <p className="text-xs text-slate-300 whitespace-pre-line">{ex.instructions}</p>}
                    <div className="text-[11px] text-slate-400 flex flex-wrap gap-3">
                      {ex.deadline_at && <span>Deadline: <strong className="text-slate-200">{ex.deadline_at}</strong></span>}
                      {ex.opened_at && <span>Opened: <strong className="text-slate-200">{new Date(ex.opened_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</strong></span>}
                    </div>
                    {ex.status === 'COMPLETED' && (
                      <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/30 text-xs space-y-1">
                        <div className="font-bold text-emerald-300">
                          Confirmed Result: {ex.result_status || 'EVALUATED'} {ex.score_summary ? `• ${ex.score_summary}` : ''}
                        </div>
                        {ex.admin_remarks && <div className="text-slate-300">{ex.admin_remarks}</div>}
                      </div>
                    )}
                    {ex.exam_status !== 'CLOSED' ? (
                      <button
                        type="button"
                        disabled={busyId === ex.id}
                        onClick={() => handleOpenExternalExam(ex)}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {busyId === ex.id ? 'Opening...' : ex.status === 'OPENED' ? 'Re-open Examination Link' : 'Start Examination'}
                      </button>
                    ) : (
                      <span className="inline-block text-xs font-bold text-rose-300">Examination Closed by Administrator</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: VIDEO INTERVIEWS (IST) */}
        {activeTab === 'interviews' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-400" /> Scheduled Video Interviews (Asia/Kolkata IST)
            </h2>
            {!accessState.interviewAccessUnlocked ? (
              <EnterpriseEmptyState
                icon={Lock}
                title="Live Interview Locked — Complete Exam & Shortlist First"
                description="Live interviews unlock only after you complete your assigned examination and Administrator shortlists you for interview."
              />
            ) : interviews.length === 0 ? (
              <EnterpriseEmptyState
                icon={Video}
                title="Interview Approved — Awaiting Date & Time"
                description="You are shortlisted for live interview. Administrator will first share your interview date and IST slot, then share the meeting link on interview day."
              />
            ) : (
              <div className="space-y-3">
                {interviews.map((iv) => (
                  <div key={iv.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 text-xs">
                      <div className="text-sm font-bold text-white">
                        {iv.scheduled_date} • {iv.scheduled_time} IST ({iv.duration_minutes || 30} mins)
                      </div>
                      <div className="text-blue-300 font-semibold">
                        Platform: {iv.meeting_platform || 'ZOOM'} • Status: {iv.status}
                      </div>
                      {iv.invitation_message && <div className="text-slate-300 whitespace-pre-line">{iv.invitation_message}</div>}
                    </div>
                    {iv.external_meeting_url && ['SCHEDULED', 'RESCHEDULED'].includes(String(iv.status || '').toUpperCase()) ? (
                      <button
                        type="button"
                        disabled={busyId === iv.id}
                        onClick={() => handleJoinLiveInterview(iv)}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-2"
                      >
                        <Video className="w-4 h-4" /> {busyId === iv.id ? 'Opening...' : 'Join Live Interview'}
                      </button>
                    ) : ['SCHEDULED', 'RESCHEDULED'].includes(String(iv.status || '').toUpperCase()) ? (
                      <span className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 text-xs font-semibold">
                        Date Reserved — Live Link Shared on Interview Date
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: NOTIFICATIONS */}
        {activeTab === 'notifications' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
            <h2 className="text-base font-extrabold text-white">Recruitment Notifications</h2>
            {notifications.length === 0 ? (
              <EnterpriseEmptyState icon={Bell} title="No Notifications Yet" description="All status transitions, exam assignments, and interview updates will appear here." />
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                  <div className="flex justify-between font-bold text-white">
                    <span>{n.title}</span>
                    <span className="text-slate-400">{new Date(n.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>
                  </div>
                  <div className="text-slate-300 mt-1">{n.message}</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
