import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Sparkles,
  Check,
  X,
  MessageCircle,
  ShieldCheck,
  ArrowRight,
  Lock
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { Reveal } from '../components/Motion';

export default function PricingPage() {
  const {
    pricingPlans,
    addons,
    openStartProjectModal,
    openCustomizeModal,
    currencyMode,
    setCurrencyMode
  } = useApp();

  const activePlans = (pricingPlans || []).filter(p => p.enabled !== false);
  const activeAddons = (addons || []).filter(a => a.enabled !== false);

  const [selectedAddons, setSelectedAddons] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(() => activePlans[1]?.id || activePlans[0]?.id || 'plan-starter');

  useEffect(() => {
    if (!activePlans.some(p => p.id === selectedPlanId) && activePlans[0]) {
      setSelectedPlanId(activePlans[0].id);
    }
  }, [activePlans, selectedPlanId]);

  const selectedPlanForCalc = activePlans.find(p => p.id === selectedPlanId) || activePlans[0] || {
    id: 'plan-starter',
    name: 'Starter Launch',
    price: 59,
    priceInr: 4999,
    discountPercent: 0
  };

  const toggleAddonCalc = (addonId) => {
    setSelectedAddons(prev =>
      prev.includes(addonId) ? prev.filter(id => id !== addonId) : [...prev, addonId]
    );
  };

  const baseInr = Number(selectedPlanForCalc.priceInr);
  const discountPct = Number(selectedPlanForCalc.discountPercent || 0);
  const discountInr = discountPct > 0 ? Math.round((baseInr * discountPct) / 100) : 0;
  const effectiveBaseInr = Math.max(0, baseInr - discountInr);
  const baseUsd = Number(selectedPlanForCalc.price || selectedPlanForCalc.priceUsd || 0);

  const calculatedAddonsTotal = selectedAddons.reduce((sum, id) => {
    const item = activeAddons.find(a => a.id === id);
    return sum + (item ? Number(item.price || item.priceUsd) : 0);
  }, 0);

  const calculatedAddonsTotalInr = selectedAddons.reduce((sum, id) => {
    const item = activeAddons.find(a => a.id === id);
    return sum + (item ? Number(item.priceInr) : 0);
  }, 0);

  const totalCalculated = baseUsd + calculatedAddonsTotal;
  const totalCalculatedInr = effectiveBaseInr + calculatedAddonsTotalInr;

  return (
    <div style={{ paddingTop: '4rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Header */}
        <Reveal>
          <div style={{ textAlign: 'center', maxWidth: '820px', margin: '0 auto 2.5rem auto' }}>
            <div className="badge badge-cyan" style={{ marginBottom: '1rem' }}>
              <Sparkles size={13} /> One-Time Milestone Development • Zero Recurring Subscriptions
            </div>

            <h1 style={{
              fontSize: 'clamp(2.3rem, 5vw, 3.5rem)',
              fontWeight: 800,
              letterSpacing: '-0.025em',
              marginBottom: '1rem',
              color: '#FFFFFF'
            }}>
              Transparent, Database-Verified Pricing
            </h1>
            <p style={{ fontSize: '1.08rem', color: '#94A3B8', lineHeight: 1.65 }}>
              Work directly with Lead Architect <strong style={{ color: '#FFFFFF' }}>Karthik C.</strong> Every package includes 100% source code ownership, clean architecture, security hardening, and zero monthly platform fees.
            </p>
          </div>
        </Reveal>

        {/* Currency Switcher */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '3rem',
          flexWrap: 'wrap'
        }}>
          <span style={{ fontSize: '0.85rem', color: '#94A3B8', fontWeight: 600 }}>
            Display Currency:
          </span>
          <div style={{
            display: 'inline-flex',
            backgroundColor: '#111827',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            borderRadius: '9999px',
            padding: '4px'
          }}>
            {[
              { id: 'both', label: 'Dual (₹ INR & $ USD)' },
              { id: 'inr', label: 'Indian Rupees (₹)' },
              { id: 'usd', label: 'US Dollars ($)' }
            ].map(c => (
              <button
                key={c.id}
                onClick={() => setCurrencyMode(c.id)}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '9999px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  backgroundColor: currencyMode === c.id ? '#2563EB' : 'transparent',
                  color: currencyMode === c.id ? '#FFFFFF' : '#94A3B8',
                  transition: 'all 0.15s ease'
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Packages Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
          gap: '1.65rem',
          marginBottom: '5rem'
        }}>
          {activePlans.map((plan, idx) => {
            const isPopular = plan.popular;
            const exactInr = Number(plan.priceInr);
            const effInr = plan.effectivePriceInr !== undefined ? Number(plan.effectivePriceInr) : exactInr;
            const advInr = Math.round(effInr * 0.1);
            const advUsd = Math.round(Number(plan.price) * 0.1);

            return (
              <Reveal key={plan.id} delay={idx * 70}>
                <div
                  className="glass-panel"
                  style={{
                    padding: '2.1rem 1.75rem',
                    borderRadius: 'var(--radius-xl)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    height: '100%',
                    position: 'relative',
                    backgroundColor: '#111827',
                    border: isPopular ? '2px solid #2563EB' : '1px solid rgba(148, 163, 184, 0.16)',
                    boxShadow: isPopular ? '0 20px 45px rgba(37, 99, 235, 0.22)' : 'var(--shadow-sm)'
                  }}
                >
                  {isPopular && (
                    <span style={{
                      position: 'absolute',
                      top: '-13px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      background: 'linear-gradient(135deg, #2563EB, #0EA5E9)',
                      color: '#FFFFFF',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.26rem 0.9rem',
                      borderRadius: 'var(--radius-full)',
                      letterSpacing: '0.06em'
                    }}>
                      MOST POPULAR
                    </span>
                  )}

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                      <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>{plan.badge}</span>
                      <span style={{ fontSize: '0.78rem', color: '#94A3B8' }}>{plan.timeline}</span>
                    </div>

                    <h3 style={{ fontSize: '1.38rem', color: '#FFFFFF', marginBottom: '0.35rem' }}>
                      {plan.name}
                    </h3>

                    <p style={{ fontSize: '0.86rem', color: '#94A3B8', minHeight: '42px', lineHeight: 1.5, marginBottom: '1.25rem' }}>
                      {plan.tagline}
                    </p>

                    <div style={{ marginBottom: '0.4rem', display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                      {currencyMode === 'both' ? (
                        <>
                          <span style={{ fontSize: '2.35rem', fontWeight: 800, color: '#FFFFFF' }}>
                            ₹{effInr.toLocaleString('en-IN')}
                          </span>
                          <span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#22D3EE' }}>
                            / ${plan.price}
                          </span>
                        </>
                      ) : currencyMode === 'inr' ? (
                        <span style={{ fontSize: '2.45rem', fontWeight: 800, color: '#FFFFFF' }}>
                          ₹{effInr.toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span style={{ fontSize: '2.45rem', fontWeight: 800, color: '#FFFFFF' }}>
                          ${plan.price}
                        </span>
                      )}
                      {plan.discountPercent > 0 && (
                        <span style={{ fontSize: '0.9rem', color: '#64748B', textDecoration: 'line-through' }}>
                          ₹{exactInr.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#34D399', fontWeight: 600, marginBottom: '1.25rem' }}>
                      10% Advance Kickoff: {currencyMode === 'usd' ? `$${advUsd}` : `₹${advInr.toLocaleString('en-IN')}`}
                      {plan.discountPercent > 0 ? ` • ${plan.discountPercent}% Discount Active` : ''}
                    </div>

                    <div style={{ borderTop: '1px solid rgba(148, 163, 184, 0.14)', paddingTop: '1.15rem', marginBottom: '1.5rem' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
                        Included Deliverables:
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.83rem' }}>
                        {(plan.features || []).map((feat, fIdx) => (
                          <div key={fIdx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', color: '#CBD5E1' }}>
                            <Check size={14} color="#22D3EE" style={{ marginTop: '3px', flexShrink: 0 }} />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {plan.notIncluded && plan.notIncluded.length > 0 && (
                      <div style={{ marginBottom: '1.25rem', fontSize: '0.8rem' }}>
                        <div style={{ fontSize: '0.72rem', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem' }}>
                          Custom Scope Add-ons:
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                          {plan.notIncluded.map((notFeat, i) => (
                            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#64748B' }}>
                              <X size={12} /> {notFeat}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginTop: '1rem' }}>
                    <button
                      onClick={() => openCustomizeModal({
                        packageId: plan.id,
                        name: plan.name,
                        subcategory: plan.badge
                      }, 1)}
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%', fontWeight: 700, justifyContent: 'center' }}
                    >
                      Order {plan.name} <ArrowRight size={14} />
                    </button>

                    <a
                      href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent(`Hi Karthik! I would like to discuss the "${plan.name}" package (₹${effInr.toLocaleString('en-IN')}) on KAVRON.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      <MessageCircle size={14} /> Discuss on WhatsApp
                    </a>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        {/* Interactive Scope Calculator */}
        <Reveal>
          <div style={{
            backgroundColor: '#111827',
            border: '1px solid rgba(37, 99, 235, 0.3)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem',
            marginBottom: '4rem',
            boxShadow: 'var(--shadow-lg)'
          }}>
            <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 2.5rem auto' }}>
              <span className="badge badge-cyan" style={{ marginBottom: '0.5rem' }}>
                Interactive Scope Estimator
              </span>
              <h2 style={{ fontSize: '2rem', color: '#FFFFFF', marginBottom: '0.5rem' }}>
                Configure Your Custom Development Scope
              </h2>
              <p style={{ color: '#94A3B8', fontSize: '0.94rem' }}>
                All amounts pull live from KAVRON's authoritative pricing database.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '2.25rem' }}>
              <div>
                <div style={{ marginBottom: '1.75rem' }}>
                  <label className="form-label">1. Choose Base Package</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                    {activePlans.map(p => {
                      const isSelected = selectedPlanForCalc.id === p.id;
                      const pInr = p.effectivePriceInr !== undefined ? Number(p.effectivePriceInr) : Number(p.priceInr);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPlanId(p.id)}
                          style={{
                            padding: '0.85rem',
                            borderRadius: 'var(--radius-md)',
                            border: isSelected ? '1.5px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.18)',
                            backgroundColor: isSelected ? 'rgba(37, 99, 235, 0.18)' : '#0B1220',
                            color: '#FFFFFF',
                            textAlign: 'left',
                            fontSize: '0.86rem'
                          }}
                        >
                          <div style={{ fontWeight: 700 }}>{p.name}</div>
                          <div style={{ color: '#22D3EE', fontSize: '0.92rem', fontWeight: 800, marginTop: '0.2rem' }}>
                            ₹{pInr.toLocaleString('en-IN')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="form-label">2. Select Optional Modules</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {activeAddons.map(addon => {
                      const isChecked = selectedAddons.includes(addon.id);
                      return (
                        <div
                          key={addon.id}
                          onClick={() => toggleAddonCalc(addon.id)}
                          style={{
                            padding: '0.8rem 1rem',
                            borderRadius: 'var(--radius-md)',
                            backgroundColor: isChecked ? 'rgba(37, 99, 235, 0.14)' : '#0B1220',
                            border: isChecked ? '1px solid #22D3EE' : '1px solid rgba(148, 163, 184, 0.16)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            cursor: 'pointer',
                            fontSize: '0.86rem'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <input type="checkbox" checked={isChecked} readOnly />
                            <span style={{ color: '#FFFFFF' }}>{addon.name}</span>
                          </div>
                          <span style={{ fontWeight: 700, color: '#22D3EE' }}>
                            +₹{Number(addon.priceInr).toLocaleString('en-IN')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div style={{
                backgroundColor: '#0B1220',
                border: '1px solid rgba(37, 99, 235, 0.3)',
                borderRadius: 'var(--radius-lg)',
                padding: '2rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '1rem' }}>
                    <Lock size={15} color="#22D3EE" />
                    <h3 style={{ fontSize: '1.2rem', color: '#FFFFFF', margin: 0 }}>Authoritative Estimate Summary</h3>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.7rem', fontSize: '0.9rem' }}>
                    <span style={{ color: '#94A3B8' }}>Base ({selectedPlanForCalc.name}):</span>
                    <strong style={{ color: '#FFFFFF' }}>₹{effectiveBaseInr.toLocaleString('en-IN')}</strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.1rem', fontSize: '0.9rem' }}>
                    <span style={{ color: '#94A3B8' }}>Add-ons ({selectedAddons.length}):</span>
                    <strong style={{ color: '#FFFFFF' }}>+₹{calculatedAddonsTotalInr.toLocaleString('en-IN')}</strong>
                  </div>

                  <div style={{
                    borderTop: '1px solid rgba(148, 163, 184, 0.16)',
                    paddingTop: '1.15rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline'
                  }}>
                    <span style={{ fontSize: '1.05rem', fontWeight: 700, color: '#FFFFFF' }}>Total Published Price:</span>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '2rem', fontWeight: 800, color: '#22D3EE' }}>
                        ₹{totalCalculatedInr.toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '0.88rem', color: '#94A3B8' }}>(${totalCalculated})</div>
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <button
                    onClick={() => openCustomizeModal({
                      packageId: selectedPlanForCalc.id,
                      name: selectedPlanForCalc.name,
                      subcategory: selectedPlanForCalc.badge
                    }, 1)}
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    <Sparkles size={16} /> Proceed to Server-Verified Checkout
                  </button>
                  <button
                    onClick={() => openStartProjectModal({
                      packageId: selectedPlanForCalc.id,
                      projectType: selectedPlanForCalc.name,
                      budget: `₹${totalCalculatedInr.toLocaleString('en-IN')}`
                    })}
                    className="btn btn-secondary"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Request Custom Proposal
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <div style={{
          backgroundColor: '#111827',
          border: '1px solid rgba(148, 163, 184, 0.16)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.5rem 1.75rem',
          fontSize: '0.88rem',
          color: '#94A3B8',
          lineHeight: 1.65,
          display: 'flex',
          alignItems: 'center',
          gap: '0.85rem'
        }}>
          <ShieldCheck size={22} color="#22D3EE" style={{ flexShrink: 0 }} />
          <div>
            <strong style={{ color: '#FFFFFF' }}>100% Ownership & Price Integrity:</strong> Every payment is verified server-side against KAVRON's published database prices. You receive full source code ownership with zero ongoing lock-in.
          </div>
        </div>
      </div>
    </div>
  );
}
