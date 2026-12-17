import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  DollarSign,
  RefreshCw,
  Target,
  TrendingUp
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

export default function EmployeeDepartmentOs() {
  const [subTab, setSubTab] = useState('dept-hr');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [org, setOrg] = useState({ departments: [], hierarchy: null });
  const [hr, setHr] = useState({ onboarding: [], shifts: [], okrs: [], recognitions: [], trainings: [], meetings: [], articles: [] });
  const [claims, setClaims] = useState([]);
  const [aiCmd, setAiCmd] = useState({ permittedAgents: [], recentRuns: [] });
  const [salesCrm, setSalesCrm] = useState(null);

  const [claimForm, setClaimForm] = useState({ category: 'Software / Tooling', description: '', amountInr: '' });
  const [okrForm, setOkrForm] = useState({ objectiveTitle: '', keyResult: '' });
  const [agentRun, setAgentRun] = useState({ agentId: '', promptText: '' });
  const [kbQuery, setKbQuery] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [orgRes, hrRes, clRes, aiRes] = await Promise.all([
        apiRequest('/api/os/departments'),
        apiRequest('/api/os/hr'),
        apiRequest('/api/os/expense-claims'),
        apiRequest('/api/os/ai-command')
      ]);
      setOrg(orgRes);
      setHr(hrRes);
      setClaims(clRes.claims || []);
      setAiCmd(aiRes);
      if (aiRes.permittedAgents?.length && !agentRun.agentId) {
        setAgentRun((prev) => ({ ...prev, agentId: aiRes.permittedAgents[0].id }));
      }
      // Optional Sales CRM if employee belongs to Sales/Marketing dept (silently ignored otherwise)
      apiRequest('/api/os/crm').then(setSalesCrm).catch(() => setSalesCrm(null));
    } catch (err) {
      setError(err.message);
    }
  }, [agentRun.agentId]);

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

  const filteredArticles = (hr.articles || []).filter(
    (a) => !kbQuery.trim() || `${a.title} ${a.tags} ${a.content_markdown}`.toLowerCase().includes(kbQuery.toLowerCase())
  );

  return (
    <div style={{ display: 'grid', gap: '1.2rem' }}>
      <div className="glass" style={{ padding: '1.15rem', borderRadius: '14px', border: '1px solid rgba(56,189,248,0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Building2 size={18} color="#38bdf8" /> Department &amp; Workforce OS Workspace
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Department Org Chart, Onboarding, Shifts, OKRs, Knowledge Base, Expense Claims &amp; Permitted AI Agents
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadAll}><RefreshCw size={13} /> Sync</button>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
          {[
            ['dept-hr', 'Department, Onboarding & Shifts'],
            ['okrs-kb', 'OKRs, Meetings & Knowledge Base'],
            ['claims', `Expense Claims (${claims.length})`],
            ['ai-agents', `Permitted AI Agents (${aiCmd.permittedAgents.length})`]
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setSubTab(id); setError(''); setNotice(''); }} className={subTab === id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
              {label}
            </button>
          ))}
          {salesCrm && (
            <button type="button" onClick={() => { setSubTab('sales'); setError(''); setNotice(''); }} className={subTab === 'sales' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
              Sales CRM ({salesCrm.leads?.length || 0})
            </button>
          )}
        </div>
      </div>

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac' }}>{notice}</div>}

      {subTab === 'dept-hr' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Authorized Departments ({org.departments.length})</h4>
            {org.departments.map((d) => (
              <div key={d.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.8rem' }}>
                <strong>{d.name}</strong> — {d.description}
              </div>
            ))}
          </div>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>My Onboarding, Shifts &amp; Recognitions</h4>
            {(hr.onboarding || []).map((o) => (
              <div key={o.id} style={{ fontSize: '0.8rem', padding: '0.35rem 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{o.checklist_item} ({o.status})</span>
                {o.status !== 'COMPLETED' && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(async () => {
                    await apiRequest('/api/os/hr', { method: 'POST', body: JSON.stringify({ recordType: 'ONBOARDING', completeId: o.id }) });
                    setNotice('Completed onboarding item.');
                  })}><CheckCircle2 size={12} /> Complete</button>
                )}
              </div>
            ))}
            {(hr.shifts || []).map((s) => (
              <div key={s.id} style={{ fontSize: '0.78rem', color: '#93c5fd', marginTop: '0.4rem' }}>
                Shift: {s.shift_name} ({s.start_time}–{s.end_time} {s.timezone}, {s.work_days})
              </div>
            ))}
            {(hr.recognitions || []).map((r) => (
              <div key={r.id} style={{ fontSize: '0.78rem', color: '#fde68a', marginTop: '0.35rem' }}>
                Award: <strong>{r.badge_title}</strong> — {r.reason}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'okrs-kb' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Target size={16} color="#38bdf8" /> My OKRs ({hr.okrs.length})</h4>
            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.6rem' }}>
              <input placeholder="Objective Title" value={okrForm.objectiveTitle} onChange={(e) => setOkrForm({ ...okrForm, objectiveTitle: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Measurable Key Result" value={okrForm.keyResult} onChange={(e) => setOkrForm({ ...okrForm, keyResult: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !okrForm.objectiveTitle || !okrForm.keyResult} onClick={() => act(async () => {
                await apiRequest('/api/os/hr', { method: 'POST', body: JSON.stringify({ recordType: 'OKR', ...okrForm }) });
                setOkrForm({ objectiveTitle: '', keyResult: '' });
                setNotice('Saved OKR objective.');
              })}>Add OKR</button>
            </div>
            {(hr.okrs || []).map((o) => (
              <div key={o.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                <span><strong>{o.objective_title}</strong> — {o.key_result} ({o.progress_percent}%)</span>
                {o.progress_percent < 100 && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => act(async () => {
                    const nextPct = Math.min(100, Number(o.progress_percent || 0) + 25);
                    await apiRequest('/api/os/hr', { method: 'POST', body: JSON.stringify({ recordType: 'OKR', okrId: o.id, progressPercent: nextPct }) });
                    setNotice(`Updated OKR progress to ${nextPct}%.`);
                  })}>+25%</button>
                )}
              </div>
            ))}
            {(hr.meetings || []).length > 0 && (
              <div style={{ marginTop: '0.65rem', fontSize: '0.76rem' }}>
                <strong>Upcoming / Recent Meetings:</strong>
                {hr.meetings.slice(0, 3).map((mt) => <div key={mt.id}>• {mt.title} ({mt.scheduled_for?.slice(0, 10)}) — {mt.decisions_markdown || mt.agenda}</div>)}
              </div>
            )}
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><BookOpen size={16} color="#4ade80" /> Company Knowledge Base</h4>
            <input placeholder="Search internal SOPs & architecture docs..." value={kbQuery} onChange={(e) => setKbQuery(e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)', marginBottom: '0.6rem' }} />
            {filteredArticles.map((a) => (
              <div key={a.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem' }}>
                <strong>{a.title}</strong>
                <div style={{ color: 'var(--text-secondary)' }}>{a.content_markdown}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'claims' && (
        <div className="glass" style={{ padding: '1rem', borderRadius: '12px', maxWidth: '560px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><DollarSign size={16} color="#fbbf24" /> Submit Employee Expense Claim (Requires Admin Approval)</h4>
          <div style={{ display: 'grid', gap: '0.45rem' }}>
            <input placeholder="Category" value={claimForm.category} onChange={(e) => setClaimForm({ ...claimForm, category: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <input placeholder="Description" value={claimForm.description} onChange={(e) => setClaimForm({ ...claimForm, description: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <input type="number" placeholder="Amount INR" value={claimForm.amountInr} onChange={(e) => setClaimForm({ ...claimForm, amountInr: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || !claimForm.description || !claimForm.amountInr} onClick={() => act(async () => {
              await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'SUBMIT_EXPENSE_CLAIM', ...claimForm }) });
              setClaimForm({ category: 'Software / Tooling', description: '', amountInr: '' });
              setNotice('Expense claim submitted for Founder/Admin approval.');
            })}>Submit Expense Claim</button>
          </div>
          {claims.map((c) => (
            <div key={c.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem' }}>
              <strong>{c.id}</strong> • ₹{c.amount_inr} ({c.category}) — <strong>{c.status}</strong>
            </div>
          ))}
        </div>
      )}

      {subTab === 'ai-agents' && (
        <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Bot size={16} color="#a855f7" /> Role-Permitted Specialized AI Agents</h4>
          <div style={{ display: 'grid', gap: '0.45rem', maxWidth: '640px' }}>
            <select value={agentRun.agentId} onChange={(e) => setAgentRun({ ...agentRun, agentId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
              {aiCmd.permittedAgents.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.specialty})</option>)}
            </select>
            <textarea rows={2} placeholder="Enter permitted work task or analysis instruction..." value={agentRun.promptText} onChange={(e) => setAgentRun({ ...agentRun, promptText: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || !agentRun.agentId || !agentRun.promptText.trim()} onClick={() => act(async () => {
              const r = await apiRequest('/api/os/ai-command/run', { method: 'POST', body: JSON.stringify(agentRun) });
              setAgentRun({ ...agentRun, promptText: '' });
              setNotice(`${r.result.agentName}: ${r.result.summary}`);
            })}>Run AI Agent</button>
          </div>
          {aiCmd.recentRuns.slice(0, 4).map((r) => (
            <div key={r.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem' }}>
              <strong>{r.agent_id}</strong>: {r.response?.summary}
            </div>
          ))}
        </div>
      )}

      {subTab === 'sales' && salesCrm && (
        <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><TrendingUp size={16} color="#38bdf8" /> Authorized Sales Department CRM</h4>
          {(salesCrm.leads || []).map((l) => (
            <div key={l.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.8rem' }}>
              <strong>{l.lead_name}</strong> ({l.company_name || l.email}) — Stage: <strong>{l.stage}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
