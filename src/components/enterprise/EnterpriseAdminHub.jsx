import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  Bot,
  Code2,
  DollarSign,
  Download,
  ExternalLink,
  FileCheck2,
  GitBranch,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  LuxuryBarChart,
  LuxuryDonutChart
} from '../charts/PremiumCharts';

const STAGE_OPTIONS = [
  'PROJECT_CREATED',
  'CONSULTATION_COMPLETED',
  'REQUIREMENTS_APPROVED',
  'QUOTATION_APPROVED',
  'EMPLOYEE_ASSIGNED',
  'DEVELOPMENT_STARTED',
  'PROGRESS_25',
  'PROGRESS_50',
  'CUSTOMER_REVIEW',
  'MODIFICATION_REQUESTED',
  'DEVELOPMENT_COMPLETED',
  'FINAL_REVIEW',
  'PAYMENT_80',
  'HANDOVER',
  'FINAL_PAYMENT',
  'PROJECT_COMPLETED',
  'CUSTOM'
];

const EXPENSE_CATEGORIES = [
  'Cloud Hosting',
  'AI API Credits',
  'Domain & SSL',
  'SaaS Tools',
  'Subcontractor / Freelancer',
  'Marketing',
  'Office & Operations',
  'Other'
];

export default function EnterpriseAdminHub({ projects: propProjects = [], employees: propEmployees = [], supportTickets: propTickets = [] }) {
  const todayIso = new Date().toISOString().split('T')[0];

  const [subTab, setSubTab] = useState('ai-suite');
  const [projects, setProjects] = useState(propProjects);
  const [staffDirectory, setStaffDirectory] = useState(
    propEmployees.map((e) => ({ id: e.id, name: e.name, email: e.email, source: 'PROP' }))
  );
  const [recentOrders, setRecentOrders] = useState([]);
  const [integrations, setIntegrations] = useState({});
  const [supportTickets, setSupportTickets] = useState(propTickets);
  const [selectedProjectId, setSelectedProjectId] = useState(propProjects[0]?.id || '');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // AI Suite
  const [capabilities, setCapabilities] = useState([]);
  const [aiHistory, setAiHistory] = useState([]);
  const [pmReports, setPmReports] = useState([]);
  const [riskData, setRiskData] = useState(null);
  const [toolkitOut, setToolkitOut] = useState(null);
  const [selectedToolId, setSelectedToolId] = useState('AI_GENERAL_COPILOT');
  const [toolInput, setToolInput] = useState('');
  const [codeSnippet, setCodeSnippet] = useState({ filename: 'server/check.js', content: '' });
  const [codeReviews, setCodeReviews] = useState([]);

  // Finance & Expenses
  const [finance, setFinance] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [expForm, setExpForm] = useState({
    category: 'Cloud Hosting',
    description: '',
    amountInr: '',
    expenseDate: todayIso
  });
  const [genPayId, setGenPayId] = useState('');
  const [refundRefInputs, setRefundRefInputs] = useState({});

  // Project-Scoped Lists & Forms (Previews, Timeline, Agreements, Releases, Tasks)
  const [projectPreviews, setProjectPreviews] = useState([]);
  const [projectTimeline, setProjectTimeline] = useState({ checklist: [], events: [] });
  const [projectAgreements, setProjectAgreements] = useState([]);
  const [projectReleases, setProjectReleases] = useState([]);
  const [projectTasks, setProjectTasks] = useState([]);

  const [previewForm, setPreviewForm] = useState({ versionLabel: 'v1.0 Staging', targetUrl: '', passcode: '', notes: '' });
  const [timelineForm, setTimelineForm] = useState({ stageKey: 'DEVELOPMENT_STARTED', title: '', description: '', visibleToClient: true });
  const [agreementForm, setAgreementForm] = useState({
    agreementTitle: '',
    scopeOfWork: '',
    deliverables: 'Full production source code, deployment setup & handover docs',
    projectPriceInr: '',
    paymentSchedule: 'Milestone verified via payment gateway',
    developmentTimeline: '21 days',
    revisionLimits: 2
  });
  const [releaseForm, setReleaseForm] = useState({
    versionTag: 'v1.0.0',
    branch: 'main',
    repoUrl: '',
    commitSha: '',
    releaseNotes: '',
    activate: true,
    triggerVercelDeploy: false,
    productionApproved: false
  });

  // HR & Support
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [empMetrics, setEmpMetrics] = useState([]);
  const [newTask, setNewTask] = useState({
    title: '',
    employeeId: '',
    priority: 'High',
    dueDate: '',
    description: '',
    instructions: ''
  });
  const [quickEmp, setQuickEmp] = useState({ name: '', email: '', phone: '', skills: 'React, Node.js' });

  // Audit Chain, Emergency Lock & Search
  const [auditLogs, setAuditLogs] = useState([]);
  const [chainStatus, setChainStatus] = useState(null);
  const [serverSecState, setServerSecState] = useState({
    paymentsFrozen: false,
    fileUploadsFrozen: false,
    apiLockdownMode: false,
    blockedIps: [],
    lockReason: '',
    updatedAt: ''
  });
  const [secLockDraft, setSecLockDraft] = useState({
    paymentsFrozen: false,
    fileUploadsFrozen: false,
    apiLockdownMode: false,
    blockedIpsText: '',
    lockReason: '',
    confirmed: false
  });
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState(null);

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) setSelectedProjectId(projects[0].id);
  }, [projects, selectedProjectId]);

  const loadAllAdminEnterprise = useCallback(async () => {
    try {
      const [capRes, histRes, finRes, invRes, refRes, attRes, lvRes, perfRes, logRes, secRes, dirRes, supRes] = await Promise.all([
        apiRequest('/api/enterprise/ai/capabilities'),
        apiRequest('/api/enterprise/ai/history?limit=15'),
        apiRequest('/api/admin/enterprise/financial-analytics'),
        apiRequest('/api/invoices'),
        apiRequest('/api/refunds'),
        apiRequest('/api/enterprise/employee/attendance'),
        apiRequest('/api/enterprise/employee/leave'),
        apiRequest('/api/enterprise/employee/analytics'),
        apiRequest('/api/admin/enterprise/activity-logs?limit=30'),
        apiRequest('/api/admin/enterprise/security-lock'),
        apiRequest('/api/admin/enterprise/directory'),
        apiRequest('/api/support/tickets').catch(() => ({ tickets: [] }))
      ]);

      setCapabilities(capRes.capabilities || []);
      setIntegrations(dirRes.integrations || capRes.integrations || {});
      setAiHistory(histRes.executions || []);
      setFinance(finRes);
      setInvoices(invRes.invoices || []);
      setRefunds(refRes.refunds || []);
      setAttendance(attRes.records || []);
      setLeaves(lvRes.leaves || []);
      setEmpMetrics(perfRes.metrics || []);
      setAuditLogs(logRes.logs || []);
      setChainStatus({
        valid: Boolean(logRes.chainStatus?.intact),
        totalRows: logRes.chainStatus?.totalChecked ?? (logRes.logs || []).length
      });
      setProjects(dirRes.projects || []);
      setStaffDirectory(dirRes.staff || []);
      setRecentOrders(dirRes.orders || []);
      setSupportTickets(supRes.tickets || []);

      const st = secRes.state || {};
      setServerSecState({
        paymentsFrozen: Boolean(st.paymentsFrozen),
        fileUploadsFrozen: Boolean(st.fileUploadsFrozen),
        apiLockdownMode: Boolean(st.apiLockdownMode),
        blockedIps: st.blockedIps || [],
        lockReason: st.lockReason || '',
        updatedAt: st.updatedAt || ''
      });
      setSecLockDraft({
        paymentsFrozen: Boolean(st.paymentsFrozen),
        fileUploadsFrozen: Boolean(st.fileUploadsFrozen),
        apiLockdownMode: Boolean(st.apiLockdownMode),
        blockedIpsText: (st.blockedIps || []).join(', '),
        lockReason: st.lockReason || '',
        confirmed: false
      });
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadSelectedProjectDetails = useCallback(async () => {
    if (!selectedProjectId) {
      setProjectPreviews([]);
      setProjectTimeline({ checklist: [], events: [] });
      setProjectAgreements([]);
      setProjectReleases([]);
      setProjectTasks([]);
      return;
    }
    try {
      const [prevRes, tmlRes, agrRes, relRes, tskRes, crRes] = await Promise.all([
        apiRequest(`/api/enterprise/previews/${encodeURIComponent(selectedProjectId)}`).catch(() => ({ previews: [] })),
        apiRequest(`/api/enterprise/timeline/${encodeURIComponent(selectedProjectId)}`).catch(() => ({ checklist: [], events: [] })),
        apiRequest(`/api/enterprise/agreements/${encodeURIComponent(selectedProjectId)}`).catch(() => ({ agreements: [] })),
        apiRequest(`/api/enterprise/releases/${encodeURIComponent(selectedProjectId)}`).catch(() => ({ releases: [] })),
        apiRequest(`/api/enterprise/projects/${encodeURIComponent(selectedProjectId)}/tasks`).catch(() => ({ tasks: [] })),
        apiRequest(`/api/enterprise/ai/code-reviews?projectId=${encodeURIComponent(selectedProjectId)}`).catch(() => ({ reviews: [] }))
      ]);
      setProjectPreviews(prevRes.previews || []);
      setProjectTimeline({ checklist: tmlRes.checklist || [], events: tmlRes.events || [] });
      setProjectAgreements(agrRes.agreements || []);
      setProjectReleases(relRes.releases || []);
      setProjectTasks(tskRes.tasks || []);
      setCodeReviews(crRes.reviews || []);
    } catch (err) {
      setError(err.message);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadAllAdminEnterprise();
  }, [loadAllAdminEnterprise]);

  useEffect(() => {
    loadSelectedProjectDetails();
  }, [loadSelectedProjectDetails]);

  const switchSubTab = (id) => {
    setSubTab(id);
    setError('');
    setNotice('');
  };

  const runAction = async (fn) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message || 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const exportFinanceFile = (format) => {
    if (!finance) return;
    let content = '';
    let mime = 'application/json';
    let ext = 'json';
    if (format === 'json') {
      content = JSON.stringify(finance, null, 2);
    } else {
      mime = 'text/csv';
      ext = 'csv';
      const rows = Object.entries(finance.financialSummary || {}).map(([k, v]) => `${k},${v}`);
      content = `metric,value_inr\n${rows.join('\n')}`;
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `karvan-financial-report.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const selectedProjectObj = projects.find((p) => p.id === selectedProjectId) || null;
  const anyServerLockActive = serverSecState.paymentsFrozen || serverSecState.fileUploadsFrozen || serverSecState.apiLockdownMode || (serverSecState.blockedIps || []).length > 0;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="glass" style={{ padding: '1.15rem', borderRadius: '14px', border: '1px solid rgba(168,85,247,0.28)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={18} color="#a855f7" /> KARVAN / KAVRON Enterprise Control Center ({capabilities.length || 23} AI Tools)
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Verified Admin Control: AI Suite, Verified Finances & Expenses, Client Ops, Team Tasks & HR, Audit Chain & Emergency Lock
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {projects.length > 0 ? (
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                style={{ padding: '0.45rem 0.65rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_name || p.projectName} ({p.id})
                  </option>
                ))}
              </select>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => runAction(async () => {
                  const firstOrd = recentOrders[0];
                  const payload = firstOrd
                    ? { orderId: firstOrd.id }
                    : { clientName: 'KARVAN Demo Client', clientEmail: 'contact@almostfriends.in', projectName: 'Enterprise Flagship Web App', totalPriceInr: 45000 };
                  const res = await apiRequest('/api/admin/enterprise/projects/quick-create', { method: 'POST', body: JSON.stringify(payload) });
                  setNotice(firstOrd ? `Promoted Order ${firstOrd.id} -> Project ${res.project.id}.` : `Initialized Project Workspace ${res.project.id}.`);
                  await loadAllAdminEnterprise();
                })}
              >
                {recentOrders.length > 0 ? `+ Promote Order (${recentOrders[0].id}) to Project` : '+ Initialize Project Workspace'}
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => runAction(async () => {
              await loadAllAdminEnterprise();
              await loadSelectedProjectDetails();
              setNotice('Synchronized live database records.');
            })}>
              <RefreshCw size={13} /> Refresh All
            </button>
          </div>
        </div>

        {/* Integration Environment Readiness */}
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.75rem', fontSize: '0.73rem' }}>
          {[
            ['OpenAI', integrations.openaiConfigured],
            ['Gemini', integrations.geminiConfigured],
            ['GitHub', integrations.githubConfigured],
            ['Vercel', integrations.vercelConfigured],
            ['Razorpay', integrations.razorpayConfigured]
          ].map(([name, ok]) => (
            <span
              key={name}
              style={{
                padding: '0.2rem 0.55rem',
                borderRadius: '999px',
                background: ok ? 'rgba(34,197,94,0.14)' : 'rgba(251,191,36,0.12)',
                color: ok ? '#86efac' : '#fde68a',
                border: `1px solid ${ok ? 'rgba(34,197,94,0.3)' : 'rgba(251,191,36,0.28)'}`
              }}
            >
              {name}: {ok ? 'Connected' : 'Env Key Not Set'}
            </span>
          ))}
        </div>

        {/* Global Cross-Platform Search */}
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.85rem', flexWrap: 'wrap' }}>
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Global Admin Search (clients, employees, projects, invoices, UTR/payments, tickets)..."
            style={{ flex: '1 1 260px', padding: '0.45rem 0.7rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy || !searchQ.trim()}
            onClick={() => runAction(async () => {
              const res = await apiRequest(`/api/enterprise/search?q=${encodeURIComponent(searchQ.trim())}`);
              setSearchResults(res.results);
            })}
          >
            <Search size={13} /> Global Search
          </button>
        </div>

        {searchResults && (
          <div style={{ marginTop: '0.65rem', padding: '0.7rem', borderRadius: '9px', background: 'rgba(15,23,42,0.7)', fontSize: '0.8rem' }}>
            Projects: {searchResults.projects?.length || 0} | Customers: {searchResults.customers?.length || 0} | Employees: {searchResults.employees?.length || 0} | Payments: {searchResults.payments?.length || 0} | Invoices: {searchResults.invoices?.length || 0} | Tickets: {searchResults.tickets?.length || 0}
          </div>
        )}

        <div className="kav-subtabs" style={{ marginTop: '0.9rem' }}>
          {[
            ['ai-suite', `1. AI Control Suite (${capabilities.length || 23})`],
            ['finance', '2. Financials, Invoices & Expenses'],
            ['client-ops', '3. Previews, Timeline & Agreements'],
            ['team-hr', `4. Team HR, Tasks (${projectTasks.length}) & Support`],
            ['security-audit', '5. Hash Audit & Emergency Lock']
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => switchSubTab(id)} className={subTab === id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5', fontSize: '0.86rem' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac', fontSize: '0.86rem' }}>{notice}</div>}

      {/* SUBTAB 1: AI SUITE */}
      {subTab === 'ai-suite' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Bot size={16} color="#38bdf8" /> Active AI Platform Capabilities ({capabilities.length})</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {capabilities.map((c) => (
                <span key={c.id} style={{ fontSize: '0.75rem', padding: '0.25rem 0.55rem', borderRadius: '999px', background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.25)' }}>
                  {c.name}
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                const r = await apiRequest('/api/enterprise/ai/project-manager', { method: 'POST', body: JSON.stringify({ projectId: selectedProjectId || null }) });
                setPmReports(r.reports || []);
                setNotice(`AI Project Manager evaluated ${(r.reports || []).length} active project(s).`);
              })}>Generate AI Project Manager Digest</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !selectedProjectId} onClick={() => runAction(async () => {
                const r = await apiRequest(`/api/enterprise/ai/risk/${encodeURIComponent(selectedProjectId)}`);
                setRiskData(r);
                setNotice(`Computed explainable risk assessment for ${selectedProjectId}.`);
              })}>Predict Project Risk</button>
            </div>
            {pmReports.slice(0, 3).map((rep) => (
              <div key={rep.projectId} style={{ marginTop: '0.65rem', padding: '0.65rem', borderRadius: '8px', background: 'rgba(15,23,42,0.75)', fontSize: '0.8rem' }}>
                <strong>{rep.projectName}</strong> — Delay Estimate: {rep.estimatedDelayDays}d • Alerts: {(rep.alerts || []).length} • Next: {(rep.recommendedNextActions || []).join(' | ')}
              </div>
            ))}
            {riskData && (
              <div style={{ marginTop: '0.65rem', padding: '0.65rem', borderRadius: '8px', background: 'rgba(251,191,36,0.1)', fontSize: '0.8rem' }}>
                <strong>Risk Score: {riskData.riskScore}/100 ({riskData.riskLevel})</strong> — {(riskData.explainableFactors || []).map((f) => f.indicator).join(', ') || 'No risk factors detected'}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
            <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
              <h4 style={{ marginTop: 0 }}>AI Command & Advisory Toolkit</h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '-0.35rem' }}>
                Select the specific tool to run. Live LLM prompts require `OPENAI_API_KEY` or `GEMINI_API_KEY` in `.env`; database-backed tools validate input strictly against SQLite records.
              </p>
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                <select value={selectedToolId} onChange={(e) => setSelectedToolId(e.target.value)} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                  {[
                    ['AI_GENERAL_COPILOT', 'Live Enterprise LLM Copilot (Requires AI API Key)'],
                    ['QA_TEST_CASE_GENERATOR', 'QA Test Case Generator'],
                    ['EFFORT_COST_ESTIMATOR', 'Effort & Quote Band Estimator'],
                    ['SPRINT_TASK_BREAKDOWN', 'Sprint Task Breakdown Assistant'],
                    ['RELEASE_NOTES_WRITER', 'Release & Handover Notes Writer'],
                    ['TICKET_TRIAGE_DRAFTER', 'Support Ticket Triage & Reply Drafter'],
                    ['AGREEMENT_CLAUSE_SUMMARIZER', 'Plain-Language Agreement Summarizer'],
                    ['SEO_UX_AUDIT_CHECKLIST', 'SEO, Performance & UX Audit Checklist'],
                    ['FINANCIAL_VARIANCE_EXPLAINER', 'Financial Margin & Variance Briefing (Verified Ledger)']
                  ].map(([id, label]) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
                <textarea
                  rows={3}
                  placeholder="Enter specific prompt, feature scope, ticket issue, or focus area (greetings like 'hii' are rejected)..."
                  value={toolInput}
                  onChange={(e) => setToolInput(e.target.value)}
                  style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
                />
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                  const res = await apiRequest('/api/enterprise/ai/toolkit', {
                    method: 'POST',
                    body: JSON.stringify({ toolId: selectedToolId, projectId: selectedProjectId, inputText: toolInput })
                  });
                  setToolkitOut(res);
                  const histRes = await apiRequest('/api/enterprise/ai/history?limit=15');
                  setAiHistory(histRes.executions || []);
                  setNotice(`Executed ${selectedToolId} (${res.providerMode || 'COMPLETED'}).`);
                })}>Execute AI Tool</button>
              </div>
              {toolkitOut && (
                <div style={{ marginTop: '0.75rem', padding: '0.7rem', borderRadius: '8px', background: 'rgba(168,85,247,0.1)', fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <strong>{toolkitOut.title}</strong>
                    <span style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>{toolkitOut.providerMode}</span>
                  </div>
                  {toolkitOut.summary && <p style={{ margin: '0.35rem 0' }}>{toolkitOut.summary}</p>}
                  {toolkitOut.draftReply && <p style={{ margin: '0.35rem 0', color: '#93c5fd' }}>Draft Reply: {toolkitOut.draftReply}</p>}
                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
                    {(toolkitOut.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                </div>
              )}
            </div>

            <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
              <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Code2 size={16} color="#38bdf8" /> Isolated Static Code Reviewer</h4>
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                <input value={codeSnippet.filename} onChange={(e) => setCodeSnippet({ ...codeSnippet, filename: e.target.value })} placeholder="Relative file path (e.g. src/api.js)" style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <textarea rows={3} placeholder="Paste code snapshot for static secret/SQLi/XSS scan (select a project above)..." value={codeSnippet.content} onChange={(e) => setCodeSnippet({ ...codeSnippet, content: e.target.value })} style={{ fontFamily: 'monospace', padding: '0.45rem', borderRadius: '8px', background: 'rgba(2,6,23,0.75)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-primary btn-sm" disabled={busy || !selectedProjectId || !codeSnippet.content.trim()} onClick={() => runAction(async () => {
                  const res = await apiRequest('/api/enterprise/ai/code-review', { method: 'POST', body: JSON.stringify({ projectId: selectedProjectId, files: [codeSnippet] }) });
                  setCodeReviews([res.review, ...codeReviews]);
                  setNotice('Isolated static code scan completed & persisted.');
                })}>Scan Code Snapshot</button>
              </div>
              {codeReviews.slice(0, 3).map((cr) => (
                <div key={cr.id} style={{ marginTop: '0.6rem', fontSize: '0.78rem', padding: '0.5rem', borderRadius: '7px', background: 'rgba(15,23,42,0.7)' }}>
                  <strong>{cr.id}</strong> — Score {cr.qualityScore}/100 ({cr.status}) • Findings: {cr.findings?.length || 0}
                </div>
              ))}

              <h5 style={{ marginTop: '1rem', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><History size={14} /> Recent AI Execution History ({aiHistory.length})</h5>
              <div style={{ maxHeight: '140px', overflowY: 'auto', fontSize: '0.75rem' }}>
                {aiHistory.length === 0 ? <div style={{ color: 'var(--text-secondary)' }}>No executions logged yet.</div> : aiHistory.slice(0, 6).map((h) => (
                  <div key={h.id} style={{ padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <strong>{h.toolId}</strong> ({h.providerMode}) • {h.status} • {h.createdAt?.slice(0, 16).replace('T', ' ')}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: FINANCIAL INTELLIGENCE & OPERATING EXPENSES */}
      {subTab === 'finance' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {finance && (
            <div className="glass" style={{ padding: '1.1rem', borderRadius: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><DollarSign size={16} color="#4ade80" /> Real-Time Verified Financial Analytics</h4>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportFinanceFile('csv')}><Download size={13} /> Export CSV</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportFinanceFile('json')}><Download size={13} /> Export JSON</button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem', marginTop: '0.85rem', fontSize: '0.82rem' }}>
                {[
                  ['Gross Contracted', finance.financialSummary?.grossContractedValueInr],
                  ['Collected Verified Cash', finance.financialSummary?.totalVerifiedRevenueInr],
                  ['Pending Customer Cash', finance.financialSummary?.pendingCustomerPaymentsInr],
                  ['Outstanding Receivables', finance.financialSummary?.outstandingReceivablesInr],
                  ['Employee Paid', finance.financialSummary?.paidEmployeeCompensationInr],
                  ['Refunds Processed', finance.financialSummary?.refundsInr],
                  ['Operating Expenses', finance.financialSummary?.companyExpensesInr],
                  ['Net Profit', finance.financialSummary?.estimatedNetProfitInr]
                ].map(([label, val]) => (
                  <div key={label} style={{ padding: '0.65rem', borderRadius: '9px', background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.74rem' }}>{label}</div>
                    <strong style={{ fontSize: '1.05rem', color: label === 'Net Profit' ? '#4ade80' : '#fff' }}>₹{Number(val || 0).toLocaleString('en-IN')}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          {finance?.financialSummary && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem' }}>
              <LuxuryBarChart
                title="Verified Financial Ledger Chart"
                subtitle="Live cash collected vs billed, payouts, expenses & refunds"
                theme="light"
                formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
                items={[
                  { label: 'Verified Collected', value: Number(finance.financialSummary.verifiedCollectedInr || 0), color: '#10B981' },
                  { label: 'Project Billed', value: Number(finance.financialSummary.projectContractValueInr || 0), color: '#2563EB' },
                  { label: 'Employee Paid (30%)', value: Number(finance.financialSummary.paidEmployeeCompensationInr || 0), color: '#6366F1' },
                  { label: 'Operating Expenses', value: Number(finance.financialSummary.companyExpensesInr || 0), color: '#F59E0B' },
                  { label: 'Refunds Processed', value: Number(finance.financialSummary.refundsInr || 0), color: '#EF4444' }
                ]}
              />
              <LuxuryDonutChart
                title="Verified Documents & Cash Ratio"
                subtitle="Invoices issued vs net profit share"
                centerLabel="Net Profit"
                centerValue={`₹${Number(finance.financialSummary.estimatedNetProfitInr || 0).toLocaleString('en-IN')}`}
                theme="light"
                formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
                segments={[
                  { label: 'Net Retained', value: Math.max(0, Number(finance.financialSummary.estimatedNetProfitInr || 0)), color: '#10B981' },
                  { label: 'Employee Comp', value: Number(finance.financialSummary.paidEmployeeCompensationInr || 0), color: '#3B82F6' },
                  { label: 'Expenses + Refunds', value: Number(finance.financialSummary.companyExpensesInr || 0) + Number(finance.financialSummary.refundsInr || 0), color: '#F59E0B' }
                ]}
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
            <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
              <h4 style={{ marginTop: 0 }}>Record Operating Expense</h4>
              <div style={{ display: 'grid', gap: '0.45rem' }}>
                <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="date" value={expForm.expenseDate} onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input placeholder="Expense description (required, e.g. Vercel Pro subscription)" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input type="number" min="1" placeholder="Amount INR (required, > 0)" value={expForm.amountInr} onChange={(e) => setExpForm({ ...expForm, amountInr: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-primary btn-sm" disabled={busy || !expForm.amountInr || !expForm.description.trim()} onClick={() => runAction(async () => {
                  const res = await apiRequest('/api/admin/enterprise/expenses', { method: 'POST', body: JSON.stringify(expForm) });
                  setExpForm({ category: 'Cloud Hosting', description: '', amountInr: '', expenseDate: todayIso });
                  setNotice(`Saved expense ${res.expense.id} (₹${res.expense.amount_inr}). Financial profit updated.`);
                  await loadAllAdminEnterprise();
                })}>Save Operating Expense</button>
              </div>
              <h5 style={{ marginTop: '0.9rem', marginBottom: '0.4rem' }}>Saved Expense History ({(finance?.expenses || []).length})</h5>
              <div style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.78rem' }}>
                {(finance?.expenses || []).length === 0 ? (
                  <div style={{ color: 'var(--text-secondary)' }}>No operating expenses recorded yet.</div>
                ) : (finance?.expenses || []).map((ex) => (
                  <div key={ex.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <strong>{ex.id}</strong> • {ex.category} • <strong>₹{Number(ex.amount_inr).toLocaleString('en-IN')}</strong> ({ex.expense_date})
                    <div style={{ color: 'var(--text-secondary)' }}>{ex.description}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
              <h4 style={{ marginTop: 0 }}>Verified Invoices ({invoices.length}) & Refunds ({refunds.length})</h4>
              <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.6rem' }}>
                <input placeholder="Verified Payment ID (PAY-...)" value={genPayId} onChange={(e) => setGenPayId(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-primary btn-sm" disabled={busy || !genPayId.trim()} onClick={() => runAction(async () => {
                  const res = await apiRequest(`/api/invoices/generate/${encodeURIComponent(genPayId.trim())}`, { method: 'POST', body: JSON.stringify({ taxPercent: 0 }) });
                  setGenPayId('');
                  setNotice(`Issued verified invoice ${res.invoice.invoiceNumber}.`);
                  await loadAllAdminEnterprise();
                })}>Issue Invoice</button>
              </div>
              {refunds.filter((rf) => rf.status === 'REQUESTED' || rf.status === 'PENDING_REVIEW').map((rf) => (
                <div key={rf.id} style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(251,191,36,0.1)', marginBottom: '0.45rem', fontSize: '0.8rem' }}>
                  Refund {rf.id} • ₹{rf.amount_inr} ({rf.payment_id}) — {rf.reason}
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                    <input
                      placeholder="Bank/Gateway Refund Ref"
                      value={refundRefInputs[rf.id] || ''}
                      onChange={(e) => setRefundRefInputs({ ...refundRefInputs, [rf.id]: e.target.value })}
                      style={{ flex: '1 1 130px', padding: '0.3rem 0.5rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}
                    />
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                      await apiRequest(`/api/admin/enterprise/refunds/${encodeURIComponent(rf.id)}/process`, {
                        method: 'POST',
                        body: JSON.stringify({ action: 'APPROVE', refundReference: refundRefInputs[rf.id] || '' })
                      });
                      setNotice(`Approved refund ${rf.id}`);
                      await loadAllAdminEnterprise();
                    })}>Approve</button>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                      await apiRequest(`/api/admin/enterprise/refunds/${encodeURIComponent(rf.id)}/process`, { method: 'POST', body: JSON.stringify({ action: 'REJECT' }) });
                      setNotice(`Rejected refund ${rf.id}`);
                      await loadAllAdminEnterprise();
                    })}>Reject</button>
                  </div>
                </div>
              ))}
              {invoices.slice(0, 5).map((inv) => (
                <div key={inv.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem' }}>
                  <strong>{inv.invoiceNumber || inv.invoice_number}</strong> • ₹{inv.totalAmountInr ?? inv.total_amount_inr} ({inv.customerEmail || inv.customer_email})
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: CLIENT OPS (PREVIEWS, TIMELINE, AGREEMENTS, CODE RELEASES) */}
      {subTab === 'client-ops' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          {/* E. Live Website Preview */}
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Live Website Preview Manager ({projectPreviews.length})</h4>
            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <input placeholder="Version label (e.g. v1.0 Staging)" value={previewForm.versionLabel} onChange={(e) => setPreviewForm({ ...previewForm, versionLabel: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Real Staging HTTPS URL (e.g. https://my-app.vercel.app)" value={previewForm.targetUrl} onChange={(e) => setPreviewForm({ ...previewForm, targetUrl: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Optional Access Passcode" value={previewForm.passcode} onChange={(e) => setPreviewForm({ ...previewForm, passcode: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !selectedProjectId || !previewForm.targetUrl.trim()} onClick={() => runAction(async () => {
                const res = await apiRequest(`/api/admin/enterprise/previews/${encodeURIComponent(selectedProjectId)}`, { method: 'POST', body: JSON.stringify(previewForm) });
                setPreviewForm({ versionLabel: 'v1.0 Staging', targetUrl: '', passcode: '', notes: '' });
                setNotice(`Saved preview ${res.preview.id} — Status: ${res.preview.deploymentStatus} (${res.preview.providerStatus}).`);
                await loadSelectedProjectDetails();
              })}>Validate & Save Preview</button>
            </div>
            <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', maxHeight: '170px', overflowY: 'auto' }}>
              {projectPreviews.length === 0 ? <div style={{ color: 'var(--text-secondary)' }}>No previews published for this project.</div> : projectPreviews.map((pv) => (
                <div key={pv.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem' }}>
                    <strong>{pv.versionLabel} ({pv.id})</strong>
                    <span style={{ color: pv.deploymentStatus === 'VERIFIED_LIVE' ? '#4ade80' : '#fbbf24' }}>{pv.deploymentStatus}</span>
                  </div>
                  <a href={pv.targetUrl} target="_blank" rel="noreferrer" style={{ color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    {pv.targetUrl} <ExternalLink size={11} />
                  </a>
                  <div style={{ color: 'var(--text-secondary)' }}>Probe: {pv.providerStatus}</div>
                </div>
              ))}
            </div>
          </div>

          {/* F. Project Timeline */}
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Chronological Project Timeline ({projectTimeline.events.length})</h4>
            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <select value={timelineForm.stageKey} onChange={(e) => setTimelineForm({ ...timelineForm, stageKey: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                {STAGE_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <input placeholder="Event Title (required)" value={timelineForm.title} onChange={(e) => setTimelineForm({ ...timelineForm, title: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <textarea rows={2} placeholder="Detailed event description (required)..." value={timelineForm.description} onChange={(e) => setTimelineForm({ ...timelineForm, description: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <label style={{ fontSize: '0.78rem' }}><input type="checkbox" checked={timelineForm.visibleToClient} onChange={(e) => setTimelineForm({ ...timelineForm, visibleToClient: e.target.checked })} /> Client-Visible Milestone (uncheck for internal admin note)</label>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !selectedProjectId || !timelineForm.title.trim() || !timelineForm.description.trim()} onClick={() => runAction(async () => {
                const res = await apiRequest(`/api/admin/enterprise/timeline/${encodeURIComponent(selectedProjectId)}`, { method: 'POST', body: JSON.stringify(timelineForm) });
                setTimelineForm({ stageKey: 'DEVELOPMENT_STARTED', title: '', description: '', visibleToClient: true });
                setNotice(`Recorded timeline event ${res.event.id}.`);
                await loadSelectedProjectDetails();
              })}>Add Timeline Update</button>
            </div>
            <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', maxHeight: '160px', overflowY: 'auto' }}>
              {projectTimeline.events.length === 0 ? <div style={{ color: 'var(--text-secondary)' }}>No timeline events logged yet.</div> : projectTimeline.events.map((ev) => (
                <div key={ev.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <strong>{ev.title}</strong> [{ev.visible_to_client ? 'CLIENT VISIBLE' : 'INTERNAL ONLY'}]
                  <div style={{ color: 'var(--text-secondary)' }}>{ev.description} — {ev.actor_email} ({ev.created_at?.slice(0, 16).replace('T', ' ')})</div>
                </div>
              ))}
            </div>
          </div>

          {/* G. Versioned Digital Agreements */}
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Versioned Digital Agreements ({projectAgreements.length})</h4>
            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <input placeholder="Agreement Title (e.g. Master Service Agreement)" value={agreementForm.agreementTitle} onChange={(e) => setAgreementForm({ ...agreementForm, agreementTitle: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input type="number" placeholder={`Price INR (${selectedProjectObj?.total_price_inr || 'Required'})`} value={agreementForm.projectPriceInr} onChange={(e) => setAgreementForm({ ...agreementForm, projectPriceInr: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input placeholder="Timeline (e.g. 21 days)" value={agreementForm.developmentTimeline} onChange={(e) => setAgreementForm({ ...agreementForm, developmentTimeline: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              </div>
              <input placeholder="Deliverables..." value={agreementForm.deliverables} onChange={(e) => setAgreementForm({ ...agreementForm, deliverables: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Payment milestones / schedule..." value={agreementForm.paymentSchedule} onChange={(e) => setAgreementForm({ ...agreementForm, paymentSchedule: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <textarea rows={2} placeholder="Scope of work summary (required)..." value={agreementForm.scopeOfWork} onChange={(e) => setAgreementForm({ ...agreementForm, scopeOfWork: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !selectedProjectId || !agreementForm.scopeOfWork.trim()} onClick={() => runAction(async () => {
                const payload = {
                  ...agreementForm,
                  projectPriceInr: agreementForm.projectPriceInr ? Number(agreementForm.projectPriceInr) : selectedProjectObj?.total_price_inr
                };
                const res = await apiRequest(`/api/admin/enterprise/agreements/${encodeURIComponent(selectedProjectId)}`, { method: 'POST', body: JSON.stringify(payload) });
                setAgreementForm({ ...agreementForm, agreementTitle: '', scopeOfWork: '' });
                setNotice(`Issued immutable agreement v${res.agreement.versionNumber} (${res.agreement.id}).`);
                await loadSelectedProjectDetails();
              })}>Issue Agreement Version</button>
            </div>
            <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', maxHeight: '140px', overflowY: 'auto' }}>
              {projectAgreements.length === 0 ? <div style={{ color: 'var(--text-secondary)' }}>No agreements issued for this project.</div> : projectAgreements.map((ag) => (
                <div key={ag.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <strong>v{ag.versionNumber}: {ag.agreementTitle}</strong> • <span style={{ color: ag.status === 'ACCEPTED' ? '#4ade80' : '#fbbf24' }}>{ag.status}</span>
                  <div style={{ color: 'var(--text-secondary)' }}>₹{ag.terms?.projectPriceInr} • SHA256 {ag.termsSha256?.slice(0, 10)} {ag.signatureText ? `• Signed: ${ag.signatureText}` : ''}</div>
                </div>
              ))}
            </div>
          </div>

          {/* H. Code Release & Rollback */}
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><GitBranch size={16} color="#4ade80" /> Code Release & Rollback Registry ({projectReleases.length})</h4>
            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input placeholder="Version Tag (v1.0.1)" value={releaseForm.versionTag} onChange={(e) => setReleaseForm({ ...releaseForm, versionTag: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input placeholder="Branch (main)" value={releaseForm.branch} onChange={(e) => setReleaseForm({ ...releaseForm, branch: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              </div>
              <input placeholder="GitHub Repo URL (https://github.com/owner/repo)" value={releaseForm.repoUrl} onChange={(e) => setReleaseForm({ ...releaseForm, repoUrl: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <textarea rows={2} placeholder="Release changelog / verification notes (required)..." value={releaseForm.releaseNotes} onChange={(e) => setReleaseForm({ ...releaseForm, releaseNotes: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <label style={{ fontSize: '0.78rem' }}><input type="checkbox" checked={releaseForm.triggerVercelDeploy} onChange={(e) => setReleaseForm({ ...releaseForm, triggerVercelDeploy: e.target.checked })} /> Trigger Vercel Deployment (requires `VERCEL_TOKEN`)</label>
              <label style={{ fontSize: '0.78rem', color: '#fde68a' }}><input type="checkbox" checked={releaseForm.productionApproved} onChange={(e) => setReleaseForm({ ...releaseForm, productionApproved: e.target.checked })} /> Authorized Admin Production Approval (Required)</label>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !selectedProjectId || !releaseForm.releaseNotes.trim() || !releaseForm.productionApproved} onClick={() => runAction(async () => {
                const res = await apiRequest(`/api/admin/enterprise/releases/${encodeURIComponent(selectedProjectId)}`, { method: 'POST', body: JSON.stringify(releaseForm) });
                setReleaseForm({ ...releaseForm, releaseNotes: '', productionApproved: false });
                setNotice(`Registered release ${res.release.version_tag} (${res.release.provider_status}).`);
                await loadSelectedProjectDetails();
              })}>Register Production Release</button>
            </div>
            <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', maxHeight: '150px', overflowY: 'auto' }}>
              {projectReleases.length === 0 ? <div style={{ color: 'var(--text-secondary)' }}>No code releases registered yet.</div> : projectReleases.map((rl) => (
                <div key={rl.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <div>
                    <strong>{rl.version_tag}</strong> ({rl.branch}) {rl.is_active_release ? '• ACTIVE' : ''} • {rl.provider_status}
                    <div style={{ color: 'var(--text-secondary)' }}>{rl.verification_detail || rl.release_notes}</div>
                  </div>
                  {!rl.is_active_release && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => runAction(async () => {
                      await apiRequest(`/api/admin/enterprise/releases/${encodeURIComponent(selectedProjectId)}`, {
                        method: 'POST',
                        body: JSON.stringify({
                          versionTag: `${rl.version_tag}-rollback`,
                          branch: rl.branch,
                          rollbackTargetId: rl.id,
                          releaseNotes: `Rollback to verified release ${rl.version_tag} (${rl.id})`,
                          activate: true,
                          productionApproved: true
                        })
                      });
                      setNotice(`Rolled back active release to ${rl.version_tag}.`);
                      await loadSelectedProjectDetails();
                    })}><RotateCcw size={12} /> Rollback</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: TEAM HR, TASKS & SUPPORT */}
      {subTab === 'team-hr' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          {/* B. Project Task Assignment */}
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Users size={16} color="#38bdf8" /> Assign Project Task ({projectTasks.length})</h4>
            {!selectedProjectId ? (
              <p style={{ fontSize: '0.82rem', color: '#fbbf24' }}>Create or approve a project enquiry first in Order/Enquiry Hubs before assigning project tasks.</p>
            ) : (
              <div style={{ display: 'grid', gap: '0.45rem' }}>
                <input placeholder="Task Title (required)" value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <select value={newTask.employeeId} onChange={(e) => setNewTask({ ...newTask, employeeId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                  <option value="">-- Select Employee from Database ({staffDirectory.length} active) --</option>
                  {staffDirectory.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.email}) [{e.source === 'EMPLOYEES_DIRECTORY' ? 'Directory' : 'Active Staff'}]
                    </option>
                  ))}
                </select>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <select value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                    {['Low', 'Medium', 'High', 'Critical'].map((p) => <option key={p} value={p}>Priority: {p}</option>)}
                  </select>
                  <input type="date" value={newTask.dueDate} onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} title="Deadline" />
                </div>
                <textarea rows={2} placeholder="Task description & technical instructions..." value={newTask.description} onChange={(e) => setNewTask({ ...newTask, description: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-primary btn-sm" disabled={busy || !newTask.title.trim() || !newTask.employeeId} onClick={() => runAction(async () => {
                  const res = await apiRequest(`/api/enterprise/projects/${encodeURIComponent(selectedProjectId)}/tasks`, { method: 'POST', body: JSON.stringify(newTask) });
                  setNewTask({ title: '', employeeId: '', priority: 'High', dueDate: '', description: '', instructions: '' });
                  setNotice(`Task "${res.task.title}" (${res.task.id}) saved & employee notified.`);
                  await Promise.all([loadAllAdminEnterprise(), loadSelectedProjectDetails()]);
                })}>Create & Assign Task</button>
              </div>
            )}

            <h5 style={{ marginTop: '0.9rem', marginBottom: '0.4rem' }}>Project Task List ({projectTasks.length})</h5>
            <div style={{ maxHeight: '160px', overflowY: 'auto', fontSize: '0.78rem' }}>
              {projectTasks.length === 0 ? <div style={{ color: 'var(--text-secondary)' }}>No tasks created for selected project.</div> : projectTasks.map((t) => (
                <div key={t.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <strong>{t.title}</strong> ({t.priority}) • {t.status} ({t.progress_percent || 0}%)
                  <div style={{ color: 'var(--text-secondary)' }}>Assigned: {t.employee_id} {t.due_date ? `• Due ${t.due_date}` : ''}</div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '0.9rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <h5 style={{ margin: '0 0 0.4rem' }}>Quick Register Directory Employee</h5>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <input placeholder="Name" value={quickEmp.name} onChange={(e) => setQuickEmp({ ...quickEmp, name: e.target.value })} style={{ flex: '1 1 110px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input placeholder="Email" value={quickEmp.email} onChange={(e) => setQuickEmp({ ...quickEmp, email: e.target.value })} style={{ flex: '1 1 140px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !quickEmp.name.trim() || !quickEmp.email.trim()} onClick={() => runAction(async () => {
                  const res = await apiRequest('/api/admin/lifecycle/employees', { method: 'POST', body: JSON.stringify(quickEmp) });
                  setQuickEmp({ name: '', email: '', phone: '', skills: 'React, Node.js' });
                  setNotice(`Added employee ${res.employee.name} (${res.employee.id}) to directory.`);
                  await loadAllAdminEnterprise();
                })}>Add Staff</button>
              </div>
            </div>
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Activity size={16} color="#a855f7" /> Attendance ({attendance.length}), Leaves & Scorecards</h4>
            {empMetrics.map((m) => (
              <div key={m.employeeId} style={{ fontSize: '0.78rem', padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <strong>{m.name}</strong> — Projects: {m.assignedProjects ?? 0} • Tasks: {m.completedTasks ?? 0}/{m.totalTasks ?? 0} • Repo Rate: {m.repoApprovalRatePercent ?? 100}% • Rating: {m.qualityRating}
              </div>
            ))}
            {leaves.filter((l) => l.status === 'PENDING').map((lv) => (
              <div key={lv.id} style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(251,191,36,0.1)', marginTop: '0.5rem', fontSize: '0.78rem' }}>
                <strong>{lv.employee_email}</strong> ({lv.start_date} to {lv.end_date}): {lv.reason}
                <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => runAction(async () => {
                    await apiRequest(`/api/admin/enterprise/leave/${encodeURIComponent(lv.id)}/review`, { method: 'POST', body: JSON.stringify({ decision: 'APPROVE' }) });
                    setNotice(`Approved leave ${lv.id}.`);
                    await loadAllAdminEnterprise();
                  })}>Approve</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => runAction(async () => {
                    await apiRequest(`/api/admin/enterprise/leave/${encodeURIComponent(lv.id)}/review`, { method: 'POST', body: JSON.stringify({ decision: 'REJECT' }) });
                    setNotice(`Rejected leave ${lv.id}.`);
                    await loadAllAdminEnterprise();
                  })}>Reject</button>
                </div>
              </div>
            ))}
            <h5 style={{ marginTop: '0.9rem', marginBottom: '0.4rem' }}>Support Tickets ({supportTickets.length})</h5>
            {supportTickets.length === 0 ? <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>No active support tickets.</div> : supportTickets.slice(0, 5).map((t) => (
              <div key={t.id} style={{ padding: '0.55rem', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <span><strong>{t.subject}</strong> ({t.status})</span>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => runAction(async () => {
                      const ai = await apiRequest('/api/public/ai-concierge', {
                        method: 'POST',
                        body: JSON.stringify({
                          channel: 'customer_support',
                          customerName: t.clientName || t.client_name || 'Client',
                          threadId: `ent_ticket_${t.id}`,
                          message: `Customer opened ticket "${t.subject}": "${t.description || t.subject}". Draft a concise, empathetic human support resolution as KARVAN Founder Karthik C.`
                        })
                      });
                      const draft = ai?.reply || 'Reviewed by KARVAN Support — please share your Order/UTR details if needed.';
                      await apiRequest(`/api/admin/enterprise/support/${encodeURIComponent(t.id)}/lifecycle`, { method: 'POST', body: JSON.stringify({ action: 'RESOLVE', note: draft }) });
                      setNotice(`AI Support reply sent & ticket ${t.id} resolved.`);
                      await loadAllAdminEnterprise();
                    })}>AI Reply &amp; Resolve</button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => runAction(async () => {
                      await apiRequest(`/api/admin/enterprise/support/${encodeURIComponent(t.id)}/lifecycle`, { method: 'POST', body: JSON.stringify({ action: t.status === 'RESOLVED' ? 'REOPEN' : 'RESOLVE', note: 'Updated via Enterprise Admin Desk' }) });
                      setNotice(`Updated ticket ${t.id}.`);
                      await loadAllAdminEnterprise();
                    })}>{t.status === 'RESOLVED' ? 'Reopen' : 'Resolve'}</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 5: TAMPER-PROOF AUDIT CHAIN & EMERGENCY SECURITY LOCK */}
      {subTab === 'security-audit' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px', border: '1px solid rgba(239,68,68,0.3)' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#fca5a5' }}><Lock size={16} /> Emergency Security Lock Control Center</h4>
            <div style={{ padding: '0.6rem', borderRadius: '8px', marginBottom: '0.7rem', background: anyServerLockActive ? 'rgba(239,68,68,0.16)' : 'rgba(34,197,94,0.12)', fontSize: '0.8rem' }}>
              <ShieldAlert size={13} style={{ verticalAlign: 'middle' }} /> <strong>Live Server State:</strong> {anyServerLockActive ? `LOCK ACTIVE (${[serverSecState.paymentsFrozen && 'PAYMENTS FROZEN', serverSecState.fileUploadsFrozen && 'UPLOADS FROZEN', serverSecState.apiLockdownMode && 'API LOCKDOWN', (serverSecState.blockedIps || []).length > 0 && `${serverSecState.blockedIps.length} IP(s) BLOCKED`].filter(Boolean).join(', ')})` : 'ALL SYSTEMS NORMAL (No active emergency locks)'}
            </div>
            <div style={{ display: 'grid', gap: '0.5rem', fontSize: '0.84rem' }}>
              <label><input type="checkbox" checked={secLockDraft.paymentsFrozen} onChange={(e) => setSecLockDraft({ ...secLockDraft, paymentsFrozen: e.target.checked })} /> Freeze Payment Orders & Verifications (HTTP 503)</label>
              <label><input type="checkbox" checked={secLockDraft.fileUploadsFrozen} onChange={(e) => setSecLockDraft({ ...secLockDraft, fileUploadsFrozen: e.target.checked })} /> Freeze File / Evidence / Code Uploads</label>
              <label><input type="checkbox" checked={secLockDraft.apiLockdownMode} onChange={(e) => setSecLockDraft({ ...secLockDraft, apiLockdownMode: e.target.checked })} /> Global API Lockdown Mode (Admin-Only Access)</label>
              <input placeholder="Blocked IP addresses (comma-separated)" value={secLockDraft.blockedIpsText} onChange={(e) => setSecLockDraft({ ...secLockDraft, blockedIpsText: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Mandatory security lock reason (min 5 chars when locking)..." value={secLockDraft.lockReason} onChange={(e) => setSecLockDraft({ ...secLockDraft, lockReason: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <label style={{ fontSize: '0.8rem', color: '#fde68a' }}><input type="checkbox" checked={secLockDraft.confirmed} onChange={(e) => setSecLockDraft({ ...secLockDraft, confirmed: e.target.checked })} /> I confirm this emergency security action should immediately apply server-wide</label>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !secLockDraft.confirmed} onClick={() => runAction(async () => {
                const blockedIps = secLockDraft.blockedIpsText.split(',').map((s) => s.trim()).filter(Boolean);
                const res = await apiRequest('/api/admin/enterprise/security-lock', {
                  method: 'POST',
                  body: JSON.stringify({
                    confirmed: secLockDraft.confirmed,
                    paymentsFrozen: secLockDraft.paymentsFrozen,
                    fileUploadsFrozen: secLockDraft.fileUploadsFrozen,
                    apiLockdownMode: secLockDraft.apiLockdownMode,
                    blockedIps,
                    lockReason: secLockDraft.lockReason
                  })
                });
                const st = res.state || {};
                setServerSecState(st);
                setNotice(`Server security state confirmed & updated (${st.updatedAt?.slice(0, 19) || 'now'}).`);
                await loadAllAdminEnterprise();
              })}>Confirm & Apply Security State</button>
            </div>
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><ShieldCheck size={16} color="#4ade80" /> Hash-Chained Activity Ledger</h4>
              <span style={{ fontSize: '0.78rem', color: chainStatus?.valid ? '#4ade80' : '#f87171' }}>
                <FileCheck2 size={13} style={{ verticalAlign: 'middle' }} /> {chainStatus?.valid ? `Verified (${chainStatus.totalRows} entries)` : 'Verification Required'}
              </span>
            </div>
            <div style={{ maxHeight: '260px', overflowY: 'auto', fontSize: '0.77rem' }}>
              {auditLogs.map((l) => (
                <div key={l.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <strong>{l.action}</strong> on <code>{l.affectedRecord}</code> • Hash <code>{l.entryHash?.slice(0, 12)}...</code>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
