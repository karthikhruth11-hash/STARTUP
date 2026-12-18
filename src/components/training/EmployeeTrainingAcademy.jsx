import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Video
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import LiveTrainingClassroom from './LiveTrainingClassroom';

export default function EmployeeTrainingAcademy() {
  const [portal, setPortal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeClassId, setActiveClassId] = useState('');

  const loadPortal = useCallback(async () => {
    try {
      const res = await apiRequest('/api/training/portal');
      setPortal(res);
    } catch (err) {
      setError(err.message || 'Could not load training academy.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const handleMarkSourceComplete = async (sourceId) => {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/api/training/sources/${encodeURIComponent(sourceId)}/progress`, {
        method: 'POST',
        body: JSON.stringify({ status: 'COMPLETED' })
      });
      setNotice('Lesson marked complete!');
      await loadPortal();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-amber-200">Loading Your Personal Training Classroom &amp; Curriculum...</div>;
  }

  const policy = portal?.policy || {};
  const assessment = portal?.assessment || null;
  const enrollment = portal?.enrollment || null;
  const classes = portal?.classes || [];
  const sources = portal?.sources || [];

  return (
    <div className="kav-ent-compat space-y-6">
      {/* Top Separate Training Academy Header + First 10 Free Guarantee */}
      <div className="bg-white border border-amber-300/70 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4 text-slate-900">
        <div>
          <div className="text-xs uppercase tracking-widest font-extrabold text-amber-700 flex items-center gap-1.5 mb-1">
            <GraduationCap className="w-4 h-4" /> KARVAN Employee Training Academy
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Live Video Classes (Zoom Style) &amp; Verified Study Track
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Attend face-to-face instructor classes, track your AI language &amp; basics assessment, and study curated resources.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {enrollment ? (
            <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center gap-1.5">
              <Award className="w-4 h-4 text-emerald-700" />
              <span>
                Seat #{enrollment.seat_number} • {enrollment.assigned_track.replace(/_/g, ' ')} •{' '}
                {enrollment.fee_amount_inr === 0 ? '₹0 FREE (Founding Batch)' : `₹${enrollment.fee_amount_inr}`}
              </span>
            </div>
          ) : (
            <div className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
              First {policy.freeSlotsLimit || 10} Members Free (₹0) • {policy.freeSeatsRemaining ?? 10} Free Seats Left
            </div>
          )}
          <button type="button" onClick={loadPortal} className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}
      {notice && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{notice}</div>}

      {/* Full Live Video Classroom when Joined */}
      {activeClassId && (
        <LiveTrainingClassroom
          classId={activeClassId}
          onClose={() => setActiveClassId('')}
          onClassEnded={() => loadPortal()}
        />
      )}

      {/* My Verification, Interview & AI Skill/Language Scorecard */}
      <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm text-slate-900 space-y-3">
        <h3 className="text-base font-extrabold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-600" /> My Profile Verification, Interview &amp; AI Performance Report
        </h3>
        {!assessment ? (
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 text-xs text-slate-700">
            Your profile verification, live interview, and AI basics/language evaluation will appear here once reviewed by Founder Karthik C. Free Founding Batch training requires ₹0 fee for the first 10 members.
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <span className={`px-3 py-1 rounded-full font-bold inline-flex items-center gap-1 ${assessment.profileVerified ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-700'}`}>
                <ShieldCheck className="w-3.5 h-3.5" /> Profile: {assessment.profileVerified ? 'Verified' : 'Pending'}
              </span>
              <span className={`px-3 py-1 rounded-full font-bold inline-flex items-center gap-1 ${assessment.interviewCompleted ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-700'}`}>
                <Video className="w-3.5 h-3.5" /> Live Interview: {assessment.interviewCompleted ? 'Completed' : 'Pending'}
              </span>
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-bold">
                Basics Score: {assessment.basics_score}/100
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-900 text-amber-300 font-bold">
                Admin Track: {assessment.admin_decision.replace(/_/g, ' ')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {Object.entries(assessment.languageScores || {}).map(([lang, score]) => (
                <div key={lang} className="p-2.5 rounded-xl bg-amber-50/30 border border-amber-200/80">
                  <div className="text-[10px] font-bold text-slate-500 truncate">{lang}</div>
                  <div className="text-sm font-extrabold text-slate-900">{score}%</div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${score}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
              <strong>AI Assessment Summary:</strong> {assessment.ai_summary}
            </div>
          </div>
        )}
      </div>

      {/* Live Video Classes + Study Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live & Scheduled Zoom-Style Classes */}
        <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm text-slate-900 space-y-3">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Video className="w-4 h-4 text-emerald-600" /> Live &amp; Upcoming Online Classes
          </h3>
          {classes.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              No live classes running right now. When Founder Karthik starts a live Zoom-style class, click Join Classroom here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {classes.map((c) => (
                <div key={c.id} className="p-4 rounded-xl bg-amber-50/40 border border-amber-200 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      {c.status === 'LIVE' && <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold animate-pulse">LIVE NOW</span>}
                      <strong className="text-sm text-slate-900">{c.title}</strong>
                    </div>
                    <div className="text-slate-600 mt-1">
                      Instructor: {c.instructor_name} • Focus: {c.language_focus} • Room: <span className="font-mono">{c.room_code}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveClassId(c.id)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-300" /> Join Live Class
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Study Sources & Syllabus Materials */}
        <div className="bg-white border border-amber-200 rounded-2xl p-6 shadow-sm text-slate-900 space-y-3">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-600" /> Study Sources, Guides &amp; Assignments
          </h3>
          {sources.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              No study sources published for your track yet.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {sources.map((s) => {
                const done = s.progress?.status === 'COMPLETED';
                return (
                  <div key={s.id} className={`p-4 rounded-xl border text-xs space-y-2 ${done ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <strong className="text-sm text-slate-900">{s.title}</strong>
                        <div className="text-[11px] text-slate-500">{s.category} • {s.language_tag} • {s.track_level}</div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || done}
                        onClick={() => handleMarkSourceComplete(s.id)}
                        className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 shrink-0 ${done ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-300 text-slate-800 hover:bg-emerald-50'}`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {done ? 'Completed' : 'Mark Done'}
                      </button>
                    </div>
                    {s.content_markdown && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 whitespace-pre-wrap">
                        {s.content_markdown}
                      </div>
                    )}
                    {s.resource_url && (
                      <a href={s.resource_url} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-bold inline-flex items-center gap-1">
                        Open Study Resource <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
