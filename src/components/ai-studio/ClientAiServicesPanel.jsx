import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Terminal,
  Wrench
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { readFilesForUpload } from '../lifecycle/attachmentHelpers';
import AiServiceRequestForm from './AiServiceRequestForm';

function MediaPreviewCard({ file }) {
  const type = String(file?.type || '').toLowerCase();
  const name = String(file?.name || 'Deliverable');
  const url = file?.dataUrl || '';
  return (
    <div
      style={{
        padding: '0.65rem',
        borderRadius: '10px',
        backgroundColor: '#070b14',
        border: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.45rem'
      }}
    >
      {type.startsWith('image/') && url && (
        <img src={url} alt={name} style={{ maxHeight: '160px', width: '100%', objectFit: 'cover', borderRadius: '6px' }} />
      )}
      {type.startsWith('video/') && url && (
        <video src={url} controls style={{ maxHeight: '180px', width: '100%', borderRadius: '6px' }} />
      )}
      {type.startsWith('audio/') && url && <audio src={url} controls style={{ width: '100%' }} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem' }}>
        <span style={{ color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        {url && (
          <a
            href={url}
            download={name}
            style={{ color: '#22D3EE', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0, textDecoration: 'none' }}
          >
            <Download size={12} /> Download
          </a>
        )}
      </div>
    </div>
  );
}

export default function ClientAiServicesPanel({ currentUser }) {
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [approveExternalCosts, setApproveExternalCosts] = useState(true);
  const [utrInputs, setUtrInputs] = useState({});

  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');

  // Private Chat State (CLIENT_ADMIN strictly)
  const [messages, setMessages] = useState([]);
  const [msgBody, setMsgBody] = useState('');
  const [msgFiles, setMsgFiles] = useState([]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/ai-studio/requests', { method: 'GET' });
      const list = data.requests || [];
      setRequests(list);
      setSelectedId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id || ''));
    } catch (err) {
      setError(err.message || 'Could not load AI services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const activeReq = requests.find((r) => r.id === selectedId) || requests[0] || null;

  const loadMessages = useCallback(async (reqId) => {
    if (!reqId) {
      setMessages([]);
      return;
    }
    try {
      const data = await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(reqId)}/messages/CLIENT_ADMIN`, { method: 'GET' });
      setMessages(data.messages || []);
    } catch {
      setMessages([]);
    }
  }, []);

  useEffect(() => {
    if (activeReq?.id) loadMessages(activeReq.id);
  }, [activeReq?.id, loadMessages]);

  const handleQuoteDecision = async (decision) => {
    if (!activeReq) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(activeReq.id)}/quotation-response`, {
        method: 'POST',
        body: { decision, approveExternalCosts }
      });
      setNotice(decision === 'ACCEPT' ? 'Quotation accepted! You may now submit payment per the agreed schedule.' : 'Quotation declined.');
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreatePaymentOrder = async (stage) => {
    if (!activeReq) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(activeReq.id)}/payment-order`, {
        method: 'POST',
        body: { paymentStage: stage, gateway: 'upi_qr' }
      });
      setNotice(`Payment order ${res.payment?.id} created for ₹${Number(res.payment?.amount_inr || 0).toLocaleString('en-IN')}. Enter your UPI UTR reference below to submit for verification.`);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmitUtr = async (paymentId) => {
    const utr = String(utrInputs[paymentId] || '').trim();
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/ai-studio/payments/${encodeURIComponent(paymentId)}/utr`, {
        method: 'POST',
        body: { utrNumber: utr }
      });
      setNotice('UTR submitted! Pending Administrator verification.');
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeliveryDecision = async (decision) => {
    if (!activeReq) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(activeReq.id)}/delivery-response`, {
        method: 'POST',
        body: { decision, rating: Number(rating), feedback }
      });
      setNotice(decision === 'APPROVE' ? 'Final delivery approved and marked COMPLETED!' : 'Revision request sent to Admin.');
      setFeedback('');
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!activeReq) return;
    setError('');
    try {
      await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(activeReq.id)}/messages/CLIENT_ADMIN`, {
        method: 'POST',
        body: { body: msgBody, attachments: msgFiles }
      });
      setMsgBody('');
      setMsgFiles([]);
      await loadMessages(activeReq.id);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
        <div>
          <h2 style={{ color: '#FFFFFF', fontSize: '1.4rem', margin: 0 }}>
            <Sparkles size={18} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.45rem' }} />
            My AI Services & Technical Support Tickets ({requests.length})
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.84rem', margin: '0.25rem 0 0' }}>
            Track AI Video/Image/Prompt/Automation quotations, third-party tool cost approvals, versions, and troubleshooting resolutions for {currentUser?.email}.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" onClick={loadRequests} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            className="btn btn-primary btn-sm"
            style={{ gap: '0.35rem' }}
          >
            <Plus size={14} /> {showNewForm ? 'Close Request Form' : 'New AI Service / Support Ticket'}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '0.8rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem' }}>
          {error}
        </div>
      )}
      {notice && (
        <div style={{ padding: '0.8rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem' }}>
          {notice}
        </div>
      )}

      {showNewForm && (
        <AiServiceRequestForm
          onSubmitted={async () => {
            setShowNewForm(false);
            await loadRequests();
          }}
        />
      )}

      {loading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>Loading My AI Services...</div>
      ) : requests.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: '#0c111e', borderRadius: '18px', border: '1px solid rgba(255,255,255,0.08)' }}>
          <Sparkles size={36} color="#22D3EE" style={{ marginBottom: '0.75rem' }} />
          <h3 style={{ color: '#fff', fontSize: '1.2rem', marginBottom: '0.4rem' }}>No AI Services Submitted Yet</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.86rem', marginBottom: '1rem' }}>
            Request AI Video Generation, Editing, Photography, Prompts, Automation, or Technical Troubleshooting.
          </p>
          <button type="button" onClick={() => setShowNewForm(true)} className="btn btn-primary btn-sm">
            Create First AI Service Request
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Selector Pills */}
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {requests.map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => setSelectedId(req.id)}
                className={req.id === activeReq?.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                style={{ gap: '0.4rem' }}
              >
                {req.requestType === 'TROUBLESHOOTING' ? <Wrench size={13} /> : <Sparkles size={13} />}
                <span>{req.id}</span>
                <span style={{ opacity: 0.75 }}>({req.status})</span>
              </button>
            ))}
          </div>

          {activeReq && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: '1.25rem' }}>
              {/* Left Column: Summary, Quote, Payment, Troubleshooting */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Overview Card */}
                <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#22D3EE', fontWeight: 700 }}>
                      {activeReq.id} • {activeReq.requestType}
                    </span>
                    <span className="badge badge-primary">{activeReq.status} ({activeReq.progressPercent}%)</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.75rem' }}>
                    {(activeReq.selectedCategories || []).map((c) => (
                      <span key={c} style={{ fontSize: '0.74rem', padding: '0.2rem 0.55rem', borderRadius: '6px', backgroundColor: 'rgba(37,99,235,0.16)', color: '#93c5fd' }}>
                        {c}
                      </span>
                    ))}
                  </div>
                  <p style={{ color: '#cbd5e1', fontSize: '0.86rem', lineHeight: 1.55, margin: '0 0 0.75rem' }}>
                    <strong>Brief:</strong> {activeReq.problemOrGoal}
                  </p>
                  {activeReq.feasibilityNotes && (
                    <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.25)', fontSize: '0.82rem', color: '#cffafe', marginBottom: '0.6rem' }}>
                      <strong>Admin Review Notes:</strong> {activeReq.feasibilityNotes}
                    </div>
                  )}
                  {(activeReq.selectedTools || []).length > 0 ? (
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                      <strong>Selected Tools:</strong> {activeReq.selectedTools.join(', ')}
                    </div>
                  ) : (activeReq.recommendedTools || []).length > 0 && (
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      <strong>Candidate Tools:</strong> {activeReq.recommendedTools.map((t) => `${t.name} [${t.verificationStatus}]`).join(', ')}
                    </div>
                  )}
                </div>

                {/* Quotation & Custom Payment Terms */}
                {activeReq.totalPriceInr > 0 && (
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(37,99,235,0.35)', borderRadius: '16px', padding: '1.35rem' }}>
                    <h4 style={{ color: '#fff', fontSize: '1.05rem', marginBottom: '0.75rem' }}>
                      <CreditCard size={16} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
                      Custom Quotation & Payment Terms
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '0.85rem' }}>
                      <div>Service Fee: <strong>₹{activeReq.serviceChargeInr.toLocaleString('en-IN')}</strong></div>
                      <div>External AI Tool Cost: <strong>₹{activeReq.externalToolCostInr.toLocaleString('en-IN')}</strong></div>
                      <div>Total Quote: <strong style={{ color: '#22D3EE' }}>₹{activeReq.totalPriceInr.toLocaleString('en-IN')}</strong></div>
                      <div>Terms: <strong>{activeReq.paymentTerms} ({activeReq.advancePercent}% advance)</strong></div>
                      <div>Due Now: <strong style={{ color: '#10b981' }}>₹{activeReq.advanceAmountInr.toLocaleString('en-IN')}</strong></div>
                      <div>Paid Verified: <strong>₹{activeReq.collectedAmountInr.toLocaleString('en-IN')}</strong></div>
                    </div>

                    {activeReq.quotation?.limitationsNotice && (
                      <div style={{ padding: '0.65rem', borderRadius: '8px', backgroundColor: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#fde68a', fontSize: '0.78rem', marginBottom: '0.85rem' }}>
                        <ShieldAlert size={13} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
                        <strong>Honest Limitations Disclosure:</strong> {activeReq.quotation.limitationsNotice}
                      </div>
                    )}

                    {activeReq.status === 'QUOTED' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {activeReq.externalToolCostInr > 0 && (
                          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', fontSize: '0.8rem', color: '#cbd5e1', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={approveExternalCosts}
                              onChange={(e) => setApproveExternalCosts(e.target.checked)}
                              style={{ marginTop: '0.15rem' }}
                            />
                            <span>
                              I explicitly approve third-party AI tool usage costs (₹{activeReq.externalToolCostInr.toLocaleString('en-IN')}) included in this quotation.
                            </span>
                          </label>
                        )}
                        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => handleQuoteDecision('ACCEPT')} className="btn btn-primary btn-sm">
                            Accept Quotation & Terms
                          </button>
                          <button type="button" onClick={() => handleQuoteDecision('DECLINE')} className="btn btn-outline btn-sm" style={{ color: '#fca5a5', borderColor: '#ef4444' }}>
                            Decline Quote
                          </button>
                        </div>
                      </div>
                    )}

                    {activeReq.status !== 'QUOTED' && activeReq.status !== 'REJECTED' && activeReq.status !== 'DECLINED' && activeReq.collectedAmountInr < activeReq.totalPriceInr && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.65rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {activeReq.collectedAmountInr === 0 ? (
                            <button type="button" onClick={() => handleCreatePaymentOrder('ADVANCE')} className="btn btn-primary btn-sm">
                              Initiate {activeReq.paymentTerms === 'FULL_ADVANCE' ? 'Full' : `${activeReq.advancePercent}% Advance`} Payment (₹{activeReq.advanceAmountInr.toLocaleString('en-IN')})
                            </button>
                          ) : (
                            <button type="button" onClick={() => handleCreatePaymentOrder('BALANCE')} className="btn btn-primary btn-sm">
                              Pay Remaining Balance (₹{(activeReq.totalPriceInr - activeReq.collectedAmountInr).toLocaleString('en-IN')})
                            </button>
                          )}
                        </div>

                        {(activeReq.payments || []).map((pay) => (
                          <div key={pay.id} style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: '#070b14', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.78rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                              <span style={{ color: '#22D3EE', fontWeight: 700 }}>{pay.id} ({pay.paymentStage})</span>
                              <span style={{ color: pay.status === 'VERIFIED' ? '#10b981' : '#fbbf24' }}>{pay.status}</span>
                            </div>
                            <div style={{ color: '#cbd5e1', marginBottom: '0.45rem' }}>
                              Amount: ₹{pay.amountInr.toLocaleString('en-IN')} {pay.receiptNumber ? `• Receipt: ${pay.receiptNumber}` : ''}
                            </div>
                            {(pay.status === 'CREATED' || pay.status === 'PENDING_VERIFICATION') && (
                              <div style={{ display: 'flex', gap: '0.4rem' }}>
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="Enter UPI UTR / Transaction Ref"
                                  value={utrInputs[pay.id] ?? pay.utrNumber ?? ''}
                                  onChange={(e) => setUtrInputs((prev) => ({ ...prev, [pay.id]: e.target.value }))}
                                  style={{ backgroundColor: '#0c111e', color: '#fff', fontSize: '0.78rem', padding: '0.35rem 0.6rem' }}
                                />
                                <button type="button" onClick={() => handleSubmitUtr(pay.id)} className="btn btn-secondary btn-sm">
                                  Submit UTR
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Troubleshooting Resolution Box */}
                {activeReq.troubleshootingTicket && (
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(251,191,36,0.35)', borderRadius: '16px', padding: '1.35rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <h4 style={{ color: '#fde68a', fontSize: '1.02rem', margin: 0 }}>
                        <Wrench size={15} style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
                        Troubleshooting Diagnosis ({activeReq.troubleshootingTicket.ticketStatus})
                      </h4>
                      {activeReq.troubleshootingTicket.confirmedResolved && (
                        <span style={{ fontSize: '0.74rem', color: '#10b981', fontWeight: 700 }}>✓ Confirmed Resolved</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div><strong>Tool:</strong> {activeReq.troubleshootingTicket.toolName}</div>
                      {activeReq.troubleshootingTicket.possibleCause && <div><strong>Root Cause:</strong> {activeReq.troubleshootingTicket.possibleCause}</div>}
                      {activeReq.troubleshootingTicket.solutionNotes && (
                        <div style={{ padding: '0.65rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.1)', color: '#a7f3d0' }}>
                          <strong>Verified Fix / Solution Steps:</strong> {activeReq.troubleshootingTicket.solutionNotes}
                        </div>
                      )}
                      {activeReq.troubleshootingTicket.finalResult && <div><strong>Final Verification Result:</strong> {activeReq.troubleshootingTicket.finalResult}</div>}
                    </div>
                    {(activeReq.troubleshootingTicket.solutionAttachments || []).length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem', marginTop: '0.75rem' }}>
                        {activeReq.troubleshootingTicket.solutionAttachments.map((f, i) => (
                          <MediaPreviewCard key={i} file={f} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Versions, Approved Prompts, Final Approval & Client-Admin Private Chat */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Creative Workspace Versions & Deliverables */}
                <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
                  <h4 style={{ color: '#fff', fontSize: '1.05rem', marginBottom: '0.75rem' }}>
                    <FileText size={16} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
                    Creative Versions & Final Deliverables
                  </h4>
                  {activeReq.workspace?.limitationDisclosures && (
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.75rem' }}>
                      <strong>Tool / AI Disclosures:</strong> {activeReq.workspace.limitationDisclosures}
                    </div>
                  )}
                  {(activeReq.workspace?.versions || []).length === 0 ? (
                    <div style={{ fontSize: '0.84rem', color: '#64748b' }}>No deliverable versions uploaded yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      {activeReq.workspace.versions.map((ver) => (
                        <div key={ver.id} style={{ padding: '0.85rem', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', border: ver.isFinalApproved ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.08)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                            <strong style={{ color: '#fff', fontSize: '0.88rem' }}>{ver.label}</strong>
                            {ver.isFinalApproved && <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700 }}>★ FINAL APPROVED</span>}
                          </div>
                          {ver.notes && <p style={{ fontSize: '0.8rem', color: '#cbd5e1', margin: '0 0 0.45rem' }}>{ver.notes}</p>}
                          {(ver.resolution || ver.outputFormat) && (
                            <div style={{ fontSize: '0.74rem', color: '#64748b', marginBottom: '0.5rem' }}>
                              {[ver.resolution, ver.duration, ver.outputFormat].filter(Boolean).join(' • ')}
                            </div>
                          )}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.55rem' }}>
                            {(ver.files || []).map((file, idx) => (
                              <MediaPreviewCard key={idx} file={file} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Admin-Approved Client Prompts ONLY */}
                  {(activeReq.approvedPrompts || []).length > 0 && (
                    <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                      <div style={{ color: '#34d399', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                        <Terminal size={13} style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
                        Approved AI Prompts & Documentation
                      </div>
                      {activeReq.approvedPrompts.map((p) => (
                        <div key={p.id} style={{ padding: '0.7rem', borderRadius: '8px', backgroundColor: '#070b14', marginBottom: '0.45rem' }}>
                          <div style={{ fontSize: '0.8rem', color: '#fff', fontWeight: 600 }}>{p.title} (v{p.versionNumber})</div>
                          <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.76rem', color: '#a7f3d0', margin: '0.35rem 0 0' }}>{p.promptText}</pre>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Delivery Approval / Revision Box */}
                  {activeReq.status === 'DELIVERED_PENDING_CLIENT' && (
                    <div style={{ marginTop: '1rem', padding: '0.95rem', borderRadius: '12px', backgroundColor: 'rgba(16,185,129,0.09)', border: '1px solid rgba(16,185,129,0.35)' }}>
                      <div style={{ color: '#6ee7b7', fontSize: '0.86rem', fontWeight: 700, marginBottom: '0.6rem' }}>
                        <CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
                        Review Delivery: Approve Final Output or Request Revision
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.6rem', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>Rating:</span>
                        <select className="form-control" value={rating} onChange={(e) => setRating(e.target.value)} style={{ width: '90px', backgroundColor: '#070b14', color: '#fff', padding: '0.3rem' }}>
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>{n} ★</option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        className="form-control"
                        placeholder="Feedback or specific changes for revision..."
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        style={{ backgroundColor: '#070b14', color: '#fff', marginBottom: '0.65rem' }}
                      />
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button type="button" onClick={() => handleDeliveryDecision('APPROVE')} className="btn btn-primary btn-sm">
                          Approve & Mark Completed
                        </button>
                        <button type="button" onClick={() => handleDeliveryDecision('REVISION')} className="btn btn-secondary btn-sm">
                          Request Revision
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Private Client ↔ Admin Chat */}
                <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
                  <h4 style={{ color: '#fff', fontSize: '1.02rem', marginBottom: '0.75rem' }}>
                    <MessageSquare size={15} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
                    Private Administrator Conversation
                  </h4>
                  <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.75rem', padding: '0.5rem', backgroundColor: '#070b14', borderRadius: '10px' }}>
                    {messages.length === 0 ? (
                      <div style={{ fontSize: '0.8rem', color: '#64748b', padding: '0.5rem' }}>No messages yet. Ask about timeline, style, or deliverable details.</div>
                    ) : (
                      messages.map((m) => (
                        <div key={m.id} style={{ padding: '0.55rem 0.75rem', borderRadius: '8px', backgroundColor: m.senderRole === 'ADMIN' ? 'rgba(37,99,235,0.16)' : 'rgba(255,255,255,0.04)' }}>
                          <div style={{ fontSize: '0.72rem', color: '#22D3EE', fontWeight: 700 }}>
                            {m.senderName} ({m.senderRole})
                          </div>
                          <div style={{ fontSize: '0.82rem', color: '#e2e8f0', marginTop: '0.15rem' }}>{m.body}</div>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Write a private message to Admin (no secrets/OTPs)..."
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      style={{ backgroundColor: '#070b14', color: '#fff' }}
                    />
                    <input
                      type="file"
                      onChange={async (e) => {
                        const { files } = await readFilesForUpload(e.target.files, 2, 8 * 1024 * 1024);
                        setMsgFiles(files);
                      }}
                      style={{ width: '92px', fontSize: '0.72rem', color: '#94a3b8' }}
                    />
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
