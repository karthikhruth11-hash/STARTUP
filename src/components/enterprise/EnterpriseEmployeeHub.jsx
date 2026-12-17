import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Bot,
  CalendarClock,
  CheckSquare,
  Clock,
  Code2,
  GitBranch,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

export default function EnterpriseEmployeeHub({ projects = [] }) {
  const [subTab, setSubTab] = useState('attendance');
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || '');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Attendance & Leave
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [leaveForm, setLeaveForm] = useState({ startDate: '', endDate: '', reason: '' });

  // Tasks & Releases
  const [tasks, setTasks] = useState([]);
  const [releases, setReleases] = useState([]);
  const [taskUpdates, setTaskUpdates] = useState({});

  // AI Code Review, PM Digest, Risk, Analytics
  const [codeFileName, setCodeFileName] = useState('src/PaymentForm.jsx');
  const [codeContent, setCodeContent] = useState('');
  const [codeReviews, setCodeReviews] = useState([]);
  const [pmReports, setPmReports] = useState([]);
  const [riskData, setRiskData] = useState(null);
  const [toolkitOut, setToolkitOut] = useState(null);
  const [perfMetrics, setPerfMetrics] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [searchOut, setSearchOut] = useState(null);

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) setSelectedProjectId(projects[0].id);
  }, [projects, selectedProjectId]);

  const loadWorkspaceMeta = useCallback(async () => {
    try {
      const [attRes, lvRes, perfRes] = await Promise.all([
        apiRequest('/api/enterprise/employee/attendance'),
        apiRequest('/api/enterprise/employee/leave'),
        apiRequest('/api/enterprise/employee/analytics')
      ]);
      setAttendance(attRes.records || []);
      setLeaves(lvRes.leaves || []);
      setPerfMetrics(perfRes.metrics || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadProjectItems = useCallback(async () => {
    if (!selectedProjectId) return;
    try {
      const [tRes, rRes, crRes] = await Promise.all([
        apiRequest(`/api/enterprise/projects/${encodeURIComponent(selectedProjectId)}/tasks`),
        apiRequest(`/api/enterprise/releases/${encodeURIComponent(selectedProjectId)}`),
        apiRequest(`/api/enterprise/ai/code-reviews?projectId=${encodeURIComponent(selectedProjectId)}`)
      ]);
      setTasks(tRes.tasks || []);
      setReleases(rRes.releases || []);
      setCodeReviews(crRes.reviews || []);
    } catch (err) {
      setError(err.message);
    }
  }, [selectedProjectId]);

  useEffect(() => { loadWorkspaceMeta(); }, [loadWorkspaceMeta]);
  useEffect(() => { loadProjectItems(); }, [loadProjectItems]);

  const runAction = async (fn) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message || 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="glass" style={{ padding: '1.15rem', borderRadius: '14px', border: '1px solid rgba(56,189,248,0.22)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={18} color="#38bdf8" /> Enterprise Engineering Workspace & AI Code Guard
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Attendance, task delivery, isolated static AI security reviews, and performance scorecard (strictly scoped to assigned projects)
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {projects.length > 0 && (
              <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)} style={{ padding: '0.45rem 0.65rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.projectName || p.project_name} ({p.id})</option>)}
              </select>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { loadWorkspaceMeta(); loadProjectItems(); }}>
              <RefreshCw size={13} /> Sync
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.85rem', flexWrap: 'wrap' }}>
          <input placeholder="Search assigned projects & tasks..." value={searchQ} onChange={(e) => setSearchQ(e.target.value)} style={{ flex: '1 1 220px', padding: '0.45rem 0.7rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
          <button type="button" className="btn btn-primary btn-sm" disabled={busy || !searchQ.trim()} onClick={() => runAction(async () => {
            const res = await apiRequest(`/api/enterprise/search?q=${encodeURIComponent(searchQ.trim())}`);
            setSearchOut(res.results);
          })}>
            <Search size={13} /> Search Assigned Scope
          </button>
        </div>
        {searchOut && (
          <div style={{ marginTop: '0.6rem', fontSize: '0.8rem', color: '#93c5fd' }}>
            Found {searchOut.projects?.length || 0} assigned project(s), {searchOut.tasks?.length || 0} task(s). (Personal payments/unassigned client billing stay isolated.)
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
          {[
            ['attendance', 'Attendance & Leave'],
            ['tasks', 'Tasks & Releases'],
            ['code-review', 'Isolated AI Code Reviewer'],
            ['ai-tools', 'AI PM, Risk & Engineering Tools'],
            ['analytics', 'My Performance Metrics']
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setSubTab(id); setError(''); setNotice(''); }} className={subTab === id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac' }}>{notice}</div>}

      {/* SUBTAB 1: ATTENDANCE & LEAVE */}
      {subTab === 'attendance' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Clock size={16} color="#38bdf8" /> Server-Verified Attendance</h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Check-in and check-out timestamps are recorded exclusively by server clock.</p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                await apiRequest('/api/enterprise/employee/attendance', { method: 'POST', body: JSON.stringify({ action: 'CHECK_IN', availabilityStatus: 'AVAILABLE' }) });
                setNotice('Checked in cleanly with server timestamp.');
                await loadWorkspaceMeta();
              })}>Check In Now</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                await apiRequest('/api/enterprise/employee/attendance', { method: 'POST', body: JSON.stringify({ action: 'CHECK_OUT' }) });
                setNotice('Checked out and working minutes logged.');
                await loadWorkspaceMeta();
              })}>Check Out Now</button>
            </div>
            {attendance.slice(0, 6).map((a) => (
              <div key={a.id} style={{ padding: '0.45rem', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.8rem' }}>
                <strong>{a.work_date}</strong> • In: {a.check_in_at?.slice(11, 19)} UTC {a.check_out_at ? `• Out: ${a.check_out_at.slice(11, 19)} (${a.working_minutes}m)` : '• Active'}
              </div>
            ))}
          </div>

          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><CalendarClock size={16} color="#a855f7" /> Leave Request</h4>
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              </div>
              <input placeholder="Leave reason..." value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !leaveForm.reason.trim()} onClick={() => runAction(async () => {
                await apiRequest('/api/enterprise/employee/leave', { method: 'POST', body: JSON.stringify(leaveForm) });
                setLeaveForm({ startDate: '', endDate: '', reason: '' });
                setNotice('Leave request submitted to Admin.');
                await loadWorkspaceMeta();
              })}>Submit Leave Request</button>
            </div>
            {leaves.slice(0, 5).map((lv) => (
              <div key={lv.id} style={{ padding: '0.45rem 0', fontSize: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {lv.start_date} to {lv.end_date}: {lv.reason} — <strong>{lv.status}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 2: TASKS & RELEASES */}
      {subTab === 'tasks' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><CheckSquare size={16} color="#38bdf8" /> Assigned Project Tasks</h4>
            {tasks.length === 0 ? <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>No tasks created for this project yet.</p> : tasks.map((t) => (
              <div key={t.id} style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(15,23,42,0.7)', marginBottom: '0.6rem', fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{t.title}</strong>
                  <span>{t.status} ({t.progress_percent || 0}%)</span>
                </div>
                <p style={{ margin: '0.3rem 0', color: 'var(--text-secondary)' }}>{t.instructions || t.description}</p>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="%"
                    value={taskUpdates[t.id]?.progressPercent ?? (t.progress_percent || 0)}
                    onChange={(e) => setTaskUpdates({ ...taskUpdates, [t.id]: { ...taskUpdates[t.id], progressPercent: Number(e.target.value) } })}
                    style={{ width: '70px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
                  />
                  <input
                    placeholder="Blocker / clarification note..."
                    value={taskUpdates[t.id]?.blockerNote ?? ''}
                    onChange={(e) => setTaskUpdates({ ...taskUpdates, [t.id]: { ...taskUpdates[t.id], blockerNote: e.target.value } })}
                    style={{ flex: '1 1 150px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => runAction(async () => {
                    const upd = taskUpdates[t.id] || {};
                    await apiRequest(`/api/enterprise/projects/${encodeURIComponent(selectedProjectId)}/tasks`, {
                      method: 'POST',
                      body: JSON.stringify({
                        taskId: t.id,
                        status: (upd.progressPercent ?? 0) >= 100 ? 'SUBMITTED' : 'IN_PROGRESS',
                        progressPercent: upd.progressPercent ?? t.progress_percent,
                        blockerNote: upd.blockerNote ?? t.blocker_note
                      })
                    });
                    setNotice(`Updated task "${t.title}".`);
                    await loadProjectItems();
                  })}>Update Task</button>
                </div>
              </div>
            ))}
          </div>

          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><GitBranch size={16} color="#4ade80" /> Release & Versioning Registry</h4>
            {releases.length === 0 ? <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>No release tags logged yet.</p> : releases.map((rel) => (
              <div key={rel.id} style={{ padding: '0.6rem', borderRadius: '8px', background: 'rgba(15,23,42,0.7)', marginBottom: '0.5rem', fontSize: '0.8rem' }}>
                <strong>{rel.version_tag}</strong> ({rel.branch}) {rel.is_active_release ? '• ACTIVE' : ''}
                <div style={{ color: 'var(--text-secondary)' }}>{rel.release_notes || 'Release checkpoint'}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: ISOLATED STATIC AI CODE REVIEWER */}
      {subTab === 'code-review' && (
        <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Code2 size={16} color="#38bdf8" /> Isolated Static AI Code Security & Quality Review</h4>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Non-executing static scanner: detects hardcoded API keys/secrets, SQL injection patterns, XSS sinks (`dangerouslySetInnerHTML`, `eval()`), and error-handling gaps.</p>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <input value={codeFileName} onChange={(e) => setCodeFileName(e.target.value)} placeholder="File path (e.g. src/api.js)" style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <textarea rows={5} value={codeContent} onChange={(e) => setCodeContent(e.target.value)} placeholder="Paste source code snapshot for isolated static review..." style={{ fontFamily: 'monospace', padding: '0.6rem', borderRadius: '8px', background: 'rgba(2,6,23,0.75)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.12)' }} />
            <div>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !selectedProjectId || !codeContent.trim()} onClick={() => runAction(async () => {
                await apiRequest('/api/enterprise/ai/code-review', {
                  method: 'POST',
                  body: JSON.stringify({ projectId: selectedProjectId, sourceLabel: 'Employee Pre-Submit Scan', files: [{ filename: codeFileName, content: codeContent }] })
                });
                setNotice('Isolated static AI code review completed cleanly.');
                await loadProjectItems();
              })}>Run Static AI Code Review</button>
            </div>
          </div>
          {codeReviews.slice(0, 4).map((cr) => (
            <div key={cr.id} style={{ marginTop: '0.75rem', padding: '0.75rem', borderRadius: '10px', background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem' }}>
              <strong>{cr.id}</strong> • Quality Score: <strong>{cr.qualityScore}/100</strong> • Status: <span style={{ color: cr.status === 'REJECTED' ? '#f87171' : '#38bdf8' }}>{cr.status}</span>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                {(cr.findings || []).map((f, idx) => <li key={idx}>[{f.severity}] {f.file}: {f.title} — {f.recommendation}</li>)}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* SUBTAB 4: AI PM, RISK & TOOLKIT */}
      {subTab === 'ai-tools' && (
        <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px', display: 'grid', gap: '0.85rem' }}>
          <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Bot size={16} color="#a855f7" /> AI Delivery & Engineering Assistants</h4>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => runAction(async () => {
              const r = await apiRequest('/api/enterprise/ai/project-manager', { method: 'POST', body: JSON.stringify({ projectId: selectedProjectId || null }) });
              setPmReports(r.reports || []);
            })}>Run AI Project Manager</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !selectedProjectId} onClick={() => runAction(async () => {
              const r = await apiRequest(`/api/enterprise/ai/risk/${encodeURIComponent(selectedProjectId)}`);
              setRiskData(r);
            })}>Explainable Risk Check</button>
            {['QA_TEST_CASE_GENERATOR', 'SPRINT_TASK_BREAKDOWN', 'RELEASE_NOTES_WRITER', 'SEO_UX_AUDIT_CHECKLIST'].map((tid) => (
              <button key={tid} type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                const r = await apiRequest('/api/enterprise/ai/toolkit', { method: 'POST', body: JSON.stringify({ toolId: tid, projectId: selectedProjectId }) });
                setToolkitOut(r);
              })}>{tid.replace(/_/g, ' ')}</button>
            ))}
          </div>

          {pmReports.map((rep) => (
            <div key={rep.projectId} style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(56,189,248,0.08)', fontSize: '0.82rem' }}>
              <strong>{rep.projectName}</strong> — Delay Estimate: {rep.estimatedDelayDays}d • Pending Tasks: {rep.metrics?.incompleteTasks}
              <div>Recommended Focus: {(rep.recommendedNextActions || []).join(' | ')}</div>
            </div>
          ))}
          {riskData && (
            <div style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(251,191,36,0.08)', fontSize: '0.82rem' }}>
              <ShieldAlert size={14} style={{ verticalAlign: 'middle' }} /> <strong>Risk {riskData.riskLevel}</strong> ({riskData.riskScore}/100) — {riskData.policyNote}
            </div>
          )}
          {toolkitOut && (
            <div style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(168,85,247,0.08)', fontSize: '0.82rem' }}>
              <strong>{toolkitOut.title}</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                {(toolkitOut.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 5: PERSONAL PERFORMANCE METRICS */}
      {subTab === 'analytics' && (
        <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Activity size={16} color="#4ade80" /> My Engineering Performance Metrics</h4>
          {perfMetrics.map((m) => (
            <div key={m.employeeId} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginTop: '0.5rem' }}>
              <div style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(15,23,42,0.75)' }}>Assigned Projects: <strong>{m.assignedProjects ?? 0}</strong></div>
              <div style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(15,23,42,0.75)' }}>Completed: <strong>{m.completedProjects ?? 0}</strong></div>
              <div style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(15,23,42,0.75)' }}>Tasks Completed: <strong>{m.completedTasks ?? 0}/{m.totalTasks ?? 0}</strong></div>
              <div style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(15,23,42,0.75)' }}>Quality Rating: <strong>{m.qualityRating ?? 'N/A'}</strong></div>
              <div style={{ padding: '0.75rem', borderRadius: '9px', background: 'rgba(15,23,42,0.75)' }}>Repo Approval Rate: <strong>{m.repoApprovalRatePercent ?? 100}%</strong></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
