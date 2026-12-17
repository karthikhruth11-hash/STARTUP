import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  IndianRupee,
  RefreshCw,
  Send,
  Sparkles,
  UserPlus,
  Users,
  AlertCircle
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import ProjectPrivateChat from './ProjectPrivateChat';

const SKILL_CATEGORIES = [
  'HTML', 'CSS', 'JavaScript', 'React', 'Next.js', 'Node.js',
  'Python', 'Flask', 'Django', 'Java', 'PHP', 'MySQL', 'MongoDB',
  'UI/UX Design', 'WordPress', 'Cybersecurity', 'AI/ML',
  'Mobile App Development', 'Cloud and DevOps'
];

function SimpleBarChart({ title, items = [], labelKey = 'label', valueKey = 'value', prefix = '', color = '#22D3EE' }) {
  const maxVal = Math.max(1, ...items.map((i) => Number(i[valueKey] || 0)));
  return (
    <div style={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.15rem' }}>
      <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.85rem' }}>{title}</div>
      {items.length === 0 ? (
        <div style={{ color: '#64748b', fontSize: '0.8rem', padding: '1rem 0' }}>No database records yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {items.map((item, idx) => {
            const val = Number(item[valueKey] || 0);
            const pct = Math.max(4, Math.round((val / maxVal) * 100));
            return (
              <div key={idx} style={{ fontSize: '0.78rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', marginBottom: '0.2rem' }}>
                  <span>{String(item[labelKey] || 'N/A')}</span>
                  <strong style={{ color: '#fff' }}>{prefix}{val.toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ height: '7px', backgroundColor: '#1e293b', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: '999px' }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminLifecycleHub({ currentUser, initialTab = 'enquiries' }) {
  const [subTab, setSubTab] = useState(initialTab); // 'enquiries' | 'projects' | 'employees' | 'payouts' | 'analytics'
  const [enquiries, setEnquiries] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [policy, setPolicy] = useState({ employeeSharePercent: 30, companySharePercent: 70, defaultAdvancePercent: 0 });
  const [analytics, setAnalytics] = useState(null);

  const [selectedEnquiryId, setSelectedEnquiryId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [matchResult, setMatchResult] = useState(null);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Enquiry review & quote state
  const [quotePrice, setQuotePrice] = useState('50000');
  const [quoteAdvPct, setQuoteAdvPct] = useState('0');
  const [quoteEmpPct, setQuoteEmpPct] = useState('30');
  const [progPctInput, setProgPctInput] = useState('50');
  const [progStageLabel, setProgStageLabel] = useState('50% completed');
  const [progExplanation, setProgExplanation] = useState('');
  const [progPreviewUrl, setProgPreviewUrl] = useState('');
  const [quoteDeliveryDate, setQuoteDeliveryDate] = useState('');
  const [quoteScope, setQuoteScope] = useState('');
  const [quoteIncluded, setQuoteIncluded] = useState('Responsive Frontend, Secure Backend API, Database & Deployment');
  const [quoteExcluded, setQuoteExcluded] = useState('Paid 3rd-party SaaS subscriptions');
  const [quoteRevisions, setQuoteRevisions] = useState('2');
  const [evalFeasibility, setEvalFeasibility] = useState('Feasible');
  const [evalSkills, setEvalSkills] = useState('React, Node.js, MongoDB');
  const [evalComplexity, setEvalComplexity] = useState('Medium');
  const [evalDays, setEvalDays] = useState('14');
  const [evalNote, setEvalNote] = useState('');

  // Project assignment & delivery state
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignInstructions, setAssignInstructions] = useState('');
  const [assignTasksInput, setAssignTasksInput] = useState('');
  const [handoverNote, setHandoverNote] = useState('');
  const [deployUrlInput, setDeployUrlInput] = useState('');
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  // Employee creation form
  const [empForm, setEmpForm] = useState({
    name: '',
    email: '',
    phone: '',
    education: '',
    experienceYears: '3',
    skills: ['React', 'Node.js'],
    customSkill: '',
    qualifications: '',
    certifications: '',
    portfolioUrl: '',
    githubUrl: '',
    linkedinUrl: '',
    previousProjects: '',
    preferredTech: 'React, Node.js, SQLite',
    availabilityStatus: 'AVAILABLE'
  });

  // Payout form state
  const [payoutRefs, setPayoutRefs] = useState({});

  const loadAll = useCallback(async () => {
    try {
      const [eRes, pRes, empRes, payRes, polRes, anRes] = await Promise.all([
        apiRequest('/api/lifecycle/enquiries'),
        apiRequest('/api/lifecycle/projects'),
        apiRequest('/api/admin/lifecycle/employees'),
        apiRequest('/api/lifecycle/payouts'),
        apiRequest('/api/admin/lifecycle/financial-policy'),
        apiRequest('/api/admin/lifecycle/analytics')
      ]);
      const eList = eRes?.enquiries || [];
      const pList = pRes?.projects || [];
      setEnquiries(eList);
      setProjects(pList);
      setEmployees(empRes?.employees || []);
      setPayouts(payRes?.payouts || []);
      if (polRes?.policy) setPolicy(polRes.policy);
      setAnalytics(anRes || null);

      if (eList.length > 0 && !selectedEnquiryId) setSelectedEnquiryId(eList[0].id);
      if (pList.length > 0 && !selectedProjectId) setSelectedProjectId(pList[0].id);
    } catch (err) {
      setError(err.message || 'Failed to load lifecycle operations.');
    }
  }, [selectedEnquiryId, selectedProjectId]);

  useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeEnquiry = enquiries.find((e) => e.id === selectedEnquiryId) || enquiries[0] || null;
  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0] || null;

  useEffect(() => {
    if (!activeProject?.id || subTab !== 'projects') return;
    apiRequest(`/api/admin/lifecycle/projects/${encodeURIComponent(activeProject.id)}/employee-matches`)
      .then((res) => setMatchResult(res))
      .catch(() => setMatchResult(null));
  }, [activeProject?.id, subTab]);

  const runEnquiryAction = async (action) => {
    if (!activeEnquiry) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest(`/api/admin/lifecycle/enquiries/${encodeURIComponent(activeEnquiry.id)}/review`, {
        method: 'PUT',
        body: JSON.stringify({
          action,
          technicalFeasibility: evalFeasibility,
          requiredSkills: evalSkills,
          complexity: evalComplexity,
          estimatedDays: Number(evalDays || 14),
          infoRequestNote: evalNote,
          meetingSlot: evalNote,
          rejectionReason: evalNote,
          totalPriceInr: Number(quotePrice || 0),
          advancePercent: Number(quoteAdvPct === '' ? 0 : quoteAdvPct),
          employeeSharePercent: Number(quoteEmpPct === '' ? 30 : quoteEmpPct),
          requireClientApproval: true,
          estimatedDeliveryDate: quoteDeliveryDate || activeEnquiry.preferredDeliveryDate,
          scope: quoteScope || activeEnquiry.projectDescription,
          includedFeatures: quoteIncluded,
          excludedFeatures: quoteExcluded,
          includedRevisions: Number(quoteRevisions || 2)
        })
      });
      if (res?.success) {
        setNotice(`✓ Enquiry ${activeEnquiry.id} updated (${action}). Client notified.`);
        await loadAll();
        if (res.project?.id) setSelectedProjectId(res.project.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePaymentAction = async (paymentId, action) => {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/lifecycle/payments/${encodeURIComponent(paymentId)}`, {
        method: 'PUT',
        body: JSON.stringify({ action })
      });
      if (res?.success) {
        setNotice(`✓ Payment ${paymentId} processed (${action}).`);
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePublishProgressReport = async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/progress-report`, {
        method: 'POST',
        body: JSON.stringify({
          progressPercent: Number(progPctInput || 50),
          stageLabel: progStageLabel,
          explanation: progExplanation,
          previewUrl: progPreviewUrl,
          approvedByAdmin: true
        })
      });
      if (res?.success) {
        setNotice(
          res.milestone50Triggered
            ? `✓ Published ${progPctInput}% report & triggered automatic 50% Milestone notification to client!`
            : `✓ Published ${progPctInput}% progress report to client.`
        );
        setProgExplanation('');
        await loadAll();
      }
    } catch (err) {
      setError(err.message || 'Could not publish progress report.');
    }
  };

  const handleSpecDecision = async (action) => {
    if (!activeProject) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/lifecycle/projects/${encodeURIComponent(activeProject.id)}/specifications`, {
        method: 'PUT',
        body: JSON.stringify({ action, clarificationNote: evalNote })
      });
      if (res?.success) {
        setNotice(`✓ Specifications updated (${action}).`);
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssignEmployee = async (e) => {
    e.preventDefault();
    if (!activeProject || !assignEmpId) return;
    setError('');
    setNotice('');
    try {
      const tasks = assignTasksInput.split('\n').map((t) => t.trim()).filter(Boolean);
      const res = await apiRequest(`/api/admin/lifecycle/projects/${encodeURIComponent(activeProject.id)}/assign`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId: assignEmpId,
          adminInstructions: assignInstructions,
          initialTasks: tasks
        })
      });
      if (res?.success) {
        setNotice(`✓ Project ${activeProject.id} assigned cleanly! Employee notified.`);
        setAssignTasksInput('');
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProjectManage = async (action, extra = {}) => {
    if (!activeProject) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/lifecycle/projects/${encodeURIComponent(activeProject.id)}/manage`, {
        method: 'POST',
        body: JSON.stringify({ action, ...extra })
      });
      if (res?.success) {
        setNotice(`✓ Project action (${action}) saved.`);
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevisionAction = async (revisionId, action, additionalPriceInr = 0) => {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/lifecycle/revisions/${encodeURIComponent(revisionId)}`, {
        method: 'PUT',
        body: JSON.stringify({ action, additionalPriceInr })
      });
      if (res?.success) {
        setNotice(`✓ Revision ${revisionId} updated (${action}).`);
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const mergedSkills = [...empForm.skills];
      if (empForm.customSkill.trim()) {
        mergedSkills.push(...empForm.customSkill.split(',').map((s) => s.trim()).filter(Boolean));
      }
      const res = await apiRequest('/api/admin/lifecycle/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...empForm,
          experienceYears: Number(empForm.experienceYears || 2),
          skills: Array.from(new Set(mergedSkills))
        })
      });
      if (res?.success) {
        setNotice(`✓ Employee ${res.employee.name} (${res.employee.id}) saved with EMPLOYEE portal access via Gmail OTP!`);
        setEmpForm({
          name: '', email: '', phone: '', education: '', experienceYears: '3',
          skills: ['React', 'Node.js'], customSkill: '', qualifications: '', certifications: '',
          portfolioUrl: '', githubUrl: '', linkedinUrl: '', previousProjects: '',
          preferredTech: 'React, Node.js', availabilityStatus: 'AVAILABLE'
        });
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/admin/lifecycle/financial-policy', {
        method: 'PUT',
        body: JSON.stringify({
          employeeSharePercent: Number(policy.employeeSharePercent),
          companySharePercent: Number(100 - Number(policy.employeeSharePercent)),
          defaultAdvancePercent: Number(policy.defaultAdvancePercent)
        })
      });
      if (res?.success) {
        setPolicy(res.policy);
        setNotice('✓ Future project 30/70 revenue policy updated!');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRecordPayout = async (proj) => {
    const ref = String(payoutRefs[proj.id] || '').trim();
    if (!ref) {
      setError('Enter confirmed bank/UPI transaction reference before marking employee payout as PAID.');
      return;
    }
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/lifecycle/payouts/${encodeURIComponent(proj.id)}`, {
        method: 'POST',
        body: JSON.stringify({
          confirmed: true,
          transactionReference: ref,
          paymentMethod: 'UPI',
          allowMilestonePayout: proj.status !== 'COMPLETED'
        })
      });
      if (res?.success) {
        setNotice(`✓ Recorded ₹${Number(res.payout.payout_amount_inr).toLocaleString('en-IN')} payout for ${proj.projectName}.`);
        await loadAll();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const totalPriceNum = Number(quotePrice || 0);
  const advPctNum = Number(quoteAdvPct || 10);
  const previewAdv = Math.round((totalPriceNum * advPctNum) / 100);
  const previewRem = Math.max(0, totalPriceNum - previewAdv);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Sub-navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {[
            { id: 'enquiries', label: `Enquiries Review (${enquiries.length})`, icon: ClipboardList },
            { id: 'projects', label: `Projects, Matching & Specs (${projects.length})`, icon: Briefcase },
            { id: 'employees', label: `Employees Directory (${employees.length})`, icon: Users },
            { id: 'payouts', label: `30% / 70% Revenue & Payouts`, icon: IndianRupee },
            { id: 'analytics', label: `Business Analytics & Charts`, icon: BarChart3 }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={subTab === t.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                style={{ gap: '0.35rem' }}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={loadAll} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem', display: 'flex', gap: '0.5rem' }}><AlertCircle size={15} /><span>{error}</span></div>}
      {notice && <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem', display: 'flex', gap: '0.5rem' }}><CheckCircle2 size={15} /><span>{notice}</span></div>}

      {/* ===================================================================== */}
      {/* SUBTAB 1: ENQUIRIES REVIEW & QUOTATION                                */}
      {/* ===================================================================== */}
      {subTab === 'enquiries' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) minmax(360px, 2fr)', gap: '1.25rem', alignItems: 'start' }}>
          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.35rem' }}>Client Enquiries Queue</div>
            {enquiries.length === 0 ? (
              <div style={{ color: '#64748b', fontSize: '0.82rem' }}>No Form 1 enquiries submitted yet.</div>
            ) : (
              enquiries.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelectedEnquiryId(e.id)}
                  style={{
                    textAlign: 'left',
                    padding: '0.75rem',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    backgroundColor: activeEnquiry?.id === e.id ? 'rgba(37,99,235,0.2)' : 'rgba(255,255,255,0.02)',
                    border: activeEnquiry?.id === e.id ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.06)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#22D3EE' }}>
                    <span>{e.id}</span>
                    <span>{e.status}</span>
                  </div>
                  <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.88rem', marginTop: '0.2rem' }}>{e.projectName}</div>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{e.clientName} • {e.projectCategory} • {e.expectedBudget || 'TBD'}</div>
                </button>
              ))
            )}
          </div>

          {activeEnquiry && (
            <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <div>
                  <span style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{activeEnquiry.id} • Submitted {new Date(activeEnquiry.createdAt).toLocaleDateString()}</span>
                  <h3 style={{ color: '#fff', fontSize: '1.25rem', margin: '0.2rem 0' }}>{activeEnquiry.projectName}</h3>
                </div>
                <span className="badge badge-primary">{activeEnquiry.status}</span>
              </div>

              <div style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.65, padding: '0.9rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '10px', marginBottom: '1rem' }}>
                <div><strong>Client:</strong> {activeEnquiry.clientName} ({activeEnquiry.companyName || 'Individual'}) • {activeEnquiry.clientEmail} • {activeEnquiry.whatsappPhone}</div>
                <div><strong>Location:</strong> {activeEnquiry.city}, {activeEnquiry.country} | <strong>Budget:</strong> {activeEnquiry.expectedBudget} | <strong>Priority:</strong> {activeEnquiry.priority}</div>
                <div style={{ marginTop: '0.45rem' }}><strong>Description:</strong> {activeEnquiry.projectDescription}</div>
                {activeEnquiry.initialRequirements?.mainFeatures && <div><strong>Features Requested:</strong> {activeEnquiry.initialRequirements.mainFeatures}</div>}
                {activeEnquiry.attachments?.length > 0 && (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    {activeEnquiry.attachments.map((att, i) => (
                      <a key={i} href={att.dataUrl} download={att.name} className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem' }}><Download size={12} /> {att.name}</a>
                    ))}
                  </div>
                )}
              </div>

              {/* Admin Feasibility & Quotation Form */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                <div><label className="form-label">Technical Feasibility</label><input className="form-control" value={evalFeasibility} onChange={(e) => setEvalFeasibility(e.target.value)} /></div>
                <div><label className="form-label">Complexity</label><select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={evalComplexity} onChange={(e) => setEvalComplexity(e.target.value)}><option>Low</option><option>Medium</option><option>High</option><option>Enterprise</option></select></div>
                <div><label className="form-label">Required Employee Skills</label><input className="form-control" value={evalSkills} onChange={(e) => setEvalSkills(e.target.value)} /></div>
                <div><label className="form-label">Est. Dev Days</label><input type="number" className="form-control" value={evalDays} onChange={(e) => setEvalDays(e.target.value)} /></div>
                <div><label className="form-label">Total Project Price (₹ INR) *</label><input type="number" className="form-control" value={quotePrice} onChange={(e) => setQuotePrice(e.target.value)} /></div>
                <div><label className="form-label">Upfront Kickoff % (0 = No Advance)</label><input type="number" min={0} max={100} className="form-control" value={quoteAdvPct} onChange={(e) => setQuoteAdvPct(e.target.value)} /></div>
                <div><label className="form-label">Employee Share % (Configurable)</label><input type="number" min={0} max={90} className="form-control" value={quoteEmpPct} onChange={(e) => setQuoteEmpPct(e.target.value)} /></div>
                <div><label className="form-label">Est. Delivery Date</label><input type="date" className="form-control" value={quoteDeliveryDate} onChange={(e) => setQuoteDeliveryDate(e.target.value)} /></div>
                <div><label className="form-label">Included Revisions</label><input type="number" className="form-control" value={quoteRevisions} onChange={(e) => setQuoteRevisions(e.target.value)} /></div>
              </div>

              <div style={{ padding: '0.65rem 0.9rem', backgroundColor: 'rgba(37,99,235,0.1)', borderRadius: '8px', fontSize: '0.82rem', color: '#93c5fd', marginBottom: '0.85rem' }}>
                Quotation Preview — Total: <strong>₹{totalPriceNum.toLocaleString('en-IN')}</strong> | {advPctNum}% Advance: <strong>₹{previewAdv.toLocaleString('en-IN')}</strong> | Remaining: <strong>₹{previewRem.toLocaleString('en-IN')}</strong> | 30% Employee Share: <strong>₹{Math.round(totalPriceNum * Number(policy.employeeSharePercent) / 100).toLocaleString('en-IN')}</strong>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', marginBottom: '0.9rem' }}>
                <div><label className="form-label">Project Scope Statement</label><input className="form-control" placeholder="Scope summary" value={quoteScope} onChange={(e) => setQuoteScope(e.target.value)} /></div>
                <div><label className="form-label">Included Features</label><input className="form-control" value={quoteIncluded} onChange={(e) => setQuoteIncluded(e.target.value)} /></div>
                <div><label className="form-label">Excluded Features</label><input className="form-control" value={quoteExcluded} onChange={(e) => setQuoteExcluded(e.target.value)} /></div>
                <div><label className="form-label">Note / Rejection / Info / Meeting Slot</label><input className="form-control" placeholder="Optional reason or meeting date" value={evalNote} onChange={(e) => setEvalNote(e.target.value)} /></div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" disabled={busy} onClick={() => runEnquiryAction('ACCEPT')} className="btn btn-primary btn-sm">✓ Accept & Send Milestone Quotation</button>
                <button type="button" disabled={busy} onClick={() => runEnquiryAction('REQUEST_INFO')} className="btn btn-secondary btn-sm">Request More Info</button>
                <button type="button" disabled={busy} onClick={() => runEnquiryAction('REQUEST_MEETING')} className="btn btn-secondary btn-sm">Request Meeting</button>
                <button type="button" disabled={busy} onClick={() => runEnquiryAction('REJECT')} className="btn btn-outline btn-sm" style={{ color: '#f87171', borderColor: '#ef4444' }}>Reject Project</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 2: PROJECTS, PAYMENTS, SPECS, MATCHING, DELIVERY & DUAL CHAT   */}
      {/* ===================================================================== */}
      {subTab === 'projects' && (
        projects.length === 0 ? (
          <div style={{ padding: '2.5rem', textAlign: 'center', color: '#94a3b8', backgroundColor: '#0c111e', borderRadius: '14px' }}>
            Accept an enquiry with a quotation first to create an active project.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {projects.map((p) => (
                <button key={p.id} type="button" onClick={() => setSelectedProjectId(p.id)} className={p.id === activeProject?.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
                  {p.projectName} ({p.status})
                </button>
              ))}
            </div>

            {activeProject && (
              <>
                {/* Payments Verification & Spec Review */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.25rem' }}>
                    <h4 style={{ color: '#fff', fontSize: '1rem', marginBottom: '0.75rem' }}>Advance & Balance Payments ({activeProject.payments?.length || 0})</h4>
                    {(activeProject.payments || []).length === 0 ? (
                      <div style={{ color: '#64748b', fontSize: '0.82rem' }}>Client has not initiated payment yet.</div>
                    ) : (
                      activeProject.payments.map((pay) => (
                        <div key={pay.id} style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.03)', marginBottom: '0.5rem', fontSize: '0.8rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fff', fontWeight: 700 }}>
                            <span>{pay.paymentType} • ₹{Number(pay.amountInr).toLocaleString('en-IN')}</span>
                            <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>{pay.status}</span>
                          </div>
                          <div style={{ color: '#94a3b8', marginTop: '0.25rem', fontFamily: 'var(--font-mono)' }}>UTR/Order: {pay.utrNumber || pay.gatewayOrderId}</div>
                          {pay.status !== 'VERIFIED' && pay.status !== 'REFUNDED' && (
                            <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.5rem' }}>
                              <button type="button" onClick={() => handlePaymentAction(pay.id, 'APPROVE')} className="btn btn-primary btn-sm" style={{ padding: '0.25rem 0.65rem', fontSize: '0.72rem' }}>Verify & Unlock Next Stage</button>
                              <button type="button" onClick={() => handlePaymentAction(pay.id, 'REJECT')} className="btn btn-outline btn-sm" style={{ padding: '0.25rem 0.65rem', fontSize: '0.72rem', color: '#f87171', borderColor: '#ef4444' }}>Reject</button>
                            </div>
                          )}
                          {pay.status === 'VERIFIED' && (
                            <button type="button" onClick={() => handlePaymentAction(pay.id, 'REFUND')} className="btn btn-secondary btn-sm" style={{ marginTop: '0.4rem', padding: '0.2rem 0.55rem', fontSize: '0.7rem' }}>Record Refund</button>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Detailed Spec Review */}
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.25rem' }}>
                    <h4 style={{ color: '#fff', fontSize: '1rem', marginBottom: '0.75rem' }}>Form 2 Detailed Specifications</h4>
                    {!activeProject.specifications ? (
                      <div style={{ color: '#64748b', fontSize: '0.82rem' }}>Awaiting client quotation approval &amp; specification submission.</div>
                    ) : (
                      <div>
                        <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '0.6rem' }}>
                          Status: <span className="badge badge-primary">{activeProject.specifications.status}</span> • Style: <strong>{activeProject.specifications.design?.designStyle}</strong>
                        </div>
                        <pre style={{ maxHeight: '150px', overflowY: 'auto', whiteSpace: 'pre-wrap', padding: '0.65rem', backgroundColor: '#070a12', borderRadius: '8px', fontSize: '0.74rem', color: '#94a3b8' }}>
                          {activeProject.specifications.specDocumentMarkdown}
                        </pre>
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => handleSpecDecision('APPROVE')} className="btn btn-primary btn-sm">✓ Mark READY FOR ASSIGNMENT</button>
                          <button type="button" onClick={() => handleSpecDecision('REQUEST_CLARIFICATION')} className="btn btn-secondary btn-sm">Request Clarification</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Module 8: Deterministic Employee Matching & Assignment */}
                <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(34,211,238,0.28)', borderRadius: '14px', padding: '1.35rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <Sparkles size={17} color="#22D3EE" />
                    <h4 style={{ color: '#fff', fontSize: '1.05rem', margin: 0 }}>Intelligent Employee Matching & Assignment</h4>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.85rem' }}>
                    Required Skills Extracted: <strong style={{ color: '#22D3EE' }}>{(matchResult?.requiredSkills || activeProject.requiredSkills || []).join(', ') || 'General Full-Stack'}</strong>
                    {activeProject.assignedEmployee && <span> • Currently Assigned: <strong style={{ color: '#10b981' }}>{activeProject.assignedEmployee.name}</strong></span>}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.65rem', marginBottom: '1rem' }}>
                    {(matchResult?.matches || []).map((m) => (
                      <div
                        key={m.employee.id}
                        onClick={() => setAssignEmpId(m.employee.id)}
                        style={{
                          padding: '0.75rem',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          backgroundColor: assignEmpId === m.employee.id ? 'rgba(37,99,235,0.22)' : 'rgba(255,255,255,0.03)',
                          border: assignEmpId === m.employee.id ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.08)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ color: '#fff', fontSize: '0.86rem' }}>{m.employee.name}</strong>
                          <span style={{ fontWeight: 800, color: '#22D3EE', fontSize: '0.86rem' }}>Skill Match: {m.matchPercent}%</span>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                          {m.employee.availabilityStatus} • Workload: {m.employee.activeWorkload} active • {m.employee.performanceRating}★
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#6ee7b7', marginTop: '0.2rem' }}>
                          Matched: {m.matchedSkills.join(', ') || 'General'}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAssignEmployee} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
                    <div>
                      <label className="form-label">Select Employee</label>
                      <select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)}>
                        <option value="">-- Choose Ranked Employee --</option>
                        {employees.map((em) => <option key={em.id} value={em.id}>{em.name} ({em.id})</option>)}
                      </select>
                    </div>
                    <div><label className="form-label">Admin Instructions (Redacted Workspace Only)</label><input className="form-control" placeholder="Architecture notes..." value={assignInstructions} onChange={(e) => setAssignInstructions(e.target.value)} /></div>
                    <div><label className="form-label">Initial Tasks (1 per line)</label><input className="form-control" placeholder="Setup Auth, Build UI" value={assignTasksInput} onChange={(e) => setAssignTasksInput(e.target.value)} /></div>
                    <button type="submit" disabled={!assignEmpId} className="btn btn-primary btn-sm" style={{ height: '42px' }}>Assign Project to Employee</button>
                  </form>
                </div>

                {/* Milestones, Final Delivery & Revisions */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.25rem' }}>
                    <h4 style={{ color: '#fff', fontSize: '1rem', marginBottom: '0.65rem' }}>Milestones & Final Delivery</h4>
                    <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.75rem' }}>
                      <input className="form-control" placeholder="New custom milestone..." value={newMilestoneTitle} onChange={(e) => setNewMilestoneTitle(e.target.value)} />
                      <button type="button" onClick={() => { if (newMilestoneTitle.trim()) { handleProjectManage('ADD_MILESTONE', { title: newMilestoneTitle.trim() }); setNewMilestoneTitle(''); } }} className="btn btn-secondary btn-sm">Add</button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '180px', overflowY: 'auto', marginBottom: '0.85rem' }}>
                      {(activeProject.milestones || []).map((ms) => (
                        <div key={ms.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', padding: '0.4rem 0.65rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '6px' }}>
                          <span style={{ color: '#e2e8f0' }}>{ms.title}</span>
                          {ms.status !== 'COMPLETED' ? (
                            <button type="button" onClick={() => handleProjectManage('UPDATE_MILESTONE', { milestoneId: ms.id, status: 'COMPLETED' })} className="btn btn-primary btn-sm" style={{ padding: '0.15rem 0.5rem', fontSize: '0.68rem' }}>Complete</button>
                          ) : (
                            <span style={{ color: '#10b981', fontWeight: 700 }}>✓ Done</span>
                          )}
                        </div>
                      ))}
                    </div>

                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.75rem', marginBottom: '0.75rem' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#22D3EE', marginBottom: '0.45rem' }}>Publish Progress Report (Auto-Notifies Client at 50%)</div>
                      <form onSubmit={handlePublishProgressReport} style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '0.45rem' }}>
                        <input type="number" min={0} max={100} className="form-control" value={progPctInput} onChange={(e) => setProgPctInput(e.target.value)} />
                        <input className="form-control" placeholder="Stage (e.g. 50% completed)" value={progStageLabel} onChange={(e) => setProgStageLabel(e.target.value)} />
                        <input style={{ gridColumn: '1 / -1' }} className="form-control" placeholder="Preview URL (optional)" value={progPreviewUrl} onChange={(e) => setProgPreviewUrl(e.target.value)} />
                        <input style={{ gridColumn: '1 / -1' }} className="form-control" placeholder="Progress explanation for client..." value={progExplanation} onChange={(e) => setProgExplanation(e.target.value)} />
                        <button style={{ gridColumn: '1 / -1' }} type="submit" className="btn btn-secondary btn-sm">Publish Approved Progress Report</button>
                      </form>
                    </div>

                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <input className="form-control" placeholder="Live deployment URL" value={deployUrlInput} onChange={(e) => setDeployUrlInput(e.target.value)} />
                      <input className="form-control" placeholder="Secure handover / credentials summary" value={handoverNote} onChange={(e) => setHandoverNote(e.target.value)} />
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button type="button" onClick={() => handleProjectManage('APPROVE_AND_DELIVER', { deploymentUrl: deployUrlInput, credentialsHandover: handoverNote })} className="btn btn-primary btn-sm">Approve Work & Deliver to Client</button>
                        <button type="button" onClick={() => handleProjectManage('REQUEST_CORRECTIONS', { note: handoverNote || 'Revisions needed before delivery.' })} className="btn btn-outline btn-sm" style={{ color: '#fbbf24', borderColor: '#f59e0b' }}>Request Employee Corrections</button>
                      </div>
                    </div>
                  </div>

                  {/* Revision Requests Management */}
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.25rem' }}>
                    <h4 style={{ color: '#fff', fontSize: '1rem', marginBottom: '0.75rem' }}>Client Revision & Scope Change Requests</h4>
                    {(activeProject.revisions || []).length === 0 ? (
                      <div style={{ color: '#64748b', fontSize: '0.82rem' }}>No revision requests submitted.</div>
                    ) : (
                      activeProject.revisions.map((rv) => (
                        <div key={rv.id} style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.03)', marginBottom: '0.6rem', fontSize: '0.78rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fff', fontWeight: 700 }}>
                            <span>{rv.requested_change}</span>
                            <span className="badge badge-primary" style={{ fontSize: '0.66rem' }}>{rv.status}</span>
                          </div>
                          <div style={{ color: '#94a3b8', margin: '0.25rem 0' }}>{rv.explanation}</div>
                          {rv.status === 'PENDING_REVIEW' && (
                            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                              <button type="button" onClick={() => handleRevisionAction(rv.id, 'APPROVE_IN_SCOPE')} className="btn btn-primary btn-sm" style={{ padding: '0.2rem 0.55rem', fontSize: '0.7rem' }}>Approve (In Scope)</button>
                              <button type="button" onClick={() => handleRevisionAction(rv.id, 'QUOTATION_REQUIRED', 5000)} className="btn btn-secondary btn-sm" style={{ padding: '0.2rem 0.55rem', fontSize: '0.7rem' }}>Quote +₹5,000 Scope Change</button>
                              <button type="button" onClick={() => handleRevisionAction(rv.id, 'REJECT')} className="btn btn-outline btn-sm" style={{ padding: '0.2rem 0.55rem', fontSize: '0.7rem', color: '#f87171', borderColor: '#ef4444' }}>Reject</button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Isolated Dual Private Chats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                  <ProjectPrivateChat projectId={activeProject.id} channelType="CLIENT_ADMIN" title="Private Chat: Admin ↔ Client (Hidden from Employees)" currentUserEmail={currentUser?.email} />
                  <ProjectPrivateChat projectId={activeProject.id} channelType="ADMIN_EMPLOYEE" title="Internal Chat: Admin ↔ Assigned Employee" currentUserEmail={currentUser?.email} />
                </div>
              </>
            )}
          </div>
        )
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 3: EMPLOYEE MANAGEMENT DIRECTORY                               */}
      {/* ===================================================================== */}
      {subTab === 'employees' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.2fr) minmax(320px, 1fr)', gap: '1.25rem', alignItems: 'start' }}>
          <form onSubmit={handleCreateEmployee} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.35rem' }}>
            <h4 style={{ color: '#fff', fontSize: '1.08rem', marginBottom: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <UserPlus size={16} color="#22D3EE" /> Add / Update Employee Profile
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '0.85rem' }}>
              <div><label className="form-label">Employee Name *</label><input required className="form-control" value={empForm.name} onChange={(e) => setEmpForm((p) => ({ ...p, name: e.target.value }))} /></div>
              <div><label className="form-label">Gmail / Email *</label><input required type="email" className="form-control" value={empForm.email} onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))} /></div>
              <div><label className="form-label">Phone Number</label><input className="form-control" value={empForm.phone} onChange={(e) => setEmpForm((p) => ({ ...p, phone: e.target.value }))} /></div>
              <div><label className="form-label">Education</label><input className="form-control" placeholder="B.Tech CSE" value={empForm.education} onChange={(e) => setEmpForm((p) => ({ ...p, education: e.target.value }))} /></div>
              <div><label className="form-label">Experience (Years)</label><input type="number" step="0.5" className="form-control" value={empForm.experienceYears} onChange={(e) => setEmpForm((p) => ({ ...p, experienceYears: e.target.value }))} /></div>
              <div>
                <label className="form-label">Availability</label>
                <select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={empForm.availabilityStatus} onChange={(e) => setEmpForm((p) => ({ ...p, availabilityStatus: e.target.value }))}>
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="BUSY">BUSY</option>
                  <option value="ON_LEAVE">ON_LEAVE</option>
                </select>
              </div>
              <div><label className="form-label">Portfolio URL</label><input className="form-control" value={empForm.portfolioUrl} onChange={(e) => setEmpForm((p) => ({ ...p, portfolioUrl: e.target.value }))} /></div>
              <div><label className="form-label">GitHub URL</label><input className="form-control" value={empForm.githubUrl} onChange={(e) => setEmpForm((p) => ({ ...p, githubUrl: e.target.value }))} /></div>
              <div><label className="form-label">LinkedIn URL</label><input className="form-control" value={empForm.linkedinUrl} onChange={(e) => setEmpForm((p) => ({ ...p, linkedinUrl: e.target.value }))} /></div>
              <div><label className="form-label">Certifications</label><input className="form-control" placeholder="AWS, Security+" value={empForm.certifications} onChange={(e) => setEmpForm((p) => ({ ...p, certifications: e.target.value }))} /></div>
            </div>

            <label className="form-label">Skills</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.75rem' }}>
              {SKILL_CATEGORIES.map((sk) => {
                const active = empForm.skills.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => setEmpForm((p) => ({ ...p, skills: active ? p.skills.filter((x) => x !== sk) : [...p.skills, sk] }))}
                    style={{
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.73rem',
                      cursor: 'pointer',
                      backgroundColor: active ? 'rgba(37,99,235,0.3)' : 'rgba(255,255,255,0.03)',
                      border: active ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.08)',
                      color: active ? '#fff' : '#94a3b8'
                    }}
                  >
                    {sk}
                  </button>
                );
              })}
            </div>
            <div style={{ marginBottom: '0.9rem' }}>
              <label className="form-label">Add Custom Skills (comma separated)</label>
              <input className="form-control" placeholder="e.g. Payment Integration, Next.js" value={empForm.customSkill} onChange={(e) => setEmpForm((p) => ({ ...p, customSkill: e.target.value }))} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm"><Send size={14} /> Save Employee & Enable EMPLOYEE OTP Sign-In</button>
          </form>

          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ color: '#fff', fontSize: '1.05rem', margin: 0 }}>Registered Employees ({employees.length})</h4>
            {employees.map((emp) => (
              <div key={emp.id} style={{ padding: '0.85rem', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', fontSize: '0.8rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: '#fff', fontSize: '0.92rem' }}>{emp.name}</strong>
                  <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>{emp.availabilityStatus}</span>
                </div>
                <div style={{ color: '#94a3b8', marginTop: '0.2rem' }}>{emp.email} • {emp.experienceYears} yrs • Rating: {emp.performanceRating}★ • Active: {emp.activeWorkload}</div>
                <div style={{ color: '#22D3EE', marginTop: '0.35rem', fontSize: '0.75rem' }}>{(emp.skills || []).join(', ')}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 4: 30% EMPLOYEE / 70% COMPANY PAYOUT DISTRIBUTION              */}
      {/* ===================================================================== */}
      {subTab === 'payouts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <form onSubmit={handleSavePolicy} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(37,99,235,0.35)', borderRadius: '14px', padding: '1.25rem', display: 'flex', gap: '1rem', alignItems: 'end', flexWrap: 'wrap' }}>
            <div>
              <label className="form-label">Employee Share Policy (%)</label>
              <input type="number" className="form-control" value={policy.employeeSharePercent} onChange={(e) => setPolicy((p) => ({ ...p, employeeSharePercent: Number(e.target.value), companySharePercent: 100 - Number(e.target.value) }))} />
            </div>
            <div>
              <label className="form-label">Company Share (%)</label>
              <input type="number" disabled className="form-control" value={100 - Number(policy.employeeSharePercent)} />
            </div>
            <div>
              <label className="form-label">Default Advance (%)</label>
              <input type="number" className="form-control" value={policy.defaultAdvancePercent} onChange={(e) => setPolicy((p) => ({ ...p, defaultAdvancePercent: Number(e.target.value) }))} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ height: '42px' }}>Save Future Split Policy</button>
          </form>

          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.35rem' }}>
            <h4 style={{ color: '#fff', fontSize: '1.05rem', marginBottom: '0.85rem' }}>Project Revenue Distribution & Employee Payouts (30% / 70%)</h4>
            {projects.map((p) => (
              <div key={p.id} style={{ padding: '0.95rem', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', marginBottom: '0.75rem', fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div><strong style={{ color: '#fff', fontSize: '0.94rem' }}>{p.projectName}</strong> <span style={{ color: '#94a3b8' }}>({p.id} • Assignee: {p.assignedEmployee?.name || 'Unassigned'})</span></div>
                  <span className="badge badge-primary">{p.employeePayoutStatus}</span>
                </div>
                <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', marginTop: '0.5rem', color: '#cbd5e1' }}>
                  <span>Total: <strong>₹{Number(p.totalPriceInr).toLocaleString('en-IN')}</strong></span>
                  <span>Collected: <strong style={{ color: '#10b981' }}>₹{Number(p.collectedAmountInr).toLocaleString('en-IN')}</strong></span>
                  <span>Employee ({p.employeeSharePercent}%): <strong style={{ color: '#22D3EE' }}>₹{Number(p.employeeShareInr).toLocaleString('en-IN')}</strong></span>
                  <span>Company ({p.companySharePercent}%): <strong style={{ color: '#60a5fa' }}>₹{Number(p.companyShareInr).toLocaleString('en-IN')}</strong></span>
                </div>
                {p.assignedEmployeeId && p.employeePayoutStatus !== 'PAID' && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem', flexWrap: 'wrap' }}>
                    <input className="form-control" style={{ maxWidth: '280px' }} placeholder="Confirmed Bank / UPI Payout Ref" value={payoutRefs[p.id] || ''} onChange={(e) => setPayoutRefs((prev) => ({ ...prev, [p.id]: e.target.value }))} />
                    <button type="button" onClick={() => handleRecordPayout(p)} className="btn btn-primary btn-sm"><CreditCard size={13} /> Confirm & Record Employee Payout</button>
                  </div>
                )}
              </div>
            ))}

            {payouts.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <div style={{ color: '#94a3b8', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem' }}>Verified Payout History</div>
                {payouts.map((pay) => (
                  <div key={pay.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0.75rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.08)', fontSize: '0.78rem', color: '#cbd5e1', marginBottom: '0.35rem' }}>
                    <span>{pay.employee_email} • {pay.project_id}</span>
                    <strong>₹{Number(pay.payout_amount_inr).toLocaleString('en-IN')}</strong>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>{pay.transaction_reference}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 5: REAL DATABASE BUSINESS ANALYTICS & SVG CHARTS               */}
      {/* ===================================================================== */}
      {subTab === 'analytics' && analytics && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem' }}>
            {[
              ['Total Clients', analytics.metrics.totalClients, '#fff'],
              ['Total Enquiries', analytics.metrics.totalEnquiries, '#22D3EE'],
              ['Pending Enquiries', analytics.metrics.pendingEnquiries, '#f59e0b'],
              ['Accepted Projects', analytics.metrics.acceptedProjects, '#10b981'],
              ['Rejected Projects', analytics.metrics.rejectedProjects, '#f87171'],
              ['Active Projects', analytics.metrics.activeProjects, '#60a5fa'],
              ['Completed Projects', analytics.metrics.completedProjects, '#10b981'],
              ['Total / Available Staff', `${analytics.metrics.totalEmployees} / ${analytics.metrics.availableEmployees}`, '#22D3EE'],
              ['Total Project Value', `₹${analytics.metrics.totalProjectValueInr.toLocaleString('en-IN')}`, '#fff'],
              ['Kickoff / Milestone Deposits', `₹${analytics.metrics.advancePaymentsReceivedInr.toLocaleString('en-IN')}`, '#22D3EE'],
              ['Outstanding Balance', `₹${analytics.metrics.outstandingClientPaymentsInr.toLocaleString('en-IN')}`, '#fbbf24'],
              ['Collected Revenue', `₹${analytics.metrics.totalCollectedRevenueInr.toLocaleString('en-IN')}`, '#10b981'],
              ['Consultancy Revenue (₹1/₹100)', `₹${(analytics.metrics.consultancyRevenueInr || 0).toLocaleString('en-IN')}`, '#22D3EE'],
              ['Pending Customer Payments', analytics.metrics.pendingCustomerPaymentsCount ?? 0, '#fbbf24'],
              ['Pending Payout Requests', analytics.metrics.pendingEmployeePayoutRequests ?? 0, '#fbbf24'],
              ['Open Support Tickets', analytics.metrics.openSupportTicketsCount ?? 0, '#f87171'],
              ['Employee Share (Paid)', `₹${analytics.metrics.employeePayoutsPaidInr.toLocaleString('en-IN')}`, '#60a5fa'],
              ['Company Net Share', `₹${analytics.metrics.companyShareInr.toLocaleString('en-IN')}`, '#10b981']
            ].map(([label, val, col], idx) => (
              <div key={idx} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '0.95rem' }}>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{label}</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: col, marginTop: '0.2rem' }}>{val}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem' }}>
            <SimpleBarChart title="Monthly Enquiries" items={analytics.charts.monthlyEnquiries} labelKey="month" valueKey="count" color="#2563EB" />
            <SimpleBarChart title="Monthly Verified Revenue (INR)" items={analytics.charts.monthlyRevenue} labelKey="month" valueKey="amountInr" prefix="₹" color="#10b981" />
            <SimpleBarChart title="Project Status Distribution" items={analytics.charts.statusDistribution} labelKey="status" valueKey="count" color="#22D3EE" />
            <SimpleBarChart title="Project Categories" items={analytics.charts.categoryDistribution} labelKey="category" valueKey="count" color="#8b5cf6" />
            <SimpleBarChart title="Employee Completed Projects" items={analytics.charts.employeePerformance} labelKey="name" valueKey="completedCount" color="#f59e0b" />
          </div>
        </div>
      )}
    </div>
  );
}
