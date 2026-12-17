import React, { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSignature,
  FileText,
  Globe,
  Monitor,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Star,
  Tablet
} from 'lucide-react';
import { apiRequest, getAuthToken } from '../../utils/apiClient';

export default function EnterpriseClientHub({ projects: propProjects = [] }) {
  const [subTab, setSubTab] = useState('assistant');
  const [projects, setProjects] = useState(propProjects);
  const [selectedProjectId, setSelectedProjectId] = useState(propProjects[0]?.id || '');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Search
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState(null);

  // AI Capabilities + Assistant + Requirements + Toolkit
  const [capabilities, setCapabilities] = useState([]);
  const [assistantQuestion, setAssistantQuestion] = useState('');
  const [escalateTicket, setEscalateTicket] = useState(false);
  const [assistantAnswer, setAssistantAnswer] = useState(null);
  const [reqForm, setReqForm] = useState({ businessType: '', targetAudience: '', requiredPages: 'Home, Services, Pricing, Contact', preferredStyle: 'Modern Dark SaaS', timeline: '3 weeks', budget: '₹35,000' });
  const [generatedSpec, setGeneratedSpec] = useState(null);
  const [toolkitResult, setToolkitResult] = useState(null);

  // Previews & Timeline & Agreements & Feedback
  const [previews, setPreviews] = useState([]);
  const [viewportMode, setViewportMode] = useState('desktop');
  const [passcodeInputs, setPasscodeInputs] = useState({});
  const [unlockedPreview, setUnlockedPreview] = useState(null);
  const [previewComment, setPreviewComment] = useState('');
  const [timeline, setTimeline] = useState({ checklist: [], events: [] });
  const [agreements, setAgreements] = useState([]);
  const [sigText, setSigText] = useState('');
  const [feedbackForm, setFeedbackForm] = useState({
    overallRating: 5,
    designRating: 5,
    developmentRating: 5,
    communicationRating: 5,
    deliveryRating: 5,
    writtenFeedback: ''
  });
  const [reviews, setReviews] = useState([]);

  // Invoices & Refunds
  const [invoices, setInvoices] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [refundPaymentId, setRefundPaymentId] = useState('');
  const [refundReason, setRefundReason] = useState('');

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  const loadBaseData = useCallback(async () => {
    try {
      const [capRes, invRes, refRes, projRes] = await Promise.all([
        apiRequest('/api/enterprise/ai/capabilities'),
        apiRequest('/api/invoices'),
        apiRequest('/api/refunds'),
        apiRequest('/api/lifecycle/projects').catch(() => ({ projects: [] }))
      ]);
      setCapabilities(capRes.capabilities || []);
      setInvoices(invRes.invoices || []);
      setRefunds(refRes.refunds || []);
      if (projRes.projects?.length) {
        setProjects(projRes.projects);
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadProjectScopedData = useCallback(async () => {
    if (!selectedProjectId) return;
    try {
      const [prevRes, tmlRes, agrRes, fbRes] = await Promise.all([
        apiRequest(`/api/enterprise/previews/${encodeURIComponent(selectedProjectId)}`),
        apiRequest(`/api/enterprise/timeline/${encodeURIComponent(selectedProjectId)}`),
        apiRequest(`/api/enterprise/agreements/${encodeURIComponent(selectedProjectId)}`),
        apiRequest(`/api/enterprise/feedback/${encodeURIComponent(selectedProjectId)}`)
      ]);
      setPreviews(prevRes.previews || []);
      setTimeline({ checklist: tmlRes.checklist || [], events: tmlRes.events || [] });
      setAgreements(agrRes.agreements || []);
      setReviews(fbRes.reviews || []);
    } catch (err) {
      setError(err.message);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  useEffect(() => {
    loadProjectScopedData();
  }, [loadProjectScopedData]);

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

  const handleDownloadPdf = async (invoiceId) => {
    setError('');
    try {
      const res = await fetch(`/api/invoices/${encodeURIComponent(invoiceId)}/pdf`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
        credentials: 'include'
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Could not download PDF');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice(`Downloaded invoice ${invoiceId}.pdf`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="glass" style={{ padding: '1.25rem', borderRadius: '14px', border: '1px solid rgba(56,189,248,0.22)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={18} color="#38bdf8" /> Enterprise AI Portal, Live Previews & Verified Billing
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {capabilities.length || 22} platform AI capabilities • Strictly tenant-isolated to your verified projects & invoices
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {projects.length > 0 && (
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                style={{ padding: '0.45rem 0.65rem', borderRadius: '8px', background: 'rgba(15,23,42,0.8)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.projectName || p.project_name} ({p.id})</option>
                ))}
              </select>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { loadBaseData(); loadProjectScopedData(); }}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>

        {/* Scoped Global Search Bar */}
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.9rem', flexWrap: 'wrap' }}>
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search your projects, invoices, deliverables, or updates..."
            style={{ flex: '1 1 240px', padding: '0.5rem 0.75rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy || !searchQ.trim()}
            onClick={() => runAction(async () => {
              const r = await apiRequest(`/api/enterprise/search?q=${encodeURIComponent(searchQ.trim())}`);
              setSearchResults(r.results || {});
            })}
          >
            <Search size={13} /> Scoped Search
          </button>
        </div>

        {searchResults && (
          <div style={{ marginTop: '0.75rem', padding: '0.75rem', borderRadius: '10px', background: 'rgba(15,23,42,0.65)', fontSize: '0.82rem' }}>
            <strong>Search Results:</strong> Projects ({searchResults.projects?.length || 0}), Invoices ({searchResults.invoices?.length || 0}), Support Tickets ({searchResults.tickets?.length || 0})
            <button type="button" onClick={() => setSearchResults(null)} style={{ marginLeft: '0.75rem', background: 'transparent', border: 'none', color: '#38bdf8', cursor: 'pointer' }}>Clear</button>
          </div>
        )}

        {/* Sub-tabs */}
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.95rem' }}>
          {[
            ['assistant', 'AI Assistant & Spec Builder'],
            ['previews', 'Live Website Preview'],
            ['timeline', '16-Stage Timeline'],
            ['agreements', 'Digital Agreements'],
            ['feedback', 'Project Review'],
            ['billing', 'PDF Invoices & Refunds']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setSubTab(id); setError(''); setNotice(''); }}
              className={subTab === id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac' }}>{notice}</div>}

      {/* SUBTAB 1: AI ASSISTANT & REQUIREMENT GENERATOR */}
      {subTab === 'assistant' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Bot size={16} color="#38bdf8" /> AI Customer Assistant</h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Ask about your project progress, payments, deliverables, or consultancy options. Unresolved requests escalate cleanly to the Admin Desk.</p>
            <textarea
              rows={3}
              value={assistantQuestion}
              onChange={(e) => setAssistantQuestion(e.target.value)}
              placeholder="e.g., What is my current project payment status and delivery timeline?"
              style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', margin: '0.5rem 0' }}>
              <input type="checkbox" checked={escalateTicket} onChange={(e) => setEscalateTicket(e.target.checked)} />
              Escalate to Official Admin Support Ticket if human action needed
            </label>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || !assistantQuestion.trim()}
              onClick={() => runAction(async () => {
                const res = await apiRequest('/api/enterprise/ai/customer-assistant', {
                  method: 'POST',
                  body: JSON.stringify({ question: assistantQuestion, projectId: selectedProjectId, escalateToAdmin: escalateTicket })
                });
                setAssistantAnswer(res);
              })}
            >
              <Send size={13} /> Ask AI Assistant
            </button>
            {assistantAnswer && (
              <div style={{ marginTop: '0.85rem', padding: '0.75rem', borderRadius: '10px', background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.22)', fontSize: '0.84rem' }}>
                <div>{assistantAnswer.answer}</div>
                {assistantAnswer.escalatedTicket?.id && <div style={{ marginTop: '0.4rem', color: '#86efac' }}>Escalated Support Ticket Created: <strong>{assistantAnswer.escalatedTicket.id}</strong></div>}
              </div>
            )}
          </div>

          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Sparkles size={16} color="#a855f7" /> AI Website Requirement Builder</h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Generates a draft technical architecture & scope summary you can attach when consulting with Admin.</p>
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              <input placeholder="Business Type (e.g. Clinic, Boutique, SaaS)" value={reqForm.businessType} onChange={(e) => setReqForm({ ...reqForm, businessType: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Target Audience" value={reqForm.targetAudience} onChange={(e) => setReqForm({ ...reqForm, targetAudience: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Required Pages" value={reqForm.requiredPages} onChange={(e) => setReqForm({ ...reqForm, requiredPages: e.target.value })} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => runAction(async () => {
                    const composedPrompt = `${reqForm.businessType || 'Custom Web App'} for ${reqForm.targetAudience || 'customers'} requiring pages (${reqForm.requiredPages}) in ${reqForm.preferredStyle} style, timeline ${reqForm.timeline}, target budget ${reqForm.budget}`.trim();
                    const res = await apiRequest('/api/enterprise/ai/requirements', { method: 'POST', body: JSON.stringify({ ...reqForm, prompt: composedPrompt }) });
                    setGeneratedSpec({ draftId: res.draftId, ...res.spec });
                    setNotice('Draft AI website requirements generated (Admin quotes & approves final scope).');
                  })}
                >
                  Generate Draft Spec
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => runAction(async () => {
                    const res = await apiRequest('/api/enterprise/ai/toolkit', { method: 'POST', body: JSON.stringify({ toolId: 'SEO_UX_AUDIT_CHECKLIST', projectId: selectedProjectId }) });
                    setToolkitResult(res);
                  })}
                >
                  Run SEO & UX Checklist
                </button>
              </div>
            </div>
            {generatedSpec && (
              <div style={{ marginTop: '0.8rem', padding: '0.75rem', borderRadius: '10px', background: 'rgba(168,85,247,0.08)', fontSize: '0.8rem' }}>
                <strong>Draft {generatedSpec.draftId}</strong> ({(generatedSpec.recommendedTechnology || []).join(', ')})
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                  {(generatedSpec.requiredPages || []).slice(0, 5).map((pg, i) => <li key={i}>{pg}</li>)}
                </ul>
                <div style={{ marginTop: '0.35rem', color: '#cbd5e1' }}>{generatedSpec.preliminaryQuotationEstimate}</div>
              </div>
            )}
            {toolkitResult && (
              <div style={{ marginTop: '0.75rem', padding: '0.75rem', borderRadius: '10px', background: 'rgba(34,197,94,0.08)', fontSize: '0.8rem' }}>
                <strong>{toolkitResult.title}</strong>
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                  {(toolkitResult.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: LIVE WEBSITE PREVIEW */}
      {subTab === 'previews' && (
        <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Globe size={16} color="#38bdf8" /> Private Staging & Live Website Previews</h4>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              {[['desktop', Monitor], ['tablet', Tablet], ['mobile', Smartphone]].map(([mode, Icon]) => (
                <button key={mode} type="button" className={viewportMode === mode ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} onClick={() => setViewportMode(mode)}>
                  <Icon size={13} /> {mode}
                </button>
              ))}
            </div>
          </div>
          {previews.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.75rem' }}>No staging previews published yet for this project.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.85rem', marginTop: '0.85rem' }}>
              {previews.map((p) => (
                <div key={p.id} style={{ padding: '0.9rem', borderRadius: '10px', background: 'rgba(15,23,42,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <strong>{p.versionLabel} • {p.id}</strong>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{p.expiresAt ? `Expires ${p.expiresAt.slice(0, 10)}` : 'Active Staging'}</span>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.35rem 0' }}>{p.notes || 'Responsive client review staging build'}</p>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    {p.requiresPasscode && (
                      <input
                        type="password"
                        placeholder="Preview passcode"
                        value={passcodeInputs[p.id] || ''}
                        onChange={(e) => setPasscodeInputs({ ...passcodeInputs, [p.id]: e.target.value })}
                        style={{ padding: '0.4rem 0.6rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}
                      />
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => runAction(async () => {
                        const r = await apiRequest(`/api/enterprise/previews/token/${encodeURIComponent(p.previewToken)}`, {
                          method: 'POST',
                          body: JSON.stringify({ passcode: passcodeInputs[p.id] || '' })
                        });
                        setUnlockedPreview(r.preview);
                      })}
                    >
                      Verify & Open Preview
                    </button>
                  </div>

                  {unlockedPreview?.id === p.id && (
                    <div style={{ marginTop: '0.85rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.75rem' }}>
                      <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <span>Viewport Simulation: <strong>{viewportMode.toUpperCase()}</strong></span>
                        <a href={unlockedPreview.targetUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                          Open Staging URL <ExternalLink size={12} />
                        </a>
                      </div>
                      <div style={{
                        margin: '0 auto',
                        width: viewportMode === 'mobile' ? '360px' : viewportMode === 'tablet' ? '720px' : '100%',
                        maxWidth: '100%',
                        padding: '0.65rem',
                        borderRadius: '10px',
                        border: '1px dashed rgba(56,189,248,0.45)',
                        background: 'rgba(2,6,23,0.75)',
                        fontSize: '0.8rem'
                      }}>
                        Staging Target: <code>{unlockedPreview.targetUrl}</code> (Credentials & source code hidden from preview session)
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem', flexWrap: 'wrap' }}>
                        <input
                          placeholder={`Submit feedback for ${viewportMode} view...`}
                          value={previewComment}
                          onChange={(e) => setPreviewComment(e.target.value)}
                          style={{ flex: '1 1 220px', padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!previewComment.trim()}
                          onClick={() => runAction(async () => {
                            await apiRequest(`/api/enterprise/previews/${encodeURIComponent(p.id)}/feedback`, {
                              method: 'POST',
                              body: JSON.stringify({ viewport: viewportMode, comment: previewComment })
                            });
                            setPreviewComment('');
                            setNotice('Preview feedback saved for engineering review.');
                          })}
                        >
                          Submit Viewport Feedback
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: 16-STAGE TIMELINE */}
      {subTab === 'timeline' && (
        <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0 }}>16-Stage Verified Project Lifecycle Timeline</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.55rem' }}>
            {timeline.checklist.map((st, idx) => (
              <div key={st.stageKey} style={{ padding: '0.6rem 0.75rem', borderRadius: '9px', background: st.completed ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.03)', border: `1px solid ${st.completed ? 'rgba(34,197,94,0.35)' : 'rgba(255,255,255,0.08)'}`, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <CheckCircle2 size={14} color={st.completed ? '#4ade80' : '#64748b'} />
                <span>{idx + 1}. {st.label}</span>
              </div>
            ))}
          </div>
          {timeline.events.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <h5 style={{ margin: '0 0 0.5rem' }}>Client-Approved Milestone Updates</h5>
              {timeline.events.map((ev) => (
                <div key={ev.id} style={{ padding: '0.55rem 0.75rem', borderLeft: '2px solid #38bdf8', marginBottom: '0.45rem', background: 'rgba(15,23,42,0.6)', fontSize: '0.82rem' }}>
                  <strong>{ev.title}</strong> ({ev.stage_key}) — {ev.description}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: DIGITAL AGREEMENTS */}
      {subTab === 'agreements' && (
        <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><FileSignature size={16} color="#38bdf8" /> Digital Project Agreements & E-Signatures</h4>
          {agreements.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>No digital agreements issued yet for this project.</p>
          ) : agreements.map((agr) => (
            <div key={agr.id} style={{ padding: '0.9rem', borderRadius: '10px', background: 'rgba(15,23,42,0.72)', border: '1px solid rgba(255,255,255,0.1)', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{agr.agreementTitle} (v{agr.versionNumber})</strong>
                <span style={{ fontSize: '0.78rem', color: agr.status === 'ACCEPTED' ? '#4ade80' : '#fbbf24' }}>{agr.status} • Hash {agr.termsSha256?.slice(0, 12)}</span>
              </div>
              <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.5rem 0' }}>{agr.termsMarkdown}</pre>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => runAction(async () => {
                  const res = await apiRequest('/api/enterprise/ai/toolkit', { method: 'POST', body: JSON.stringify({ toolId: 'AGREEMENT_CLAUSE_SUMMARIZER', agreementId: agr.id, projectId: selectedProjectId }) });
                  setToolkitResult(res);
                })}>
                  AI Plain-Language Summary
                </button>
                {agr.status !== 'ACCEPTED' && (
                  <>
                    <input
                      placeholder="Type full legal name to sign..."
                      value={sigText}
                      onChange={(e) => setSigText(e.target.value)}
                      style={{ padding: '0.4rem 0.65rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy || sigText.trim().length < 2}
                      onClick={() => runAction(async () => {
                        await apiRequest(`/api/enterprise/agreements/${encodeURIComponent(agr.id)}/accept`, {
                          method: 'POST',
                          body: JSON.stringify({ signatureText: sigText })
                        });
                        setSigText('');
                        setNotice(`Digitally accepted ${agr.id}. Version is now immutable.`);
                        await loadProjectScopedData();
                      })}
                    >
                      Digitally Sign & Accept
                    </button>
                  </>
                )}
              </div>
              {agr.status === 'ACCEPTED' && <div style={{ fontSize: '0.78rem', color: '#86efac', marginTop: '0.45rem' }}>Signed by "{agr.signatureText}" at {agr.acceptedAt}</div>}
            </div>
          ))}
          {toolkitResult && (
            <div style={{ padding: '0.75rem', borderRadius: '10px', background: 'rgba(56,189,248,0.1)', fontSize: '0.82rem' }}>
              <strong>{toolkitResult.title}</strong>: {toolkitResult.summary}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 5: FEEDBACK & RATINGS */}
      {subTab === 'feedback' && (
        <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Star size={16} color="#fbbf24" /> Verified Customer Review (Delivered/Completed Projects Only)</h4>
          {reviews.length > 0 ? reviews.map((rv) => (
            <div key={rv.id} style={{ padding: '0.8rem', borderRadius: '10px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', marginBottom: '0.75rem' }}>
              <strong>Overall {rv.overall_rating}/5 ★</strong> (Design {rv.design_rating}/5 • Dev {rv.development_rating}/5 • Comm {rv.communication_rating}/5 • Delivery {rv.delivery_rating}/5)
              <p style={{ margin: '0.4rem 0' }}>{rv.written_feedback}</p>
              {rv.admin_response && <div style={{ fontSize: '0.8rem', color: '#93c5fd' }}>Admin Response: {rv.admin_response}</div>}
            </div>
          )) : (
            <div style={{ display: 'grid', gap: '0.6rem', maxWidth: '520px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
                {[['overallRating', 'Overall'], ['designRating', 'Design'], ['developmentRating', 'Development'], ['communicationRating', 'Communication'], ['deliveryRating', 'Delivery']].map(([key, label]) => (
                  <label key={key} style={{ fontSize: '0.78rem' }}>
                    {label} (1-5)
                    <input type="number" min="1" max="5" value={feedbackForm[key]} onChange={(e) => setFeedbackForm({ ...feedbackForm, [key]: Number(e.target.value) })} style={{ width: '100%', padding: '0.4rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                  </label>
                ))}
              </div>
              <textarea rows={3} placeholder="Share your verified delivery feedback..." value={feedbackForm.writtenFeedback} onChange={(e) => setFeedbackForm({ ...feedbackForm, writtenFeedback: e.target.value })} style={{ padding: '0.55rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => runAction(async () => {
                  await apiRequest(`/api/enterprise/feedback/${encodeURIComponent(selectedProjectId)}`, { method: 'POST', body: JSON.stringify(feedbackForm) });
                  setNotice('Thank you! Your verified review has been recorded.');
                  await loadProjectScopedData();
                })}
              >
                Submit Verified Project Review
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 6: PDF INVOICES & REFUNDS */}
      {subTab === 'billing' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><FileText size={16} color="#38bdf8" /> Verified Tax Invoices (PDF)</h4>
            {invoices.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>No invoices issued yet. Invoices become available strictly after payment gateway verification.</p>
            ) : invoices.map((inv) => (
              <div key={inv.id} style={{ padding: '0.65rem', borderRadius: '8px', background: 'rgba(15,23,42,0.7)', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.82rem' }}>
                  <strong>{inv.invoiceNumber || inv.invoice_number}</strong> • ₹{inv.totalAmountInr ?? inv.total_amount_inr}
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>Payment {inv.paymentId || inv.payment_id} • {(inv.issuedAt || inv.issued_at || '').slice(0, 10)}</div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownloadPdf(inv.id)}>
                  <Download size={13} /> PDF
                </button>
              </div>
            ))}
          </div>

          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Request Gateway Refund</h4>
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              <input placeholder="Verified Payment ID (e.g. PAY-...)" value={refundPaymentId} onChange={(e) => setRefundPaymentId(e.target.value)} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <textarea rows={2} placeholder="Reason for refund request..." value={refundReason} onChange={(e) => setRefundReason(e.target.value)} style={{ padding: '0.45rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy || !refundPaymentId.trim() || !refundReason.trim()}
                onClick={() => runAction(async () => {
                  await apiRequest('/api/refunds', { method: 'POST', body: JSON.stringify({ paymentId: refundPaymentId.trim(), reason: refundReason.trim() }) });
                  setRefundPaymentId('');
                  setRefundReason('');
                  setNotice('Refund request submitted for administrator review.');
                  await loadBaseData();
                })}
              >
                Submit Refund Request
              </button>
            </div>
            {refunds.length > 0 && (
              <div style={{ marginTop: '0.75rem', fontSize: '0.8rem' }}>
                {refunds.map((rf) => (
                  <div key={rf.id} style={{ padding: '0.45rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <strong>{rf.id}</strong> ({rf.payment_id}) — ₹{rf.amount_inr} • <span style={{ color: '#fbbf24' }}>{rf.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
