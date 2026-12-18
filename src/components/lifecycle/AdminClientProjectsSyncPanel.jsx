import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FolderGit2,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { EnterpriseBadge, EnterpriseCard, EnterpriseEmptyState, EnterpriseStatCard } from '../ui/EnterpriseUi';

export default function AdminClientProjectsSyncPanel({ activeEmployees = [] }) {
  const [projects, setProjects] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Editable workspace fields for active project
  const [repoUrl, setRepoUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [assignedEmpEmail, setAssignedEmpEmail] = useState('');
  const [projectStatus, setProjectStatus] = useState('IN_PROGRESS');
  const [progressPercent, setProgressPercent] = useState(5);
  const [adminNote, setAdminNote] = useState('');

  // Direct Admin Daily Update form
  const [updTitle, setUpdTitle] = useState('');
  const [updSummary, setUpdSummary] = useState('');
  const [updPct, setUpdPct] = useState(25);
  const [editingUpdateId, setEditingUpdateId] = useState('');
  const [editingSummary, setEditingSummary] = useState('');

  const syncForm = (p) => {
    if (!p) return;
    setRepoUrl(p.companyRepoUrl || '');
    setPreviewUrl(p.vercelPreviewUrl || '');
    setAssignedEmpEmail(p.assignedEmployeeEmail || '');
    setProjectStatus(p.status || 'IN_PROGRESS');
    setProgressPercent(Number(p.progressPercent || 0));
    setAdminNote(p.adminInstructions || '');
    setUpdPct(Number(p.progressPercent || 0));
  };

  const loadProjects = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest('/api/coordination/admin/client-projects');
      const list = Array.isArray(res?.projects) ? res.projects : [];
      setProjects(list);
      const next = list.find((x) => x.id === selectedId) || list[0] || null;
      if (next) {
        setSelectedId(next.id);
        syncForm(next);
      }
    } catch (err) {
      setError(err.message || 'Could not load client projects.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const active = projects.find((p) => p.id === selectedId) || projects[0] || null;

  const handleSelectRow = (p) => {
    setSelectedId(p.id);
    setEditingUpdateId('');
    syncForm(p);
  };

  const handleVerifyRupee = async (p) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest(`/api/coordination/admin/client-projects/${encodeURIComponent(p.id)}/verify-rupee`, {
        method: 'POST',
        body: JSON.stringify({ decision: 'APPROVE', companyRepoUrl: repoUrl })
      });
      if (res?.success) {
        setNotice(`✓ ₹1 Payment Verified & Dashboard unlocked for ${p.clientEmail} (${p.projectName}).`);
        await loadProjects();
      }
    } catch (err) {
      setError(err.message || 'Could not verify ₹1 payment.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWorkspace = async (e) => {
    e.preventDefault();
    if (!active) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest(`/api/coordination/admin/client-projects/${encodeURIComponent(active.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          companyRepoUrl: repoUrl,
          vercelPreviewUrl: previewUrl,
          assignedEmployeeEmail: assignedEmpEmail,
          status: projectStatus,
          progressPercent: Number(progressPercent),
          adminInstructions: adminNote,
          notifyClient: true
        })
      });
      if (res?.success) {
        setNotice('✓ Client project updated (Repo URL, Employee assignment & progress synced to Client Dashboard + Email).');
        await loadProjects();
      }
    } catch (err) {
      setError(err.message || 'Could not save project workspace changes.');
    } finally {
      setBusy(false);
    }
  };

  const handlePostUpdate = async (e) => {
    e.preventDefault();
    if (!active) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest(`/api/coordination/admin/client-projects/${encodeURIComponent(active.id)}/daily-updates`, {
        method: 'POST',
        body: JSON.stringify({
          stageLabel: updTitle || `Founder Update • ${new Date().toISOString().slice(0, 10)}`,
          explanation: updSummary,
          progressPercent: Number(updPct),
          notifyClient: true
        })
      });
      if (res?.success) {
        setNotice(`✓ Daily update published & emailed to ${active.clientEmail}.`);
        setUpdTitle('');
        setUpdSummary('');
        await loadProjects();
      }
    } catch (err) {
      setError(err.message || 'Could not publish daily update.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditUpdate = async (updateId) => {
    if (!active) return;
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest(
        `/api/coordination/admin/client-projects/${encodeURIComponent(active.id)}/daily-updates/${encodeURIComponent(updateId)}`,
        { method: 'PUT', body: JSON.stringify({ explanation: editingSummary }) }
      );
      if (res?.success) {
        setEditingUpdateId('');
        setNotice('✓ Daily update edited directly on Client Dashboard.');
        await loadProjects();
      }
    } catch (err) {
      setError(err.message || 'Could not edit daily update.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUpdate = async (updateId) => {
    if (!active) return;
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest(
        `/api/coordination/admin/client-projects/${encodeURIComponent(active.id)}/daily-updates/${encodeURIComponent(updateId)}`,
        { method: 'DELETE' }
      );
      if (res?.success) {
        setNotice('Daily update removed.');
        await loadProjects();
      }
    } catch (err) {
      setError(err.message || 'Could not delete update.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="kav-ent-hero" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: '1.3rem', margin: 0 }}>Client ₹1 Projects, GitHub Repos & Daily Updates</h2>
          <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: '0.25rem 0 0' }}>
            Verify client ₹1 UTR payments, attach GitHub Repositories, assign working employees, and edit daily updates live.
          </p>
        </div>
        <button type="button" onClick={loadProjects} className="kav-ent-btn kav-ent-btn-secondary">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <div style={{ padding: '0.8rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.45)', color: '#fca5a5', fontSize: '0.86rem' }}>{error}</div>}
      {notice && <div style={{ padding: '0.8rem 1rem', borderRadius: 10, background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.45)', color: '#6ee7b7', fontSize: '0.86rem' }}>{notice}</div>}

      <div className="kav-ent-kpi-strip">
        <EnterpriseStatCard label="Total Client Projects" value={projects.length} icon={FolderGit2} tone="blue" />
        <EnterpriseStatCard label="₹1 Verified & Live" value={projects.filter((p) => p.rupeeUnlocked).length} icon={CheckCircle2} tone="emerald" />
        <EnterpriseStatCard label="Awaiting ₹1 Verification" value={projects.filter((p) => !p.rupeeUnlocked).length} icon={ShieldCheck} tone="amber" />
        <EnterpriseStatCard label="Active Staff" value={activeEmployees.length} icon={UserCheck} tone="indigo" />
      </div>

      {loading ? (
        <EnterpriseCard title="Loading client projects..." />
      ) : projects.length === 0 ? (
        <EnterpriseEmptyState
          icon={FolderGit2}
          title="No Client Projects Yet"
          description="Real-time records appear here automatically as clients log in, select a project, and pay ₹1."
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 1fr) minmax(360px, 2fr)', gap: '1.1rem', alignItems: 'start' }}>
          <EnterpriseCard title={`Projects (${projects.length})`} subtitle="Select a project to manage">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectRow(p)}
                  className="kav-ent-card-soft"
                  style={{
                    textAlign: 'left',
                    padding: '0.8rem',
                    cursor: 'pointer',
                    border: active?.id === p.id ? '1px solid rgba(56,189,248,0.65)' : '1px solid rgba(255,255,255,0.08)',
                    background: active?.id === p.id ? 'rgba(37,99,235,0.14)' : undefined
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <strong style={{ color: '#fff', fontSize: '0.9rem' }}>{p.projectName}</strong>
                    <EnterpriseBadge tone={p.rupeeUnlocked ? 'emerald' : 'amber'}>
                      {p.rupeeUnlocked ? `${p.progressPercent}%` : '₹1 Pending'}
                    </EnterpriseBadge>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                    {p.clientEmail}
                  </div>
                  {p.rupeeUtr && !p.rupeeUnlocked && (
                    <div style={{ fontSize: '0.74rem', color: '#fbbf24', marginTop: '0.2rem' }}>UTR: {p.rupeeUtr}</div>
                  )}
                </button>
              ))}
            </div>
          </EnterpriseCard>

          {active && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {!active.rupeeUnlocked && (
                <EnterpriseCard
                  title={`Verify ₹1 Onboarding Payment (${active.projectName})`}
                  subtitle={`Client: ${active.clientEmail} • Submitted UTR: ${active.rupeeUtr || 'Not submitted yet'}`}
                  actions={
                    <button type="button" disabled={busy} onClick={() => handleVerifyRupee(active)} className="kav-ent-btn kav-ent-btn-primary">
                      <ShieldCheck size={14} /> Verify ₹1 & Unlock Client Dashboard
                    </button>
                  }
                />
              )}

              <EnterpriseCard
                title={`Manage Repo, Employee & Status — ${active.projectName}`}
                subtitle="Changes save immediately to Client's Dedicated Dashboard."
              >
                <form onSubmit={handleSaveWorkspace} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.8rem' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>GitHub Repository URL</label>
                    <input
                      className="kav-ent-input"
                      placeholder="https://github.com/karthikhruth11-hash/client-project"
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Live Preview URL (Optional)</label>
                    <input
                      className="kav-ent-input"
                      placeholder="https://preview.vercel.app"
                      value={previewUrl}
                      onChange={(e) => setPreviewUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Assign Employee</label>
                    <select className="kav-ent-select" value={assignedEmpEmail} onChange={(e) => setAssignedEmpEmail(e.target.value)}>
                      <option value="">Founder Direct / Unassigned</option>
                      {activeEmployees.map((emp) => (
                        <option key={emp.email} value={emp.email}>
                          {emp.name} ({emp.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Status</label>
                    <select className="kav-ent-select" value={projectStatus} onChange={(e) => setProjectStatus(e.target.value)}>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="REVIEW">REVIEW</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Progress ({progressPercent}%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="kav-ent-input"
                      value={progressPercent}
                      onChange={(e) => setProgressPercent(Number(e.target.value))}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.3rem' }}>Visible Note to Client</label>
                    <input
                      className="kav-ent-input"
                      placeholder="Milestone notes or repository instructions..."
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={busy} className="kav-ent-btn kav-ent-btn-primary">
                      <Save size={14} /> Save & Email Client
                    </button>
                  </div>
                </form>
              </EnterpriseCard>

              <EnterpriseCard
                title="Daily Updates Feed (Post or Edit Directly)"
                subtitle="Employee daily submissions and your Founder updates appear here in real time."
              >
                <form onSubmit={handlePostUpdate} style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: '0.65rem', marginBottom: '1rem' }}>
                  <input
                    className="kav-ent-input"
                    placeholder="Update title (e.g. Authentication & API Integrated)"
                    value={updTitle}
                    onChange={(e) => setUpdTitle(e.target.value)}
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="kav-ent-input"
                    value={updPct}
                    onChange={(e) => setUpdPct(Number(e.target.value))}
                  />
                  <textarea
                    className="kav-ent-textarea"
                    style={{ gridColumn: '1 / -1' }}
                    rows={2}
                    required
                    placeholder="Write today's daily update summary..."
                    value={updSummary}
                    onChange={(e) => setUpdSummary(e.target.value)}
                  />
                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={busy} className="kav-ent-btn kav-ent-btn-primary">
                      <Send size={14} /> Post Daily Update & Email Client
                    </button>
                  </div>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {(active.dailyUpdates || []).map((u) => (
                    <div key={u.id} className="kav-ent-card-soft" style={{ padding: '0.85rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong style={{ color: '#fff', fontSize: '0.88rem' }}>
                          {u.stageLabel} • {u.progressPercent}% ({u.createdByEmail})
                        </strong>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUpdateId(u.id);
                              setEditingSummary(u.explanation);
                            }}
                            className="kav-ent-btn kav-ent-btn-secondary"
                            style={{ padding: '0.28rem 0.55rem', fontSize: '0.75rem' }}
                          >
                            <Edit3 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUpdate(u.id)}
                            className="kav-ent-btn kav-ent-btn-danger"
                            style={{ padding: '0.28rem 0.55rem', fontSize: '0.75rem' }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      {editingUpdateId === u.id ? (
                        <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                          <input
                            className="kav-ent-input"
                            value={editingSummary}
                            onChange={(e) => setEditingSummary(e.target.value)}
                          />
                          <button type="button" onClick={() => handleSaveEditUpdate(u.id)} className="kav-ent-btn kav-ent-btn-primary">
                            Save
                          </button>
                        </div>
                      ) : (
                        <p style={{ color: '#cbd5e1', fontSize: '0.84rem', margin: '0.35rem 0 0' }}>{u.explanation}</p>
                      )}
                    </div>
                  ))}
                </div>
              </EnterpriseCard>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
