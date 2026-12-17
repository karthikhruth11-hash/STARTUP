import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import {
  X,
  Sparkles,
  Send,
  CheckCircle2,
  ShieldCheck,
  MessageCircle,
  Copy,
  Check,
  Smartphone,
  Lock
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { apiRequest } from '../utils/apiClient';
import { readFilesForUpload } from './lifecycle/attachmentHelpers';

export default function StartProjectModal() {
  const {
    isStartProjectModalOpen,
    closeStartProjectModal,
    createEnquiry,
    pricingPlans,
    currentUser,
    navigateTo,
    startProjectInitialData
  } = useApp();

  const activePlans = (pricingPlans || []).filter(p => p.enabled !== false);
  const [selectedPlanId, setSelectedPlanId] = useState('');

  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [company, setCompany] = useState('');
  const [projectTypes, setProjectTypes] = useState(['Website Creation (Business, Store, Portfolio, Landing Page)']);
  const [budget, setBudget] = useState('');
  const [timeline, setTimeline] = useState('Within 1 Month');
  const [description, setDescription] = useState('');
  const [referenceLinks, setReferenceLinks] = useState('');
  const [consent, setConsent] = useState(true);

  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedLead, setSubmittedLead] = useState(null);

  // Module 1 Entry Payment State (₹1 Standard Project Chat OR separate ₹100 Advanced Consultancy)
  const [entryOption, setEntryOption] = useState('STANDARD_CHAT');
  const [entryConfig, setEntryConfig] = useState({ standardChatFeeInr: 1, advancedConsultancyFeeInr: 100 });
  const [bookingOrder, setBookingOrder] = useState(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [utrNumber, setUtrNumber] = useState('');
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [isSubmittingDeposit, setIsSubmittingDeposit] = useState(false);
  const [depositSuccess, setDepositSuccess] = useState(false);
  const [depositError, setDepositError] = useState('');

  React.useEffect(() => {
    if (!isStartProjectModalOpen) return;
    setIsSubmitted(false);
    setBookingOrder(null);
    setDepositSuccess(false);
    setDepositError('');
    setErrorMsg('');
    setEvidenceFile(null);
    setUtrNumber('');
    apiRequest('/api/lifecycle/entry-options')
      .then((res) => {
        if (res?.config) setEntryConfig(res.config);
      })
      .catch(() => {});
    if (currentUser) {
      setName(prev => prev || currentUser.name || '');
      setEmail(prev => prev || currentUser.email || '');
      setPhone(prev => prev || currentUser.phone || '');
    }
    if (startProjectInitialData?.projectType) {
      setProjectTypes([startProjectInitialData.projectType]);
    }
    if (startProjectInitialData?.packageId) {
      setSelectedPlanId(startProjectInitialData.packageId);
    } else if (activePlans[0] && !selectedPlanId) {
      setSelectedPlanId(activePlans[0].id);
    }
    if (startProjectInitialData?.budget) {
      setBudget(startProjectInitialData.budget);
    }
    if (startProjectInitialData?.templateName) {
      setDescription(`I want to hire Karthik to build a bespoke website/application modeled after: "${startProjectInitialData.templateName}" (${startProjectInitialData.subcategory || ''}).\nReference URL: ${startProjectInitialData.externalUrl || ''}\nKey Requirements: ${startProjectInitialData.features || ''}`);
    }
    if (startProjectInitialData?.externalUrl) {
      setReferenceLinks(startProjectInitialData.externalUrl);
    }
  }, [isStartProjectModalOpen, startProjectInitialData, currentUser]);

  if (!isStartProjectModalOpen) return null;

  const availableProjectTypes = [
    'Website Creation (Business, Store, Portfolio, Landing Page)',
    'Web Application (React Frontend & Python/Node Backend)',
    'Mobile Application (Android APK/AAB & iOS Flutter)',
    'App & Website Modifications (Feature Upgrades & Bug Fixes)',
    'Security Audit & Web Application Firewall (WAF)',
    'AI Solutions & Intelligent Cognitive Systems'
  ];

  const toggleType = (t) => {
    setProjectTypes(prev =>
      prev.includes(t) ? prev.filter(item => item !== t) : [...prev, t]
    );
  };

  const matchedPlan = activePlans.find(p => p.id === selectedPlanId) || activePlans[0];

  const getBudgetFigures = () => {
    if (matchedPlan) {
      const totalInr = Number(matchedPlan.effectivePriceInr ?? matchedPlan.priceInr);
      const totalUsd = Number(matchedPlan.price || matchedPlan.priceUsd);
      return { totalInr, totalUsd };
    }
    return { totalInr: 4999, totalUsd: 59 };
  };

  const activeFeeInr =
    entryOption === 'ADVANCED_CONSULTANCY'
      ? Number(entryConfig.advancedConsultancyFeeInr || 100)
      : Number(entryConfig.standardChatFeeInr || 1);

  const handleCreateEntryBooking = async () => {
    if (!currentUser) {
      closeStartProjectModal();
      navigateTo('login');
      return;
    }
    setDepositError('');
    setIsSubmittingDeposit(true);
    try {
      const res = await apiRequest('/api/consultancy/book', {
        method: 'POST',
        body: JSON.stringify({ optionType: entryOption, gateway: 'upi_qr' })
      });
      if (res?.success && res.booking) {
        setBookingOrder(res.booking);
      }
    } catch (err) {
      setDepositError(err.message || 'Unable to initiate entry booking.');
    } finally {
      setIsSubmittingDeposit(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !description.trim()) {
      setErrorMsg('Please complete all required fields (Name, Email, and Project Description).');
      return;
    }
    setErrorMsg('');
    setIsSubmitting(true);

    const leadData = {
      name,
      email,
      phone,
      company,
      preferredContact: 'WhatsApp',
      projectTypes,
      budget,
      timeline,
      description,
      referenceLinks
    };

    setTimeout(() => {
      const created = createEnquiry(leadData);
      setSubmittedLead(created);
      setIsSubmitting(false);
      setIsSubmitted(true);
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#ffffff', '#a1a1aa', '#71717a']
        });
      } catch {
        // Confetti fallback
      }
    }, 300);
  };

  const copyUpiId = () => {
    navigator.clipboard.writeText(BUSINESS_CONFIG.upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2200);
  };

  const handleConfirmDeposit = async (e) => {
    e.preventDefault();
    if (!bookingOrder) {
      setDepositError('Click "Generate ₹' + activeFeeInr + ' Entry Order" first.');
      return;
    }
    if (!utrNumber.trim() || utrNumber.trim().length < 6) {
      setDepositError('Please enter a valid UTR / transaction reference (min 6 characters).');
      return;
    }
    setDepositError('');
    setIsSubmittingDeposit(true);

    try {
      const res = await apiRequest(`/api/payment-security/${encodeURIComponent(bookingOrder.id)}/evidence`, {
        method: 'POST',
        body: JSON.stringify({
          utrNumber: utrNumber.trim(),
          payerName: name,
          screenshot: evidenceFile
        })
      });
      if (res?.verificationLevel === 'REJECTED') {
        setDepositError(res.reason || 'Payment evidence rejected. Please check transaction details.');
      } else {
        setDepositSuccess(true);
      }
    } catch (err) {
      setDepositError(err.message || 'Unable to log payment reference.');
    } finally {
      setIsSubmittingDeposit(false);
    }
  };

  const getWhatsAppLeadUrl = () => {
    const text = `Hello Karthik,\n\nI have submitted a project enquiry on KAVRON:\n\n*Name:* ${name}\n*Email:* ${email}\n*Phone:* ${phone || 'Not provided'}\n*Company:* ${company || 'Individual'}\n*Type:* ${projectTypes.join(', ')}\n*Budget:* ${budget}\n*Timeline:* ${timeline}\n*Entry Option:* ${entryOption === 'STANDARD_CHAT' ? `₹${activeFeeInr} Project Chat` : `₹${activeFeeInr} Advanced Consultancy`}\n*UTR Reference:* ${utrNumber || 'Pending Transfer'}\n\n*Brief:*\n${description}`;
    return `${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 10000,
      backgroundColor: 'rgba(0, 0, 0, 0.85)',
      backdropFilter: 'blur(16px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '780px',
        maxHeight: '94vh',
        backgroundColor: '#09090b',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: 'var(--radius-xl)',
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.95)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#121214'
        }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={16} color="#ffffff" /> Start a Project with {BUSINESS_CONFIG.companyName}
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Direct technical intake reviewed personally by Karthik C. Response within 12 hours.
            </p>
          </div>

          <button
            onClick={closeStartProjectModal}
            style={{
              padding: '0.45rem',
              color: 'var(--text-muted)',
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-subtle)',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.75rem' }}>
          {isSubmitted ? (
            <div style={{ padding: '0.5rem 0' }}>
              {/* Submission Acknowledgment */}
              <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
                <div style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.25rem auto',
                  color: '#ffffff'
                }}>
                  <CheckCircle2 size={32} />
                </div>

                <h3 style={{ fontSize: '1.6rem', color: '#ffffff', marginBottom: '0.4rem', fontWeight: 800 }}>
                  Project Scope Received
                </h3>
                <p style={{ color: 'var(--text-muted)', maxWidth: '520px', margin: '0 auto', fontSize: '0.9rem', lineHeight: 1.55 }}>
                  Thank you, <strong style={{ color: '#ffffff' }}>{name}</strong>! Your requirements have been logged into Karthik's queue. An email notification has been recorded for <strong style={{ color: '#ffffff' }}>{email}</strong>.
                </p>
              </div>

              {/* MODULE 1: Pay ₹1 to Continue Process (or separate ₹100 Advanced Consultancy) — NO mandatory 10% advance */}
              <div style={{
                backgroundColor: '#121214',
                border: '1px solid rgba(34, 211, 238, 0.28)',
                borderRadius: 'var(--radius-xl)',
                padding: '1.5rem',
                marginBottom: '1.5rem',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.6)'
              }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', paddingBottom: '0.85rem', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span className="badge badge-primary">
                        <Sparkles size={11} /> No Mandatory 10% Advance
                      </span>
                      <span className="badge badge-primary">
                        <ShieldCheck size={11} /> Gateway / Server Verified
                      </span>
                    </div>
                    <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff', margin: 0 }}>
                      Pay ₹{activeFeeInr} to Continue Your Project Process
                    </h4>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
                      {entryOption === 'STANDARD_CHAT'
                        ? `Pay just ₹${entryConfig.standardChatFeeInr ?? 1} to unlock your private Admin consultation chat. Full quotation & configurable milestones come later.`
                        : `Book ₹${entryConfig.advancedConsultancyFeeInr ?? 100} Advanced Consultancy to unlock full enterprise/AI architecture intake.`}
                    </p>
                  </div>

                  {/* Separate Entry Option Pills (Never charged together) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => { setEntryOption('STANDARD_CHAT'); setBookingOrder(null); }}
                      style={{
                        padding: '0.35rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor: entryOption === 'STANDARD_CHAT' ? '#22D3EE' : 'rgba(255, 255, 255, 0.05)',
                        color: entryOption === 'STANDARD_CHAT' ? '#0B1220' : 'var(--text-muted)',
                        border: entryOption === 'STANDARD_CHAT' ? '1px solid #22D3EE' : '1px solid rgba(255, 255, 255, 0.12)',
                        cursor: 'pointer'
                      }}
                    >
                      Pay ₹{entryConfig.standardChatFeeInr ?? 1} (Project Chat)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEntryOption('ADVANCED_CONSULTANCY'); setBookingOrder(null); }}
                      style={{
                        padding: '0.35rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor: entryOption === 'ADVANCED_CONSULTANCY' ? '#2563EB' : 'rgba(255, 255, 255, 0.05)',
                        color: entryOption === 'ADVANCED_CONSULTANCY' ? '#ffffff' : 'var(--text-muted)',
                        border: entryOption === 'ADVANCED_CONSULTANCY' ? '1px solid #2563EB' : '1px solid rgba(255, 255, 255, 0.12)',
                        cursor: 'pointer'
                      }}
                    >
                      Pay ₹{entryConfig.advancedConsultancyFeeInr ?? 100} (Advanced Consultancy)
                    </button>
                  </div>
                </div>

                {/* Amount Highlight Row */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '1rem 1.25rem',
                  marginBottom: '1.25rem'
                }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#22D3EE', fontWeight: 700, textTransform: 'uppercase' }}>
                      Payable Now to Continue ({entryOption === 'STANDARD_CHAT' ? 'Standard Project Chat' : 'Advanced Consultancy'}):
                    </span>
                    <div style={{ fontSize: '1.9rem', fontWeight: 900, color: '#ffffff', marginTop: '0.15rem' }}>
                      ₹{activeFeeInr}
                    </div>
                  </div>
                  {!bookingOrder && (
                    <button
                      type="button"
                      disabled={isSubmittingDeposit}
                      onClick={handleCreateEntryBooking}
                      className="btn btn-primary btn-sm"
                    >
                      <Lock size={14} /> {currentUser ? `Create ₹${activeFeeInr} Continuation Order` : `Sign In to Pay ₹${activeFeeInr} & Continue`}
                    </button>
                  )}
                </div>

                {/* UPI QR & Payment Details Box */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                  gap: '1.25rem',
                  alignItems: 'center',
                  marginBottom: '1.25rem',
                  padding: '1rem',
                  backgroundColor: 'rgba(0, 0, 0, 0.4)',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid rgba(255, 255, 255, 0.06)'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ width: '150px', margin: '0 auto', padding: '0.5rem', backgroundColor: '#ffffff', borderRadius: '12px' }}>
                      <img src={BUSINESS_CONFIG.upiQrImage} alt="UPI QR Code" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '6px' }} />
                    </div>
                    <div style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: '#a1a1aa' }}>
                      Payee: <strong style={{ color: '#ffffff' }}>{BUSINESS_CONFIG.upiPayeeName}</strong>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff', marginBottom: '0.35rem' }}>
                      Scan with Google Pay, PhonePe, Paytm, or BHIM
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45, marginBottom: '0.75rem' }}>
                      Pay exact <strong style={{ color: '#22D3EE' }}>₹{activeFeeInr}</strong> continuation fee via UPI ID below{bookingOrder ? ` (Order: ${bookingOrder.id})` : ''}.
                    </p>

                    <div style={{
                      backgroundColor: 'rgba(18, 18, 20, 0.9)',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      borderRadius: '8px',
                      padding: '0.5rem 0.75rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.75rem'
                    }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: '#ffffff', wordBreak: 'break-all' }}>
                        {BUSINESS_CONFIG.upiId}
                      </span>
                      <button type="button" onClick={copyUpiId} className="btn btn-secondary btn-sm">
                        {copiedUpi ? <Check size={12} /> : <Copy size={12} />} {copiedUpi ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <a
                      href={`upi://pay?pa=${BUSINESS_CONFIG.upiId}&pn=${encodeURIComponent(BUSINESS_CONFIG.upiPayeeName)}&am=${activeFeeInr}&cu=INR&tn=KAVRON%20Entry%20Fee`}
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 700, padding: '0.55rem' }}
                    >
                      <Smartphone size={14} /> Pay ₹{activeFeeInr} via UPI App
                    </a>
                  </div>
                </div>

                {/* UTR Reference & Supplementary Evidence Submission */}
                {depositSuccess ? (
                  <div style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '1.25rem',
                    textAlign: 'center'
                  }}>
                    <h5 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fde68a', marginBottom: '0.25rem' }}>
                      Manual Verification Required — Reference Submitted
                    </h5>
                    <p style={{ fontSize: '0.82rem', color: '#e4e4e7', margin: 0 }}>
                      UTR: <strong style={{ fontFamily: 'var(--font-mono)' }}>{utrNumber}</strong> • Booking: <strong>{bookingOrder?.id}</strong>
                    </p>
                    <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.4rem' }}>
                      Your ₹{activeFeeInr} consultation access unlocks as soon as the server/administrator reconciles your transaction. Check status in your Client Dashboard.
                    </p>
                    <button type="button" onClick={() => { closeStartProjectModal(); navigateTo('dashboard'); }} className="btn btn-primary btn-sm" style={{ marginTop: '0.65rem' }}>
                      Open My Client Dashboard
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmDeposit} style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 'var(--radius-lg)', padding: '1rem' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff', marginBottom: '0.35rem' }}>
                      Enter Your UTR / Transaction ID (+ Optional Receipt Screenshot)
                    </div>
                    {depositError && (
                      <div style={{ padding: '0.5rem 0.75rem', backgroundColor: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.45)', borderRadius: '6px', color: '#fca5a5', fontSize: '0.78rem', marginBottom: '0.75rem' }}>
                        {depositError}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value)}
                        placeholder="Enter UPI UTR / Ref after paying ₹1"
                        className="form-control"
                        style={{ flex: 1, minWidth: '200px', fontSize: '0.85rem', padding: '0.55rem 0.85rem' }}
                      />
                      <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                        {evidenceFile ? evidenceFile.name : 'Receipt Image'}
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,.pdf"
                          style={{ display: 'none' }}
                          onChange={async (e) => {
                            const { files } = await readFilesForUpload(e.target.files, 1);
                            if (files[0]) setEvidenceFile(files[0]);
                          }}
                        />
                      </label>
                      <button type="submit" disabled={isSubmittingDeposit} className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem', fontWeight: 800 }}>
                        {isSubmittingDeposit ? 'Submitting...' : `Submit ₹${activeFeeInr} Reference`}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Instant WhatsApp forward button */}
              <div style={{
                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: 'var(--radius-xl)',
                padding: '1.25rem 1.5rem',
                maxWidth: '620px',
                margin: '0 auto 1.5rem auto',
                textAlign: 'center'
              }}>
                <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ffffff', marginBottom: '0.35rem' }}>
                  Forward Scope Directly to Karthik on WhatsApp
                </h4>
                <p style={{ fontSize: '0.82rem', color: '#a1a1aa', marginBottom: '1rem' }}>
                  For fastest response, tap below to chat with Karthik directly with your project details and payment reference prefilled.
                </p>

                <a
                  href={getWhatsAppLeadUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{
                    padding: '0.75rem 1.6rem',
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    textDecoration: 'none'
                  }}
                >
                  <MessageCircle size={18} /> Send Project Details on WhatsApp
                </a>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
                <button
                  onClick={closeStartProjectModal}
                  className="btn btn-secondary"
                  style={{ padding: '0.65rem 2rem' }}
                >
                  Close & Return
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {errorMsg && (
                <div style={{
                  padding: '0.75rem 1rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  borderRadius: 'var(--radius-md)',
                  color: '#ffffff',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem'
                }}>
                  {errorMsg}
                </div>
              )}

              {/* Personal Info */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. John Doe"
                    className="form-control"
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Business / Work Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="john@company.com"
                    className="form-control"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">WhatsApp / Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9177164536"
                    className="form-control"
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Company / Brand Name</label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company or Individual"
                    className="form-control"
                  />
                </div>
              </div>

              {/* Project Types Checklist */}
              <div style={{ marginBottom: '1.25rem' }}>
                <label className="form-label">What Services Do You Need?</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.4rem' }}>
                  {availableProjectTypes.map(t => {
                    const isChecked = projectTypes.includes(t);
                    return (
                      <div
                        key={t}
                        onClick={() => toggleType(t)}
                        style={{
                          padding: '0.45rem 0.65rem',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: isChecked ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.02)',
                          border: isChecked ? '1px solid #ffffff' : '1px solid var(--border-subtle)',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          color: isChecked ? '#ffffff' : 'var(--text-muted)'
                        }}
                      >
                        <span style={{ color: isChecked ? '#ffffff' : 'transparent', fontWeight: 800 }}>✓</span>
                        {t}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Budget & Timeline */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Select Package (Live Published Rates)</label>
                  <select
                    value={matchedPlan?.id || ''}
                    onChange={(e) => {
                      const chosen = activePlans.find(p => p.id === e.target.value);
                      setSelectedPlanId(e.target.value);
                      if (chosen) {
                        setBudget(`₹${Number(chosen.effectivePriceInr ?? chosen.priceInr).toLocaleString('en-IN')} / $${chosen.price}`);
                      }
                    }}
                    className="form-control"
                  >
                    {activePlans.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} — ₹{Number(p.effectivePriceInr ?? p.priceInr).toLocaleString('en-IN')} (${p.price})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Desired Timeline</label>
                  <select
                    value={timeline}
                    onChange={(e) => setTimeline(e.target.value)}
                    className="form-control"
                  >
                    <option>Urgent (&lt; 2 weeks)</option>
                    <option>Within 1 Month</option>
                    <option>1 - 3 Months</option>
                    <option>Flexible / Exploratory</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div className="form-group">
                <label className="form-label">Short Project Description *</label>
                <textarea
                  required
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what you want to build, key goals, target audience, and must-have functionality..."
                  className="form-control"
                />
              </div>

              {/* Reference Links */}
              <div className="form-group">
                <label className="form-label">Reference Websites or Design Inspirations</label>
                <input
                  type="text"
                  value={referenceLinks}
                  onChange={(e) => setReferenceLinks(e.target.value)}
                  placeholder="https://example.com, Figma link, etc."
                  className="form-control"
                />
              </div>

              {/* Consent */}
              <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                <input
                  type="checkbox"
                  id="consent"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  style={{ marginTop: '0.25rem', cursor: 'pointer' }}
                />
                <label htmlFor="consent" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', cursor: 'pointer', lineHeight: 1.4 }}>
                  I consent to receiving a technical proposal and follow-up from Karthik C. (KAVRON).
                </label>
              </div>

              {/* Submit Button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={closeStartProjectModal}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                  style={{ padding: '0.75rem 1.75rem' }}
                >
                  <Send size={15} /> {isSubmitting ? 'Submitting Scope...' : 'Send Project Enquiry'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
