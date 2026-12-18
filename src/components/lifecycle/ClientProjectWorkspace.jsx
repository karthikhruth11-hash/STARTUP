import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  Rocket,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { BUSINESS_CONFIG } from '../../config/businessConfig';
import { EnterpriseBadge, EnterpriseCard, EnterpriseEmptyState, EnterpriseStatCard } from '../ui/EnterpriseUi';

const PROJECT_PRESETS = [
  { name: 'Business Website & Admin Panel', category: 'Website Development' },
  { name: 'SaaS / Custom Web Application', category: 'Full-Stack Web Platform' },
  { name: 'AI Chatbot & Automation System', category: 'AI & Automation' },
  { name: 'E-Commerce Store & UPI Checkout', category: 'E-Commerce Platform' }
];

export default function ClientProjectWorkspace({
  mode = 'select', // 'select' | 'dashboard'
  onSwitchMode = null,
  onCountChange = null
}) {
  const [projects, setProjects] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [projectName, setProjectName] = useState('');
  const [projectCategory, setProjectCategory] = useState('Full-Stack Web Platform');
  const [projectBrief, setProjectBrief] = useState('');
  const [utrByProject, setUtrByProject] = useState({});

  const loadProjects = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest('/api/coordination/client-projects');
      const list = Array.isArray(res?.projects) ? res.projects : [];
      setProjects(list);
      if (onCountChange) {
        onCountChange(list.filter((p) => p.rupeeUnlocked).length);
      }
      if (list.length > 0) {
        setSelectedId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0].id));
      }
    } catch (err) {
      setError(err.message || 'Could not load project workspace.');
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleSelectProject = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/coordination/client-projects/select', {
        method: 'POST',
        body: JSON.stringify({ projectName, projectCategory, projectBrief })
      });
      if (res?.success && res.project) {
        setNotice(`Project "${res.project.projectName}" registered. Pay ₹1 via UPI and enter your UTR below to unlock your Dedicated Project Dashboard.`);
        setSelectedId(res.project.id);
        setProjectName('');
        setProjectBrief('');
        await loadProjects();
      }
    } catch (err) {
      setError(err.message || 'Could not create project entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitUtr = async (projectId) => {
    const utr = String(utrByProject[projectId] || '').trim();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest(`/api/coordination/client-projects/${encodeURIComponent(projectId)}/submit-utr`, {
        method: 'POST',
        body: JSON.stringify({ utrNumber: utr })
      });
      if (res?.success) {
        setNotice('₹1 UTR submitted cleanly. Once Administrator confirms payment, your Dedicated Project Dashboard unlocks immediately.');
        await loadProjects();
      }
    } catch (err) {
      setError(err.message || 'Could not submit UTR.');
    } finally {
      setBusy(false);
    }
  };

  const unlockedProjects = projects.filter((p) => p.rupeeUnlocked);
  const pendingProjects = projects.filter((p) => !p.rupeeUnlocked);
  const activeProject = projects.find((p) => p.id === selectedId) || unlockedProjects[0] || projects[0] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="kav-ent-hero" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: '1.3rem', margin: 0 }}>
            {mode === 'select' ? '1. Select Your Project & Verify ₹1' : '2. Dedicated Client Project Dashboard'}
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.86rem', margin: '0.25rem 0 0' }}>
            {mode === 'select'
              ? 'Choose a project scope and complete ₹1 onboarding verification to unlock live progress, GitHub repository access, and daily updates.'
              : 'Live repository access, daily updates written by your assigned developer, and direct Admin updates synchronized with email notifications.'}
          </p>
        </div>
        <button type="button" onClick={loadProjects} className="kav-ent-btn kav-ent-btn-secondary">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div style={{ padding: '0.8rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.45)', color: '#fca5a5', fontSize: '0.86rem' }}>
          {error}
        </div>
      )}
      {notice && (
        <div style={{ padding: '0.8rem 1rem', borderRadius: 10, background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.45)', color: '#6ee7b7', fontSize: '0.86rem' }}>
          {notice}
        </div>
      )}

      {mode === 'select' && (
        <>
          <EnterpriseCard
            title="Start a Project (₹1 Onboarding Verification)"
            subtitle="Pick a quick template below or enter your custom project name."
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
              {PROJECT_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setProjectName(preset.name);
                    setProjectCategory(preset.category);
                  }}
                  className="kav-ent-btn kav-ent-btn-secondary"
                  style={{ fontSize: '0.78rem', padding: '0.45rem 0.75rem' }}
                >
                  + {preset.name}
                </button>
              ))}
            </div>

            <form onSubmit={handleSelectProject} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>Project Name *</label>
                <input
                  className="kav-ent-input"
                  required
                  placeholder="e.g. KAVRON Analytics Web App"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>Category</label>
                <select
                  className="kav-ent-select"
                  value={projectCategory}
                  onChange={(e) => setProjectCategory(e.target.value)}
                >
                  <option value="Full-Stack Web Platform">Full-Stack Web Platform</option>
                  <option value="Website Development">Website Development</option>
                  <option value="AI & Automation">AI & Automation</option>
                  <option value="E-Commerce Platform">E-Commerce Platform</option>
                  <option value="Mobile Application">Mobile Application</option>
                </select>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>Brief Requirement (Optional)</label>
                <textarea
                  className="kav-ent-textarea"
                  rows={2}
                  placeholder="Describe your key goal or features..."
                  value={projectBrief}
                  onChange={(e) => setProjectBrief(e.target.value)}
                />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" disabled={busy} className="kav-ent-btn kav-ent-btn-primary">
                  <Rocket size={15} /> {busy ? 'Creating...' : 'Select Project & Generate ₹1 Payment'}
                </button>
              </div>
            </form>
          </EnterpriseCard>

          {pendingProjects.length > 0 && (
            <EnterpriseCard
              title={`Pending ₹1 Verification (${pendingProjects.length})`}
              subtitle={`Pay ₹1 via UPI ID ${BUSINESS_CONFIG.upiId} (${BUSINESS_CONFIG.upiPayeeName || 'KAVRON'}) and enter your UTR reference below.`}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {pendingProjects.map((p) => (
                  <div key={p.id} className="kav-ent-card-soft" style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <strong style={{ color: '#fff', fontSize: '0.96rem' }}>{p.projectName}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                          {p.id} • {p.projectCategory} • Entry Fee: ₹1
                        </div>
                      </div>
                      <EnterpriseBadge tone={p.rupeeUtr ? 'amber' : 'neutral'}>
                        {p.rupeeUtr ? `UTR Submitted (${p.rupeeUtr})` : 'Awaiting ₹1 UTR'}
                      </EnterpriseBadge>
                    </div>

                    <div style={{ marginTop: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', color: '#cbd5e1', padding: '0.35rem 0.6rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(56,189,248,0.22)' }}>
                        <QrCode size={14} color="#38bdf8" /> UPI: <strong>{BUSINESS_CONFIG.upiId}</strong> (₹1)
                      </span>
                      <input
                        className="kav-ent-input"
                        style={{ flex: 1, minWidth: 210 }}
                        placeholder={p.rupeeUtr ? `Submitted: ${p.rupeeUtr}` : 'Enter 12-digit UPI UTR Reference'}
                        value={utrByProject[p.id] ?? p.rupeeUtr ?? ''}
                        onChange={(e) => setUtrByProject((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSubmitUtr(p.id)}
                        className="kav-ent-btn kav-ent-btn-primary"
                      >
                        <ShieldCheck size={14} /> Submit ₹1 UTR
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </EnterpriseCard>
          )}

          {unlockedProjects.length > 0 && (
            <EnterpriseCard
              title={`Unlocked Projects Ready (${unlockedProjects.length})`}
              subtitle="Your ₹1 verification is complete. Open your Dedicated Project Dashboard to track daily updates and your GitHub repository."
              actions={
                onSwitchMode && (
                  <button type="button" onClick={() => onSwitchMode('live-dashboard')} className="kav-ent-btn kav-ent-btn-primary">
                    <ExternalLink size={14} /> Open Dedicated Project Dashboard
                  </button>
                )
              }
            >
              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                {unlockedProjects.map((p) => (
                  <div key={p.id} className="kav-ent-card-soft" style={{ padding: '0.85rem 1rem', minWidth: 240, flex: '1 1 240px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#fff' }}>{p.projectName}</strong>
                      <EnterpriseBadge tone="emerald">Unlocked</EnterpriseBadge>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                      Progress: {p.progressPercent}% • Updates: {p.dailyUpdates?.length || 0}
                    </div>
                  </div>
                ))}
              </div>
            </EnterpriseCard>
          )}
        </>
      )}

      {mode === 'dashboard' && (
        <>
          {loading ? (
            <EnterpriseCard title="Loading Project Workspace..." />
          ) : unlockedProjects.length === 0 ? (
            <EnterpriseEmptyState
              icon={Lock}
              title="Dedicated Project Dashboard Locked"
              description={
                pendingProjects.length > 0
                  ? 'Your project is selected. Once your ₹1 UPI UTR is verified by Administrator, this dashboard unlocks immediately.'
                  : 'Select a project and complete ₹1 onboarding verification first to unlock your live repository and daily updates.'
              }
              action={
                onSwitchMode && (
                  <button type="button" onClick={() => onSwitchMode('consultancy')} className="kav-ent-btn kav-ent-btn-primary">
                    Select Project & Pay ₹1
                  </button>
                )
              }
            />
          ) : (
            <>
              {unlockedProjects.length > 1 && (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {unlockedProjects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedId(p.id)}
                      className={`kav-ent-btn ${activeProject?.id === p.id ? 'kav-ent-btn-primary' : 'kav-ent-btn-secondary'}`}
                    >
                      {p.projectName} ({p.progressPercent}%)
                    </button>
                  ))}
                </div>
              )}

              {activeProject && (
                <>
                  <div className="kav-ent-kpi-strip">
                    <EnterpriseStatCard label="Project Status" value={activeProject.status} hint={activeProject.projectCategory} icon={Rocket} tone="blue" />
                    <EnterpriseStatCard label="Completion" value={`${activeProject.progressPercent}%`} hint={`${activeProject.dailyUpdates?.length || 0} daily updates`} icon={CheckCircle2} tone="emerald" />
                    <EnterpriseStatCard label="Assigned Engineer" value={activeProject.assignedEmployeeName || 'Founder / Team'} hint={activeProject.assignedEmployeeId || 'Direct'} icon={UserCheck} tone="indigo" />
                    <EnterpriseStatCard label="Email Sync" value="Active" hint="Updates sent to your inbox" icon={Mail} tone="amber" />
                  </div>

                  <EnterpriseCard
                    title={activeProject.projectName}
                    subtitle={`Project ID: ${activeProject.id} • Verified ₹1 Onboarding (${activeProject.receiptNumber || 'Confirmed'})`}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                      <div className="kav-ent-card-soft" style={{ padding: '1rem' }}>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
                          <FolderGit2 size={15} color="#38bdf8" /> GitHub Repository
                        </div>
                        {activeProject.companyRepoUrl ? (
                          <a
                            href={activeProject.companyRepoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="kav-ent-btn kav-ent-btn-primary"
                            style={{ width: '100%', justifyContent: 'center', textDecoration: 'none' }}
                          >
                            <GitBranch size={14} /> Open Repository <ExternalLink size={13} />
                          </a>
                        ) : (
                          <div style={{ color: '#cbd5e1', fontSize: '0.84rem' }}>
                            Repository URL will appear here as soon as Administrator attaches it.
                          </div>
                        )}
                      </div>

                      <div className="kav-ent-card-soft" style={{ padding: '1rem' }}>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
                          <ExternalLink size={15} color="#10b981" /> Live Staging / Preview Link
                        </div>
                        {activeProject.vercelPreviewUrl ? (
                          <a
                            href={activeProject.vercelPreviewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="kav-ent-btn kav-ent-btn-secondary"
                            style={{ width: '100%', justifyContent: 'center', textDecoration: 'none' }}
                          >
                            Open Live Preview <ExternalLink size={13} />
                          </a>
                        ) : (
                          <div style={{ color: '#cbd5e1', fontSize: '0.84rem' }}>
                            Staging preview URL will be linked once deployment starts.
                          </div>
                        )}
                      </div>
                    </div>

                    {activeProject.adminInstructions && (
                      <div className="kav-ent-card-soft" style={{ marginTop: '0.9rem', padding: '0.85rem 1rem' }}>
                        <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: '0.2rem' }}>Administrator Note</div>
                        <div style={{ fontSize: '0.88rem', color: '#e2e8f0' }}>{activeProject.adminInstructions}</div>
                      </div>
                    )}
                  </EnterpriseCard>

                  <EnterpriseCard
                    title="Daily Project Updates"
                    subtitle="Real-time daily progress written by your developer and Administrator (automatically sent to your email)."
                  >
                    {(!activeProject.dailyUpdates || activeProject.dailyUpdates.length === 0) ? (
                      <div style={{ color: '#94a3b8', fontSize: '0.86rem' }}>
                        No daily updates posted yet. You will receive an automatic email whenever an update is published.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {activeProject.dailyUpdates.map((upd) => (
                          <div key={upd.id} className="kav-ent-card-soft" style={{ padding: '0.95rem 1rem', borderLeft: '3px solid #38bdf8' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                              <strong style={{ color: '#fff', fontSize: '0.92rem' }}>{upd.stageLabel}</strong>
                              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                                <EnterpriseBadge tone="blue">{upd.progressPercent}% Complete</EnterpriseBadge>
                                <EnterpriseBadge tone={upd.createdByRole === 'ADMIN' ? 'amber' : 'emerald'}>
                                  {upd.createdByRole === 'ADMIN' ? 'Admin' : 'Engineer'}
                                </EnterpriseBadge>
                              </div>
                            </div>
                            <p style={{ color: '#e2e8f0', fontSize: '0.86rem', margin: '0.45rem 0', lineHeight: 1.5 }}>
                              {upd.explanation}
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.74rem', color: '#94a3b8' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                <Clock size={12} /> {new Date(upd.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                              </span>
                              {upd.previewUrl && (
                                <a href={upd.previewUrl} target="_blank" rel="noreferrer" style={{ color: '#38bdf8', textDecoration: 'none' }}>
                                  Open Link ↗
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </EnterpriseCard>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
