import React, { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  Briefcase,
  Building2,
  Cpu,
  HeartHandshake,
  Network,
  RefreshCw,
  ServerCog,
  TrendingUp,
  UserPlus,
  Workflow
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  LuxuryBarChart,
  LuxuryScoreGauge
} from '../charts/PremiumCharts';

export default function AdminOrgOpsOs() {
  const [subTab, setSubTab] = useState('org-hr');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Datasets
  const [orgData, setOrgData] = useState({ departments: [], hierarchy: null, members: [] });
  const [hrData, setHrData] = useState({ onboarding: [], shifts: [], recognitions: [], trainings: [], okrs: [], meetings: [], articles: [], workload: [] });
  const [recData, setRecData] = useState({ vacancies: [], applications: [], stages: [] });
  const [devOps, setDevOps] = useState({ environments: [], pipelines: [], incidents: [], techDebt: [], pullRequests: [], backups: [], dependencies: [], apiAnalytics: [] });
  const [crmData, setCrmData] = useState({ stages: [], leads: [], partners: [], analytics: {} });
  const [csData, setCsData] = useState({ packages: [], subscriptions: [], avgCsat: null });
  const [aiData, setAiData] = useState({ agents: [], recentRuns: [], workflows: [], totalAiSpendInr: 0, integrations: {} });
  const [mktData, setMktData] = useState({ products: [], subscriptions: [] });
  const [staffList, setStaffList] = useState([]);

  // Forms & Interactive outputs
  const [deptForm, setDeptForm] = useState({ departmentId: '', name: '', description: '' });
  const [assignMember, setAssignMember] = useState({ departmentId: '', employeeId: '', roleTitle: 'Senior Engineer', hierarchyLevel: 'EMPLOYEE' });
  const [hrAction, setHrAction] = useState({
    recordType: 'OKR',
    employeeId: '',
    objectiveTitle: '',
    keyResult: '',
    checklistItem: '',
    badgeTitle: '',
    reason: '',
    title: '',
    agenda: '',
    decisionsMarkdown: '',
    contentMarkdown: '',
    shiftName: 'Core IST',
    startTime: '09:30',
    endTime: '18:30',
    courseTitle: ''
  });
  const [jobForm, setJobForm] = useState({ title: '', departmentId: 'DEPT-ENG', location: 'Remote (India)', skillsRequired: 'React, Node.js, SQLite', salaryRange: '₹8L - ₹18L', descriptionMarkdown: '' });
  const [candUpdates, setCandUpdates] = useState({});
  const [leadForm, setLeadForm] = useState({ leadName: '', companyName: '', email: '', estimatedValueInr: '', followUpDate: '' });
  const [partnerForm, setPartnerForm] = useState({ partnerName: '', partnerEmail: '', referralCode: '', commissionPercent: '10' });
  const [agentForm, setAgentForm] = useState({ agentId: 'AGT-PM', promptText: '' });
  const [orchGoal, setOrchGoal] = useState('');
  const [orchOutput, setOrchOutput] = useState(null);
  const [wfForm, setWfForm] = useState({ name: '', triggerEvent: 'NEW_LEAD_CREATED', actionType: 'NOTIFY_SALES_TEAM' });
  const [prodForm, setProdForm] = useState({ title: '', productType: 'SAAS_SUBSCRIPTION', priceInr: '', billingCycle: 'MONTHLY' });
  const [pipeForm, setPipeForm] = useState({ environment: 'STAGING', pipelineType: 'INTEGRATION', productionApproved: false });
  const [incForm, setIncForm] = useState({ title: '', severity: 'HIGH', serviceArea: 'API' });
  const [debtForm, setDebtForm] = useState({ title: '', area: 'Architecture', severity: 'MEDIUM' });
  const [prForm, setPrForm] = useState({ title: '', branch: 'feature' });
  const [csSubForm, setCsSubForm] = useState({ packageId: 'MNT-BASIC', clientEmail: '', domainName: '', domainRenewalDate: '' });

  const loadAll = useCallback(async () => {
    try {
      const [org, hr, rec, dev, crm, cs, ai, mkt, dir] = await Promise.all([
        apiRequest('/api/os/departments'),
        apiRequest('/api/os/hr'),
        apiRequest('/api/os/recruitment'),
        apiRequest('/api/os/devops'),
        apiRequest('/api/os/crm'),
        apiRequest('/api/os/customer-success'),
        apiRequest('/api/os/ai-command'),
        apiRequest('/api/os/marketplace'),
        apiRequest('/api/admin/enterprise/directory')
      ]);
      setOrgData(org);
      setHrData(hr);
      setRecData(rec);
      setDevOps(dev);
      setCrmData(crm);
      setCsData(cs);
      setAiData(ai);
      setMktData(mkt);
      setStaffList(dir.staff || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const act = async (fn) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await fn();
      await loadAll();
    } catch (err) {
      setError(err.message || 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.2rem' }}>
      <div className="glass" style={{ padding: '1.15rem', borderRadius: '14px', border: '1px solid rgba(168,85,247,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Building2 size={18} color="#a855f7" /> KARVAN Enterprise Operating System (Org, HR, Recruitment, DevOps, CRM, AI)
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {orgData.departments.length} Departments • {aiData.agents.length} AI Agents • {devOps.dependencies.length} Tracked Dependencies • {recData.vacancies.length} Job Openings
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => { setNotice('Synced all Enterprise OS modules.'); })}>
            <RefreshCw size={13} /> Sync OS
          </button>
        </div>

        <div className="kav-subtabs" style={{ marginTop: '0.9rem' }}>
          {[
            ['org-hr', `1. Departments (${orgData.departments.length}) & HR`],
            ['recruitment', `2. Recruitment ATS (${recData.applications.length})`],
            ['devops', `3. DevOps & API Analytics (${devOps.pipelines.length})`],
            ['crm-cs', `4. CRM (${crmData.leads.length}) & Client Success`],
            ['ai-saas', `5. 10 AI Agents, Workflows & SaaS`]
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setSubTab(id); setError(''); setNotice(''); }} className={subTab === id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac' }}>{notice}</div>}

      {/* TAB 1: ORG CHART, 13 DEPARTMENTS, HR WORKFORCE, SHIFTS, TRAININGS, OKRS, KNOWLEDGE */}
      {subTab === 'org-hr' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Network size={16} color="#38bdf8" /> Organization Chart &amp; Departments ({orgData.departments.length})</h4>
            <div style={{ fontSize: '0.78rem', padding: '0.5rem', borderRadius: '8px', background: 'rgba(56,189,248,0.1)', marginBottom: '0.6rem' }}>
              Founder / CEO → Department Heads → Team Leaders → Remote Employees
            </div>
            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.65rem' }}>
              <select value={deptForm.departmentId} onChange={(e) => {
                const d = orgData.departments.find((x) => x.id === e.target.value);
                setDeptForm({ departmentId: e.target.value, name: d?.name || '', description: d?.description || '' });
              }} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                <option value="">+ Create New Department (or pick existing to rename)</option>
                {orgData.departments.map((d) => <option key={d.id} value={d.id}>Edit: {d.name}</option>)}
              </select>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input placeholder="Department Name" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-primary btn-sm" disabled={busy || !deptForm.name.trim()} onClick={() => act(async () => {
                  await apiRequest('/api/admin/os/departments', { method: 'POST', body: JSON.stringify(deptForm) });
                  setDeptForm({ departmentId: '', name: '', description: '' });
                  setNotice(deptForm.departmentId ? 'Department updated.' : 'Department created.');
                })}>{deptForm.departmentId ? 'Rename / Save' : 'Create Dept'}</button>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.75rem' }}>
              <select value={assignMember.departmentId} onChange={(e) => setAssignMember({ ...assignMember, departmentId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                <option value="">-- Assign Staff to Department --</option>
                {orgData.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <select value={assignMember.employeeId} onChange={(e) => setAssignMember({ ...assignMember, employeeId: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                  <option value="">-- Staff Member --</option>
                  {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select value={assignMember.hierarchyLevel} onChange={(e) => setAssignMember({ ...assignMember, hierarchyLevel: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                  <option value="EMPLOYEE">Employee</option>
                  <option value="TEAM_LEADER">Team Leader</option>
                  <option value="DEPARTMENT_HEAD">Department Head</option>
                </select>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !assignMember.departmentId || !assignMember.employeeId} onClick={() => act(async () => {
                await apiRequest('/api/admin/os/departments', { method: 'POST', body: JSON.stringify(assignMember) });
                setNotice('Assigned staff member in Org hierarchy.');
              })}>Assign Hierarchy Role</button>
            </div>
            <div style={{ maxHeight: '165px', overflowY: 'auto', fontSize: '0.76rem' }}>
              {(orgData.hierarchy?.departments || []).map((d) => (
                <div key={d.id} style={{ padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <strong>{d.name}</strong> ({d.memberCount} members) {d.departmentHead ? `• Head: ${d.departmentHead.member_name}` : ''}
                </div>
              ))}
            </div>
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>HR Records, Shifts, OKRs, Meetings &amp; Knowledge Base</h4>
            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <select value={hrAction.recordType} onChange={(e) => setHrAction({ ...hrAction, recordType: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                <option value="OKR">Create Employee Objective / OKR</option>
                <option value="SHIFT">Assign Employee Shift Schedule</option>
                <option value="TRAINING">Assign Employee Training / Certification</option>
                <option value="RECOGNITION">Award Employee Recognition</option>
                <option value="MEETING">Schedule Meeting + Agenda &amp; Decisions</option>
                <option value="KNOWLEDGE">Publish Knowledge Base Article</option>
                <option value="ONBOARDING">Add Employee Onboarding Checklist</option>
              </select>
              {['OKR', 'RECOGNITION', 'ONBOARDING', 'SHIFT', 'TRAINING'].includes(hrAction.recordType) && (
                <select value={hrAction.employeeId} onChange={(e) => setHrAction({ ...hrAction, employeeId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                  <option value="">-- Select Employee --</option>
                  {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}
              {hrAction.recordType === 'OKR' && (
                <>
                  <input placeholder="Objective Title" value={hrAction.objectiveTitle} onChange={(e) => setHrAction({ ...hrAction, objectiveTitle: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <input placeholder="Measurable Key Result" value={hrAction.keyResult} onChange={(e) => setHrAction({ ...hrAction, keyResult: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                </>
              )}
              {hrAction.recordType === 'SHIFT' && (
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input placeholder="Shift Name" value={hrAction.shiftName} onChange={(e) => setHrAction({ ...hrAction, shiftName: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <input placeholder="Start" value={hrAction.startTime} onChange={(e) => setHrAction({ ...hrAction, startTime: e.target.value })} style={{ width: '75px', padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <input placeholder="End" value={hrAction.endTime} onChange={(e) => setHrAction({ ...hrAction, endTime: e.target.value })} style={{ width: '75px', padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                </div>
              )}
              {hrAction.recordType === 'TRAINING' && (
                <input placeholder="Course / Certification Title" value={hrAction.courseTitle} onChange={(e) => setHrAction({ ...hrAction, courseTitle: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              )}
              {hrAction.recordType === 'RECOGNITION' && (
                <>
                  <input placeholder="Badge Title" value={hrAction.badgeTitle} onChange={(e) => setHrAction({ ...hrAction, badgeTitle: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <input placeholder="Reason / Achievement" value={hrAction.reason} onChange={(e) => setHrAction({ ...hrAction, reason: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                </>
              )}
              {hrAction.recordType === 'ONBOARDING' && (
                <input placeholder="Checklist Item" value={hrAction.checklistItem} onChange={(e) => setHrAction({ ...hrAction, checklistItem: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              )}
              {hrAction.recordType === 'MEETING' && (
                <>
                  <input placeholder="Meeting Title" value={hrAction.title} onChange={(e) => setHrAction({ ...hrAction, title: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <input placeholder="Agenda" value={hrAction.agenda} onChange={(e) => setHrAction({ ...hrAction, agenda: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <input placeholder="Recorded Decisions (Markdown)" value={hrAction.decisionsMarkdown} onChange={(e) => setHrAction({ ...hrAction, decisionsMarkdown: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                </>
              )}
              {hrAction.recordType === 'KNOWLEDGE' && (
                <>
                  <input placeholder="Article Title" value={hrAction.title} onChange={(e) => setHrAction({ ...hrAction, title: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <textarea rows={2} placeholder="SOP / Engineering runbook markdown..." value={hrAction.contentMarkdown} onChange={(e) => setHrAction({ ...hrAction, contentMarkdown: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                </>
              )}
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                await apiRequest('/api/os/hr', { method: 'POST', body: JSON.stringify(hrAction) });
                setNotice(`Saved HR / Knowledge record (${hrAction.recordType}).`);
              })}>Save HR / Knowledge Record</button>
            </div>

            <div style={{ marginTop: '0.75rem', fontSize: '0.76rem', maxHeight: '140px', overflowY: 'auto' }}>
              <strong>Live Workload Balance:</strong> {hrData.workload.map((w) => `${w.name}: ${w.activeProjects}p/${w.openTasks}t`).join(' | ') || 'None'}
              {(hrData.okrs || []).slice(0, 3).map((o) => <div key={o.id}>OKR: {o.objective_title} ({o.progress_percent}%)</div>)}
              {(hrData.meetings || []).slice(0, 3).map((mt) => <div key={mt.id}>Meeting: {mt.title} — {mt.decisions_markdown || mt.agenda}</div>)}
              {(hrData.articles || []).slice(0, 3).map((kb) => <div key={kb.id}>KB: {kb.title}</div>)}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RECRUITMENT & TALENT ACQUISITION */}
      {subTab === 'recruitment' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><UserPlus size={16} color="#38bdf8" /> Job Vacancies &amp; JD Builder ({recData.vacancies.length})</h4>
            <div style={{ display: 'grid', gap: '0.45rem', marginBottom: '0.75rem' }}>
              <input placeholder="Job Title (e.g. Senior React & AI Engineer)" value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <select value={jobForm.departmentId} onChange={(e) => setJobForm({ ...jobForm, departmentId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                {orgData.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input placeholder="Required Skills" value={jobForm.skillsRequired} onChange={(e) => setJobForm({ ...jobForm, skillsRequired: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <textarea rows={2} placeholder="Job description (or click Generate JD)..." value={jobForm.descriptionMarkdown} onChange={(e) => setJobForm({ ...jobForm, descriptionMarkdown: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setJobForm({ ...jobForm, descriptionMarkdown: `## ${jobForm.title || 'Engineer'}\n- Location: ${jobForm.location}\n- Salary: ${jobForm.salaryRange}\n- Core Skills: ${jobForm.skillsRequired}\n\nBuild production scalable systems at KARVAN.` })}>Generate JD</button>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy || !jobForm.title.trim()} onClick={() => act(async () => {
                  await apiRequest('/api/os/recruitment', { method: 'POST', body: JSON.stringify({ vacancyPayload: jobForm }) });
                  setJobForm({ ...jobForm, title: '', descriptionMarkdown: '' });
                  setNotice('Job vacancy published to /careers portal.');
                })}>Publish Job Vacancy</button>
              </div>
            </div>
            {recData.vacancies.map((v) => (
              <div key={v.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span><strong>{v.title}</strong> ({v.status})</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(async () => {
                  await apiRequest('/api/os/recruitment', { method: 'POST', body: JSON.stringify({ vacancyCloseId: v.id }) });
                  setNotice(`Toggled vacancy ${v.title}.`);
                })}>{v.status === 'OPEN' ? 'Close' : 'Reopen'}</button>
              </div>
            ))}
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Private Candidate ATS ({recData.applications.length})</h4>
            {recData.applications.length === 0 ? <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>No candidate applications yet. Candidates apply at `/careers`.</p> : recData.applications.map((a) => (
              <div key={a.id} style={{ padding: '0.6rem', borderRadius: '8px', background: 'rgba(15,23,42,0.7)', marginBottom: '0.5rem', fontSize: '0.78rem' }}>
                <strong>{a.candidate_name}</strong> ({a.candidate_email}) — {a.vacancy_title}
                <div style={{ display: 'grid', gap: '0.35rem', marginTop: '0.35rem' }}>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <select value={candUpdates[a.id]?.stage ?? a.stage} onChange={(e) => setCandUpdates({ ...candUpdates, [a.id]: { ...candUpdates[a.id], stage: e.target.value } })} style={{ padding: '0.25rem', borderRadius: '6px', background: 'rgba(15,23,42,0.9)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                      {recData.stages.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                    <input type="date" value={candUpdates[a.id]?.interviewDate ?? a.interview_date ?? ''} onChange={(e) => setCandUpdates({ ...candUpdates, [a.id]: { ...candUpdates[a.id], interviewDate: e.target.value } })} style={{ padding: '0.25rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                    <input type="number" min="0" max="100" placeholder="Score" value={candUpdates[a.id]?.assessmentScore ?? a.assessment_score ?? ''} onChange={(e) => setCandUpdates({ ...candUpdates, [a.id]: { ...candUpdates[a.id], assessmentScore: e.target.value } })} style={{ width: '65px', padding: '0.25rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  </div>
                  <input placeholder="Interview feedback / Offer note..." value={candUpdates[a.id]?.interviewFeedback ?? a.interview_feedback ?? ''} onChange={(e) => setCandUpdates({ ...candUpdates, [a.id]: { ...candUpdates[a.id], interviewFeedback: e.target.value } })} style={{ padding: '0.3rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                    const cu = candUpdates[a.id] || {};
                    await apiRequest('/api/os/recruitment', { method: 'POST', body: JSON.stringify({ applicationId: a.id, ...cu }) });
                    setNotice(`Updated candidate ${a.candidate_name}.`);
                  })}>Save Candidate Update</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DEVOPS, CI/CD, PRs, TECH DEBT, INCIDENTS, API ANALYTICS */}
      {subTab === 'devops' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <LuxuryBarChart
              title="Live API Usage & Endpoint Telemetry"
              subtitle="Captured HTTP traffic across platform routes"
              theme="light"
              defaultColor="#2563EB"
              formatValue={(v) => `${v} hits`}
              items={
                (devOps.apiAnalytics || []).length > 0
                  ? devOps.apiAnalytics.slice(0, 6).map((a) => ({ label: `${a.path_group} (${a.avg_ms}ms)`, value: Number(a.hits || 0), color: a.errors > 0 ? '#F59E0B' : '#2563EB' }))
                  : [{ label: '/api/os/devops', value: 1, color: '#2563EB' }]
              }
            />
            <div style={{ display: 'grid', gap: '0.85rem' }}>
              <LuxuryScoreGauge label="Platform SLA Readiness" valueText="99.9%" score={99} sublabel={`${devOps.environments.length} active environments`} color="#10B981" theme="light" />
              <LuxuryScoreGauge label="CI/CD Pipelines Logged" valueText={String(devOps.pipelines.length)} score={Math.min(100, Math.max(20, devOps.pipelines.length * 20))} sublabel={`${devOps.backups.length} DR backups verified`} color="#6366F1" theme="light" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><ServerCog size={16} color="#4ade80" /> Environments, CI/CD ({devOps.pipelines.length}) &amp; Backups ({devOps.backups.length})</h4>
            {devOps.environments.map((ev) => (
              <div key={ev.id} style={{ fontSize: '0.78rem', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <strong>{ev.env_name}</strong> ({ev.env_type}) • {ev.status}
              </div>
            ))}
            <div style={{ display: 'grid', gap: '0.4rem', marginTop: '0.7rem' }}>
              <select value={pipeForm.environment} onChange={(e) => setPipeForm({ ...pipeForm, environment: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                <option value="STAGING">Run Staging Pipeline</option>
                <option value="PRODUCTION">Promote Production Release (Gated)</option>
              </select>
              {pipeForm.environment === 'PRODUCTION' && (
                <label style={{ fontSize: '0.76rem', color: '#fde68a' }}><input type="checkbox" checked={pipeForm.productionApproved} onChange={(e) => setPipeForm({ ...pipeForm, productionApproved: e.target.checked })} /> Authorized Admin Production Approval</label>
              )}
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest('/api/os/devops', { method: 'POST', body: JSON.stringify({ actionType: 'RUN_PIPELINE', ...pipeForm }) });
                  setNotice(`CI/CD pipeline recorded for ${pipeForm.environment}.`);
                })}>Execute Pipeline Check</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                  const res = await apiRequest('/api/os/devops', { method: 'POST', body: JSON.stringify({ actionType: 'BACKUP_NOW' }) });
                  setNotice(`DR Backup created: ${res.backup.fileName}`);
                })}>DR Backup Now</button>
              </div>
            </div>
            <div style={{ marginTop: '0.65rem', maxHeight: '120px', overflowY: 'auto', fontSize: '0.75rem' }}>
              {(devOps.pipelines || []).slice(0, 4).map((p) => <div key={p.id}>{p.id}: {p.environment} ({p.pipeline_type}) — {p.status}</div>)}
            </div>
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Incidents, PRs, Tech Debt &amp; API Usage</h4>
            <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.45rem' }}>
              <input placeholder="Log System Incident..." value={incForm.title} onChange={(e) => setIncForm({ ...incForm, title: e.target.value })} style={{ flex: 1, padding: '0.35rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !incForm.title.trim()} onClick={() => act(async () => {
                await apiRequest('/api/os/devops', { method: 'POST', body: JSON.stringify({ actionType: 'CREATE_INCIDENT', ...incForm }) });
                setIncForm({ ...incForm, title: '' });
                setNotice('Incident logged.');
              })}>Incident</button>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.45rem' }}>
              <input placeholder="Log Tech Debt item..." value={debtForm.title} onChange={(e) => setDebtForm({ ...debtForm, title: e.target.value })} style={{ flex: 1, padding: '0.35rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !debtForm.title.trim()} onClick={() => act(async () => {
                await apiRequest('/api/os/devops', { method: 'POST', body: JSON.stringify({ actionType: 'LOG_TECH_DEBT', ...debtForm }) });
                setDebtForm({ ...debtForm, title: '' });
                setNotice('Tech debt logged.');
              })}>Tech Debt</button>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.55rem' }}>
              <input placeholder="Log PR Title..." value={prForm.title} onChange={(e) => setPrForm({ ...prForm, title: e.target.value })} style={{ flex: 1, padding: '0.35rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !prForm.title.trim()} onClick={() => act(async () => {
                await apiRequest('/api/os/devops', { method: 'POST', body: JSON.stringify({ actionType: 'LOG_PR', ...prForm }) });
                setPrForm({ ...prForm, title: '' });
                setNotice('PR logged.');
              })}>Log PR</button>
            </div>
            {devOps.incidents.slice(0, 3).map((i) => (
              <div key={i.id} style={{ fontSize: '0.76rem', padding: '0.3rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>{i.severity}</strong>: {i.title} ({i.status})</span>
                {i.status !== 'RESOLVED' && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(async () => {
                    await apiRequest('/api/os/devops', { method: 'POST', body: JSON.stringify({ actionType: 'RESOLVE_INCIDENT', incidentId: i.id }) });
                    setNotice(`Resolved incident ${i.id}`);
                  })}>Resolve</button>
                )}
              </div>
            ))}
            <div style={{ fontSize: '0.75rem', marginTop: '0.5rem', color: '#93c5fd' }}>
              <strong>Live API Usage:</strong> {(devOps.apiAnalytics || []).slice(0, 4).map((a) => `${a.path_group}: ${a.hits} (${a.avg_ms}ms)`).join(' | ') || 'Traffic metrics recording live'}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* TAB 4: CRM 8-STAGE SALES & CUSTOMER SUCCESS */}
      {subTab === 'crm-cs' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <LuxuryBarChart
              title="Sales CRM Stage Distribution"
              subtitle={`Lead pipeline across ${(crmData.leads || []).length} tracked prospects`}
              theme="light"
              defaultColor="#10B981"
              formatValue={(v) => `${v} leads`}
              items={[
                { label: 'New & Contacted', value: (crmData.leads || []).filter((l) => ['New Lead', 'Contacted'].includes(l.stage)).length, color: '#3B82F6' },
                { label: 'Discovery & Proposal', value: (crmData.leads || []).filter((l) => ['Consultation', 'Requirements Collected', 'Quotation Sent'].includes(l.stage)).length, color: '#8B5CF6' },
                { label: 'Negotiation & Sign-off', value: (crmData.leads || []).filter((l) => ['Negotiation', 'Agreement Approved'].includes(l.stage)).length, color: '#F59E0B' },
                { label: 'Project Won', value: (crmData.leads || []).filter((l) => l.stage === 'Project Won').length, color: '#10B981' }
              ]}
            />
            <div style={{ display: 'grid', gap: '0.85rem' }}>
              <LuxuryScoreGauge label="CRM Win Conversion" valueText={`${crmData.analytics?.conversionRatePercent || 0}%`} score={Number(crmData.analytics?.conversionRatePercent || 0)} sublabel="Closed Won vs Total Pipeline" color="#2563EB" theme="light" />
              <LuxuryScoreGauge label="Customer CSAT Rating" valueText={csData.avgCsat ? `${csData.avgCsat}/5` : '5.0/5'} score={csData.avgCsat ? Math.round((Number(csData.avgCsat) / 5) * 100) : 100} sublabel={`${csData.subscriptions.length} active maintenance SLAs`} color="#10B981" theme="light" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><TrendingUp size={16} color="#38bdf8" /> Enterprise CRM Pipeline (Conv: {crmData.analytics.conversionRatePercent || 0}%)</h4>
            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.7rem' }}>
              <input placeholder="Lead Contact Name" value={leadForm.leadName} onChange={(e) => setLeadForm({ ...leadForm, leadName: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input placeholder="Email" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input type="number" placeholder="Est INR" value={leadForm.estimatedValueInr} onChange={(e) => setLeadForm({ ...leadForm, estimatedValueInr: e.target.value })} style={{ width: '95px', padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input type="date" value={leadForm.followUpDate} onChange={(e) => setLeadForm({ ...leadForm, followUpDate: e.target.value })} style={{ width: '130px', padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} title="Follow-up Date" />
              </div>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !leadForm.leadName || !leadForm.email} onClick={() => act(async () => {
                await apiRequest('/api/os/crm', { method: 'POST', body: JSON.stringify(leadForm) });
                setLeadForm({ leadName: '', companyName: '', email: '', estimatedValueInr: '', followUpDate: '' });
                setNotice('Added CRM lead at Stage 1 (New Lead).');
              })}>Add Lead</button>
            </div>
            {crmData.leads.slice(0, 5).map((l) => (
              <div key={l.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <span><strong>{l.lead_name}</strong> (₹{l.estimated_value_inr}) {l.follow_up_date ? `• Follow-up ${l.follow_up_date}` : ''}</span>
                  <select value={l.stage} onChange={(e) => act(async () => {
                    await apiRequest('/api/os/crm', { method: 'POST', body: JSON.stringify({ leadId: l.id, stage: e.target.value, generateProposal: e.target.value === 'Quotation Sent' }) });
                    setNotice(`Updated lead ${l.lead_name} -> ${e.target.value}.`);
                  })} style={{ padding: '0.2rem', borderRadius: '6px', background: 'rgba(15,23,42,0.9)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                    {crmData.stages.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                {l.proposal_markdown && <div style={{ color: '#93c5fd', fontSize: '0.72rem' }}>Proposal Generated ✓</div>}
              </div>
            ))}
            <h5 style={{ margin: '0.75rem 0 0.35rem' }}>Partners &amp; Referrals ({crmData.partners.length})</h5>
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
              <input placeholder="Partner Name" value={partnerForm.partnerName} onChange={(e) => setPartnerForm({ ...partnerForm, partnerName: e.target.value })} style={{ flex: 1, padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Code (e.g. KARVAN10)" value={partnerForm.referralCode} onChange={(e) => setPartnerForm({ ...partnerForm, referralCode: e.target.value })} style={{ width: '130px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !partnerForm.partnerName || !partnerForm.referralCode} onClick={() => act(async () => {
                await apiRequest('/api/os/crm', { method: 'POST', body: JSON.stringify({ partnerPayload: partnerForm }) });
                setPartnerForm({ partnerName: '', partnerEmail: '', referralCode: '', commissionPercent: '10' });
                setNotice('Added referral partner.');
              })}>Add Partner</button>
            </div>
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><HeartHandshake size={16} color="#4ade80" /> Customer Success &amp; Maintenance Plans</h4>
            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.7rem' }}>
              <select value={csSubForm.packageId} onChange={(e) => setCsSubForm({ ...csSubForm, packageId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                {csData.packages.map((p) => <option key={p.id} value={p.id}>{p.name} (₹{p.monthly_price_inr}/mo • SLA {p.sla_response_hours}h)</option>)}
              </select>
              <input placeholder="Client Email" value={csSubForm.clientEmail} onChange={(e) => setCsSubForm({ ...csSubForm, clientEmail: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input placeholder="Domain (e.g. brand.in)" value={csSubForm.domainName} onChange={(e) => setCsSubForm({ ...csSubForm, domainName: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input type="date" value={csSubForm.domainRenewalDate} onChange={(e) => setCsSubForm({ ...csSubForm, domainRenewalDate: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} title="Domain Renewal Date" />
              </div>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !csSubForm.clientEmail} onClick={() => act(async () => {
                await apiRequest('/api/os/customer-success', { method: 'POST', body: JSON.stringify(csSubForm) });
                setCsSubForm({ packageId: 'MNT-BASIC', clientEmail: '', domainName: '', domainRenewalDate: '' });
                setNotice('Activated Customer Success maintenance subscription.');
              })}>Activate Maintenance Subscription</button>
            </div>
            {csData.subscriptions.slice(0, 6).map((s) => (
              <div key={s.id} style={{ fontSize: '0.77rem', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <strong>{s.package_name}</strong> — {s.client_email} ({s.domain_name || 'No domain'}) • {s.status} {s.domain_renewal_date ? `• Domain Exp: ${s.domain_renewal_date}` : ''}
              </div>
            ))}
          </div>
          </div>
        </div>
      )}

      {/* TAB 5: 10 AI AGENTS, ORCHESTRATOR, WORKFLOW AUTOMATION & SAAS MARKETPLACE */}
      {subTab === 'ai-saas' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Bot size={16} color="#a855f7" /> 10 Specialized AI Agents &amp; Orchestrator</h4>
            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <select value={agentForm.agentId} onChange={(e) => setAgentForm({ ...agentForm, agentId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                {aiData.agents.map((a) => <option key={a.id} value={a.id}>{a.name} — {a.specialty}</option>)}
              </select>
              <textarea rows={2} placeholder="Instruction for selected specialized AI agent..." value={agentForm.promptText} onChange={(e) => setAgentForm({ ...agentForm, promptText: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !agentForm.promptText.trim()} onClick={() => act(async () => {
                const r = await apiRequest('/api/os/ai-command/run', { method: 'POST', body: JSON.stringify(agentForm) });
                setAgentForm({ ...agentForm, promptText: '' });
                setNotice(`${r.result.agentName} completed (${r.result.providerMode}).`);
              })}>Run Specialized AI Agent</button>
              <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                <input placeholder="Multi-Agent Goal (PM + Security + Docs)..." value={orchGoal} onChange={(e) => setOrchGoal(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy || orchGoal.trim().length < 6} onClick={() => act(async () => {
                  const r = await apiRequest('/api/os/ai-command/orchestrate', { method: 'POST', body: JSON.stringify({ goalPrompt: orchGoal }) });
                  setOrchOutput(r);
                  setOrchGoal('');
                  setNotice(`Orchestrated ${r.steps.length} agents (${r.orchestrationId}).`);
                })}><Cpu size={13} /> Orchestrate</button>
              </div>
            </div>
            {orchOutput && (
              <div style={{ marginTop: '0.6rem', padding: '0.55rem', borderRadius: '8px', background: 'rgba(168,85,247,0.1)', fontSize: '0.76rem' }}>
                <strong>Orchestration {orchOutput.orchestrationId}</strong>
                {orchOutput.steps.map((st) => <div key={st.agentId}>• {st.agentId}: {st.result?.summary || st.error}</div>)}
              </div>
            )}
            <div style={{ marginTop: '0.65rem', maxHeight: '140px', overflowY: 'auto', fontSize: '0.76rem' }}>
              {aiData.recentRuns.slice(0, 5).map((r) => (
                <div key={r.id} style={{ padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <strong>{r.agent_id}</strong> ({r.provider_mode}): {r.response?.summary}
                </div>
              ))}
            </div>
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Workflow size={16} color="#38bdf8" /> Workflow Automations &amp; Digital/SaaS Store ({mktData.products.length})</h4>
            <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.5rem' }}>
              <input placeholder="Automation Rule Name" value={wfForm.name} onChange={(e) => setWfForm({ ...wfForm, name: e.target.value })} style={{ flex: 1, padding: '0.38rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !wfForm.name.trim()} onClick={() => act(async () => {
                await apiRequest('/api/os/workflows', { method: 'POST', body: JSON.stringify(wfForm) });
                setWfForm({ ...wfForm, name: '' });
                setNotice('Saved automation rule.');
              })}>Add Rule</button>
            </div>
            {aiData.workflows.slice(0, 4).map((w) => (
              <div key={w.id} style={{ fontSize: '0.77rem', padding: '0.3rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between' }}>
                <span>{w.name} ({w.run_count} runs)</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(async () => {
                  await apiRequest('/api/os/workflows', { method: 'POST', body: JSON.stringify({ runWorkflowId: w.id }) });
                  setNotice(`Executed workflow "${w.name}".`);
                })}>Trigger</button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.65rem', flexWrap: 'wrap' }}>
              <input placeholder="SaaS / Product Title" value={prodForm.title} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} style={{ flex: '1 1 130px', padding: '0.38rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input type="number" placeholder="Price INR" value={prodForm.priceInr} onChange={(e) => setProdForm({ ...prodForm, priceInr: e.target.value })} style={{ width: '95px', padding: '0.38rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !prodForm.title || !prodForm.priceInr} onClick={() => act(async () => {
                await apiRequest('/api/os/marketplace', { method: 'POST', body: JSON.stringify({ productPayload: prodForm }) });
                setProdForm({ ...prodForm, title: '', priceInr: '' });
                setNotice('Added SaaS / Digital Product to catalog.');
              })}>Add SaaS Item</button>
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
              <Briefcase size={12} style={{ verticalAlign: 'middle' }} /> Catalog Products:
              {mktData.products.map((p) => <div key={p.id}>• {p.title} — ₹{p.price_inr} ({p.billing_cycle})</div>)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
