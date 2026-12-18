import React, { useState, useEffect, useCallback } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/apiClient';
import ProjectPrivateChat from '../components/lifecycle/ProjectPrivateChat';
import { readFilesForUpload } from '../components/lifecycle/attachmentHelpers';
import EmployeeAiTasksPanel from '../components/ai-studio/EmployeeAiTasksPanel';
import EmployeeV2Panels from '../components/lifecycle/EmployeeV2Panels';
import EnterpriseEmployeeHub from '../components/enterprise/EnterpriseEmployeeHub';
import EmployeeDepartmentOs from '../components/os/EmployeeDepartmentOs';
import EmployeeTrainingAcademy from '../components/training/EmployeeTrainingAcademy';
import WorkspaceShell from '../components/workspace/WorkspaceShell';
import { getEmployeeNavigationGroups } from '../config/workspaceNavigation';
import { LuxuryScoreGauge, LuxuryBarChart } from '../components/charts/PremiumCharts';

const EMP_STATUS_OPTIONS = [
  'Assigned',
  'Planning',
  'In Development',
  'Testing',
  'Waiting for Admin Review'
];

export default function EmployeeDashboard() {
  const { currentUser, logout, navigateTo } = useApp();
  const [profile, setProfile] = useState(null);
  const [projects, setProjects] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState('workspace'); // 'workspace' | 'payments' | 'profile'
  const [loading, setLoading] = useState(true);

  const [empStatus, setEmpStatus] = useState('In Development');
  const [progressPct, setProgressPct] = useState(40);
  const [deliverableNotes, setDeliverableNotes] = useState('');
  const [deploymentUrl, setDeploymentUrl] = useState('');
  const [deliverableFiles, setDeliverableFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    try {
      const [profRes, prjRes, payRes] = await Promise.all([
        apiRequest('/api/employee/profile').catch(() => null),
        apiRequest('/api/lifecycle/projects'),
        apiRequest('/api/lifecycle/payouts').catch(() => ({ payouts: [] }))
      ]);
      if (profRes?.employee) setProfile(profRes.employee);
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
      setError(err.message || 'Unable to load employee workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  if (!currentUser || String(currentUser.role || '').toUpperCase() !== 'EMPLOYEE') {
    return (
      <div style={{ paddingTop: '6rem', paddingBottom: '8rem', color: '#fff', textAlign: 'center' }}>
        <div style={{ maxWidth: '460px', margin: '0 auto', backgroundColor: '#111827', border: '1px solid rgba(239,68,68,0.35)', borderRadius: '16px', padding: '2.5rem' }}>
          <Lock size={34} color="#ef4444" style={{ margin: '0 auto 1rem auto' }} />
          <h3>Employee Access Required</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginBottom: '1.5rem' }}>Sign in via Gmail OTP with your registered employee account.</p>
          <button type="button" onClick={() => navigateTo('login')} className="btn btn-primary btn-sm">Go to Sign In</button>
        </div>
      </div>
    );
  }

  const activeProject = projects.find((p) => p.id === selectedId) || projects[0] || null;
  const activeProjects = projects.filter((p) => p.status !== 'COMPLETED');
  const completedProjects = projects.filter((p) => p.status === 'COMPLETED');

  const handleUpdateProgress = async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = {
        employeeStatus: empStatus,
        progressPercent: progressPct
      };
      if (deliverableNotes.trim() || deploymentUrl.trim() || deliverableFiles.length > 0) {
        payload.deliverables = {
          notes: deliverableNotes.trim(),
          deploymentUrl: deploymentUrl.trim(),
          files: deliverableFiles
        };
      }
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/progress`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      if (res?.success) {
        setNotice('✓ Progress & deliverables submitted! Administrator has been notified.');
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

  const handleTaskToggle = async (taskId, nextStatus) => {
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

  return (
    <div style={{ paddingTop: '1.5rem', paddingBottom: '5rem', color: 'var(--text-main)', width: '100%' }}>
      <div style={{ width: '100%', maxWidth: '100%', padding: '0 clamp(0.75rem, 1.8vw, 1.75rem)', boxSizing: 'border-box' }}>
        {/* Header */}
        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(37,99,235,0.3)', borderRadius: '16px', padding: '2rem', marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <span className="badge badge-primary"><ShieldCheck size={12} /> Employee Workspace</span>
              <span style={{ fontSize: '0.78rem', color: '#22D3EE', fontFamily: 'var(--font-mono)' }}>{profile?.id || currentUser.workerId || currentUser.id}</span>
            </div>
            <h1 style={{ fontSize: '1.85rem', color: '#fff', fontWeight: 800, margin: 0 }}>Welcome, {profile?.name || currentUser.name}</h1>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginTop: '0.35rem' }}>
              Active Assigned: <strong>{activeProjects.length}</strong> • Completed: <strong>{completedProjects.length}</strong> • Rating: <strong>{profile?.performanceRating || 4.8} ★</strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={loadWorkspace} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}><RefreshCw size={13} /> Refresh</button>
            <button type="button" onClick={logout} className="btn btn-outline btn-sm" style={{ color: '#f87171', borderColor: '#f87171' }}>Log Out</button>
          </div>
        </div>

        {error && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem', marginBottom: '1rem' }}>{error}</div>}
        {notice && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem', marginBottom: '1rem' }}>{notice}</div>}

        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>Loading workspace...</div>
        ) : (
          <WorkspaceShell
            groups={getEmployeeNavigationGroups({ projectsCount: projects.length, payoutsCount: payouts.length })}
            activeId={tab}
            onSelect={setTab}
          >
            {tab === 'workspace' && (
              projects.length === 0 ? (
                <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: '#0c111e', borderRadius: '16px', color: '#94a3b8' }}>
                  No projects assigned to you yet. You will be notified via email and in-app alerts when the Administrator assigns a project.
                </div>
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
                        className={p.id === activeProject?.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                      >
                        {p.projectName} ({p.status})
                      </button>
                    ))}
                  </div>

                  {activeProject && (
                    <>
                      {/* White Luxury Project Progress & Tasks Telemetry */}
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

                      {/* Project Overview & Strict Isolation Notice */}
                      <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.5rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                          <div>
                            <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{activeProject.id} • {activeProject.projectCategory}</span>
                            <h2 style={{ color: '#fff', fontSize: '1.35rem', margin: '0.25rem 0' }}>{activeProject.projectName}</h2>
                            <div style={{ fontSize: '0.82rem', color: '#94a3b8', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                              <span><Clock size={13} /> Deadline: <strong style={{ color: '#fff' }}>{activeProject.expectedDeliveryDate || 'TBD'}</strong></span>
                              <span>Assigned Status: <strong style={{ color: '#22D3EE' }}>{activeProject.employeeStatus}</strong></span>
                              <span>Your Share Allocation: <strong style={{ color: '#10b981' }}>₹{Number(activeProject.employeeShareInr || 0).toLocaleString('en-IN')}</strong></span>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span className="badge badge-primary">{activeProject.progressPercent}% Complete</span>
                          </div>
                        </div>

                        {activeProject.approvedSummaryForEmployee && (
                          <div style={{ padding: '0.85rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '10px', fontSize: '0.84rem', color: '#cbd5e1', marginBottom: '0.85rem' }}>
                            <strong>Approved Project Description:</strong> {activeProject.approvedSummaryForEmployee}
                          </div>
                        )}
                        {activeProject.adminInstructions && (
                          <div style={{ padding: '0.85rem', backgroundColor: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.35)', borderRadius: '10px', fontSize: '0.84rem', color: '#bfdbfe', marginBottom: '0.85rem' }}>
                            <strong>Admin Instructions:</strong> {activeProject.adminInstructions}
                          </div>
                        )}
                        {activeProject.specifications?.specDocumentMarkdown && (
                          <details style={{ marginTop: '0.5rem' }}>
                            <summary style={{ cursor: 'pointer', color: '#22D3EE', fontSize: '0.84rem', fontWeight: 700 }}>
                              <FileText size={14} /> View Approved Technical Specifications Document
                            </summary>
                            <pre style={{ whiteSpace: 'pre-wrap', padding: '1rem', backgroundColor: '#070a12', borderRadius: '10px', color: '#cbd5e1', fontSize: '0.78rem', marginTop: '0.5rem' }}>
                              {activeProject.specifications.specDocumentMarkdown}
                            </pre>
                          </details>
                        )}
                      </div>

                      {/* Tasks & Progress Submission */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
                          <h4 style={{ color: '#fff', fontSize: '1.02rem', marginBottom: '0.85rem' }}>Assigned Tasks & Progress Update</h4>

                          {(activeProject.tasks || []).length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem' }}>
                              {activeProject.tasks.map((t) => (
                                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0.75rem', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '8px', fontSize: '0.8rem' }}>
                                  <span style={{ color: '#fff' }}>{t.title}</span>
                                  <select className="form-control" style={{ width: '130px', padding: '0.25rem 0.4rem', fontSize: '0.74rem', backgroundColor: '#090d18', color: '#fff' }} value={t.status} onChange={(e) => handleTaskToggle(t.id, e.target.value)}>
                                    <option value="TODO">TODO</option>
                                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                                    <option value="SUBMITTED">SUBMITTED</option>
                                  </select>
                                </div>
                              ))}
                            </div>
                          )}

                          <form onSubmit={handleUpdateProgress} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <div>
                              <label className="form-label" style={{ fontSize: '0.78rem' }}>Development Stage</label>
                              <select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={empStatus} onChange={(e) => setEmpStatus(e.target.value)}>
                                {EMP_STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                              </select>
                            </div>
                            <div>
                              <label className="form-label" style={{ fontSize: '0.78rem' }}>Progress ({progressPct}%)</label>
                              <input type="range" min={0} max={95} value={progressPct} onChange={(e) => setProgressPct(Number(e.target.value))} style={{ width: '100%' }} />
                            </div>
                            <input className="form-control" placeholder="Staging / Deployment URL (optional)" value={deploymentUrl} onChange={(e) => setDeploymentUrl(e.target.value)} />
                            <textarea rows={2} className="form-control" placeholder="Deliverable summary or technical difficulty report..." value={deliverableNotes} onChange={(e) => setDeliverableNotes(e.target.value)} />
                            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', alignSelf: 'flex-start', gap: '0.35rem' }}>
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
                            <button type="submit" disabled={saving} className="btn btn-primary btn-sm" style={{ gap: '0.35rem' }}>
                              <Send size={14} /> {saving ? 'Submitting...' : 'Save Progress & Submit Work for Review'}
                            </button>
                          </form>
                        </div>

                        {/* Strictly Isolated Admin <-> Employee Private Chat */}
                        <ProjectPrivateChat
                          projectId={activeProject.id}
                          channelType="ADMIN_EMPLOYEE"
                          title="Private Internal Chat: You ↔ Admin"
                          currentUserEmail={currentUser.email}
                        />
                      </div>

                      {/* GitHub Repo Verification Submission & Payout Requests */}
                      <EmployeeV2Panels activeProject={activeProject} projects={projects} onUpdated={loadWorkspace} />
                    </>
                  )}
                </div>
              )
            )}

            {tab === 'ai-tasks' && <EmployeeAiTasksPanel currentUserEmail={currentUser.email} />}

            {tab === 'enterprise-hub' && <EnterpriseEmployeeHub projects={projects} />}

            {tab === 'department-os' && <EmployeeDepartmentOs />}

            {tab === 'training-academy' && <EmployeeTrainingAcademy />}

            {tab === 'payments' && (
              <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.5rem' }}>
                <h3 style={{ color: '#fff', fontSize: '1.15rem', marginBottom: '1rem' }}>My Payment Records (30% Policy Share)</h3>
                {payouts.length === 0 ? (
                  <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>No payout disbursements recorded yet. Payouts become eligible after client approval and admin verification.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {payouts.map((pay) => (
                      <div key={pay.id} style={{ padding: '0.85rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.84rem' }}>
                        <div>
                          <strong style={{ color: '#fff' }}>₹{Number(pay.payout_amount_inr).toLocaleString('en-IN')}</strong>
                          <span style={{ color: '#94a3b8', marginLeft: '0.5rem' }}>({pay.project_id} • {pay.employee_share_percent}% share)</span>
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{pay.transaction_reference}</span>
                        <span className="badge badge-success"><CheckCircle2 size={12} /> {pay.payout_status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'profile' && profile && (
              <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.5rem', maxWidth: '680px' }}>
                <h3 style={{ color: '#fff', fontSize: '1.15rem', marginBottom: '0.75rem' }}>Employee Profile & Verified Skills</h3>
                <div style={{ fontSize: '0.86rem', color: '#cbd5e1', lineHeight: 1.7 }}>
                  <div><strong>Name:</strong> {profile.name}</div>
                  <div><strong>Email:</strong> {profile.email}</div>
                  <div><strong>Education:</strong> {profile.education || 'N/A'}</div>
                  <div><strong>Experience:</strong> {profile.experienceYears} years</div>
                  <div><strong>Skills:</strong> {(profile.skills || []).join(', ') || 'None listed'}</div>
                  <div><strong>Availability:</strong> <span className="badge badge-primary">{profile.availabilityStatus}</span></div>
                </div>
              </div>
            )}
          </WorkspaceShell>
        )}
      </div>
    </div>
  );
}
