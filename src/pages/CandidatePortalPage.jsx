import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  MessageSquare,
  PlayCircle,
  Send,
  ShieldCheck,
  Upload,
  UserCheck,
  Video
} from 'lucide-react';
import { apiRequest } from '../utils/apiClient';
import WebRtcInterviewRoom from '../components/recruitment/WebRtcInterviewRoom';

function formatCountdown(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function CandidatePortalPage({ onNavigate }) {
  const [loading, setLoading] = useState(true);
  const [portal, setPortal] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Exam runner state
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [examQuestions, setExamQuestions] = useState([]);
  const [activeExam, setActiveExam] = useState(null);
  const [answersMap, setAnswersMap] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [examBusy, setExamBusy] = useState(false);

  // Live interview room
  const [activeScheduleId, setActiveScheduleId] = useState('');

  // Messaging & onboarding
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  const loadPortal = useCallback(async () => {
    try {
      const res = await apiRequest('/api/recruitment/portal');
      setPortal(res);
    } catch (err) {
      setError(err.message || 'Please verify your email or sign in first.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  // Countdown ticker for active exam attempt
  useEffect(() => {
    if (!activeAttempt?.expires_at) return undefined;
    const tick = () => {
      const ms = new Date(activeAttempt.expires_at).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.floor(ms / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeAttempt]);

  const handleStartExam = async (examId) => {
    setError('');
    setNotice('');
    setExamBusy(true);
    try {
      const res = await apiRequest(`/api/recruitment/exams/${encodeURIComponent(examId)}/start`, { method: 'POST', body: '{}' });
      setActiveAttempt(res.attempt);
      setActiveExam(res.exam);
      setExamQuestions(res.questions || []);
      const restored = {};
      (res.savedAnswers || []).forEach((a) => {
        restored[a.question_id] = a.answer_text || '';
      });
      setAnswersMap(restored);
      setNotice(`Mock examination "${res.exam.title}" active.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setExamBusy(false);
    }
  };

  const handleSaveOrSubmitExam = async (submit) => {
    if (!activeAttempt) return;
    setExamBusy(true);
    setError('');
    try {
      const answers = examQuestions.map((q) => ({ questionId: q.id, answerText: answersMap[q.id] || '' }));
      const endpoint = submit
        ? `/api/recruitment/attempts/${encodeURIComponent(activeAttempt.id)}/submit`
        : `/api/recruitment/attempts/${encodeURIComponent(activeAttempt.id)}/save`;
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({ answers })
      });
      if (submit) {
        setNotice(res.message || 'Examination submitted successfully!');
        setActiveAttempt(null);
        setExamQuestions([]);
        setActiveExam(null);
        await loadPortal();
      } else {
        setNotice('Exam progress auto-saved on server.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setExamBusy(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !portal?.application?.id) return;
    setChatBusy(true);
    setError('');
    try {
      await apiRequest(`/api/recruitment/messages/${encodeURIComponent(portal.application.id)}`, {
        method: 'POST',
        body: JSON.stringify({ messageText: chatInput })
      });
      setChatInput('');
      await loadPortal();
    } catch (err) {
      setError(err.message);
    } finally {
      setChatBusy(false);
    }
  };

  const handleToggleChecklist = async (key) => {
    const app = portal?.application;
    if (!app?.onboarding?.checklist) return;
    const updated = app.onboarding.checklist.map((item) =>
      item.key === key ? { ...item, completed: !item.completed } : item
    );
    try {
      await apiRequest(`/api/recruitment/onboarding/${encodeURIComponent(app.id)}`, {
        method: 'POST',
        body: JSON.stringify({ checklist: updated })
      });
      await loadPortal();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadOnboardingDoc = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !portal?.application?.id) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiRequest(`/api/recruitment/onboarding/${encodeURIComponent(portal.application.id)}`, {
          method: 'POST',
          body: JSON.stringify({ document: { name: file.name, dataUrl: String(reader.result || '') } })
        });
        setNotice(`Uploaded onboarding document "${file.name}".`);
        await loadPortal();
      } catch (err) {
        setError(err.message);
      }
    };
    reader.readAsDataURL(file);
  };

  if (loading) {
    return <div className="min-h-screen bg-slate-50 pt-28 text-center text-sm text-slate-600">Loading KARVAN Candidate Recruitment Portal...</div>;
  }

  if (!portal?.hasApplication) {
    return (
      <div className="min-h-screen bg-slate-50 pt-28 px-4 text-slate-900">
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <h1 className="text-2xl font-extrabold text-slate-900">No Active KARVAN Employee Application Found</h1>
          <p className="text-sm text-slate-600 mt-2">
            Start or complete your verified KARVAN recruitment application first to track approval, mock examinations, and live interviews.
          </p>
          {error && <div className="mt-4 text-xs text-rose-600 font-semibold">{error}</div>}
          <button
            type="button"
            onClick={() => onNavigate?.('/employee-apply')}
            className="mt-6 px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold"
          >
            Start Employee Registration
          </button>
        </div>
      </div>
    );
  }

  const app = portal.application;
  const unlocked = portal.stagesUnlocked || {};
  const stages = [
    { key: 'registration', label: '1. Registration', ok: true },
    { key: 'approval', label: '2. Admin Review', ok: unlocked.approval },
    { key: 'mockTest', label: '3. Mock Exam', ok: unlocked.mockTest },
    { key: 'liveInterview', label: '4. Live Video Interview', ok: unlocked.liveInterview },
    { key: 'selection', label: '5. Final Selection', ok: unlocked.selection },
    { key: 'hiring', label: '6. Official Hire', ok: unlocked.hiring },
    { key: 'onboarding', label: '7. Onboarding', ok: unlocked.onboarding }
  ];

  const isPendingOrRejected = app.status === 'PENDING_REVIEW' || app.status === 'REJECTED' || app.status === 'DRAFT' || app.status === 'UNDER_REVIEW';

  return (
    <div className="min-h-screen bg-slate-50 pt-24 pb-16 px-4 sm:px-6 lg:px-8 text-slate-900">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Candidate Status Header */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {app.profilePhotoDocId && (
              <img
                src={`/api/recruitment/documents/${encodeURIComponent(app.profilePhotoDocId)}`}
                alt={app.fullName}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-400"
              />
            )}
            <div>
              <div className="text-xs uppercase tracking-widest text-blue-300 font-bold">
                KARVAN Candidate Recruitment Portal • {app.id}
              </div>
              <h1 className="text-2xl font-extrabold">{app.fullName}</h1>
              <div className="text-xs text-slate-300 mt-0.5">
                {app.preferredJobRole} ({app.preferredDepartment}) • Current Stage:{' '}
                <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-bold">{app.status}</span>
                {app.employeeProfile?.id && (
                  <span className="ml-2 px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">
                    Employee ID: {app.employeeProfile.id}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(app.isDraft || app.status === 'ADDITIONAL_INFORMATION_REQUIRED') && (
              <button
                type="button"
                onClick={() => onNavigate?.('/employee-apply')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold"
              >
                Update / Edit Application
              </button>
            )}
          </div>
        </div>

        {/* Pending / Rejection Approval Gate Banner */}
        {isPendingOrRejected && (
          <div className={`p-4 rounded-2xl border text-xs font-medium flex items-start gap-3 ${
            app.status === 'REJECTED' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              {app.status === 'REJECTED'
                ? `Application Status: REJECTED. Reason: ${app.rejectionReason || 'Not shortlisted for this cycle.'} Mock tests, live interviews, and messaging remain locked.`
                : `Your application is ${app.status}. The Mock Exam, Founder Intro Video, and Live Interview sections remain locked until the KARVAN Administrator approves your application.`}
            </div>
          </div>
        )}

        {/* 7-Stage Progressive Stepper */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {stages.map((st) => (
              <div
                key={st.key}
                className={`p-2.5 rounded-xl border text-center text-xs font-bold flex flex-col items-center gap-1 ${
                  st.ok ? 'bg-blue-50 border-blue-200 text-blue-900' : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {st.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Lock className="w-4 h-4 text-slate-400" />}
                <span>{st.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Profile & Status Timeline', icon: FileText },
            { id: 'exams', label: `Mock Exams (${portal.availableExams?.length || 0})`, icon: BookOpen, locked: !unlocked.mockTest },
            { id: 'interview', label: `Intro Video & Live Interview (${portal.interviews?.length || 0})`, icon: Video, locked: !unlocked.liveInterview && !unlocked.approval },
            { id: 'onboarding', label: 'Hired & Onboarding', icon: UserCheck, locked: !unlocked.onboarding },
            { id: 'messages', label: `Messages & Alerts (${portal.notifications?.filter((n) => !n.is_read).length || 0})`, icon: MessageSquare }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.locked ? <Lock className="w-3.5 h-3.5 text-slate-400" /> : <Icon className="w-3.5 h-3.5" />}
                {tab.label}
              </button>
            );
          })}
        </div>

        {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}
        {notice && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{notice}</div>}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm">
              <h2 className="text-base font-extrabold text-slate-900">Verified Candidate Dossier</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-500">Email:</span> <strong className="text-slate-900">{app.applicantEmail}</strong></div>
                <div><span className="text-slate-500">Mobile:</span> <strong className="text-slate-900">{app.mobileNumber || 'N/A'}</strong></div>
                <div><span className="text-slate-500">Qualification:</span> <strong className="text-slate-900">{app.education?.highest_qualification || 'N/A'}</strong></div>
                <div><span className="text-slate-500">College:</span> <strong className="text-slate-900">{app.education?.college_university || 'N/A'}</strong></div>
                <div><span className="text-slate-500">Work Mode:</span> <strong className="text-slate-900">{app.workMode} ({app.employmentType})</strong></div>
                <div><span className="text-slate-500">Expected CTC:</span> <strong className="text-slate-900">₹{Number(app.expectedSalaryInr || 0).toLocaleString('en-IN')}</strong></div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Private Uploaded Documents</h3>
                {app.documents?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {app.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={`/api/recruitment/documents/${encodeURIComponent(doc.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-blue-800 flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" /> {doc.doc_type}: {doc.file_name}
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500">No private documents attached yet.</div>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-slate-900 mb-4">Audit Status History</h2>
              <div className="space-y-3">
                {(app.history || []).map((h) => (
                  <div key={h.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div className="font-bold text-slate-900">{h.to_status}</div>
                    <div className="text-slate-600 mt-0.5">{h.note}</div>
                    <div className="text-[11px] text-slate-400 mt-1">{new Date(h.created_at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MOCK EXAMS */}
        {activeTab === 'exams' && (
          <div className="space-y-6">
            {!unlocked.mockTest ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
                <Lock className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <div className="text-sm font-bold text-slate-900">Mock Examinations Locked</div>
                <p className="text-xs text-slate-600 mt-1">
                  Examinations unlock automatically once an Administrator transitions your application to SHORTLISTED or APPROVED_FOR_TEST.
                </p>
              </div>
            ) : activeAttempt && activeExam ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">{activeExam.title}</h2>
                    <p className="text-xs text-slate-600">{activeExam.instructions}</p>
                  </div>
                  <div className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-extrabold flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Remaining: {formatCountdown(secondsLeft || 0)}
                  </div>
                </div>

                <div className="space-y-4">
                  {examQuestions.map((q, idx) => (
                    <div key={q.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                        <span>Question {idx + 1} • {q.category} • {q.difficulty}</span>
                        <span>{q.marks} Marks</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900">{q.questionText}</div>
                      {q.options?.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {q.options.map((opt, oi) => (
                            <label
                              key={oi}
                              className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer flex items-center gap-2 ${
                                answersMap[q.id] === opt ? 'bg-blue-50 border-blue-600 text-blue-900' : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                checked={answersMap[q.id] === opt}
                                onChange={() => setAnswersMap((prev) => ({ ...prev, [q.id]: opt }))}
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <textarea
                          rows={4}
                          value={answersMap[q.id] || ''}
                          onChange={(e) => setAnswersMap((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Write your detailed technical / programming answer..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={examBusy}
                    onClick={() => handleSaveOrSubmitExam(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                  >
                    Save Progress
                  </button>
                  <button
                    type="button"
                    disabled={examBusy}
                    onClick={() => handleSaveOrSubmitExam(true)}
                    className="px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold"
                  >
                    Final Submit Examination
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
                  <h2 className="text-base font-extrabold text-slate-900">Published Screening Examinations</h2>
                  {portal.availableExams?.length ? portal.availableExams.map((ex) => {
                    const attempt = (portal.attempts || []).find((a) => a.exam_id === ex.id);
                    return (
                      <div key={ex.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-bold text-slate-900">{ex.title}</div>
                          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[11px] font-bold">
                            {ex.duration_minutes} mins • Pass {ex.passing_marks}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{ex.description}</p>
                        {attempt && attempt.status !== 'IN_PROGRESS' ? (
                          <div className="text-xs font-bold text-emerald-700">
                            Submitted ({attempt.status}) — Score: {attempt.total_score}/{attempt.max_score}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={examBusy}
                            onClick={() => handleStartExam(ex.id)}
                            className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold"
                          >
                            {attempt ? 'Resume Exam Attempt' : 'Start Timed Exam'}
                          </button>
                        )}
                      </div>
                    );
                  }) : <div className="text-xs text-slate-500">No exams published yet for this hiring cohort.</div>}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Award className="w-4 h-4 text-blue-700" /> Verified Examination Results
                  </h2>
                  {portal.results?.length ? portal.results.map((r) => (
                    <div key={r.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>Score: {r.score} / {r.max_score} ({r.percentage}%)</span>
                        <span className={r.passed ? 'text-emerald-700' : 'text-rose-700'}>{r.passed ? 'PASSED' : 'UNDER THRESHOLD'}</span>
                      </div>
                      {r.remarks && <div className="text-slate-600">Remarks: {r.remarks}</div>}
                    </div>
                  )) : <div className="text-xs text-slate-500">Results will appear automatically upon submission/evaluation.</div>}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ADMIN INTRO VIDEO & LIVE INTERVIEW */}
        {activeTab === 'interview' && (
          <div className="space-y-6">
            {!unlocked.approval ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
                <Lock className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <div className="text-sm font-bold text-slate-900">Admin Introduction & Live Interview Locked</div>
              </div>
            ) : (
              <>
                {/* Founder Intro Video Briefing */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-1 flex items-center gap-1.5">
                      <PlayCircle className="w-4 h-4" /> KARVAN Founder / Admin Briefing
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900">Watch Before Joining Your Live Interview</h2>
                    <p className="text-xs text-slate-600 mt-2">{portal.introMeta?.intro_message}</p>
                    <div className="mt-4 space-y-2 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                      <div><strong>Company Mission:</strong> {portal.introMeta?.company_info}</div>
                      <div><strong>Expectations:</strong> {portal.introMeta?.company_expectations}</div>
                      <div><strong>Interview Structure:</strong> {portal.introMeta?.interview_procedure}</div>
                    </div>
                  </div>
                  <div className="rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-800">
                    {portal.introMeta?.hasVideo ? (
                      <video controls playsInline className="w-full h-full" src="/api/recruitment/intro-video/stream" />
                    ) : (
                      <div className="text-xs text-slate-400 px-6 text-center">
                        Founder introductory video will appear here once uploaded by KARVAN Administration.
                      </div>
                    )}
                  </div>
                </div>

                {/* Live WebRTC Room or Schedule List */}
                {activeScheduleId ? (
                  <WebRtcInterviewRoom
                    scheduleId={activeScheduleId}
                    onClose={() => setActiveScheduleId('')}
                    onInterviewEnded={loadPortal}
                  />
                ) : (
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                    <h2 className="text-base font-extrabold text-slate-900">Scheduled Live WebRTC Video Interviews</h2>
                    {portal.interviews?.length ? portal.interviews.map((iv) => (
                      <div key={iv.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                        <div className="text-xs space-y-1">
                          <div className="text-sm font-bold text-slate-900">
                            {iv.scheduled_date} at {iv.scheduled_time} ({iv.timezone}) — Room {iv.room_code}
                          </div>
                          <div className="text-slate-600">{iv.invitation_message}</div>
                          <div className="font-semibold text-blue-700">Status: {iv.status}</div>
                        </div>
                        {iv.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => setActiveScheduleId(iv.id)}
                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2"
                          >
                            <Video className="w-4 h-4" /> Join Live WebRTC Interview
                          </button>
                        )}
                      </div>
                    )) : (
                      <div className="text-xs text-slate-500">No live interview scheduled yet. Watch for an invitation notification & email!</div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 4: ONBOARDING */}
        {activeTab === 'onboarding' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            {!unlocked.onboarding || !app.onboarding ? (
              <div className="text-center py-8">
                <Lock className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <div className="text-sm font-bold text-slate-900">Employee Onboarding Unlocks Upon Official Hiring</div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Official KARVAN Onboarding — {app.onboarding.employee_id}
                    </h2>
                    <div className="text-xs text-slate-600">
                      Joining Date: <strong>{app.onboarding.joining_date}</strong> • Department: <strong>{app.onboarding.department}</strong> • Manager: <strong>{app.onboarding.reporting_manager}</strong>
                    </div>
                  </div>
                  <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                    Completion: {app.onboarding.completion_percent}% ({app.onboarding.status})
                  </div>
                </div>

                <div className="space-y-2.5">
                  {app.onboarding.checklist.map((item) => (
                    <label
                      key={item.key}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between cursor-pointer text-xs font-semibold text-slate-800"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={Boolean(item.completed)}
                          onChange={() => handleToggleChecklist(item.key)}
                          className="rounded border-slate-300"
                        />
                        <span>{item.label}</span>
                      </div>
                      <span className={item.completed ? 'text-emerald-700' : 'text-amber-600'}>
                        {item.completed ? 'Completed' : 'Pending'}
                      </span>
                    </label>
                  ))}
                </div>

                <div className="pt-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer">
                    <Upload className="w-4 h-4" /> Upload Government ID / Onboarding Document
                    <input type="file" accept=".pdf,image/png,image/jpeg" className="hidden" onChange={handleUploadOnboardingDoc} />
                  </label>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 5: MESSAGES & NOTIFICATIONS */}
        {activeTab === 'messages' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-700" /> Candidate Notifications
              </h2>
              {portal.notifications?.length ? portal.notifications.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-bold text-slate-900">{n.title}</div>
                  <div className="text-slate-600 mt-0.5">{n.message}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{new Date(n.created_at).toLocaleString()}</div>
                </div>
              )) : <div className="text-xs text-slate-500">No notifications yet.</div>}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2 mb-3">
                  <ShieldCheck className="w-4 h-4 text-blue-700" /> Direct Admin Communication Thread
                </h2>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {portal.messages?.length ? portal.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-xs ${
                        m.sender_role === 'ADMIN' ? 'bg-blue-50 border border-blue-200 text-blue-950' : 'bg-slate-100 border border-slate-200 text-slate-900 ml-6'
                      }`}
                    >
                      <div className="font-bold text-[11px] uppercase tracking-wider mb-0.5">
                        {m.sender_role} ({m.sender_name})
                      </div>
                      <div>{m.message_text}</div>
                    </div>
                  )) : <div className="text-xs text-slate-500">No direct messages yet.</div>}
                </div>
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-2 pt-3 border-t border-slate-200">
                <input
                  disabled={isPendingOrRejected || chatBusy}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={isPendingOrRejected ? 'Messaging unlocks after Admin approval' : 'Message KARVAN HR / Admin...'}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  disabled={isPendingOrRejected || chatBusy || !chatInput.trim()}
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Send
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
