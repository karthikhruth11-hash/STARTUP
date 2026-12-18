import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  ExternalLink,
  GraduationCap,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Video
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import LiveTrainingClassroom from './LiveTrainingClassroom';

export default function AdminTrainingAcademy() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [activeClassId, setActiveClassId] = useState('');

  // Fee policy controls (Free for first 10 employees!)
  const [feeForm, setFeeForm] = useState({ freeSlotsLimit: 10, postLimitFeeInr: 0, feeCollectionEnabled: false, batchLabel: '' });

  // Employee Verification -> Interview -> AI Basics/Language Assessment
  const [evalTarget, setEvalTarget] = useState({
    employeeEmail: '',
    employeeName: '',
    profileVerified: true,
    interviewCompleted: true,
    skillsText: 'HTML, CSS, JavaScript, React, SQL',
    interviewNotes: '',
    basicsScore: '',
    notes: ''
  });
  const [latestAssessment, setLatestAssessment] = useState(null);

  // Schedule/Launch Live Zoom-style Class
  const [classForm, setClassForm] = useState({
    title: '',
    trackLevel: 'BASICS_TRAINING',
    topic: '',
    languageFocus: 'JavaScript, React & SQL Basics',
    durationMinutes: 60,
    whiteboardNotes: '',
    startImmediately: true
  });

  // Publish Study Source
  const [sourceForm, setSourceForm] = useState({
    title: '',
    trackLevel: 'BASICS_TRAINING',
    category: 'Study Guide',
    languageTag: 'JavaScript / Web',
    resourceUrl: '',
    contentMarkdown: ''
  });

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/training/overview');
      setData(res);
      if (res.policy) {
        setFeeForm({
          freeSlotsLimit: res.policy.freeSlotsLimit || 10,
          postLimitFeeInr: res.policy.postLimitFeeInr || 0,
          feeCollectionEnabled: Boolean(res.policy.feeCollectionEnabled),
          batchLabel: res.policy.batchLabel || ''
        });
      }
      if (!evalTarget.employeeEmail && res.candidates?.[0]) {
        setEvalTarget((p) => ({
          ...p,
          employeeEmail: res.candidates[0].email,
          employeeName: res.candidates[0].name,
          skillsText: (res.candidates[0].skills || []).join(', ') || p.skillsText
        }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [evalTarget.employeeEmail]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest('/api/admin/training/settings', {
        method: 'POST',
        body: JSON.stringify(feeForm)
      });
      setNotice('Training Scholarship & Batch Policy saved cleanly.');
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRunAiAssessment = async (e) => {
    e.preventDefault();
    if (!evalTarget.employeeEmail.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const skills = evalTarget.skillsText.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await apiRequest('/api/admin/training/assess', {
        method: 'POST',
        body: JSON.stringify({
          employeeEmail: evalTarget.employeeEmail.trim(),
          employeeName: evalTarget.employeeName.trim(),
          profileVerified: evalTarget.profileVerified,
          interviewCompleted: evalTarget.interviewCompleted,
          skills,
          interviewNotes: evalTarget.interviewNotes,
          ...(evalTarget.basicsScore !== '' ? { basicsScore: Number(evalTarget.basicsScore) } : {})
        })
      });
      setLatestAssessment(res.assessment);
      setNotice(`AI Assessment complete for ${res.assessment.employee_name}: Recommended ${res.assessment.ai_recommended_track}.`);
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (email, decision) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/admin/training/decide', {
        method: 'POST',
        body: JSON.stringify({
          employeeEmail: email,
          decision,
          verifyProfileNow: evalTarget.profileVerified,
          markInterviewCompletedNow: evalTarget.interviewCompleted,
          notes: evalTarget.notes
        })
      });
      const seatInfo = res.enrollment
        ? `Seat #${res.enrollment.seat_number} assigned (Fee: ₹${res.enrollment.fee_amount_inr})`
        : 'Decision saved';
      setNotice(`Decision applied: ${decision} — ${seatInfo}.`);
      setLatestAssessment(res.assessment);
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/training/classes', {
        method: 'POST',
        body: JSON.stringify(classForm)
      });
      setNotice(`Training class created: ${res.trainingClass.title} (${res.trainingClass.room_code}).`);
      setClassForm({ title: '', trackLevel: 'BASICS_TRAINING', topic: '', languageFocus: 'JavaScript, React & SQL Basics', durationMinutes: 60, whiteboardNotes: '', startImmediately: true });
      await loadOverview();
      if (res.trainingClass.status === 'LIVE') {
        setActiveClassId(res.trainingClass.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSource = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest('/api/admin/training/sources', {
        method: 'POST',
        body: JSON.stringify(sourceForm)
      });
      setNotice(`Study source published for ${sourceForm.trackLevel}.`);
      setSourceForm({ title: '', trackLevel: 'BASICS_TRAINING', category: 'Study Guide', languageTag: 'JavaScript / Web', resourceUrl: '', contentMarkdown: '' });
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-amber-200">Loading KARVAN Training Academy &amp; Classroom Host...</div>;
  }

  const policy = data?.policy || {};
  const assessments = data?.assessments || [];
  const enrollments = data?.enrollments || [];
  const classes = data?.classes || [];
  const sources = data?.sources || [];
  const candidates = data?.candidates || [];

  return (
    <div className="space-y-6 text-slate-900">
      {/* Header + Free 10 Founding Members Banner */}
      <div className="bg-white border border-amber-300/70 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest font-extrabold text-amber-700 flex items-center gap-1.5 mb-1">
            <GraduationCap className="w-4 h-4" /> KARVAN Live Training Academy (Zoom &amp; BYJU&apos;S Style)
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Verify Profile, Interview, AI Skill Decision &amp; Live Video Classes
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            First 10 founding employees pay <strong>₹0 (100% Free)</strong>. Evaluate languages &amp; basics with AI after interview, assign Basics/Advanced track, and teach face-to-face.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold">
            Free Founding Seats Used: {policy.freeSeatsUsed ?? 0} / {policy.freeSlotsLimit ?? 10} (₹0 Fee)
          </div>
          <button type="button" onClick={loadOverview} className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}
      {notice && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{notice}</div>}

      {/* Active Full-Width Live Video Classroom when Admin Launches/Joins */}
      {activeClassId && (
        <LiveTrainingClassroom
          classId={activeClassId}
          onClose={() => setActiveClassId('')}
          onClassEnded={() => loadOverview()}
        />
      )}

      {/* Step 1 & 2: Employee Profile Verify + Live Interview -> AI Skills, Languages & Basics Decision */}
      <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Brain className="w-4 h-4 text-amber-600" /> Step 1–2: Profile &amp; Interview Check -&gt; AI Skill &amp; Language Assessment
          </h3>
          <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
            {assessments.length} Assessed • {enrollments.length} Enrolled
          </span>
        </div>

        <form onSubmit={handleRunAiAssessment} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <label className="text-xs space-y-1">
            <span className="font-bold text-slate-700">Select Employee / Candidate</span>
            <select
              value={evalTarget.employeeEmail}
              onChange={(e) => {
                const picked = candidates.find((c) => c.email === e.target.value);
                setEvalTarget((p) => ({
                  ...p,
                  employeeEmail: e.target.value,
                  employeeName: picked?.name || '',
                  skillsText: picked?.skills?.length ? picked.skills.join(', ') : p.skillsText
                }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-slate-900 text-xs font-semibold"
            >
              <option value="">-- Choose or enter email below --</option>
              {candidates.map((c) => (
                <option key={c.email} value={c.email}>{c.name} ({c.email}) — {c.source}</option>
              ))}
            </select>
          </label>

          <label className="text-xs space-y-1">
            <span className="font-bold text-slate-700">Employee Email *</span>
            <input
              required
              type="email"
              value={evalTarget.employeeEmail}
              onChange={(e) => setEvalTarget((p) => ({ ...p, employeeEmail: e.target.value }))}
              placeholder="employee@example.com"
              className="w-full px-3 py-2 rounded-xl border border-amber-300 text-slate-900 text-xs"
            />
          </label>

          <label className="text-xs space-y-1">
            <span className="font-bold text-slate-700">Verified Skills &amp; Languages</span>
            <input
              value={evalTarget.skillsText}
              onChange={(e) => setEvalTarget((p) => ({ ...p, skillsText: e.target.value }))}
              placeholder="JavaScript, React, Python, SQL, AI..."
              className="w-full px-3 py-2 rounded-xl border border-amber-300 text-slate-900 text-xs"
            />
          </label>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-800 md:col-span-2">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={evalTarget.profileVerified} onChange={(e) => setEvalTarget((p) => ({ ...p, profileVerified: e.target.checked }))} />
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Profile Verified
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={evalTarget.interviewCompleted} onChange={(e) => setEvalTarget((p) => ({ ...p, interviewCompleted: e.target.checked }))} />
              <Video className="w-3.5 h-3.5 text-blue-600" /> Website Live Interview Completed
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span>Manual Basics Override (0-100):</span>
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Auto"
                value={evalTarget.basicsScore}
                onChange={(e) => setEvalTarget((p) => ({ ...p, basicsScore: e.target.value }))}
                className="w-16 px-2 py-1 rounded border border-amber-300 text-xs"
              />
            </label>
          </div>

          <button type="submit" disabled={busy || !evalTarget.employeeEmail} className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Analyze Skills &amp; Languages with AI
          </button>
        </form>

        {/* Latest or Existing AI Assessment Decisions Table */}
        {(latestAssessment || assessments.length > 0) && (
          <div className="space-y-3 pt-2 border-t border-amber-100">
            {assessments.map((a) => (
              <div key={a.id} className="p-4 rounded-xl bg-amber-50/40 border border-amber-200 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm text-slate-900">{a.employee_name}</strong>{' '}
                    <span className="text-slate-500">({a.employee_email})</span>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Profile: <strong>{a.profileVerified ? 'Verified' : 'Pending'}</strong> • Interview: <strong>{a.interviewCompleted ? 'Completed' : 'Pending'}</strong> • Basics: <strong>{a.basics_score}/100</strong> • Readiness: <strong>{a.overall_readiness_score}/100</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-slate-900 text-amber-300 font-bold text-[11px]">
                      AI Rec: {a.ai_recommended_track}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 font-bold text-[11px]">
                      Decision: {a.admin_decision}
                    </span>
                  </div>
                </div>

                {/* Language Scores */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {Object.entries(a.languageScores || {}).map(([lang, score]) => (
                    <div key={lang} className="p-2 rounded-lg bg-white border border-amber-200/70">
                      <div className="text-[10px] font-bold text-slate-500 truncate">{lang}</div>
                      <div className="text-xs font-extrabold text-slate-900">{score}%</div>
                    </div>
                  ))}
                </div>

                <div className="text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200">
                  <strong>AI Evaluation:</strong> {a.ai_summary}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => handleDecision(a.employee_email, 'APPROVED_BASICS_TRAINING')} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                    Approve Basics Training (Free Seat #1–10)
                  </button>
                  <button type="button" disabled={busy} onClick={() => handleDecision(a.employee_email, 'APPROVED_INTERMEDIATE_TRAINING')} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold">
                    Approve Intermediate Track
                  </button>
                  <button type="button" disabled={busy} onClick={() => handleDecision(a.employee_email, 'APPROVED_ADVANCED_TRAINING')} className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold">
                    Approve Advanced Track
                  </button>
                  <button type="button" disabled={busy} onClick={() => handleDecision(a.employee_email, 'REJECTED')} className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold">
                    Hold / Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step 3: Live Zoom / BYJU'S Classroom Scheduler & Study Source Publisher */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Video Classes */}
        <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Video className="w-4 h-4 text-amber-600" /> Step 3: Schedule &amp; Start Live Video Classes (Zoom Style)
          </h3>

          <form onSubmit={handleCreateClass} className="space-y-2.5 text-xs">
            <input required value={classForm.title} onChange={(e) => setClassForm((p) => ({ ...p, title: e.target.value }))} placeholder="Class Title (e.g. Web & JavaScript Basics — Day 1)" className="w-full px-3 py-2 rounded-xl border border-amber-300" />
            <div className="grid grid-cols-2 gap-2">
              <select value={classForm.trackLevel} onChange={(e) => setClassForm((p) => ({ ...p, trackLevel: e.target.value }))} className="px-3 py-2 rounded-xl border border-amber-300 bg-white">
                <option value="BASICS_TRAINING">Basics Training</option>
                <option value="INTERMEDIATE_TRAINING">Intermediate Training</option>
                <option value="ADVANCED_PROJECT_TRAINING">Advanced Training</option>
                <option value="ALL">All Trainees</option>
              </select>
              <input value={classForm.languageFocus} onChange={(e) => setClassForm((p) => ({ ...p, languageFocus: e.target.value }))} placeholder="Language Focus" className="px-3 py-2 rounded-xl border border-amber-300" />
            </div>
            <textarea rows={2} value={classForm.whiteboardNotes} onChange={(e) => setClassForm((p) => ({ ...p, whiteboardNotes: e.target.value }))} placeholder="Opening live lesson whiteboard notes..." className="w-full px-3 py-2 rounded-xl border border-amber-300" />
            <label className="inline-flex items-center gap-1.5 font-semibold">
              <input type="checkbox" checked={classForm.startImmediately} onChange={(e) => setClassForm((p) => ({ ...p, startImmediately: e.target.checked }))} />
              Go Live Immediately &amp; Open Classroom
            </label>
            <div>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5 text-amber-300" /> Create &amp; Launch Class
              </button>
            </div>
          </form>

          <div className="space-y-2 pt-2 border-t border-amber-100 max-h-64 overflow-y-auto">
            {classes.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{c.title}</div>
                  <div className="text-[11px] text-slate-500">{c.track_level} • Room: <span className="font-mono">{c.room_code}</span> • {c.status}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  {c.status !== 'ENDED' && (
                    <button type="button" onClick={() => setActiveClassId(c.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">
                      Join Host
                    </button>
                  )}
                  {c.status === 'SCHEDULED' && (
                    <button
                      type="button"
                      onClick={() => apiRequest(`/api/admin/training/classes/${c.id}`, { method: 'PUT', body: JSON.stringify({ status: 'LIVE' }) }).then(loadOverview)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-bold"
                    >
                      Go Live
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Publish Study Sources & Materials */}
        <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-600" /> Step 4: Send Study Sources &amp; Syllabus to Employees
          </h3>

          <form onSubmit={handleCreateSource} className="space-y-2.5 text-xs">
            <input required value={sourceForm.title} onChange={(e) => setSourceForm((p) => ({ ...p, title: e.target.value }))} placeholder="Resource Title (e.g. HTML/JS Basics Notes + Practice Lab)" className="w-full px-3 py-2 rounded-xl border border-amber-300" />
            <div className="grid grid-cols-3 gap-2">
              <select value={sourceForm.trackLevel} onChange={(e) => setSourceForm((p) => ({ ...p, trackLevel: e.target.value }))} className="px-2.5 py-2 rounded-xl border border-amber-300 bg-white">
                <option value="BASICS_TRAINING">Basics</option>
                <option value="INTERMEDIATE_TRAINING">Intermediate</option>
                <option value="ADVANCED_PROJECT_TRAINING">Advanced</option>
                <option value="ALL">All Tracks</option>
              </select>
              <select value={sourceForm.category} onChange={(e) => setSourceForm((p) => ({ ...p, category: e.target.value }))} className="px-2.5 py-2 rounded-xl border border-amber-300 bg-white">
                <option value="Study Guide">Study Guide</option>
                <option value="Video Lesson">Video Lesson</option>
                <option value="GitHub Repo">GitHub Repo</option>
                <option value="Practice Task">Practice Task</option>
              </select>
              <input value={sourceForm.languageTag} onChange={(e) => setSourceForm((p) => ({ ...p, languageTag: e.target.value }))} placeholder="Language" className="px-2.5 py-2 rounded-xl border border-amber-300" />
            </div>
            <input value={sourceForm.resourceUrl} onChange={(e) => setSourceForm((p) => ({ ...p, resourceUrl: e.target.value }))} placeholder="Source URL (Video / GitHub / Docs link - optional)" className="w-full px-3 py-2 rounded-xl border border-amber-300" />
            <textarea rows={2} value={sourceForm.contentMarkdown} onChange={(e) => setSourceForm((p) => ({ ...p, contentMarkdown: e.target.value }))} placeholder="Study notes, code instructions, or assignment prompt..." className="w-full px-3 py-2 rounded-xl border border-amber-300" />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Publish Study Source
            </button>
          </form>

          <div className="space-y-2 pt-2 border-t border-amber-100 max-h-64 overflow-y-auto">
            {sources.map((s) => (
              <div key={s.id} className="p-3 rounded-xl bg-amber-50/35 border border-amber-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{s.title}</div>
                  <div className="text-[11px] text-slate-600">{s.track_level} • {s.category} • {s.language_tag}</div>
                  {s.resource_url && (
                    <a href={s.resource_url} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-semibold inline-flex items-center gap-1 mt-0.5">
                      Open Link <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => apiRequest(`/api/admin/training/sources/${s.id}`, { method: 'DELETE' }).then(loadOverview)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                  title="Remove source"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Founding 10 Free Seat Ledger & Post-10 Fee Policy */}
      <form onSubmit={handleSavePolicy} className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm space-y-3">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-600" /> First 10 Free Members Policy &amp; Future Batch Fee Control
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-bold text-slate-700">Free Founding Seats (Min 10)</span>
            <input type="number" min={10} value={feeForm.freeSlotsLimit} onChange={(e) => setFeeForm((p) => ({ ...p, freeSlotsLimit: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-xl border border-amber-300" />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-700">Post-10 Batch Fee (INR ₹)</span>
            <input type="number" min={0} value={feeForm.postLimitFeeInr} onChange={(e) => setFeeForm((p) => ({ ...p, postLimitFeeInr: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-xl border border-amber-300" />
          </label>
          <label className="flex items-center gap-2 font-bold text-slate-800 pt-5">
            <input type="checkbox" checked={feeForm.feeCollectionEnabled} onChange={(e) => setFeeForm((p) => ({ ...p, feeCollectionEnabled: e.target.checked }))} />
            Activate Fee After 10 Members
          </label>
          <div className="pt-4">
            <button type="submit" disabled={busy} className="w-full px-4 py-2 rounded-xl bg-slate-900 text-white font-bold">
              Save Fee Policy
            </button>
          </div>
        </div>

        {enrollments.length > 0 && (
          <div className="pt-3 border-t border-amber-100">
            <div className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Enrolled Trainees ({enrollments.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {enrollments.map((en) => (
                <div key={en.id} className="p-2.5 rounded-xl bg-emerald-50/40 border border-emerald-200 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">Seat #{en.seat_number} • {en.employee_name}</div>
                    <div className="text-[11px] text-slate-600">{en.assigned_track}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                    {en.fee_amount_inr === 0 ? '₹0 FREE' : `₹${en.fee_amount_inr}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
