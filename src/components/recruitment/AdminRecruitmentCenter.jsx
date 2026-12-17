import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  DatabaseZap,
  ExternalLink,
  FileText,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Upload,
  UserCheck,
  Video
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import WebRtcInterviewRoom from './WebRtcInterviewRoom';

const ALL_STATUSES = [
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'ADDITIONAL_INFORMATION_REQUIRED',
  'APPROVED_FOR_TEST',
  'TEST_COMPLETED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'SELECTED',
  'REJECTED',
  'HIRED',
  'ONBOARDED'
];

export default function AdminRecruitmentCenter() {
  const [subTab, setSubTab] = useState('applications');
  const [apps, setApps] = useState([]);
  const [selectedApp, setSelectedApp] = useState(null);
  const [filters, setFilters] = useState({ q: '', department: 'ALL', status: 'ALL', skill: '' });

  // Exams
  const [examsData, setExamsData] = useState({ exams: [], attempts: [] });
  const [newExam, setNewExam] = useState({ title: '', description: '', department: 'Engineering', durationMinutes: 30, passingMarks: 50, negativeMarking: 0, isPublished: true });
  const [newQuestion, setNewQuestion] = useState({ examId: '', category: 'MCQ', difficulty: 'MEDIUM', questionText: '', optionsText: 'Option A\nOption B\nOption C\nOption D', correctAnswer: 'Option A', marks: 10 });
  const [gradingDraft, setGradingDraft] = useState({});

  // Intro Video & Interviews
  const [introMeta, setIntroMeta] = useState(null);
  const [introForm, setIntroForm] = useState({ introMessage: '', companyInfo: '', companyExpectations: '', interviewProcedure: '', videoPayload: null });
  const [interviews, setInterviews] = useState([]);
  const [scheduleForm, setScheduleForm] = useState({ applicationId: '', scheduledDate: '2026-12-05', scheduledTime: '11:00', timezone: 'IST', invitationMessage: '' });
  const [activeRoomScheduleId, setActiveRoomScheduleId] = useState('');

  // 9-Category Evaluation
  const [evalForm, setEvalForm] = useState({
    scheduleId: '',
    communicationScore: 8,
    technicalScore: 8,
    problemSolvingScore: 8,
    practicalExperienceScore: 8,
    projectKnowledgeScore: 8,
    professionalBehaviorScore: 9,
    learningAbilityScore: 9,
    teamworkScore: 9,
    strengths: '',
    weaknesses: '',
    interviewNotes: '',
    recommendation: 'SELECT'
  });

  // Status update, Hiring & Messaging
  const [adminNote, setAdminNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [hireForm, setHireForm] = useState({ department: '', jobTitle: '', reportingManager: 'Karthik C.', joiningDate: '2026-12-10' });
  const [chatText, setChatText] = useState('');
  const [chatMessages, setChatMessages] = useState([]);

  const [auditReport, setAuditReport] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadApplications = useCallback(async () => {
    const qs = new URLSearchParams();
    if (filters.q) qs.set('q', filters.q);
    if (filters.department !== 'ALL') qs.set('department', filters.department);
    if (filters.status !== 'ALL') qs.set('status', filters.status);
    if (filters.skill) qs.set('skill', filters.skill);
    const res = await apiRequest(`/api/admin/recruitment/applications?${qs.toString()}`);
    const list = res.applications || [];
    setApps(list);
    if (selectedApp) {
      const updated = list.find((a) => a.id === selectedApp.id);
      if (updated) setSelectedApp(updated);
    } else if (list[0]) {
      setSelectedApp(list[0]);
    }
  }, [filters, selectedApp]);

  const loadAllSections = useCallback(async () => {
    try {
      const [exRes, ivRes, introRes] = await Promise.all([
        apiRequest('/api/admin/recruitment/exams'),
        apiRequest('/api/admin/recruitment/interviews'),
        apiRequest('/api/recruitment/intro-video/meta')
      ]);
      setExamsData({ exams: exRes.exams || [], attempts: exRes.attempts || [] });
      if (!newQuestion.examId && exRes.exams?.[0]?.id) {
        setNewQuestion((p) => ({ ...p, examId: exRes.exams[0].id }));
      }
      setInterviews(ivRes.interviews || []);
      if (!evalForm.scheduleId && ivRes.interviews?.[0]?.id) {
        setEvalForm((p) => ({ ...p, scheduleId: ivRes.interviews[0].id }));
      }
      setIntroMeta(introRes.intro);
      if (introRes.intro) {
        setIntroForm((p) => ({
          ...p,
          introMessage: introRes.intro.intro_message || '',
          companyInfo: introRes.intro.company_info || '',
          companyExpectations: introRes.intro.company_expectations || '',
          interviewProcedure: introRes.intro.interview_procedure || ''
        }));
      }
    } catch (err) {
      setError(err.message);
    }
  }, [evalForm.scheduleId, newQuestion.examId]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    loadAllSections();
  }, [loadAllSections]);

  useEffect(() => {
    if (!selectedApp?.id) return;
    apiRequest(`/api/recruitment/messages/${encodeURIComponent(selectedApp.id)}`)
      .then((res) => setChatMessages(res.messages || []))
      .catch(() => setChatMessages([]));
  }, [selectedApp?.id]);

  const handleRunAudit = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/recruitment/audit', { method: 'POST', body: '{}' });
      setAuditReport(res);
      setNotice(`DB Integrity Audit complete. Safety backup created at ${res.summary?.backupFile || 'data/backups'}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (appId, status) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/recruitment/applications/${encodeURIComponent(appId)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, adminNotes: adminNote, rejectionReason })
      });
      setNotice(`Updated ${appId} to ${status}. Applicant notified via email.`);
      if (res.application) setSelectedApp(res.application);
      await loadApplications();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSendAdminChat = async (e) => {
    e.preventDefault();
    if (!selectedApp?.id || !chatText.trim()) return;
    const res = await apiRequest(`/api/recruitment/messages/${encodeURIComponent(selectedApp.id)}`, {
      method: 'POST',
      body: JSON.stringify({ messageText: chatText })
    });
    setChatMessages(res.messages || []);
    setChatText('');
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/recruitment/exams', {
        method: 'POST',
        body: JSON.stringify({ actionType: 'CREATE_EXAM', ...newExam })
      });
      setNotice(`Examination created: ${res.exam.title} (${res.exam.id}).`);
      setNewQuestion((p) => ({ ...p, examId: res.exam.id }));
      setNewExam({ title: '', description: '', department: 'Engineering', durationMinutes: 30, passingMarks: 50, negativeMarking: 0, isPublished: true });
      await loadAllSections();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const options = newQuestion.optionsText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      await apiRequest('/api/admin/recruitment/exams', {
        method: 'POST',
        body: JSON.stringify({ actionType: 'ADD_QUESTION', ...newQuestion, options })
      });
      setNotice('Question added to examination.');
      setNewQuestion((p) => ({ ...p, questionText: '' }));
      await loadAllSections();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGradeAttempt = async (attempt) => {
    const grades = (attempt.answers || [])
      .filter((a) => !['MCQ', 'APTITUDE', 'LOGICAL_REASONING'].includes(a.category))
      .map((a) => ({
        questionId: a.question_id,
        marksAwarded: Number(gradingDraft[`${attempt.id}:${a.question_id}`] ?? a.marks_awarded ?? 0),
        comment: gradingDraft[`${attempt.id}:comment:${a.question_id}`] || 'Evaluated by KARVAN Admin'
      }));
    await apiRequest('/api/admin/recruitment/exams', {
      method: 'POST',
      body: JSON.stringify({ actionType: 'EVALUATE_ATTEMPT', attemptId: attempt.id, grades, remarks: 'Evaluated & finalized by Administrator.' })
    });
    setNotice(`Attempt ${attempt.id} finalized.`);
    await loadAllSections();
  };

  const handleIntroVideoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setError('Intro video exceeds 25 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setIntroForm((p) => ({ ...p, videoPayload: { name: file.name, dataUrl: String(reader.result || '') } }));
    reader.readAsDataURL(file);
  };

  const handleSaveIntroVideo = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/recruitment/intro-video', {
        method: 'POST',
        body: JSON.stringify({
          introMessage: introForm.introMessage,
          companyInfo: introForm.companyInfo,
          companyExpectations: introForm.companyExpectations,
          interviewProcedure: introForm.interviewProcedure,
          fileName: introForm.videoPayload?.name,
          videoDataUrl: introForm.videoPayload?.dataUrl
        })
      });
      setIntroMeta(res.intro);
      setIntroForm((p) => ({ ...p, videoPayload: null }));
      setNotice('Founder introduction video & expectations saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleScheduleInterview = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/recruitment/interviews/schedule', {
        method: 'POST',
        body: JSON.stringify(scheduleForm)
      });
      setNotice(`Live WebRTC Interview Room ${res.room.roomCode} created & invitation emailed.`);
      await Promise.all([loadApplications(), loadAllSections()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/recruitment/interviews/evaluate', {
        method: 'POST',
        body: JSON.stringify(evalForm)
      });
      setNotice(`9-Category Evaluation saved. Applicant status transitioned to ${res.nextStatus}.`);
      await Promise.all([loadApplications(), loadAllSections()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleHireApplicant = async (app) => {
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest(`/api/admin/recruitment/applications/${encodeURIComponent(app.id)}/hire`, {
        method: 'POST',
        body: JSON.stringify({
          department: hireForm.department || app.preferredDepartment,
          jobTitle: hireForm.jobTitle || app.preferredJobRole,
          reportingManager: hireForm.reportingManager,
          joiningDate: hireForm.joiningDate
        })
      });
      setNotice(`Officially HIRED ${app.fullName} — Employee ID ${res.employeeId} issued!`);
      await loadApplications();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600';

  return (
    <div className="space-y-6 text-slate-900">
      {/* Header + DB Integrity Audit */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            KARVAN Employee Recruitment, Mock Exams, WebRTC Interviews & Hiring OS
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Review applications against open vacancies, unlock mock exams, conduct live peer-to-peer WebRTC interviews, score 9 evaluation dimensions, and officially hire verified staff.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleRunAudit}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2"
        >
          <DatabaseZap className="w-4 h-4 text-emerald-400" /> Backup DB & Run Integrity Audit
        </button>
      </div>

      {auditReport?.summary && (
        <div className="p-4 rounded-2xl bg-slate-900 text-white text-xs flex flex-wrap gap-6 items-center">
          <span>Users Preserved: <strong>{auditReport.summary.totalUsers}</strong></span>
          <span>Active Employees: <strong>{auditReport.summary.totalEmployees}</strong></span>
          <span>Expired OTPs Purged: <strong>{auditReport.summary.expiredOtpsCleaned}</strong></span>
          <span>Duplicate Emails Flagged: <strong>{auditReport.summary.duplicateApplicationEmailsDetected}</strong></span>
          <span className="text-emerald-300">Backup Verified</span>
        </div>
      )}

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}
      {notice && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{notice}</div>}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'applications', label: `1. Applications Review (${apps.length})`, icon: FileText },
          { id: 'exams', label: `2. Mock Exams & Grading (${examsData.exams.length})`, icon: BookOpen },
          { id: 'interviews', label: `3. Intro Video & WebRTC Interviews (${interviews.length})`, icon: Video },
          { id: 'evaluation', label: '4. 9-Category Evaluation', icon: ClipboardCheck },
          { id: 'onboarding', label: '5. Hired Staff & Onboarding', icon: UserCheck }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                subTab === t.id ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: APPLICATIONS REVIEW */}
      {subTab === 'applications' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                value={filters.q}
                onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
                placeholder="Search name, email, APP ID..."
                className={`${inputCls} pl-8`}
              />
            </div>
            <input
              value={filters.skill}
              onChange={(e) => setFilters((p) => ({ ...p, skill: e.target.value }))}
              placeholder="Filter skill (e.g. React, Python)"
              className={inputCls}
            />
            <select value={filters.department} onChange={(e) => setFilters((p) => ({ ...p, department: e.target.value }))} className={inputCls}>
              <option value="ALL">All Departments</option>
              <option value="Engineering">Engineering</option>
              <option value="AI Research">AI Research</option>
              <option value="Cybersecurity">Cybersecurity</option>
              <option value="Design & UI/UX">Design & UI/UX</option>
            </select>
            <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className={inputCls}>
              <option value="ALL">All Statuses</option>
              {ALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 max-h-[680px] overflow-y-auto">
              {apps.length ? apps.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedApp(a)}
                  className={`w-full text-left p-3.5 rounded-xl border transition ${
                    selectedApp?.id === a.id ? 'bg-blue-50 border-blue-600' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-slate-900">{a.fullName}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">{a.status}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{a.preferredJobRole} • {a.preferredDepartment}</div>
                  {a.vacancyMatchTop && (
                    <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                      Vacancy Fit: {a.vacancyMatchTop.matchPercent}% ({a.vacancyMatchTop.title})
                    </div>
                  )}
                </button>
              )) : <div className="text-xs text-slate-500 p-4 text-center">No matching submitted applications found.</div>}
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              {!selectedApp ? (
                <div className="text-xs text-slate-500 text-center py-12">Select a candidate application on the left to inspect & review.</div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                    <div className="flex items-center gap-3">
                      {selectedApp.profilePhotoDocId && (
                        <img
                          src={`/api/recruitment/documents/${encodeURIComponent(selectedApp.profilePhotoDocId)}`}
                          alt={selectedApp.fullName}
                          className="w-14 h-14 rounded-xl object-cover border border-slate-300"
                        />
                      )}
                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900">{selectedApp.fullName}</h3>
                        <div className="text-xs text-slate-600">
                          {selectedApp.id} • {selectedApp.applicantEmail} • {selectedApp.mobileNumber}
                        </div>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-blue-700 text-white text-xs font-bold">{selectedApp.status}</span>
                  </div>

                  {/* Portfolio Links & Documents */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    {selectedApp.githubUrl && (
                      <a href={selectedApp.githubUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-slate-100 font-semibold text-slate-800 inline-flex items-center gap-1">
                        GitHub <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {selectedApp.linkedinUrl && (
                      <a href={selectedApp.linkedinUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-slate-100 font-semibold text-slate-800 inline-flex items-center gap-1">
                        LinkedIn <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {(selectedApp.documents || []).map((doc) => (
                      <a
                        key={doc.id}
                        href={`/api/recruitment/documents/${encodeURIComponent(doc.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 font-semibold text-blue-800 inline-flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" /> {doc.doc_type}: {doc.file_name}
                      </a>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div><strong>Education:</strong> {selectedApp.education?.highest_qualification} ({selectedApp.education?.college_university})</div>
                    <div><strong>Experience:</strong> {selectedApp.experience?.is_fresher ? 'Fresher' : `${selectedApp.experience?.previous_company} (${selectedApp.experience?.experience_duration})`}</div>
                    <div><strong>Core Languages & Stack:</strong> {selectedApp.skills?.programming_languages} | {selectedApp.skills?.frontend_skills} | {selectedApp.skills?.backend_skills}</div>
                    <div><strong>AI / Cloud / Security:</strong> {selectedApp.skills?.ai_ml_skills} | {selectedApp.skills?.cloud_skills}</div>
                    <div className="md:col-span-2"><strong>Why KARVAN:</strong> {selectedApp.whyJoinKarvan}</div>
                  </div>

                  {/* Admin Decision & Status Control */}
                  <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Private Admin Review Note..." className={inputCls} />
                      <input value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Rejection Reason (if rejecting)..." className={inputCls} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['UNDER_REVIEW', 'SHORTLISTED', 'APPROVED_FOR_TEST', 'ADDITIONAL_INFORMATION_REQUIRED', 'REJECTED'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusChange(selectedApp.id, st)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${
                            st === 'REJECTED' ? 'bg-rose-600 text-white' : 'bg-slate-900 hover:bg-blue-700 text-white'
                          }`}
                        >
                          {st.replace(/_/g, ' ')}
                        </button>
                      ))}
                      {selectedApp.status === 'SELECTED' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleHireApplicant(selectedApp)}
                          className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold"
                        >
                          Officially Hire & Generate EMP ID
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Direct Admin-to-Candidate Thread */}
                  <div className="border-t border-slate-200 pt-4 space-y-2">
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-700" /> Direct Candidate Messages
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1.5">
                      {chatMessages.map((m) => (
                        <div key={m.id} className="text-xs p-2 rounded-lg bg-slate-50 border border-slate-200">
                          <strong>{m.sender_role}:</strong> {m.message_text}
                        </div>
                      ))}
                    </div>
                    <form onSubmit={handleSendAdminChat} className="flex gap-2">
                      <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Send message to candidate..." className={inputCls} />
                      <button type="submit" className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold flex items-center gap-1">
                        <Send className="w-3.5 h-3.5" /> Send
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: MOCK EXAMS & MANUAL GRADING */}
      {subTab === 'exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateExam} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Create New Timed Screening Examination</h3>
            <input required value={newExam.title} onChange={(e) => setNewExam((p) => ({ ...p, title: e.target.value }))} placeholder="Exam Title (e.g. Full-Stack Engineering Test)" className={inputCls} />
            <input value={newExam.description} onChange={(e) => setNewExam((p) => ({ ...p, description: e.target.value }))} placeholder="Description / Syllabus" className={inputCls} />
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={newExam.durationMinutes} onChange={(e) => setNewExam((p) => ({ ...p, durationMinutes: Number(e.target.value) }))} placeholder="Mins" className={inputCls} />
              <input type="number" value={newExam.passingMarks} onChange={(e) => setNewExam((p) => ({ ...p, passingMarks: Number(e.target.value) }))} placeholder="Pass Marks" className={inputCls} />
              <input type="number" step="0.25" value={newExam.negativeMarking} onChange={(e) => setNewExam((p) => ({ ...p, negativeMarking: Number(e.target.value) }))} placeholder="Neg Mark" className={inputCls} />
            </div>
            <button disabled={busy} type="submit" className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Create Published Exam
            </button>
          </form>

          <form onSubmit={handleAddQuestion} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Add Question to Examination</h3>
            <div className="grid grid-cols-2 gap-2">
              <select required value={newQuestion.examId} onChange={(e) => setNewQuestion((p) => ({ ...p, examId: e.target.value }))} className={inputCls}>
                <option value="">Select Exam</option>
                {examsData.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
              </select>
              <select value={newQuestion.category} onChange={(e) => setNewQuestion((p) => ({ ...p, category: e.target.value }))} className={inputCls}>
                <option value="MCQ">MCQ (Auto-Graded)</option>
                <option value="APTITUDE">Aptitude (Auto-Graded)</option>
                <option value="LOGICAL_REASONING">Logical Reasoning (Auto-Graded)</option>
                <option value="PROGRAMMING">Programming (Manual Review)</option>
                <option value="TECHNICAL">Technical Written (Manual Review)</option>
              </select>
            </div>
            <textarea required rows={2} value={newQuestion.questionText} onChange={(e) => setNewQuestion((p) => ({ ...p, questionText: e.target.value }))} placeholder="Question text..." className={inputCls} />
            {['MCQ', 'APTITUDE', 'LOGICAL_REASONING'].includes(newQuestion.category) && (
              <div className="grid grid-cols-2 gap-2">
                <textarea rows={2} value={newQuestion.optionsText} onChange={(e) => setNewQuestion((p) => ({ ...p, optionsText: e.target.value }))} placeholder="One option per line" className={inputCls} />
                <input value={newQuestion.correctAnswer} onChange={(e) => setNewQuestion((p) => ({ ...p, correctAnswer: e.target.value }))} placeholder="Exact correct option text" className={inputCls} />
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <input type="number" value={newQuestion.marks} onChange={(e) => setNewQuestion((p) => ({ ...p, marks: Number(e.target.value) }))} className="w-24 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <button disabled={busy} type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Add Question</button>
            </div>
          </form>

          {/* Attempts Review */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">Candidate Exam Attempts & Subjective Evaluation</h3>
            {examsData.attempts.length ? examsData.attempts.map((att) => (
              <div key={att.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-wrap justify-between font-bold text-slate-900">
                  <span>{att.full_name} — {att.exam_title}</span>
                  <span>Status: {att.status} • Total: {att.total_score}/{att.max_score}</span>
                </div>
                {(att.answers || []).map((ans) => (
                  <div key={ans.id} className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1">
                    <div className="font-semibold text-slate-800">{ans.category}: {ans.question_text}</div>
                    <div className="text-slate-600 font-mono">Candidate Answer: {ans.answer_text || '(No answer)'}</div>
                    {!['MCQ', 'APTITUDE', 'LOGICAL_REASONING'].includes(ans.category) && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          max={ans.max_marks}
                          min={0}
                          value={gradingDraft[`${att.id}:${ans.question_id}`] ?? ans.marks_awarded}
                          onChange={(e) => setGradingDraft((p) => ({ ...p, [`${att.id}:${ans.question_id}`]: e.target.value }))}
                          className="w-24 px-2 py-1 rounded border border-slate-300"
                        />
                        <span>/ {ans.max_marks} Marks</span>
                      </div>
                    )}
                  </div>
                ))}
                <button type="button" onClick={() => handleGradeAttempt(att)} className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">
                  Finalize Evaluation & Result
                </button>
              </div>
            )) : <div className="text-xs text-slate-500">No candidate exam attempts recorded yet.</div>}
          </div>
        </div>
      )}

      {/* SUBTAB 3: INTRO VIDEO & LIVE INTERVIEWS */}
      {subTab === 'interviews' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveIntroVideo} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">Founder Self-Introduction Video & Pre-Interview Brief</h3>
              <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 cursor-pointer text-xs font-bold text-blue-900">
                <Upload className="w-4 h-4" />
                <span>{introForm.videoPayload ? `Ready: ${introForm.videoPayload.name}` : introMeta?.hasVideo ? `Current Video: ${introMeta.file_name} (click to replace)` : 'Upload MP4 / WebM Intro Video'}</span>
                <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={handleIntroVideoFile} />
              </label>
              <textarea rows={2} value={introForm.introMessage} onChange={(e) => setIntroForm((p) => ({ ...p, introMessage: e.target.value }))} placeholder="Founder Welcome Message" className={inputCls} />
              <textarea rows={2} value={introForm.companyInfo} onChange={(e) => setIntroForm((p) => ({ ...p, companyInfo: e.target.value }))} placeholder="KARVAN Company Overview" className={inputCls} />
              <textarea rows={2} value={introForm.companyExpectations} onChange={(e) => setIntroForm((p) => ({ ...p, companyExpectations: e.target.value }))} placeholder="Company Expectations" className={inputCls} />
              <button disabled={busy} type="submit" className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold">Save Founder Intro Video & Brief</button>
            </form>

            <form onSubmit={handleScheduleInterview} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-700" /> Schedule Live WebRTC Interview Room
              </h3>
              <select required value={scheduleForm.applicationId} onChange={(e) => setScheduleForm((p) => ({ ...p, applicationId: e.target.value }))} className={inputCls}>
                <option value="">Select Approved Candidate</option>
                {apps.filter((a) => !['PENDING_REVIEW', 'REJECTED', 'DRAFT'].includes(a.status)).map((a) => (
                  <option key={a.id} value={a.id}>{a.fullName} ({a.id} - {a.status})</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required type="date" value={scheduleForm.scheduledDate} onChange={(e) => setScheduleForm((p) => ({ ...p, scheduledDate: e.target.value }))} className={inputCls} />
                <input required type="time" value={scheduleForm.scheduledTime} onChange={(e) => setScheduleForm((p) => ({ ...p, scheduledTime: e.target.value }))} className={inputCls} />
              </div>
              <textarea rows={2} value={scheduleForm.invitationMessage} onChange={(e) => setScheduleForm((p) => ({ ...p, invitationMessage: e.target.value }))} placeholder="Candidate preparation note..." className={inputCls} />
              <button disabled={busy} type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Create WebRTC Room & Email Candidate</button>
            </form>
          </div>

          {activeRoomScheduleId && (
            <WebRtcInterviewRoom
              scheduleId={activeRoomScheduleId}
              onClose={() => setActiveRoomScheduleId('')}
              onInterviewEnded={loadAllSections}
            />
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Scheduled & Active Live Interview Rooms</h3>
            {interviews.map((iv) => (
              <div key={iv.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{iv.full_name} — {iv.preferred_job_role}</div>
                  <div className="text-slate-600">{iv.scheduled_date} {iv.scheduled_time} ({iv.timezone}) • Room Code: <strong>{iv.room_code}</strong> • State: {iv.status}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoomScheduleId(iv.id)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-700 text-white font-bold flex items-center gap-1.5"
                >
                  <Video className="w-3.5 h-3.5" /> Enter WebRTC Room as Admin
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 4: 9-CATEGORY INTERVIEW EVALUATION */}
      {subTab === 'evaluation' && (
        <form onSubmit={handleSaveEvaluation} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-700" /> 9-Category Structured Final Interview Evaluation
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select required value={evalForm.scheduleId} onChange={(e) => setEvalForm((p) => ({ ...p, scheduleId: e.target.value }))} className={inputCls}>
              <option value="">Select Interview Session</option>
              {interviews.map((iv) => <option key={iv.id} value={iv.id}>{iv.full_name} ({iv.scheduled_date} - {iv.room_code})</option>)}
            </select>
            <select value={evalForm.recommendation} onChange={(e) => setEvalForm((p) => ({ ...p, recommendation: e.target.value }))} className={inputCls}>
              <option value="SELECT">SELECT (Advance to Official Hiring)</option>
              <option value="HOLD">HOLD (Keep Under Consideration)</option>
              <option value="REJECT">REJECT (Do Not Proceed)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ['communicationScore', '1. Communication'],
              ['technicalScore', '2. Technical Skill'],
              ['problemSolvingScore', '3. Problem Solving'],
              ['practicalExperienceScore', '4. Practical Exp'],
              ['projectKnowledgeScore', '5. Project Knowledge'],
              ['professionalBehaviorScore', '6. Professionalism'],
              ['learningAbilityScore', '7. Learning Ability'],
              ['teamworkScore', '8. Teamwork']
            ].map(([field, label]) => (
              <div key={field}>
                <label className="block font-bold text-slate-700 mb-1">{label} (/10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={evalForm[field]}
                  onChange={(e) => setEvalForm((p) => ({ ...p, [field]: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <textarea rows={2} value={evalForm.strengths} onChange={(e) => setEvalForm((p) => ({ ...p, strengths: e.target.value }))} placeholder="Key Strengths" className={inputCls} />
            <textarea rows={2} value={evalForm.weaknesses} onChange={(e) => setEvalForm((p) => ({ ...p, weaknesses: e.target.value }))} placeholder="Areas to Improve" className={inputCls} />
            <textarea rows={2} value={evalForm.interviewNotes} onChange={(e) => setEvalForm((p) => ({ ...p, interviewNotes: e.target.value }))} placeholder="Overall Behavioral Notes (9th dimension)" className={inputCls} />
          </div>
          <button disabled={busy} type="submit" className="px-6 py-2.5 rounded-xl bg-blue-700 text-white text-xs font-bold">
            Submit Official 9-Category Evaluation
          </button>
        </form>
      )}

      {/* SUBTAB 5: HIRED EMPLOYEES & ONBOARDING */}
      {subTab === 'onboarding' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Official Hiring Queue & Onboarding Tracker
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input value={hireForm.department} onChange={(e) => setHireForm((p) => ({ ...p, department: e.target.value }))} placeholder="Override Dept (optional)" className={inputCls} />
            <input value={hireForm.jobTitle} onChange={(e) => setHireForm((p) => ({ ...p, jobTitle: e.target.value }))} placeholder="Override Role (optional)" className={inputCls} />
            <input value={hireForm.reportingManager} onChange={(e) => setHireForm((p) => ({ ...p, reportingManager: e.target.value }))} placeholder="Reporting Manager" className={inputCls} />
            <input type="date" value={hireForm.joiningDate} onChange={(e) => setHireForm((p) => ({ ...p, joiningDate: e.target.value }))} className={inputCls} />
          </div>
          {apps.filter((a) => ['SELECTED', 'HIRED', 'ONBOARDED'].includes(a.status)).map((a) => (
            <div key={a.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-bold text-slate-900">{a.fullName} ({a.preferredJobRole})</div>
                <div className="text-slate-600">
                  Status: <strong>{a.status}</strong> {a.employeeProfile?.id ? `• Official ID: ${a.employeeProfile.id}` : ''}
                  {a.onboarding ? ` • Onboarding: ${a.onboarding.completion_percent}%` : ''}
                </div>
              </div>
              {a.status === 'SELECTED' ? (
                <button type="button" onClick={() => handleHireApplicant(a)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold">
                  Officially Hire & Send Onboarding Email
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold"><CheckCircle2 className="w-4 h-4" /> Official KARVAN Employee</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
