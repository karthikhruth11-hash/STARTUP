import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import {
  X,
  Check,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  QrCode,
  MessageCircle,
  ExternalLink,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock,
  Lock
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ADDONS_DATA, PRICING_PLANS } from '../data/plansData';
import { apiRequest } from '../utils/apiClient';

export default function CustomizationModal() {
  const {
    isCustomizeModalOpen,
    closeCustomizeModal,
    selectedTemplateForCustomize,
    pricingPlans,
    addons,
    fetchServerQuote,
    createServerOrder,
    paymentGateways,
    currentUser,
    navigateTo,
    customizeInitialStep
  } = useApp();

  const availablePlans = (pricingPlans && pricingPlans.length > 0 ? pricingPlans : PRICING_PLANS).filter(p => p.enabled !== false);
  const availableAddons = (addons && addons.length > 0 ? addons : ADDONS_DATA).filter(a => a.enabled !== false);

  const [step, setStep] = useState(customizeInitialStep || 1);
  const [selectedPlanId, setSelectedPlanId] = useState(() => availablePlans[0]?.id || 'plan-starter');
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);

  // Requirements state
  const [customerName, setCustomerName] = useState(currentUser ? currentUser.name : '');
  const [customerEmail, setCustomerEmail] = useState(currentUser ? currentUser.email : '');
  const [customerPhone, setCustomerPhone] = useState(currentUser ? currentUser.phone || '' : '');
  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('');
  const [requiredPages, setRequiredPages] = useState(['Home', 'Services / Catalog', 'About Us', 'Contact']);
  const [notes, setNotes] = useState('');

  // Entry payment mode: 'STANDARD_CHAT' (₹1 continuation) | 'ADVANCED_CONSULTANCY' (₹100) | 'DIRECT_PACKAGE'
  const [entryMode, setEntryMode] = useState('STANDARD_CHAT');
  const [advanceRate, setAdvanceRate] = useState(100); // Used only when explicit DIRECT_PACKAGE selected
  const [paymentMethod, setPaymentMethod] = useState('upi_qr');
  const [utrNumber, setUtrNumber] = useState('');
  const [payerName, setPayerName] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Authoritative server quote state
  const [serverQuote, setServerQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  useEffect(() => {
    if (!isCustomizeModalOpen) return;
    setStep(customizeInitialStep || 1);
    setSubmittedOrder(null);
    setPaymentError('');
    if (selectedTemplateForCustomize?.initialPackageId) {
      setSelectedPlanId(selectedTemplateForCustomize.initialPackageId);
    } else if (!availablePlans.some(p => p.id === selectedPlanId) && availablePlans[0]) {
      setSelectedPlanId(availablePlans[0].id);
    }
    if (selectedTemplateForCustomize?.subcategory) {
      setIndustry(selectedTemplateForCustomize.subcategory);
    }
    if (currentUser) {
      setCustomerName(prev => prev || currentUser.name || '');
      setCustomerEmail(prev => prev || currentUser.email || '');
      setCustomerPhone(prev => prev || currentUser.phone || '');
    }
  }, [isCustomizeModalOpen, customizeInitialStep, selectedTemplateForCustomize, currentUser]);

  // Fetch authoritative server quote whenever plan, add-ons, or advance rate changes
  useEffect(() => {
    if (!isCustomizeModalOpen || !selectedPlanId) return;
    let cancelled = false;
    setQuoteLoading(true);
    fetchServerQuote({
      packageId: selectedPlanId,
      addonIds: selectedAddonIds,
      advanceRate
    })
      .then((res) => {
        if (!cancelled && res?.quote) {
          setServerQuote(res.quote);
        }
      })
      .catch(() => {
        // Fallback preview using authoritative catalog state in memory
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isCustomizeModalOpen, selectedPlanId, selectedAddonIds, advanceRate]);

  if (!isCustomizeModalOpen || !selectedTemplateForCustomize) return null;

  const currentPlan = availablePlans.find(p => p.id === selectedPlanId) || availablePlans[0] || PRICING_PLANS[0];

  const fallbackBaseInr = Number(currentPlan?.priceInr || 4999);
  const fallbackBaseUsd = Number(currentPlan?.price || currentPlan?.priceUsd || 59);
  const fallbackDiscountPct = Number(currentPlan?.discountPercent || 0);
  const fallbackDiscountInr = fallbackDiscountPct > 0 ? Math.round((fallbackBaseInr * fallbackDiscountPct) / 100) : 0;
  const fallbackAddonsInr = selectedAddonIds.reduce((sum, id) => {
    const item = availableAddons.find(a => a.id === id);
    return sum + (item ? Number(item.priceInr) : 0);
  }, 0);
  const fallbackAddonsUsd = selectedAddonIds.reduce((sum, id) => {
    const item = availableAddons.find(a => a.id === id);
    return sum + (item ? Number(item.price || item.priceUsd) : 0);
  }, 0);
  const fallbackTotalInr = Math.max(0, fallbackBaseInr - fallbackDiscountInr + fallbackAddonsInr);
  const fallbackTotalUsd = Math.max(0, fallbackBaseUsd + fallbackAddonsUsd);
  const fallbackAdvInr = advanceRate === 100 ? fallbackTotalInr : Math.round((fallbackTotalInr * advanceRate) / 100);
  const fallbackAdvUsd = advanceRate === 100 ? fallbackTotalUsd : Math.round((fallbackTotalUsd * advanceRate) / 100);

  const q = serverQuote || {
    baseAmountInr: fallbackBaseInr,
    discountPercent: fallbackDiscountPct,
    discountAmountInr: fallbackDiscountInr,
    addonsAmountInr: fallbackAddonsInr,
    totalAmountInr: fallbackTotalInr,
    totalAmountUsd: fallbackTotalUsd,
    advanceRate,
    advanceAmountInr: fallbackAdvInr,
    advanceAmountUsd: fallbackAdvUsd,
    balanceRemainingInr: fallbackTotalInr - fallbackAdvInr,
    balanceRemainingUsd: fallbackTotalUsd - fallbackAdvUsd
  };

  const availablePages = ['Home', 'About Us', 'Services / Catalog', 'Portfolio / Case Studies', 'Contact & Map', 'FAQ', 'Blog & News', 'Customer Portal'];

  const togglePage = (pageName) => {
    setRequiredPages(prev => prev.includes(pageName) ? prev.filter(p => p !== pageName) : [...prev, pageName]);
  };

  const toggleAddon = (addonId) => {
    setSelectedAddonIds(prev => prev.includes(addonId) ? prev.filter(id => id !== addonId) : [...prev, addonId]);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setPaymentError('File size exceeds 5MB limit.');
      return;
    }
    setPaymentError('');
    const reader = new FileReader();
    reader.onloadend = () => setScreenshotPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(BUSINESS_CONFIG.upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleFinalCheckout = async (e) => {
    e.preventDefault();
    setPaymentError('');

    if (!customerName.trim() || !customerEmail.trim() || !customerEmail.includes('@')) {
      setPaymentError('Please enter your full name and a valid email address in Step 3.');
      setStep(3);
      return;
    }

    if (!customerPhone.trim()) {
      setPaymentError('Please enter your WhatsApp / Phone number in Step 3 for milestone updates.');
      setStep(3);
      return;
    }

    if (paymentMethod === 'upi_qr' && (!utrNumber.trim() || utrNumber.trim().length < 6)) {
      setPaymentError('Please enter your valid UPI Reference / UTR number (minimum 6 characters) after paying via QR or UPI App.');
      return;
    }

    if (entryMode === 'STANDARD_CHAT' || entryMode === 'ADVANCED_CONSULTANCY') {
      if (!currentUser) {
        setPaymentError('Please sign in with your email first to pay ₹' + (entryMode === 'STANDARD_CHAT' ? '1' : '100') + ' and unlock your private Client Portal.');
        return;
      }
      setIsSubmitting(true);
      try {
        const bookRes = await apiRequest('/api/consultancy/book', {
          method: 'POST',
          body: JSON.stringify({ optionType: entryMode, gateway: paymentMethod })
        });
        const evdRes = await apiRequest(`/api/payment-security/${encodeURIComponent(bookRes.booking.id)}/evidence`, {
          method: 'POST',
          body: JSON.stringify({
            utrNumber: utrNumber.trim(),
            payerName: payerName.trim() || customerName.trim(),
            screenshot: screenshotPreview ? { name: 'upi_receipt.png', type: 'image/png', dataUrl: screenshotPreview } : null
          })
        });
        if (evdRes?.verificationLevel === 'REJECTED') {
          setPaymentError(evdRes.reason || 'Payment evidence rejected. Please check transaction details.');
          return;
        }
        setSubmittedOrder({
          id: bookRes.booking.id,
          paymentReference: utrNumber.trim(),
          plan: `${currentPlan.name} (${entryMode === 'STANDARD_CHAT' ? '₹1 Continuation Chat' : '₹100 Consultancy'})`,
          totalAmountInr: Number(serverQuote?.totalAmountInr || currentPlan.priceInr || 0),
          advanceAmountInr: bookRes.booking.feeInr,
          paymentStatus: 'pending',
          utrNumber: utrNumber.trim()
        });
        setStep(5);
      } catch (err) {
        setPaymentError(err.message || 'Unable to submit continuation payment.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      // Authoritative backend calculates prices strictly from SQLite DB
      const createdOrder = await createServerOrder({
        packageId: selectedPlanId,
        serviceSlug: selectedTemplateForCustomize?.initialServiceSlug || null,
        templateId: selectedTemplateForCustomize?.id !== 'custom' ? selectedTemplateForCustomize?.id : null,
        addonIds: selectedAddonIds,
        advanceRate,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim().toLowerCase(),
        customerPhone: customerPhone.trim(),
        projectName: businessName ? `${businessName.trim()} — ${currentPlan.name}` : `${selectedTemplateForCustomize.name} (${currentPlan.name})`,
        paymentMethod,
        utrNumber: utrNumber.trim(),
        payerName: payerName.trim() || customerName.trim(),
        paymentProofScreenshot: screenshotPreview,
        requirements: {
          businessName,
          industry,
          requiredPages,
          notes,
          addonsSelected: selectedAddonIds
        }
      });

      setSubmittedOrder(createdOrder);
      setStep(5);
      try {
        confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 }, colors: ['#2563EB', '#22D3EE', '#FFFFFF'] });
      } catch {
        // ignore confetti error
      }
    } catch (err) {
      setPaymentError(err.message || 'Unable to submit order. Please verify your details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getWhatsAppMessageUrl = () => {
    if (!submittedOrder) return BUSINESS_CONFIG.whatsappUrl;
    const msg = `Hello Karthik! I have submitted an order on KAVRON.%0A%0A*Order ID:* ${submittedOrder.id}%0A*Tx Ref:* ${submittedOrder.paymentReference}%0A*Package:* ${submittedOrder.plan}%0A*Total Investment:* ₹${Number(submittedOrder.totalAmountInr).toLocaleString('en-IN')}%0A*Payable (${submittedOrder.advanceRate}%):* ₹${Number(submittedOrder.advanceAmountInr).toLocaleString('en-IN')}%0A*UTR Reference:* ${submittedOrder.utrNumber || 'Pending'}%0A%0APlease verify the transaction so we can kick off the build.`;
    return `${BUSINESS_CONFIG.whatsappUrl}?text=${msg}`;
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 10000,
      backgroundColor: 'rgba(6, 10, 20, 0.88)',
      backdropFilter: 'blur(16px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
      overflowY: 'auto'
    }}>
      <div style={{
        backgroundColor: '#0B1220',
        border: '1px solid rgba(37, 99, 235, 0.35)',
        borderRadius: 'var(--radius-xl)',
        width: '100%',
        maxWidth: '860px',
        maxHeight: '93vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 30px 70px rgba(2, 6, 23, 0.9), 0 0 45px rgba(37, 99, 235, 0.2)',
        overflow: 'hidden'
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#111827'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>
                {step <= 4 ? `Step ${step} of 4` : 'Order Logged'}
              </span>
              <span style={{ fontSize: '0.82rem', color: '#94A3B8' }}>
                {selectedTemplateForCustomize.subcategory || 'Authoritative Server-Verified Checkout'}
              </span>
            </div>
            <h2 style={{ fontSize: '1.25rem', color: '#FFFFFF', fontWeight: 800, marginTop: '0.25rem' }}>
              {selectedTemplateForCustomize.name}
            </h2>
          </div>

          <button
            onClick={closeCustomizeModal}
            aria-label="Close checkout"
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(148, 163, 184, 0.2)',
              color: '#CBD5E1',
              cursor: 'pointer',
              padding: '0.45rem',
              borderRadius: '50%'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Clickable Stepper */}
        {step <= 4 && (
          <div style={{
            display: 'flex',
            backgroundColor: '#0E172A',
            borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
            overflowX: 'auto'
          }}>
            {[
              { num: 1, label: '1. Package' },
              { num: 2, label: '2. Add-ons' },
              { num: 3, label: '3. Client Specs' },
              { num: 4, label: '4. Secure Payment' }
            ].map(s => (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                style={{
                  flex: 1,
                  minWidth: '120px',
                  padding: '0.8rem 0.6rem',
                  textAlign: 'center',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: step === s.num ? '#22D3EE' : (step > s.num ? '#10B981' : '#94A3B8'),
                  borderBottom: step === s.num ? '2px solid #22D3EE' : '2px solid transparent',
                  backgroundColor: step === s.num ? 'rgba(37, 99, 235, 0.14)' : 'transparent',
                  cursor: 'pointer'
                }}
              >
                {step > s.num ? `✓ ${s.label}` : s.label}
              </button>
            ))}
          </div>
        )}

        {/* Scrollable Body */}
        <div style={{ padding: '1.75rem', overflowY: 'auto', flex: 1 }}>
          {/* STEP 1: PACKAGE */}
          {step === 1 && (
            <div>
              <h3 style={{ fontSize: '1.15rem', marginBottom: '0.35rem', color: '#FFFFFF' }}>
                Select Authoritative Development Package
              </h3>
              <p style={{ fontSize: '0.86rem', color: '#94A3B8', marginBottom: '1.25rem' }}>
                Published prices are synced directly from KAVRON's database. Zero hidden charges or recurring lock-ins.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1rem' }}>
                {availablePlans.map(plan => {
                  const isSelected = selectedPlanId === plan.id;
                  const baseInr = Number(plan.priceInr);
                  const effInr = plan.effectivePriceInr !== undefined ? Number(plan.effectivePriceInr) : baseInr;
                  return (
                    <div
                      key={plan.id}
                      onClick={() => setSelectedPlanId(plan.id)}
                      style={{
                        padding: '1.25rem',
                        borderRadius: 'var(--radius-lg)',
                        backgroundColor: isSelected ? 'rgba(37, 99, 235, 0.16)' : '#111827',
                        border: isSelected ? '2px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.16)',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        position: 'relative'
                      }}
                    >
                      {plan.popular && (
                        <span style={{
                          position: 'absolute',
                          top: '-10px',
                          right: '12px',
                          fontSize: '0.68rem',
                          backgroundColor: '#2563EB',
                          color: '#FFFFFF',
                          padding: '0.15rem 0.55rem',
                          borderRadius: '9999px',
                          fontWeight: 700
                        }}>
                          RECOMMENDED
                        </span>
                      )}
                      <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#FFFFFF', marginBottom: '0.25rem' }}>
                        {plan.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', marginBottom: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#22D3EE' }}>
                          ₹{effInr.toLocaleString('en-IN')}
                        </span>
                        {plan.discountPercent > 0 && (
                          <span style={{ fontSize: '0.85rem', color: '#64748B', textDecoration: 'line-through' }}>
                            ₹{baseInr.toLocaleString('en-IN')}
                          </span>
                        )}
                        <span style={{ fontSize: '0.85rem', color: '#94A3B8' }}>
                          (${plan.price})
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginBottom: '0.6rem' }}>
                        Timeline: {plan.timeline}
                      </div>
                      <p style={{ fontSize: '0.8rem', color: '#CBD5E1', lineHeight: 1.45 }}>
                        {plan.tagline}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: ADD-ONS */}
          {step === 2 && (
            <div>
              <h3 style={{ fontSize: '1.15rem', marginBottom: '0.35rem', color: '#FFFFFF' }}>
                Optional Technical Modules
              </h3>
              <p style={{ fontSize: '0.86rem', color: '#94A3B8', marginBottom: '1.25rem' }}>
                Add domain hosting, technical SEO, AI support bots, or maintenance as needed.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
                {availableAddons.map(addon => {
                  const isChecked = selectedAddonIds.includes(addon.id);
                  return (
                    <div
                      key={addon.id}
                      onClick={() => toggleAddon(addon.id)}
                      style={{
                        padding: '1rem',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: isChecked ? 'rgba(37, 99, 235, 0.14)' : '#111827',
                        border: isChecked ? '1px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.15)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '5px',
                        border: isChecked ? '1px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.35)',
                        backgroundColor: isChecked ? '#2563EB' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}>
                        {isChecked && <Check size={13} color="#FFFFFF" />}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#FFFFFF' }}>{addon.name}</span>
                          <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#22D3EE' }}>
                            +₹{Number(addon.priceInr).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '0.25rem', lineHeight: 1.4 }}>
                          {addon.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: CLIENT SPECIFICATIONS */}
          {step === 3 && (
            <div>
              <h3 style={{ fontSize: '1.15rem', marginBottom: '0.35rem', color: '#FFFFFF' }}>
                Project Specifications & Contact Info
              </h3>
              <p style={{ fontSize: '0.86rem', color: '#94A3B8', marginBottom: '1.25rem' }}>
                Provide your details so Karthik C. can prepare your build roadmap and send milestone updates.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="form-control"
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Business Email *</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="e.g. rahul@company.com"
                    className="form-control"
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">WhatsApp / Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98490 12345"
                    className="form-control"
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Company / Brand Name</label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Apex Innovations"
                    className="form-control"
                  />
                </div>
              </div>

              <div style={{ margin: '1.25rem 0' }}>
                <label className="form-label">Required Pages / Modules</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.5rem' }}>
                  {availablePages.map(pageName => {
                    const isChecked = requiredPages.includes(pageName);
                    return (
                      <div
                        key={pageName}
                        onClick={() => togglePage(pageName)}
                        style={{
                          padding: '0.55rem 0.75rem',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: isChecked ? 'rgba(37, 99, 235, 0.18)' : '#111827',
                          border: isChecked ? '1px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.15)',
                          fontSize: '0.82rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Check size={13} color={isChecked ? '#22D3EE' : '#475569'} />
                        <span>{pageName}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Requirements & Reference Links</label>
                <textarea
                  rows="3"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe your goals, reference websites, or launch timeline..."
                  className="form-control"
                />
              </div>
            </div>
          )}

          {/* STEP 4: SERVER-VERIFIED PAYMENT & PRICING BREAKDOWN */}
          {step === 4 && (
            <div>
              {/* Authoritative Breakdown Card */}
              <div style={{
                backgroundColor: '#111827',
                border: '1px solid rgba(37, 99, 235, 0.35)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.35rem',
                marginBottom: '1.5rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: '#FFFFFF' }}>
                    <Lock size={16} color="#22D3EE" />
                    <span>Authoritative Order & Price Breakdown</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: '#22D3EE', fontWeight: 600 }}>
                    {quoteLoading ? 'Calculating on server...' : '✓ Verified from Database'}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.88rem', borderBottom: '1px solid rgba(148, 163, 184, 0.14)', paddingBottom: '0.9rem', marginBottom: '0.9rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94A3B8' }}>Package ({currentPlan.name}):</span>
                    <strong style={{ color: '#FFFFFF' }}>₹{Number(q.baseAmountInr).toLocaleString('en-IN')}</strong>
                  </div>
                  {q.discountAmountInr > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#34D399' }}>Package Discount ({q.discountPercent}%):</span>
                      <strong style={{ color: '#34D399' }}>-₹{Number(q.discountAmountInr).toLocaleString('en-IN')}</strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94A3B8' }}>Selected Add-ons ({selectedAddonIds.length}):</span>
                    <strong style={{ color: '#FFFFFF' }}>+₹{Number(q.addonsAmountInr).toLocaleString('en-IN')}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem', paddingTop: '0.35rem' }}>
                    <span style={{ color: '#FFFFFF', fontWeight: 700 }}>Final Contract Total:</span>
                    <strong style={{ color: '#FFFFFF', fontSize: '1.15rem' }}>
                      ₹{Number(q.totalAmountInr).toLocaleString('en-IN')} <span style={{ color: '#94A3B8', fontSize: '0.85rem' }}>(${q.totalAmountUsd})</span>
                    </strong>
                  </div>
                </div>

                {/* Entry Continuation / Direct Package Selector (No Mandatory 10% Advance) */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginBottom: '0.35rem' }}>Choose Entry Option (No Mandatory 10% Advance):</div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setEntryMode('STANDARD_CHAT')}
                        style={{
                          padding: '0.35rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          backgroundColor: entryMode === 'STANDARD_CHAT' ? '#22D3EE' : 'rgba(255, 255, 255, 0.05)',
                          color: entryMode === 'STANDARD_CHAT' ? '#0B1220' : '#94A3B8',
                          border: entryMode === 'STANDARD_CHAT' ? '1px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.2)',
                          cursor: 'pointer'
                        }}
                      >
                        ₹1 Continuation Chat (Default)
                      </button>
                      <button
                        type="button"
                        onClick={() => setEntryMode('ADVANCED_CONSULTANCY')}
                        style={{
                          padding: '0.35rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          backgroundColor: entryMode === 'ADVANCED_CONSULTANCY' ? '#2563EB' : 'rgba(255, 255, 255, 0.05)',
                          color: entryMode === 'ADVANCED_CONSULTANCY' ? '#FFFFFF' : '#94A3B8',
                          border: entryMode === 'ADVANCED_CONSULTANCY' ? '1px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.2)',
                          cursor: 'pointer'
                        }}
                      >
                        ₹100 Advanced Consultancy
                      </button>
                      {[50, 100].map(pct => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => { setEntryMode('DIRECT_PACKAGE'); setAdvanceRate(pct); }}
                          style={{
                            padding: '0.35rem 0.75rem',
                            borderRadius: '6px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            backgroundColor: entryMode === 'DIRECT_PACKAGE' && advanceRate === pct ? '#2563EB' : 'rgba(255, 255, 255, 0.05)',
                            color: entryMode === 'DIRECT_PACKAGE' && advanceRate === pct ? '#FFFFFF' : '#94A3B8',
                            border: entryMode === 'DIRECT_PACKAGE' && advanceRate === pct ? '1px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.2)',
                            cursor: 'pointer'
                          }}
                        >
                          {pct === 100 ? '100% Full Order' : `${pct}% Milestone Deposit`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.75rem', color: '#22D3EE', fontWeight: 700, textTransform: 'uppercase' }}>
                      {entryMode === 'STANDARD_CHAT' ? 'Continuation Chat Fee' : entryMode === 'ADVANCED_CONSULTANCY' ? 'Consultancy Fee' : `Payable Now (${advanceRate}%)`}
                    </div>
                    <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#10B981', lineHeight: 1.1 }}>
                      ₹{(entryMode === 'STANDARD_CHAT' ? 1 : entryMode === 'ADVANCED_CONSULTANCY' ? 100 : Number(q.advanceAmountInr)).toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                      {entryMode === 'DIRECT_PACKAGE'
                        ? `Balance on delivery: ₹${Number(q.balanceRemainingInr).toLocaleString('en-IN')}`
                        : 'Full quote & milestones agreed after consultation'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Method Tabs */}
              <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi_qr')}
                  style={{
                    flex: 1,
                    minWidth: '180px',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: paymentMethod === 'upi_qr' ? 'rgba(37, 99, 235, 0.18)' : '#111827',
                    border: paymentMethod === 'upi_qr' ? '1.5px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.18)',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <QrCode size={16} color="#22D3EE" /> UPI QR / Direct UPI Transfer
                </button>
                {(paymentGateways?.razorpayConfigured || paymentGateways?.stripeConfigured) && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('gateway')}
                    style={{
                      flex: 1,
                      minWidth: '180px',
                      padding: '0.75rem 1rem',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: paymentMethod === 'gateway' ? 'rgba(37, 99, 235, 0.18)' : '#111827',
                      border: paymentMethod === 'gateway' ? '1.5px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.18)',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <ShieldCheck size={16} color="#10B981" /> Card / Netbanking Gateway
                  </button>
                )}
              </div>

              {/* UPI QR Payment Box */}
              <div style={{
                backgroundColor: '#111827',
                border: '1px solid rgba(148, 163, 184, 0.16)',
                borderRadius: 'var(--radius-xl)',
                padding: '1.5rem',
                marginBottom: '1.5rem',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '1.5rem',
                alignItems: 'center'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    width: '180px',
                    margin: '0 auto',
                    padding: '0.65rem',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '14px'
                  }}>
                    <img
                      src={BUSINESS_CONFIG.upiQrImage}
                      alt="KAVRON Official UPI QR"
                      style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '6px' }}
                    />
                  </div>
                  <div style={{ marginTop: '0.6rem', fontSize: '0.8rem', color: '#94A3B8' }}>
                    Payee: <strong style={{ color: '#FFFFFF' }}>{BUSINESS_CONFIG.upiPayeeName}</strong>
                  </div>
                </div>

                <div>
                  <span className="badge badge-emerald" style={{ marginBottom: '0.5rem' }}>
                    Direct Bank-Verified UPI
                  </span>
                  <h4 style={{ fontSize: '1.12rem', color: '#FFFFFF', marginBottom: '0.45rem' }}>
                    Pay ₹{(entryMode === 'STANDARD_CHAT' ? 1 : entryMode === 'ADVANCED_CONSULTANCY' ? 100 : Number(q.advanceAmountInr)).toLocaleString('en-IN')} via any UPI App
                  </h4>
                  <p style={{ fontSize: '0.82rem', color: '#94A3B8', lineHeight: 1.5, marginBottom: '0.85rem' }}>
                    Scan the QR code with GPay, PhonePe, Paytm, or BHIM, transfer the exact payable amount, and submit your UTR reference below for verification.
                  </p>

                  <div style={{
                    backgroundColor: '#0B1220',
                    border: '1px solid rgba(148, 163, 184, 0.2)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.55rem 0.8rem',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.84rem',
                    color: '#22D3EE',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.75rem'
                  }}>
                    <span>{BUSINESS_CONFIG.upiId}</span>
                    <button type="button" onClick={handleCopyUpi} style={{ color: '#FFFFFF', fontSize: '0.75rem', fontWeight: 600 }}>
                      {copiedUpi ? 'Copied ✓' : 'Copy'}
                    </button>
                  </div>

                  <a
                    href={`upi://pay?pa=${BUSINESS_CONFIG.upiId}&pn=${encodeURIComponent(BUSINESS_CONFIG.upiPayeeName)}&am=${entryMode === 'STANDARD_CHAT' ? 1 : entryMode === 'ADVANCED_CONSULTANCY' ? 100 : q.advanceAmountInr}&cu=INR&tn=KAVRON-Order`}
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    <ExternalLink size={14} /> Open UPI App (₹{(entryMode === 'STANDARD_CHAT' ? 1 : entryMode === 'ADVANCED_CONSULTANCY' ? 100 : Number(q.advanceAmountInr)).toLocaleString('en-IN')})
                  </a>
                </div>
              </div>

              {/* Verification Form */}
              <div style={{
                backgroundColor: '#111827',
                border: '1px solid rgba(148, 163, 184, 0.16)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.25rem'
              }}>
                <h4 style={{ fontSize: '0.98rem', color: '#FFFFFF', marginBottom: '0.85rem' }}>
                  Transaction Reference Verification
                </h4>

                {paymentError && (
                  <div style={{
                    padding: '0.7rem 1rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                    border: '1px solid #EF4444',
                    borderRadius: 'var(--radius-sm)',
                    color: '#FCA5A5',
                    fontSize: '0.84rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <AlertCircle size={16} />
                    <span>{paymentError}</span>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">UPI Reference / UTR Number *</label>
                    <input
                      type="text"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      placeholder="e.g. 429184719201"
                      className="form-control"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Payer Name / UPI Handle</label>
                    <input
                      type="text"
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Payment Screenshot (Optional, Max 5MB)</label>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="form-control" style={{ fontSize: '0.84rem' }} />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: ORDER CONFIRMATION & PENDING VERIFICATION STATUS */}
          {step === 5 && submittedOrder && (
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{
                width: '70px',
                height: '70px',
                borderRadius: '50%',
                backgroundColor: submittedOrder.paymentStatus === 'verified' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                border: `2px solid ${submittedOrder.paymentStatus === 'verified' ? '#10B981' : '#F59E0B'}`,
                color: submittedOrder.paymentStatus === 'verified' ? '#10B981' : '#F59E0B',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.15rem auto'
              }}>
                {submittedOrder.paymentStatus === 'verified' ? <CheckCircle2 size={34} /> : <Clock size={34} />}
              </div>

              <span className={`badge ${submittedOrder.paymentStatus === 'verified' ? 'badge-emerald' : 'badge-amber'}`} style={{ marginBottom: '0.6rem' }}>
                {submittedOrder.paymentStatus === 'verified' ? 'Payment Verified' : 'Payment Submitted • Pending Verification'}
              </span>

              <h2 style={{ fontSize: '1.75rem', color: '#FFFFFF', fontWeight: 800, marginBottom: '0.5rem' }}>
                Order {submittedOrder.id} Confirmed
              </h2>

              <p style={{ color: '#94A3B8', fontSize: '0.94rem', maxWidth: '580px', margin: '0 auto 1.5rem auto', lineHeight: 1.6 }}>
                Your order has been persisted with authoritative server pricing. Once Karthik C. verifies UTR{' '}
                <code style={{ color: '#22D3EE' }}>{submittedOrder.utrNumber}</code> against bank records, your build status moves immediately to active development.
              </p>

              {/* Transaction Summary Receipt */}
              <div style={{
                maxWidth: '560px',
                margin: '0 auto 1.75rem auto',
                backgroundColor: '#111827',
                border: '1px solid rgba(148, 163, 184, 0.18)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.25rem',
                textAlign: 'left',
                fontSize: '0.86rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <span style={{ color: '#94A3B8' }}>Order ID:</span>
                  <strong style={{ color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}>{submittedOrder.id}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <span style={{ color: '#94A3B8' }}>Transaction Reference:</span>
                  <strong style={{ color: '#22D3EE', fontFamily: 'var(--font-mono)' }}>{submittedOrder.paymentReference}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <span style={{ color: '#94A3B8' }}>Package:</span>
                  <strong style={{ color: '#FFFFFF' }}>{submittedOrder.plan}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                  <span style={{ color: '#94A3B8' }}>Total Contract Value:</span>
                  <strong style={{ color: '#FFFFFF' }}>₹{Number(submittedOrder.totalAmountInr).toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94A3B8' }}>Submitted Deposit ({submittedOrder.advanceRate}%):</span>
                  <strong style={{ color: '#10B981' }}>₹{Number(submittedOrder.advanceAmountInr).toLocaleString('en-IN')}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <a
                  href={getWhatsAppMessageUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{ background: '#16A34A', borderColor: '#22C55E' }}
                >
                  <MessageCircle size={18} /> Notify Karthik on WhatsApp
                </a>
                <button
                  onClick={() => {
                    closeCustomizeModal();
                    navigateTo('dashboard');
                  }}
                  className="btn btn-secondary"
                >
                  Track in Client Portal
                </button>
                <button onClick={() => window.print()} className="btn btn-outline">
                  <Download size={15} /> Print Receipt
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {step <= 4 && (
          <div style={{
            padding: '1.15rem 1.75rem',
            borderTop: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#111827',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(prev => prev - 1)}
                  className="btn btn-secondary btn-sm"
                >
                  <ArrowLeft size={14} /> Back
                </button>
              )}
              <span style={{ fontSize: '0.88rem', color: '#94A3B8' }}>
                Total: <strong style={{ color: '#FFFFFF' }}>₹{Number(q.totalAmountInr).toLocaleString('en-IN')}</strong>
                {' '}• Payable Now: <strong style={{ color: '#22D3EE' }}>₹{(entryMode === 'STANDARD_CHAT' ? 1 : entryMode === 'ADVANCED_CONSULTANCY' ? 100 : Number(q.advanceAmountInr)).toLocaleString('en-IN')}</strong>
              </span>
            </div>

            <div>
              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep(prev => prev + 1)}
                  className="btn btn-primary btn-sm"
                >
                  Continue <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinalCheckout}
                  disabled={isSubmitting}
                  className="btn btn-primary"
                >
                  <Sparkles size={16} /> {isSubmitting ? 'Processing...' : `Submit & Continue (₹${(entryMode === 'STANDARD_CHAT' ? 1 : entryMode === 'ADVANCED_CONSULTANCY' ? 100 : Number(q.advanceAmountInr)).toLocaleString('en-IN')})`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
