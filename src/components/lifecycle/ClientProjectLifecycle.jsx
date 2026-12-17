import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Lock,
  PlusCircle,
  RefreshCw,
  Star,
  AlertCircle,
  Download,
  Send
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { BUSINESS_CONFIG } from '../../config/businessConfig';
import ProjectEnquiryForm from './ProjectEnquiryForm';
import ProjectSpecForm from './ProjectSpecForm';
import ProjectPrivateChat from './ProjectPrivateChat';
import { readFilesForUpload } from './attachmentHelpers';
import { VerificationLevelBadge } from './AdminPaymentSecurityCenter';

export default function ClientProjectLifecycle({ currentUser }) {
  const [subTab, setSubTab] = useState('workspace'); // 'workspace' | 'new-enquiry'
  const [enquiries, setEnquiries] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Payment UTR & Supplementary Evidence states
  const [activePaymentOrder, setActivePaymentOrder] = useState(null);
  const [utrInput, setUtrInput] = useState('');
  const [evidenceScreenshot, setEvidenceScreenshot] = useState(null);
  const [paying, setPaying] = useState(false);

  // Revision form
  const [revChange, setRevChange] = useState('');
  const [revExplanation, setRevExplanation] = useState('');
  const [revPriority, setRevPriority] = useState('Medium');
  const [revFiles, setRevFiles] = useState([]);

  // Delivery approval form
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [enqRes, prjRes] = await Promise.all([
        apiRequest('/api/lifecycle/enquiries'),
        apiRequest('/api/lifecycle/projects')
      ]);
      const eList = enqRes?.enquiries || [];
      const pList = prjRes?.projects || [];
      setEnquiries(eList);
      setProjects(pList);
      if (pList.length > 0) {
        setSelectedProjectId((prev) => (prev && pList.some((x) => x.id === prev) ? prev : pList[0].id));
      }
    } catch (err) {
      setError(err.message || 'Failed to load lifecycle records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0] || null;
  const hasUpfrontAdvance = Number(activeProject?.advanceAmountInr || 0) > 0;
  const advanceVerified = Boolean(
    activeProject &&
      (!hasUpfrontAdvance ||
        activeProject.payments?.some((pay) => pay.paymentType === 'ADVANCE_10' && pay.status === 'VERIFIED'))
  );
  const quotationPending = activeProject?.quotationStatus === 'PENDING_CLIENT';
  const quotationRejected = activeProject?.quotationStatus === 'REJECTED';
  const specsUnlocked = Boolean(activeProject && !quotationPending && !quotationRejected && advanceVerified);
  const remainingDue = activeProject
    ? Math.max(0, Number(activeProject.totalPriceInr || 0) - Number(activeProject.collectedAmountInr || 0))
    : 0;

  const handleQuotationDecision = async (decision) => {
    if (!activeProject) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/quotation-response`, {
        method: 'POST',
        body: JSON.stringify({ decision })
      });
      if (res?.success) {
        setNotice(decision === 'APPROVE' ? '✓ Quotation & milestone schedule approved!' : 'Quotation declined.');
        await loadData();
      }
    } catch (err) {
      setError(err.message || 'Could not update quotation response.');
    }
  };

  const handleInitiatePayment = async (paymentType = 'ADVANCE_10', revisionId = null, milestoneId = null) => {
    if (!activeProject) return;
    setError('');
    setNotice('');
    setPaying(true);
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/create-payment-order`, {
        method: 'POST',
        body: JSON.stringify({ paymentType, revisionId, milestoneId, gateway: 'upi_qr' })
      });
      if (res?.success && res.payment) {
        setActivePaymentOrder(res.payment);
        setNotice(`Payment order ${res.payment.id} generated for ₹${Number(res.payment.amountInr).toLocaleString('en-IN')}. Complete payment and submit your UTR/Transaction ID below.`);
      }
    } catch (err) {
      setError(err.message || 'Unable to initiate payment order.');
    } finally {
      setPaying(false);
    }
  };

  const handleSubmitUtr = async (e) => {
    e.preventDefault();
    if (!activePaymentOrder) return;
    setError('');
    setNotice('');
    setPaying(true);
    try {
      const res = await apiRequest(`/api/payment-security/${encodeURIComponent(activePaymentOrder.id)}/evidence`, {
        method: 'POST',
        body: JSON.stringify({
          utrNumber: utrInput.trim(),
          screenshot: evidenceScreenshot
        })
      });
      if (res?.success) {
        setNotice(
          res.verificationLevel === 'REJECTED'
            ? `Payment evidence flagged: ${res.reason}`
            : '✓ Reference & supplementary evidence submitted (Manual verification required until gateway/bank settlement).'
        );
        setUtrInput('');
        setEvidenceScreenshot(null);
        setActivePaymentOrder(null);
        await loadData();
      }
    } catch (err) {
      setError(err.message || 'Failed to submit payment evidence.');
    } finally {
      setPaying(false);
    }
  };

  const handleSubmitRevision = async (e) => {
    e.preventDefault();
    if (!activeProject || !revChange.trim()) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/revisions`, {
        method: 'POST',
        body: JSON.stringify({
          requestedChange: revChange.trim(),
          explanation: revExplanation.trim(),
          priority: revPriority,
          attachments: revFiles
        })
      });
      if (res?.success) {
        setNotice('✓ Revision request sent to Administrator for scope review.');
        setRevChange('');
        setRevExplanation('');
        setRevFiles([]);
        await loadData();
      }
    } catch (err) {
      setError(err.message || 'Could not submit revision request.');
    }
  };

  const handleApproveFinalDelivery = async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(activeProject.id)}/client-approve`, {
        method: 'POST',
        body: JSON.stringify({ rating, feedback })
      });
      if (res?.success) {
        setNotice('✓ Final project delivery approved! Thank you for your feedback.');
        await loadData();
      }
    } catch (err) {
      setError(err.message || 'Could not record final delivery approval.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Sub-navigation bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setSubTab('workspace')}
            className={subTab === 'workspace' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
          >
            My Enquiries & Projects ({enquiries.length} / {projects.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('new-enquiry')}
            className={subTab === 'new-enquiry' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            style={{ gap: '0.35rem' }}
          >
            <PlusCircle size={14} /> Submit New Project Enquiry (Form 1)
          </button>
        </div>
        <button type="button" onClick={loadData} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
          <RefreshCw size={13} /> Sync Status
        </button>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem', display: 'flex', gap: '0.5rem' }}>
          <AlertCircle size={15} /> <span>{error}</span>
        </div>
      )}
      {notice && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem', display: 'flex', gap: '0.5rem' }}>
          <CheckCircle2 size={15} /> <span>{notice}</span>
        </div>
      )}

      {subTab === 'new-enquiry' && (
        <ProjectEnquiryForm
          currentUser={currentUser}
          onSubmitted={async () => {
            await loadData();
            setSubTab('workspace');
          }}
        />
      )}

      {subTab === 'workspace' && (
        <>
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>Loading project lifecycle...</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* Enquiries List (Form 1 Status Tracking) */}
              <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.5rem' }}>
                <h3 style={{ color: '#fff', fontSize: '1.1rem', marginBottom: '1rem' }}>Submitted Enquiries (Before Payment)</h3>
                {enquiries.length === 0 ? (
                  <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>
                    You haven&apos;t submitted a structured Project Enquiry yet. Click <strong>Submit New Project Enquiry (Form 1)</strong> to start.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
                    {enquiries.map((enq) => (
                      <div key={enq.id} style={{ padding: '1rem', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                          <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{enq.id}</span>
                          <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>{enq.status}</span>
                        </div>
                        <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.95rem' }}>{enq.projectName}</div>
                        <div style={{ color: '#94a3b8', fontSize: '0.78rem', marginTop: '0.2rem' }}>{enq.projectCategory} • Priority: {enq.priority}</div>
                        {enq.status === 'PENDING_REVIEW' && (
                          <div style={{ marginTop: '0.6rem', fontSize: '0.75rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <Lock size={12} /> Awaiting Admin review & milestone quotation
                          </div>
                        )}
                        {enq.status === 'MORE_INFO_REQUESTED' && (
                          <div style={{ marginTop: '0.6rem', fontSize: '0.76rem', color: '#fde68a' }}>
                            Info Needed: {enq.adminEvaluation?.infoRequestNote}
                          </div>
                        )}
                        {enq.status === 'MEETING_REQUESTED' && (
                          <div style={{ marginTop: '0.6rem', fontSize: '0.76rem', color: '#93c5fd' }}>
                            Meeting Requested: {enq.adminEvaluation?.meetingSlot || 'Check notifications'}
                          </div>
                        )}
                        {enq.status === 'REJECTED' && (
                          <div style={{ marginTop: '0.6rem', fontSize: '0.76rem', color: '#fca5a5' }}>
                            Reason: {enq.adminEvaluation?.rejectionReason || 'Declined'}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Approved Projects Workspace */}
              {projects.length > 0 && activeProject && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {/* Project Switcher */}
                  {projects.length > 1 && (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {projects.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedProjectId(p.id)}
                          className={p.id === activeProject.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                        >
                          {p.projectName} ({p.id})
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Quotation & Financial Summary + Advance Payment Gate */}
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(37,99,235,0.35)', borderRadius: '16px', padding: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                      <div>
                        <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{activeProject.id}</span>
                        <h3 style={{ color: '#fff', fontSize: '1.3rem', margin: '0.2rem 0' }}>{activeProject.projectName}</h3>
                        <span className="badge badge-primary">{activeProject.status}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Project Progress</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#22D3EE' }}>{activeProject.progressPercent}%</div>
                      </div>
                    </div>

                    <div style={{ height: '8px', backgroundColor: '#1e293b', borderRadius: '999px', overflow: 'hidden', marginBottom: '1.25rem' }}>
                      <div style={{ width: `${activeProject.progressPercent}%`, height: '100%', background: 'linear-gradient(90deg, #2563EB, #22D3EE)', transition: 'width 0.3s ease' }} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
                      <div style={{ padding: '0.85rem', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Approved Total Price</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>₹{Number(activeProject.totalPriceInr).toLocaleString('en-IN')}</div>
                      </div>
                      <div style={{ padding: '0.85rem', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{activeProject.advancePercent}% Advance Required</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#22D3EE' }}>₹{Number(activeProject.advanceAmountInr).toLocaleString('en-IN')}</div>
                      </div>
                      <div style={{ padding: '0.85rem', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Verified Collected</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>₹{Number(activeProject.collectedAmountInr).toLocaleString('en-IN')}</div>
                      </div>
                      <div style={{ padding: '0.85rem', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Remaining Balance</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f59e0b' }}>₹{remainingDue.toLocaleString('en-IN')}</div>
                      </div>
                    </div>

                    {/* Quotation scope summary */}
                    {activeProject.quotation?.scope && (
                      <div style={{ padding: '0.9rem 1rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.82rem', color: '#cbd5e1' }}>
                        <div><strong>Approved Scope:</strong> {activeProject.quotation.scope}</div>
                        <div style={{ marginTop: '0.35rem', color: '#94a3b8' }}>
                          Included Revisions: <strong>{activeProject.quotation.includedRevisions ?? 2}</strong> • Est. Delivery: <strong>{activeProject.expectedDeliveryDate || 'TBD'}</strong>
                        </div>
                      </div>
                    )}

                    {/* Quotation Client Acceptance + Milestone Schedule */}
                    {quotationPending && (
                      <div style={{ padding: '1rem', borderRadius: '12px', backgroundColor: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.35)', marginBottom: '1rem' }}>
                        <div style={{ color: '#fff', fontWeight: 700, marginBottom: '0.4rem' }}>Review & Approve Project Quotation</div>
                        <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '0.65rem' }}>
                          {hasUpfrontAdvance
                            ? `Includes ${activeProject.advancePercent}% agreed kickoff deposit and milestone schedule.`
                            : 'Zero upfront mandatory 10% advance — milestone-based payment schedule.'}
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => handleQuotationDecision('APPROVE')} className="btn btn-primary btn-sm">✓ Approve Quotation & Schedule</button>
                          <button type="button" onClick={() => handleQuotationDecision('REJECT')} className="btn btn-outline btn-sm" style={{ color: '#fca5a5', borderColor: '#ef4444' }}>Decline Quotation</button>
                        </div>
                      </div>
                    )}

                    {/* Configurable Payment Schedule Milestones */}
                    {(activeProject.paymentSchedule || []).length > 0 && !quotationRejected && (
                      <div style={{ marginBottom: '1rem' }}>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 700, marginBottom: '0.45rem' }}>Agreed Milestone Payment Schedule</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.55rem' }}>
                          {activeProject.paymentSchedule.map((ms) => (
                            <div key={ms.id} style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.78rem' }}>
                              <div style={{ color: '#fff', fontWeight: 700 }}>{ms.title}</div>
                              <div style={{ color: '#22D3EE', fontWeight: 700, margin: '0.2rem 0' }}>{ms.percentage}% • ₹{Number(ms.amountInr).toLocaleString('en-IN')}</div>
                              {ms.paymentStatus === 'VERIFIED' ? (
                                <span className="badge badge-success" style={{ fontSize: '0.66rem' }}>PAID</span>
                              ) : ms.amountInr > 0 && !quotationPending ? (
                                <button type="button" disabled={paying} onClick={() => handleInitiatePayment('MILESTONE', null, ms.id)} className="btn btn-secondary btn-sm" style={{ padding: '0.2rem 0.6rem', fontSize: '0.7rem', marginTop: '0.25rem' }}>
                                  Pay ₹{Number(ms.amountInr).toLocaleString('en-IN')}
                                </button>
                              ) : (
                                <span style={{ color: '#64748b', fontSize: '0.72rem' }}>{ms.paymentStatus}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Payment Actions */}
                    {hasUpfrontAdvance && !advanceVerified ? (
                      <div style={{ padding: '1rem', backgroundColor: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.35)', borderRadius: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <div>
                            <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.95rem' }}>Pay Agreed {activeProject.advancePercent}% Kickoff Payment</div>
                            <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>UPI ID: <strong style={{ color: '#22D3EE' }}>{BUSINESS_CONFIG.upiId}</strong> ({BUSINESS_CONFIG.upiPayeeName})</div>
                          </div>
                          <button type="button" disabled={paying || quotationPending} onClick={() => handleInitiatePayment('ADVANCE_10')} className="btn btn-primary btn-sm" style={{ gap: '0.4rem' }}>
                            <CreditCard size={14} /> Pay ₹{Number(activeProject.advanceAmountInr).toLocaleString('en-IN')}
                          </button>
                        </div>

                        {activePaymentOrder && (
                          <form onSubmit={handleSubmitUtr} style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            <input
                              type="text"
                              required
                              minLength={6}
                              placeholder="Enter UPI UTR / Bank Reference after paying"
                              value={utrInput}
                              onChange={(e) => setUtrInput(e.target.value)}
                              className="form-control"
                              style={{ flex: 1, minWidth: '220px' }}
                            />
                            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }} title="Optional screenshot (verified as supplementary evidence only)">
                              {evidenceScreenshot ? evidenceScreenshot.name : 'Optional Receipt Image'}
                              <input
                                type="file"
                                accept=".png,.jpg,.jpeg,.webp,.pdf"
                                style={{ display: 'none' }}
                                onChange={async (e) => {
                                  const { files } = await readFilesForUpload(e.target.files, 1);
                                  if (files[0]) setEvidenceScreenshot(files[0]);
                                }}
                              />
                            </label>
                            <button type="submit" disabled={paying} className="btn btn-primary btn-sm">
                              Submit Payment Evidence
                            </button>
                          </form>
                        )}
                      </div>
                    ) : (
                      remainingDue > 0 && !quotationPending && !quotationRejected && (
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <button type="button" disabled={paying} onClick={() => handleInitiatePayment('FINAL_BALANCE')} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
                            <CreditCard size={14} /> Pay Remaining Balance (₹{remainingDue.toLocaleString('en-IN')})
                          </button>
                          {activePaymentOrder && (
                            <form onSubmit={handleSubmitUtr} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <input type="text" required minLength={8} placeholder="Enter Payment UTR Ref" value={utrInput} onChange={(e) => setUtrInput(e.target.value)} className="form-control" />
                              <button type="submit" className="btn btn-primary btn-sm">Verify Payment UTR</button>
                            </form>
                          )}
                        </div>
                      )
                    )}

                    {/* Payment Receipts Ledger */}
                    {activeProject.payments?.length > 0 && (
                      <div style={{ marginTop: '1rem' }}>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 700, marginBottom: '0.4rem' }}>Invoices & Payment History</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {activeProject.payments.map((pay) => (
                            <div key={pay.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', padding: '0.55rem 0.75rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '8px', color: '#cbd5e1', flexWrap: 'wrap', gap: '0.5rem' }}>
                              <span>{pay.paymentType} • ₹{Number(pay.amountInr).toLocaleString('en-IN')}</span>
                              <span style={{ fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>{pay.utrNumber || pay.gatewayOrderId}</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                <VerificationLevelBadge level={pay.verificationLevel} />
                                {pay.receiptNumber && <span style={{ color: '#22D3EE', fontSize: '0.7rem' }}>({pay.receiptNumber})</span>}
                              </div>
                              {pay.verificationLevel === 'REJECTED' && pay.verificationReason && (
                                <div style={{ width: '100%', color: '#fca5a5', fontSize: '0.72rem' }}>Reason: {pay.verificationReason}</div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Approved Progress Reports (including 50% Milestone Report) & Verified Preview/Repos */}
                  {((activeProject.progressUpdates || []).length > 0 || activeProject.vercelPreviewUrl || (activeProject.repoSubmissions || []).length > 0) && (
                    <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(34,211,238,0.28)', borderRadius: '16px', padding: '1.5rem' }}>
                      <h4 style={{ color: '#22D3EE', fontSize: '1.05rem', marginBottom: '0.85rem' }}>Approved Progress Reports, Demos & Repository Access</h4>
                      {activeProject.vercelPreviewUrl && (
                        <div style={{ marginBottom: '0.75rem', fontSize: '0.84rem', color: '#e2e8f0' }}>
                          Live Preview Deployment: <a href={activeProject.vercelPreviewUrl} target="_blank" rel="noreferrer" style={{ color: '#22D3EE' }}>{activeProject.vercelPreviewUrl}</a>
                        </div>
                      )}
                      {(activeProject.repoSubmissions || []).map((rp) => (
                        <div key={rp.id} style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', marginBottom: '0.65rem', fontSize: '0.8rem', color: '#a7f3d0' }}>
                          <strong>Approved Source Delivery ({rp.submissionVersion}):</strong> {rp.companyRepoUrl} {rp.commitSha ? `• SHA: ${rp.commitSha.slice(0, 8)}` : ''}
                        </div>
                      ))}
                      {(activeProject.progressUpdates || []).map((pu) => (
                        <div key={pu.id} style={{ padding: '0.85rem', borderRadius: '10px', backgroundColor: pu.is50MilestoneReport ? 'rgba(37,99,235,0.14)' : 'rgba(255,255,255,0.02)', border: pu.is50MilestoneReport ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.08)', marginBottom: '0.6rem', fontSize: '0.82rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fff', fontWeight: 700 }}>
                            <span>{pu.is50MilestoneReport ? '★ 50% Approved Milestone Report: ' : ''}{pu.stageLabel} ({pu.progressPercent}%)</span>
                            <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>{new Date(pu.createdAt).toLocaleDateString()}</span>
                          </div>
                          {pu.explanation && <div style={{ color: '#cbd5e1', marginTop: '0.3rem' }}>{pu.explanation}</div>}
                          {pu.previewUrl && <div style={{ marginTop: '0.25rem' }}><a href={pu.previewUrl} target="_blank" rel="noreferrer" style={{ color: '#22D3EE' }}>Open Preview Link</a></div>}
                          {pu.screenshots?.length > 0 && (
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                              {pu.screenshots.map((sc, idx) => (
                                <a key={idx} href={sc.dataUrl} download={sc.name} style={{ fontSize: '0.74rem', color: '#93c5fd' }}>📎 {sc.name}</a>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Form 2: Detailed Project Specification Form */}
                  {specsUnlocked ? (
                    <ProjectSpecForm project={activeProject} onSubmitted={() => loadData()} />
                  ) : (
                    <div style={{ backgroundColor: '#0c111e', border: '1px dashed rgba(255,255,255,0.16)', borderRadius: '14px', padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.85rem', color: '#94a3b8', fontSize: '0.88rem' }}>
                      <Lock size={22} color="#f59e0b" />
                      <div>
                        <strong style={{ color: '#fff' }}>Detailed Project Specifications (Form 2) is Locked</strong>
                        <div>Approve the project quotation (and verify any agreed kickoff deposit, if configured) above to unlock brand design and technical specifications.</div>
                      </div>
                    </div>
                  )}

                  {/* Visible Milestones & Progress */}
                  <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.5rem' }}>
                    <h4 style={{ color: '#fff', fontSize: '1.05rem', marginBottom: '0.9rem' }}>Approved Development Milestones</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.65rem' }}>
                      {(activeProject.milestones || []).map((ms) => (
                        <div key={ms.id} style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', backgroundColor: ms.status === 'COMPLETED' ? 'rgba(16,185,129,0.12)' : 'rgba(255,255,255,0.02)', border: ms.status === 'COMPLETED' ? '1px solid rgba(16,185,129,0.4)' : '1px solid rgba(255,255,255,0.07)' }}>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            {ms.status === 'COMPLETED' ? <CheckCircle2 size={14} color="#10b981" /> : <Clock size={14} color="#64748b" />}
                            <span>{ms.title}</span>
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.2rem' }}>{ms.status}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Final Delivery & Client Approval */}
                  {activeProject.status === 'DELIVERED_PENDING_CLIENT' && (
                    <form onSubmit={handleApproveFinalDelivery} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(16,185,129,0.45)', borderRadius: '16px', padding: '1.5rem' }}>
                      <h4 style={{ color: '#10b981', fontSize: '1.1rem', marginBottom: '0.65rem' }}>🎉 Final Deliverables Ready for Your Approval</h4>
                      {activeProject.deliverables?.deploymentUrl && (
                        <p style={{ fontSize: '0.85rem', color: '#e2e8f0' }}>
                          Deployment URL: <a href={activeProject.deliverables.deploymentUrl} target="_blank" rel="noreferrer" style={{ color: '#22D3EE' }}>{activeProject.deliverables.deploymentUrl}</a>
                        </p>
                      )}
                      {activeProject.deliverables?.credentialsHandover && (
                        <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '8px', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '0.85rem' }}>
                          <strong>Handover Notes:</strong> {activeProject.deliverables.credentialsHandover}
                        </div>
                      )}
                      {activeProject.deliverables?.latest?.files?.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                          {activeProject.deliverables.latest.files.map((f, i) => (
                            <a key={i} href={f.dataUrl} download={f.name} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
                              <Download size={13} /> {f.name}
                            </a>
                          ))}
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                        <label className="form-label" style={{ margin: 0 }}>Project Rating:</label>
                        <select className="form-control" style={{ width: '130px', backgroundColor: '#090d18', color: '#fff' }} value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                        </select>
                        <input className="form-control" style={{ flex: 1, minWidth: '220px' }} placeholder="Share feedback about KAVRON delivery..." value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                        <button type="submit" className="btn btn-primary btn-sm" style={{ gap: '0.35rem' }}>
                          <Star size={14} /> Approve Final Delivery
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Revision & Change Request Box */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                    <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
                      <h4 style={{ color: '#fff', fontSize: '1.02rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <FileText size={16} color="#22D3EE" /> Revision & Change Requests
                      </h4>
                      <form onSubmit={handleSubmitRevision} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1rem' }}>
                        <input required className="form-control" placeholder="Requested change summary *" value={revChange} onChange={(e) => setRevChange(e.target.value)} />
                        <textarea rows={2} className="form-control" placeholder="Detailed explanation..." value={revExplanation} onChange={(e) => setRevExplanation(e.target.value)} />
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <select className="form-control" style={{ width: '130px', backgroundColor: '#090d18', color: '#fff' }} value={revPriority} onChange={(e) => setRevPriority(e.target.value)}>
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                          </select>
                          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                            Attach Files
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.png,.jpg,.jpeg,.webp"
                              style={{ display: 'none' }}
                              onChange={async (e) => {
                                const { files } = await readFilesForUpload(e.target.files, 4);
                                setRevFiles(files);
                              }}
                            />
                          </label>
                          <button type="submit" className="btn btn-primary btn-sm" style={{ gap: '0.3rem' }}>
                            <Send size={13} /> Submit Revision
                          </button>
                        </div>
                      </form>

                      {(activeProject.revisions || []).map((rv) => (
                        <div key={rv.id} style={{ padding: '0.65rem', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.03)', marginBottom: '0.5rem', fontSize: '0.78rem', color: '#cbd5e1' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#fff' }}>
                            <span>{rv.requested_change}</span>
                            <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>{rv.status}</span>
                          </div>
                          {rv.isPaidScopeChange && rv.additional_price_inr > 0 && (
                            <div style={{ color: '#fbbf24', marginTop: '0.25rem' }}>
                              Additional Scope Quote: ₹{Number(rv.additional_price_inr).toLocaleString('en-IN')}
                            </div>
                          )}
                          {rv.admin_note && <div style={{ color: '#94a3b8', marginTop: '0.2rem' }}>Admin: {rv.admin_note}</div>}
                        </div>
                      ))}
                    </div>

                    {/* Private Client <-> Admin Chat (Strictly Isolated from Employees) */}
                    <ProjectPrivateChat
                      projectId={activeProject.id}
                      channelType="CLIENT_ADMIN"
                      title="Private Conversation: You ↔ Lead Architect (Admin)"
                      currentUserEmail={currentUser?.email}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
