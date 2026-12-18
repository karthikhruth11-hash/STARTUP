import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Flag,
  Play,
  RefreshCw,
  Save,
  ShieldCheck
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  EnterpriseBadge,
  EnterpriseCard,
  EnterpriseConfirmModal,
  EnterpriseEmptyState,
  EnterpriseToast
} from '../ui/EnterpriseUi';

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function EmployeeExamRunner({ initialData = null, onUpdated }) {
  const [exams, setExams] = useState(initialData?.exams || []);
  const [attempts, setAttempts] = useState(initialData?.attempts || []);
  const [results, setResults] = useState(initialData?.results || []);
  const [loading, setLoading] = useState(!initialData);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Active exam runner state
  const [activeExam, setActiveExam] = useState(null);
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [qIndex, setQIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState({});
  const [markedMap, setMarkedMap] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [activeReport, setActiveReport] = useState(null);
  const autoSubmittedRef = useRef(false);

  const loadWorkspace = useCallback(async () => {
    try {
      const res = await apiRequest('/api/recruitment/employee-exams');
      setExams(res.exams || []);
      setAttempts(res.attempts || []);
      setResults(res.results || []);
    } catch (err) {
      setError(err.message || 'Unable to load examinations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialData) loadWorkspace();
  }, [initialData, loadWorkspace]);

  const handleSaveOrSubmit = useCallback(async (submit = false) => {
    if (!activeAttempt) return;
    setBusy(true);
    setError('');
    try {
      const answers = questions.map((q) => ({ questionId: q.id, answerText: answersMap[q.id] ?? '' }));
      const endpoint = submit
        ? `/api/recruitment/attempts/${encodeURIComponent(activeAttempt.id)}/submit`
        : `/api/recruitment/attempts/${encodeURIComponent(activeAttempt.id)}/save`;
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({ answers })
      });
      if (submit) {
        setConfirmSubmitOpen(false);
        setNotice(
          res.requiresManualGrading
            ? `Examination submitted! Objective score: ${res.autoScore}/${res.maxScore}. Subjective answers queued for review.`
            : `Examination evaluated! Score: ${res.autoScore}/${res.maxScore} (${res.percentage}%) — ${res.passed ? 'PASSED' : 'FAILED'}.`
        );
        setActiveAttempt(null);
        setActiveExam(null);
        setQuestions([]);
        setSecondsLeft(null);
        await loadWorkspace();
        onUpdated?.();
      } else {
        setNotice('Progress saved cleanly on server.');
      }
    } catch (err) {
      setError(err.message || 'Failed to save examination response.');
    } finally {
      setBusy(false);
    }
  }, [activeAttempt, answersMap, loadWorkspace, onUpdated, questions]);

  // Countdown + Auto-submit when timer hits 00:00
  useEffect(() => {
    if (!activeAttempt?.expires_at) return undefined;
    autoSubmittedRef.current = false;
    const tick = () => {
      const rem = Math.max(0, Math.floor((new Date(activeAttempt.expires_at).getTime() - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleSaveOrSubmit(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeAttempt, handleSaveOrSubmit]);

  const handleStartExam = async (examId) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/recruitment/exams/${encodeURIComponent(examId)}/start`, {
        method: 'POST',
        body: '{}'
      });
      const restored = {};
      (res.savedAnswers || []).forEach((a) => {
        restored[a.question_id] = a.answer_text || '';
      });
      setActiveExam(res.exam);
      setActiveAttempt(res.attempt);
      setQuestions(res.questions || []);
      setAnswersMap(restored);
      setMarkedMap({});
      setQIndex(0);
      setNotice(`Examination "${res.exam.title}" started. Complete before timer expires.`);
    } catch (err) {
      setError(err.message || 'Could not start examination.');
    } finally {
      setBusy(false);
    }
  };

  const handleViewReport = async (attemptId) => {
    setBusy(true);
    setError('');
    try {
      const res = await apiRequest(`/api/recruitment/attempts/${encodeURIComponent(attemptId)}/report`);
      setActiveReport(res);
    } catch (err) {
      setError(err.message || 'Unable to load result report.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadReport = (rep) => {
    if (!rep?.attempt) return;
    const { attempt, result, breakdown } = rep;
    const lines = [
      'KARVAN TECHNOLOGIES — OFFICIAL EXAMINATION RESULT REPORT',
      '======================================================',
      `Exam Title: ${attempt.exam_title}`,
      `Subject: ${attempt.exam_subject || 'General Engineering'}`,
      `Candidate: ${attempt.applicant_email}`,
      `Status: ${attempt.status}`,
      `Score: ${result?.score ?? attempt.total_score} / ${attempt.max_score} (${result?.percentage ?? 0}%)`,
      `Result: ${(result?.passed ?? attempt.passed) ? 'PASSED' : attempt.status === 'SUBMITTED' ? 'PENDING MANUAL REVIEW' : 'NOT PASSED'}`,
      `Submitted At: ${attempt.submitted_at || 'N/A'}`,
      '',
      'QUESTION BREAKDOWN:',
      ...(breakdown || []).map((b, i) =>
        `${i + 1}. [${b.category}] ${b.question_text}\n   Your Answer: ${b.answer_text || '(Unanswered)'}\n   Marks: ${b.marks_awarded ?? 0} / ${b.max_marks}${b.evaluator_comment ? `\n   Feedback: ${b.evaluator_comment}` : ''}`
      )
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KAVRON-Exam-Report-${attempt.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleMsqOption = (qId, opt) => {
    const raw = answersMap[qId];
    let current = [];
    if (Array.isArray(raw)) current = raw;
    else if (typeof raw === 'string' && raw.trim()) {
      try { current = raw.trim().startsWith('[') ? JSON.parse(raw) : raw.split(',').map((s) => s.trim()).filter(Boolean); } catch { current = []; }
    }
    const exists = current.includes(opt);
    const next = exists ? current.filter((x) => x !== opt) : [...current, opt];
    setAnswersMap((prev) => ({ ...prev, [qId]: JSON.stringify(next) }));
  };

  const getMsqSelected = (qId) => {
    const raw = answersMap[qId];
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try {
      return raw.trim().startsWith('[') ? JSON.parse(raw) : raw.split(',').map((s) => s.trim()).filter(Boolean);
    } catch { return []; }
  };

  if (loading) {
    return <div className="kav-ent-card-soft">Loading examinations workspace...</div>;
  }

  // Active Examination Taking UI
  if (activeAttempt && activeExam && questions.length > 0) {
    const currentQ = questions[qIndex] || questions[0];
    const isMarked = Boolean(markedMap[currentQ.id]);
    const answeredCount = questions.filter((q) => {
      const v = answersMap[q.id];
      return v && String(v).trim() !== '' && String(v).trim() !== '[]';
    }).length;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        <EnterpriseToast type="error" message={error} onDismiss={() => setError('')} />
        <EnterpriseToast type="success" message={notice} onDismiss={() => setNotice('')} />

        <EnterpriseCard
          badge={<EnterpriseBadge tone={secondsLeft !== null && secondsLeft < 120 ? 'rose' : 'cyan'}><Clock size={12} /> Timer: {secondsLeft !== null ? formatClock(secondsLeft) : '--:--'}</EnterpriseBadge>}
          title={activeExam.title}
          subtitle={`${activeExam.subject || activeExam.department} • Answered ${answeredCount}/${questions.length} questions • Passing Marks: ${activeExam.passing_marks}`}
          actions={
            <>
              <button type="button" disabled={busy} onClick={() => handleSaveOrSubmit(false)} className="kav-ent-btn kav-ent-btn-ghost">
                <Save size={14} /> Save Draft
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmSubmitOpen(true)} className="kav-ent-btn kav-ent-btn-emerald">
                <CheckCircle2 size={14} /> Final Submit
              </button>
            </>
          }
        >
          {/* Question Navigation Palette */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1.25rem', padding: '0.75rem', borderRadius: '12px', backgroundColor: 'rgba(15, 23, 42, 0.7)' }}>
            {questions.map((q, idx) => {
              const hasAns = Boolean(answersMap[q.id] && String(answersMap[q.id]).trim() !== '' && String(answersMap[q.id]).trim() !== '[]');
              const marked = Boolean(markedMap[q.id]);
              const isCurrent = idx === qIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQIndex(idx)}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    border: isCurrent ? '2px solid #38bdf8' : '1px solid rgba(148,163,184,0.25)',
                    backgroundColor: marked ? 'rgba(245,158,11,0.22)' : hasAns ? 'rgba(16,185,129,0.24)' : 'rgba(15,23,42,0.9)',
                    color: marked ? '#fde68a' : hasAns ? '#6ee7b7' : '#cbd5e1'
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Active Question Card */}
          <div className="kav-ent-card-soft" style={{ padding: '1.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                <EnterpriseBadge tone="blue">Question {qIndex + 1} of {questions.length}</EnterpriseBadge>
                <EnterpriseBadge tone="neutral">{currentQ.category}</EnterpriseBadge>
                <EnterpriseBadge tone="amber">{currentQ.marks} Marks</EnterpriseBadge>
              </div>
              <button
                type="button"
                onClick={() => setMarkedMap((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))}
                className={isMarked ? 'kav-ent-btn kav-ent-btn-amber' : 'kav-ent-btn kav-ent-btn-ghost'}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              >
                <Flag size={13} /> {isMarked ? 'Marked for Review' : 'Mark for Review'}
              </button>
            </div>

            <div style={{ fontSize: '1.02rem', fontWeight: 700, color: '#ffffff', lineHeight: 1.55, marginBottom: '1.1rem' }}>
              {currentQ.questionText}
            </div>

            {currentQ.category === 'MSQ' && Array.isArray(currentQ.options) && currentQ.options.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Select all correct options:</div>
                {currentQ.options.map((opt) => {
                  const selected = getMsqSelected(currentQ.id).includes(opt);
                  return (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.75rem 0.9rem', borderRadius: '11px', border: `1px solid ${selected ? '#38bdf8' : 'rgba(148,163,184,0.2)'}`, backgroundColor: selected ? 'rgba(56,189,248,0.12)' : 'rgba(9,16,31,0.75)', cursor: 'pointer', color: '#f8fafc', fontSize: '0.88rem' }}>
                      <input type="checkbox" checked={selected} onChange={() => toggleMsqOption(currentQ.id, opt)} />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            ) : (currentQ.category === 'TRUE_FALSE' || (Array.isArray(currentQ.options) && currentQ.options.length > 0)) ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {(currentQ.options?.length ? currentQ.options : ['True', 'False']).map((opt) => {
                  const selected = answersMap[currentQ.id] === opt;
                  return (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.75rem 0.9rem', borderRadius: '11px', border: `1px solid ${selected ? '#38bdf8' : 'rgba(148,163,184,0.2)'}`, backgroundColor: selected ? 'rgba(56,189,248,0.12)' : 'rgba(9,16,31,0.75)', cursor: 'pointer', color: '#f8fafc', fontSize: '0.88rem' }}>
                      <input type="radio" name={currentQ.id} checked={selected} onChange={() => setAnswersMap((prev) => ({ ...prev, [currentQ.id]: opt }))} />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <textarea
                rows={currentQ.category === 'PROGRAMMING' ? 7 : 4}
                className="kav-ent-textarea"
                placeholder={currentQ.category === 'PROGRAMMING' ? 'Write clean code or architectural solution here...' : 'Type your concise answer here...'}
                value={answersMap[currentQ.id] || ''}
                onChange={(e) => setAnswersMap((prev) => ({ ...prev, [currentQ.id]: e.target.value }))}
              />
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', gap: '0.65rem' }}>
              <button
                type="button"
                disabled={qIndex === 0}
                onClick={() => setQIndex((i) => Math.max(0, i - 1))}
                className="kav-ent-btn kav-ent-btn-ghost"
              >
                <ChevronLeft size={15} /> Previous
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveOrSubmit(false)}
                className="kav-ent-btn kav-ent-btn-cyan"
              >
                <Save size={14} /> Save Answer
              </button>
              {qIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setQIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="kav-ent-btn kav-ent-btn-primary"
                >
                  Next <ChevronRight size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="kav-ent-btn kav-ent-btn-emerald"
                >
                  <CheckCircle2 size={15} /> Submit Exam
                </button>
              )}
            </div>
          </div>
        </EnterpriseCard>

        <EnterpriseConfirmModal
          open={confirmSubmitOpen}
          title="Submit Final Examination?"
          message={`You have answered ${answeredCount} of ${questions.length} questions. Duplicate attempts are locked after final submission.`}
          confirmLabel="Confirm & Submit"
          tone="emerald"
          onCancel={() => setConfirmSubmitOpen(false)}
          onConfirm={() => handleSaveOrSubmit(true)}
        />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <EnterpriseToast type="error" message={error} onDismiss={() => setError('')} />
      <EnterpriseToast type="success" message={notice} onDismiss={() => setNotice('')} />

      {/* Assigned / Available / Active Examinations */}
      <EnterpriseCard
        badge={<EnterpriseBadge tone="blue"><ShieldCheck size={12} /> Server-Timed Assessments</EnterpriseBadge>}
        title="Assigned & Available Examinations"
        subtitle="Only examinations published and assigned to your employee account or department appear below. Answers are auto-saved and timed on the server."
        actions={
          <button type="button" onClick={loadWorkspace} className="kav-ent-btn kav-ent-btn-ghost">
            <RefreshCw size={14} /> Refresh
          </button>
        }
      >
        {exams.length === 0 ? (
          <EnterpriseEmptyState
            icon={ShieldCheck}
            title="No Active Examinations Assigned"
            description="When Administrator publishes or assigns an examination to your department or account, it will unlock here automatically."
          />
        ) : (
          <div className="kav-ent-grid-auto">
            {exams.map((ex) => {
              const att = attempts.find((a) => a.exam_id === ex.id);
              const done = Boolean(att && att.status !== 'IN_PROGRESS');
              return (
                <div key={ex.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                      <EnterpriseBadge tone="cyan">{ex.subject || ex.department}</EnterpriseBadge>
                      <EnterpriseBadge tone="neutral">{ex.difficulty}</EnterpriseBadge>
                    </div>
                    <h4 style={{ margin: '0 0 0.3rem 0', fontSize: '0.98rem', fontWeight: 800, color: '#fff' }}>{ex.title}</h4>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.45 }}>{ex.instructions}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.65rem', fontSize: '0.74rem', color: '#cbd5e1' }}>
                      <span>⏱ {ex.duration_minutes}m</span>
                      <span>❓ {ex.questionCount} Qs</span>
                      <span>🎯 Pass: {ex.passing_marks} / {ex.total_marks} ({ex.passing_percentage}%)</span>
                    </div>
                  </div>
                  {done ? (
                    <button type="button" onClick={() => handleViewReport(att.id)} className="kav-ent-btn kav-ent-btn-ghost" style={{ width: '100%' }}>
                      <Award size={14} /> View Result ({att.status})
                    </button>
                  ) : (
                    <button type="button" disabled={busy || ex.questionCount === 0} onClick={() => handleStartExam(ex.id)} className="kav-ent-btn kav-ent-btn-primary" style={{ width: '100%' }}>
                      <Play size={14} /> {att ? 'Resume Examination' : 'Start Examination'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </EnterpriseCard>

      {/* Results & Previous History */}
      <EnterpriseCard
        badge={<EnterpriseBadge tone="emerald"><Award size={12} /> Verified Scorecards</EnterpriseBadge>}
        title="Examination Results & History"
        subtitle="Inspect marks, pass/fail outcomes, evaluator feedback, and download official result reports."
      >
        {attempts.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>No examination attempts recorded yet.</div>
        ) : (
          <div className="kav-ent-table-wrap">
            <table className="kav-ent-table">
              <thead>
                <tr>
                  <th>Examination</th>
                  <th>Subject</th>
                  <th>Score</th>
                  <th>Percentage</th>
                  <th>Status</th>
                  <th>Result</th>
                  <th>Report</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((att) => {
                  const res = results.find((r) => r.attempt_id === att.id);
                  const pct = res?.percentage ?? (att.max_score > 0 ? Number(((att.total_score / att.max_score) * 100).toFixed(1)) : 0);
                  return (
                    <tr key={att.id}>
                      <td><strong>{att.exam_title}</strong></td>
                      <td>{att.exam_subject || 'Engineering'}</td>
                      <td>{att.total_score} / {att.max_score}</td>
                      <td>{pct}%</td>
                      <td><EnterpriseBadge tone={att.status === 'EVALUATED' ? 'emerald' : 'amber'}>{att.status}</EnterpriseBadge></td>
                      <td>
                        {att.status === 'IN_PROGRESS' ? (
                          <EnterpriseBadge tone="neutral">In Progress</EnterpriseBadge>
                        ) : att.status === 'SUBMITTED' ? (
                          <EnterpriseBadge tone="amber">Pending Grading</EnterpriseBadge>
                        ) : (
                          <EnterpriseBadge tone={att.passed ? 'emerald' : 'rose'}>{att.passed ? 'PASSED' : 'FAILED'}</EnterpriseBadge>
                        )}
                      </td>
                      <td>
                        {att.status !== 'IN_PROGRESS' && (
                          <button type="button" onClick={() => handleViewReport(att.id)} className="kav-ent-btn kav-ent-btn-ghost" style={{ padding: '0.35rem 0.7rem', fontSize: '0.74rem' }}>
                            View / Download
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeReport?.attempt && (
          <div className="kav-ent-card-soft" style={{ marginTop: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.75rem' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.96rem', color: '#fff' }}>Result Report: {activeReport.attempt.exam_title}</h4>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  Score: {activeReport.result?.score ?? activeReport.attempt.total_score}/{activeReport.attempt.max_score} ({activeReport.result?.percentage ?? 0}%)
                </div>
              </div>
              <button type="button" onClick={() => handleDownloadReport(activeReport)} className="kav-ent-btn kav-ent-btn-cyan">
                <Download size={14} /> Download Report (.txt)
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {(activeReport.breakdown || []).map((b, idx) => (
                <div key={b.question_id} style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', backgroundColor: 'rgba(9,16,31,0.75)', border: '1px solid rgba(148,163,184,0.16)', fontSize: '0.8rem' }}>
                  <div style={{ fontWeight: 700, color: '#f8fafc' }}>{idx + 1}. [{b.category}] {b.question_text}</div>
                  <div style={{ color: '#94a3b8', marginTop: '0.25rem' }}>
                    Answer: <strong style={{ color: '#cbd5e1' }}>{b.answer_text || '(Unanswered)'}</strong> • Marks: <strong style={{ color: '#38bdf8' }}>{b.marks_awarded ?? 0}/{b.max_marks}</strong>
                  </div>
                  {b.evaluator_comment && <div style={{ color: '#fde68a', marginTop: '0.2rem' }}>Instructor Comment: {b.evaluator_comment}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </EnterpriseCard>
    </div>
  );
}
