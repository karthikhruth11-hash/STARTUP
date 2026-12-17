import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  LifeBuoy,
  Lock,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  UploadCloud
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { BUSINESS_CONFIG } from '../../config/businessConfig';
import ProjectPrivateChat from './ProjectPrivateChat';
import { readFilesForUpload } from './attachmentHelpers';

export default function ClientConsultancyHub({ currentUser, projects = [], onCreatedEnquiry = null }) {
  const [config, setConfig] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [utrInputs, setUtrInputs] = useState({});

  // Consultancy Intake Form State (Unlocked after ₹100 payment verification)
  const [activeBookingId, setActiveBookingId] = useState('');
  const [reqForm, setReqForm] = useState({
    projectTitle: '',
    category: 'Enterprise Web Application',
    requirements: '',
    budget: '',
    deadline: '',
    features: '',
    technicalPreferences: ''
  });

  // Support Ticket Form
  const [supForm, setSupForm] = useState({
    projectId: '',
    category: 'General Support',
    subject: '',
    description: '',
    priority: 'Standard'
  });
  const [supFiles, setSupFiles] = useState([]);
  const [supportAiInput, setSupportAiInput] = useState('');
  const [supportAiLoading, setSupportAiLoading] = useState(false);
  const [supportAiMessages, setSupportAiMessages] = useState([
    {
      role: 'assistant',
      text: `Hi ${currentUser?.name || 'there'}! I am KARVAN's AI Customer Support Engineer assisting Sole Founder Karthik C. Tell me about any payment, project stage, staging link, or account question and I will help right away.`
    }
  ]);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [cfgRes, bookRes, supRes] = await Promise.all([
        apiRequest('/api/lifecycle/entry-options'),
        apiRequest('/api/consultancy/bookings'),
        apiRequest('/api/support/tickets')
      ]);
      if (cfgRes?.config) setConfig(cfgRes.config);
      const bList = bookRes?.bookings || [];
      setBookings(bList);
      setTickets(supRes?.tickets || []);
      if (bList.length > 0 && !activeBookingId) {
        const unlocked = bList.find((b) => b.chatUnlocked || b.workflowUnlocked) || bList[0];
        setActiveBookingId(unlocked.id);
      }
    } catch (err) {
      setError(err.message || 'Could not load consultation and support data.');
    } finally {
      setLoading(false);
    }
  }, [activeBookingId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleBookOption = async (optionType) => {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/consultancy/book', {
        method: 'POST',
        body: JSON.stringify({ optionType, gateway: 'upi_qr' })
      });
      if (res?.success && res.booking) {
        setActiveBookingId(res.booking.id);
        setNotice(
          `Order ${res.booking.id} created for ₹${res.booking.feeInr} (${optionType === 'STANDARD_CHAT' ? 'Standard Project Chat' : 'Advanced Consultancy'}). Pay via UPI ID ${BUSINESS_CONFIG.upiId} and submit your UTR below for server verification.`
        );
        await loadAll();
      }
    } catch (err) {
      setError(err.message || 'Unable to initiate entry booking.');
    }
  };

  const handleSubmitUtr = async (bookingId) => {
    const utr = String(utrInputs[bookingId] || '').trim();
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/consultancy/verify-payment', {
        method: 'POST',
        body: JSON.stringify({ bookingId, utrNumber: utr })
      });
      if (res?.success) {
        setNotice('UTR submitted! Chat / Consultancy workflow will unlock immediately upon Administrator server verification.');
        await loadAll();
      }
    } catch (err) {
      setError(err.message || 'Could not submit UTR.');
    }
  };

  const handleSubmitRequirements = async (e, bookingId) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/consultancy/${encodeURIComponent(bookingId)}/requirements`, {
        method: 'POST',
        body: JSON.stringify(reqForm)
      });
      if (res?.success) {
        setNotice(`Advanced Consultancy brief submitted cleanly! Linked Enquiry ID: ${res.enquiryId}. Administrator will prepare your quotation.`);
        setReqForm({ projectTitle: '', category: 'Enterprise Web Application', requirements: '', budget: '', deadline: '', features: '', technicalPreferences: '' });
        await loadAll();
        if (onCreatedEnquiry) onCreatedEnquiry(res.enquiryId);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit consultancy requirements.');
    }
  };

  const handleAskSupportAi = async (messageOverride = null) => {
    const query = String(messageOverride ?? supportAiInput).trim();
    if (!query || supportAiLoading) return;
    if (!messageOverride) setSupportAiInput('');
    setSupportAiMessages((prev) => [...prev, { role: 'user', text: query }]);
    setSupportAiLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const history = supportAiMessages.slice(-6).map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.text
      }));
      const res = await apiRequest('/api/public/ai-concierge', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          message: query,
          history,
          channel: 'customer_support',
          threadId: `support_${currentUser?.id || currentUser?.email || 'client'}`,
          customerName: currentUser?.name || 'Client',
          customerEmail: currentUser?.email || ''
        })
      });
      if (res?.responded && res?.reply) {
        setSupportAiMessages((prev) => [
          ...prev,
          { role: 'assistant', text: res.reply, steps: res.steps || [], engine: res.llmEngine?.provider || 'ai' }
        ]);
        return;
      }
      setSupportAiMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `I have logged your query "${query}". For immediate help with billing, UPI UTR verification, or staging links, share your Order/Ticket ID here or message Sole Founder Karthik C. on WhatsApp (+${BUSINESS_CONFIG.whatsappNumber}).` }
      ]);
    } catch {
      setSupportAiMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Your request is noted — if our live AI queue is busy right now, open a Support Ticket on the left with your UTR/Order ID or message Sole Founder Karthik C. directly on WhatsApp (+${BUSINESS_CONFIG.whatsappNumber}).` }
      ]);
    } finally {
      clearTimeout(timer);
      setSupportAiLoading(false);
    }
  };

  const handleCreateSupportTicket = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const submittedSubject = supForm.subject;
      const submittedDesc = supForm.description;
      const res = await apiRequest('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ ...supForm, attachments: supFiles })
      });
      if (res?.success) {
        setNotice(`Support Ticket ${res.ticket.id} opened cleanly.`);
        setSupForm({ projectId: '', category: 'General Support', subject: '', description: '', priority: 'Standard' });
        setSupFiles([]);
        await loadAll();
        handleAskSupportAi(`Support ticket ${res.ticket.id} opened (${submittedSubject}): ${submittedDesc}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to create support ticket.');
    }
  };

  const activeBooking = bookings.find((b) => b.id === activeBookingId) || bookings[0] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: '1.4rem', margin: 0 }}>Project Consultation Access & Support</h2>
          <p style={{ color: '#94a3b8', fontSize: '0.84rem', margin: '0.25rem 0 0' }}>
            Choose a single entry option tailored to your scope—no automatic 10% advance required before quotation approval.
          </p>
        </div>
        <button type="button" onClick={loadAll} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
          <RefreshCw size={13} /> Sync Status
        </button>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem', display: 'flex', gap: '0.45rem' }}>
          <AlertCircle size={15} /> {error}
        </div>
      )}
      {notice && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: '10px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem', display: 'flex', gap: '0.45rem' }}>
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}

      {/* Module 1: Configurable Entry Options (₹1 Chat vs ₹100 Consultancy) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.25rem' }}>
        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(34,211,238,0.25)', borderRadius: '16px', padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span className="badge badge-primary" style={{ fontSize: '0.72rem' }}>OPTION A • STANDARD CHAT</span>
              <strong style={{ color: '#22D3EE', fontSize: '1.35rem' }}>₹{config?.standardChatFeeInr ?? 1}</strong>
            </div>
            <h3 style={{ color: '#fff', fontSize: '1.12rem', margin: '0.25rem 0 0.5rem' }}>Direct Initial Project Consultation Chat</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.82rem', lineHeight: 1.55, margin: 0 }}>
              {config?.standardChatEligibility || 'Ideal for standard websites, portfolio sites, or quick scope discussion directly with the Admin.'}
            </p>
          </div>
          <button
            type="button"
            disabled={config && !config.standardChatEnabled}
            onClick={() => handleBookOption('STANDARD_CHAT')}
            className="btn btn-primary btn-sm"
            style={{ width: '100%', gap: '0.4rem' }}
          >
            <MessageCircle size={14} /> Unlock Standard Project Chat (₹{config?.standardChatFeeInr ?? 1})
          </button>
        </div>

        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(37,99,235,0.4)', borderRadius: '16px', padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span className="badge badge-primary" style={{ fontSize: '0.72rem', backgroundColor: 'rgba(139,92,246,0.2)', color: '#c4b5fd' }}>OPTION B • ENTERPRISE & AI</span>
              <strong style={{ color: '#818cf8', fontSize: '1.35rem' }}>₹{config?.advancedConsultancyFeeInr ?? 100}</strong>
            </div>
            <h3 style={{ color: '#fff', fontSize: '1.12rem', margin: '0.25rem 0 0.5rem' }}>Advanced Architecture Consultancy</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.82rem', lineHeight: 1.55, margin: 0 }}>
              {config?.advancedConsultancyEligibility || 'For SaaS platforms, AI products, multi-role systems & custom engineering briefs reviewed directly for quotation.'}
            </p>
          </div>
          <button
            type="button"
            disabled={config && !config.advancedConsultancyEnabled}
            onClick={() => handleBookOption('ADVANCED_CONSULTANCY')}
            className="btn btn-secondary btn-sm"
            style={{ width: '100%', gap: '0.4rem', borderColor: '#6366f1' }}
          >
            <Sparkles size={14} /> Book Advanced Consultancy (₹{config?.advancedConsultancyFeeInr ?? 100})
          </button>
        </div>
      </div>

      {/* Active Bookings List + Verification / Unlocked Workflows */}
      {!loading && bookings.length > 0 && (
        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.5rem' }}>
          <h4 style={{ color: '#fff', margin: '0 0 0.85rem' }}>Your Entry Bookings & Consultation Sessions</h4>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            {bookings.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBookingId(b.id)}
                className={b.id === activeBooking?.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              >
                {b.id} • ₹{b.feeInr} ({b.paymentStatus})
              </button>
            ))}
          </div>

          {activeBooking && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ padding: '0.95rem', borderRadius: '12px', backgroundColor: '#070b14', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.82rem', color: '#cbd5e1' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span><strong>Booking:</strong> {activeBooking.id} ({activeBooking.optionType}) • ₹{activeBooking.feeInr}</span>
                  <span className="badge badge-primary">{activeBooking.paymentStatus} {activeBooking.receiptNumber ? `(${activeBooking.receiptNumber})` : ''}</span>
                </div>
                {activeBooking.paymentStatus !== 'VERIFIED' && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <div style={{ color: '#94a3b8', marginBottom: '0.45rem' }}>
                      <CreditCard size={13} style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
                      Pay ₹{activeBooking.feeInr} via UPI ID <strong style={{ color: '#22D3EE' }}>{BUSINESS_CONFIG.upiId}</strong> and submit your UTR Ref:
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Enter 12-digit UPI UTR / Transaction ID"
                        value={utrInputs[activeBooking.id] ?? activeBooking.utrNumber ?? ''}
                        onChange={(e) => setUtrInputs((prev) => ({ ...prev, [activeBooking.id]: e.target.value }))}
                        style={{ flex: 1, minWidth: '220px', backgroundColor: '#0c111e', color: '#fff' }}
                      />
                      <button type="button" onClick={() => handleSubmitUtr(activeBooking.id)} className="btn btn-primary btn-sm">
                        Submit Payment Reference
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {!activeBooking.chatUnlocked ? (
                <div style={{ padding: '1rem', borderRadius: '10px', border: '1px dashed rgba(245,158,11,0.4)', color: '#fbbf24', fontSize: '0.83rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Lock size={16} /> Consultation chat & intake workflow remain locked until payment is verified on the server.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1.25rem' }}>
                  <ProjectPrivateChat
                    projectId={activeBooking.id}
                    channelType="CLIENT_ADMIN"
                    title={`Paid Consultation Chat (${activeBooking.id})`}
                    currentUserEmail={currentUser?.email}
                  />

                  {activeBooking.workflowUnlocked && (
                    <form onSubmit={(e) => handleSubmitRequirements(e, activeBooking.id)} style={{ backgroundColor: '#070b14', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      <h4 style={{ color: '#fff', margin: 0, fontSize: '1rem' }}>
                        Advanced Consultancy Brief {activeBooking.linkedEnquiryId ? `(Submitted: ${activeBooking.linkedEnquiryId})` : ''}
                      </h4>
                      <input required className="form-control" placeholder="Project Title *" value={reqForm.projectTitle} onChange={(e) => setReqForm((p) => ({ ...p, projectTitle: e.target.value }))} />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                        <input className="form-control" placeholder="Category (AI/SaaS/Web)" value={reqForm.category} onChange={(e) => setReqForm((p) => ({ ...p, category: e.target.value }))} />
                        <input className="form-control" placeholder="Target Budget (INR)" value={reqForm.budget} onChange={(e) => setReqForm((p) => ({ ...p, budget: e.target.value }))} />
                      </div>
                      <input type="date" className="form-control" value={reqForm.deadline} onChange={(e) => setReqForm((p) => ({ ...p, deadline: e.target.value }))} />
                      <textarea rows={3} required className="form-control" placeholder="Core Requirements & Business Goals *" value={reqForm.requirements} onChange={(e) => setReqForm((p) => ({ ...p, requirements: e.target.value }))} />
                      <input className="form-control" placeholder="Key Features & Integrations" value={reqForm.features} onChange={(e) => setReqForm((p) => ({ ...p, features: e.target.value }))} />
                      <input className="form-control" placeholder="Preferred Tech Stack (optional)" value={reqForm.technicalPreferences} onChange={(e) => setReqForm((p) => ({ ...p, technicalPreferences: e.target.value }))} />
                      <button type="submit" className="btn btn-primary btn-sm"><Send size={13} /> Submit Consultancy Requirements</button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Module 2A.15: Client Support & Complaint Management + Live Human AI Support */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1.25rem' }}>
        <form onSubmit={handleCreateSupportTicket} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <h4 style={{ color: '#fff', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <LifeBuoy size={16} color="#22D3EE" /> Support & Complaint Request
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <select className="form-control" style={{ backgroundColor: '#070b14', color: '#fff' }} value={supForm.projectId} onChange={(e) => setSupForm((p) => ({ ...p, projectId: e.target.value }))}>
              <option value="">General Account Support</option>
              {projects.map((prj) => <option key={prj.id} value={prj.id}>{prj.projectName} ({prj.id})</option>)}
            </select>
            <select className="form-control" style={{ backgroundColor: '#070b14', color: '#fff' }} value={supForm.priority} onChange={(e) => setSupForm((p) => ({ ...p, priority: e.target.value }))}>
              <option value="Standard">Standard</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
          <input required className="form-control" placeholder="Subject *" value={supForm.subject} onChange={(e) => setSupForm((p) => ({ ...p, subject: e.target.value }))} />
          <textarea rows={3} required className="form-control" placeholder="Describe issue, payment query, or complaint..." value={supForm.description} onChange={(e) => setSupForm((p) => ({ ...p, description: e.target.value }))} />
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', alignSelf: 'flex-start', gap: '0.35rem' }}>
            <UploadCloud size={13} /> Attach Screenshots ({supFiles.length})
            <input type="file" multiple style={{ display: 'none' }} onChange={async (e) => { const { files } = await readFilesForUpload(e.target.files, 4); setSupFiles(files); }} />
          </label>
          <button type="submit" className="btn btn-primary btn-sm">Open Support Ticket</button>
        </form>

        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <h4 style={{ color: '#fff', margin: '0 0 0.55rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sparkles size={15} color="#EAD18A" /> Live AI Customer Support (Human Mode)
            </h4>
            <div style={{ maxHeight: '190px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.45rem', padding: '0.65rem', borderRadius: '10px', backgroundColor: '#070b14', border: '1px solid rgba(200,162,74,0.28)' }}>
              {supportAiMessages.map((m, idx) => (
                <div key={idx} style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '90%',
                  padding: '0.5rem 0.72rem',
                  borderRadius: '10px',
                  fontSize: '0.78rem',
                  lineHeight: 1.45,
                  backgroundColor: m.role === 'user' ? 'rgba(200,162,74,0.22)' : '#111827',
                  color: '#f8fafc',
                  border: m.role === 'user' ? '1px solid rgba(200,162,74,0.45)' : '1px solid rgba(255,255,255,0.08)'
                }}>
                  <div>{m.text}</div>
                  {Array.isArray(m.steps) && m.steps.length > 0 && (
                    <div style={{ marginTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      {m.steps.map((st, sIdx) => (
                        <div key={sIdx} style={{ fontSize: '0.72rem', color: '#e2e8f0', borderLeft: '2px solid #D4AF37', paddingLeft: '0.45rem' }}>
                          <strong>{st.step}: {st.title}</strong> — {st.summary}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {supportAiLoading && <div style={{ fontSize: '0.74rem', color: '#EAD18A' }}>Support engineer is typing...</div>}
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.55rem' }}>
              <input
                className="form-control"
                style={{ flex: 1, fontSize: '0.8rem' }}
                placeholder="Ask AI Support anything (billing, staging link, changes)..."
                value={supportAiInput}
                onChange={(e) => setSupportAiInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAskSupportAi(); } }}
              />
              <button type="button" disabled={supportAiLoading} onClick={() => handleAskSupportAi()} className="btn btn-primary btn-sm">
                <Send size={13} /> Ask
              </button>
            </div>
          </div>

          <h4 style={{ color: '#fff', margin: '0.25rem 0 0' }}>My Support Tickets ({tickets.length})</h4>
          {tickets.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.84rem' }}>No open support requests.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {tickets.map((t) => (
                <div key={t.id} style={{ padding: '0.85rem', borderRadius: '10px', backgroundColor: '#070b14', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                    <strong style={{ color: '#22D3EE' }}>{t.id} • {t.subject}</strong>
                    <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>{t.status}</span>
                  </div>
                  <div style={{ color: '#cbd5e1' }}>{t.description}</div>
                  {t.adminResponse && (
                    <div style={{ marginTop: '0.4rem', padding: '0.5rem', borderRadius: '6px', backgroundColor: 'rgba(16,185,129,0.1)', color: '#6ee7b7' }}>
                      <strong>Admin Response:</strong> {t.adminResponse}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
