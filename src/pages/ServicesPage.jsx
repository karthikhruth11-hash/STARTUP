import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  ArrowUpRight, 
  ShieldCheck, 
  Clock, 
  Layers,
  Globe,
  LayoutDashboard,
  Smartphone,
  Sliders,
  Bot,
  ExternalLink,
  Code2,
  GraduationCap,
  Award,
  MessageCircle,
  FileText
} from 'lucide-react';
import LinkedInIcon from '../components/icons/LinkedInIcon';
import { SERVICES_DATA } from '../data/servicesData';
import { Reveal } from '../components/Motion';

export default function ServicesPage() {
  const { navigateTo, openStartProjectModal, openCustomizeModal, services } = useApp();
  const { founderProfile } = BUSINESS_CONFIG;

  const [selectedCategory, setSelectedCategory] = useState('All');

  const activeServices = (services && services.length > 0 ? services : SERVICES_DATA).filter(s => s.enabled !== false);

  const categories = [
    'All',
    'Website Creation',
    'Web Applications',
    'Mobile Apps',
    'Modifications',
    'Security & Firewalls',
    'AI Solutions'
  ];

  const filteredServices = selectedCategory === 'All'
    ? activeServices
    : activeServices.filter(s => s.category === selectedCategory);

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Page Header */}
        <div style={{ textAlign: 'center', maxWidth: '820px', margin: '0 auto 3.5rem auto' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.35rem 1rem',
            backgroundColor: 'rgba(99, 102, 241, 0.12)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: 'var(--radius-full)',
            color: '#a5b4fc',
            fontSize: '0.8rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            marginBottom: '1.25rem'
          }}>
            <Sparkles size={14} /> Full-Stack Engineering & Custom Development
          </div>

          <h1 style={{
            fontSize: 'clamp(2.4rem, 5vw, 3.6rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: '1rem',
            lineHeight: 1.15
          }}>
            Website Creation & App Engineering for Clients
          </h1>

          <p style={{ fontSize: '1.15rem', color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: '720px', margin: '0 auto' }}>
            <strong style={{ color: '#fff' }}>KAVRON</strong> (Beyond Limits) is an engineering studio where you hire <strong style={{ color: '#fff' }}>Karthik C.</strong> directly to build your custom websites, web applications, mobile apps, feature modifications, and security firewalls.
          </p>

          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '1rem',
            marginTop: '1.25rem',
            padding: '0.5rem 1.25rem',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: '9999px',
            fontSize: '0.85rem',
            color: '#10b981',
            fontWeight: 700
          }}>
            <span>✓ 100% One-Time Project Builds</span>
            <span>•</span>
            <span>✓ Zero Monthly Subscriptions</span>
            <span>•</span>
            <span>✓ 100% Source Code Ownership</span>
          </div>
        </div>

        {/* ============================================================
            LEAD ARCHITECT & SOLE BUILDER CREDIBILITY BANNER
            "I am the only builder in there. So clients want to build any website in there,
             see first there with their qualification and then click that one..."
           ============================================================ */}
        <div style={{
          backgroundColor: '#0c1222',
          border: '1px solid rgba(99, 102, 241, 0.35)',
          borderRadius: 'var(--radius-2xl)',
          padding: '2.5rem',
          marginBottom: '4rem',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7), 0 0 40px rgba(99, 102, 241, 0.12)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Subtle background glow */}
          <div style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '400px',
            height: '400px',
            background: 'radial-gradient(circle at top right, rgba(99, 102, 241, 0.15), transparent 70%)',
            pointerEvents: 'none'
          }} />

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '2.5rem',
            alignItems: 'center'
          }}>
            {/* Left Column: Photo & Direct Status */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ position: 'relative', marginBottom: '1.25rem' }}>
                <div style={{
                  width: '180px',
                  height: '180px',
                  borderRadius: '50%',
                  padding: '4px',
                  background: 'linear-gradient(135deg, var(--primary), #38bdf8, #10b981)',
                  boxShadow: '0 12px 35px rgba(99, 102, 241, 0.4)'
                }}>
                  <img
                    src={founderProfile.photo}
                    alt={founderProfile.formalName}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      borderRadius: '50%',
                      display: 'block'
                    }}
                  />
                </div>
                <span style={{
                  position: 'absolute',
                  bottom: '8px',
                  right: '12px',
                  backgroundColor: '#10b981',
                  color: '#fff',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '9999px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
                }}>
                  <ShieldCheck size={12} /> Sole Builder
                </span>
              </div>

              <h2 style={{ fontSize: '1.6rem', color: '#fff', fontWeight: 800, marginBottom: '0.25rem' }}>
                {founderProfile.formalName}
              </h2>
              <div style={{ fontSize: '0.9rem', color: 'var(--primary-light)', fontWeight: 700, marginBottom: '0.5rem' }}>
                {founderProfile.title}
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-dim)', maxWidth: '300px', lineHeight: 1.45, marginBottom: '1rem' }}>
                {founderProfile.headline}
              </p>

              {/* Verified Links */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center' }}>
                <a
                  href={founderProfile.portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', gap: '0.3rem' }}
                >
                  <ExternalLink size={13} /> Portfolio
                </a>
                <a
                  href={founderProfile.sagwAiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', gap: '0.3rem' }}
                >
                  <Bot size={13} /> SAGW AI
                </a>
                <a
                  href={founderProfile.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', gap: '0.3rem' }}
                >
                  <LinkedInIcon size={13} /> LinkedIn
                </a>
              </div>
            </div>

            {/* Right Column: Qualifications, Certifications & Direct Model */}
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#10b981', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
                <Award size={14} /> Verified Developer Credentials
              </div>
              <h3 style={{ fontSize: '1.45rem', color: '#fff', fontWeight: 800, marginBottom: '0.75rem' }}>
                Why Work With Karthik Directly?
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#cbd5e1', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                When you hire <strong style={{ color: '#fff' }}>KAVRON</strong>, <strong style={{ color: '#fff' }}>I personally engineer, write, and deploy your entire website or application</strong>. No junior interns, no middlemen, and no agency overhead. You get direct access to an AI Architect and Full-Stack Developer who delivers clean code, sub-second speed, and 100% intellectual property ownership.
              </p>

              {/* Qualifications Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div style={{ padding: '0.75rem 1rem', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-light)', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.2rem' }}>
                    <GraduationCap size={15} /> Academic Foundation
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 600 }}>
                    {founderProfile.education.degree}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {founderProfile.education.institution} ({founderProfile.education.period})
                  </div>
                </div>

                <div style={{ padding: '0.75rem 1rem', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#10b981', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.2rem' }}>
                    <ShieldCheck size={15} /> Verified Industry Certifications
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.4 }}>
                    • Tata GenAI Data Analytics<br />
                    • ServiceNow System Admin (SNU2020516)<br />
                    • NASSCOM Data Analytics & Ethical Hacking
                  </div>
                </div>
              </div>

              {/* Direct CTA */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center' }}>
                <button
                  onClick={openStartProjectModal}
                  className="btn btn-primary"
                  style={{ padding: '0.75rem 1.75rem', fontSize: '0.95rem', fontWeight: 800 }}
                >
                  <Sparkles size={16} /> Hire Karthik to Build Your Project
                </button>
                <a
                  href={`https://wa.me/919177164536?text=${encodeURIComponent("Hello Karthik! I saw your qualifications on KAVRON (Beyond Limits). I want to build a website/app for my business.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                  style={{ padding: '0.75rem 1.5rem', fontSize: '0.95rem', gap: '0.5rem', textDecoration: 'none' }}
                >
                  <MessageCircle size={16} color="#22c55e" /> Chat on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Categories Bar */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap',
          marginBottom: '3rem'
        }}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '0.5rem 1.1rem',
                borderRadius: '9999px',
                fontSize: '0.85rem',
                fontWeight: 700,
                border: selectedCategory === cat ? '1px solid var(--primary-light)' : '1px solid rgba(255, 255, 255, 0.1)',
                backgroundColor: selectedCategory === cat ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)',
                color: selectedCategory === cat ? '#fff' : 'var(--text-muted)',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Services Detailed Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2.25rem' }}>
          {filteredServices.map((srv, index) => (
            <Reveal key={srv.slug} delay={(index % 3) * 60}>
              <div
                className="glass-panel"
                style={{
                  padding: '2.4rem',
                  borderRadius: 'var(--radius-xl)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
                  gap: '2.4rem',
                  alignItems: 'center',
                  backgroundColor: '#111827',
                  border: '1px solid rgba(37, 99, 235, 0.24)'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.85rem', flexWrap: 'wrap' }}>
                    <span className="badge badge-cyan">{srv.badge}</span>
                    <span style={{ fontSize: '0.82rem', color: '#94A3B8' }}>
                      Est. Timeline: {srv.timeline}
                    </span>
                  </div>

                  <h2 style={{ fontSize: '1.7rem', color: '#FFFFFF', marginBottom: '0.5rem', fontWeight: 800 }}>
                    {srv.title}
                  </h2>

                  <p style={{ fontSize: '0.92rem', color: '#60A5FA', fontWeight: 600, marginBottom: '0.75rem' }}>
                    {srv.heroHighlight}
                  </p>

                  <p style={{ fontSize: '0.95rem', color: '#94A3B8', lineHeight: 1.65, marginBottom: '1.25rem' }}>
                    {srv.shortDescription}
                  </p>

                  {srv.benefits && srv.benefits.length > 0 && (
                    <div style={{ marginBottom: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {srv.benefits.map((ben, bIdx) => (
                        <div key={bIdx} style={{ fontSize: '0.84rem', color: '#CBD5E1', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <CheckCircle2 size={14} color="#22D3EE" /> {ben}
                        </div>
                      ))}
                    </div>
                  )}

                  {srv.typesIncluded && srv.typesIncluded.length > 0 && (
                    <div style={{ marginBottom: '1.4rem' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                        {srv.typesIncluded.slice(0, 4).map((typeStr, idx) => (
                          <span
                            key={idx}
                            style={{
                              fontSize: '0.76rem',
                              padding: '0.25rem 0.65rem',
                              backgroundColor: 'rgba(37, 99, 235, 0.12)',
                              border: '1px solid rgba(37, 99, 235, 0.28)',
                              borderRadius: '6px',
                              color: '#CBD5E1'
                            }}
                          >
                            ✓ {typeStr}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'center' }}>
                    <button
                      onClick={() => openCustomizeModal({
                        packageId: srv.startingPriceInr >= 19999 ? 'plan-business-premium' : srv.startingPriceInr >= 9999 ? 'plan-professional' : 'plan-starter',
                        serviceSlug: srv.slug,
                        name: srv.title,
                        subcategory: srv.badge
                      }, 1)}
                      className="btn btn-primary btn-sm"
                      style={{ fontWeight: 700, padding: '0.68rem 1.4rem' }}
                    >
                      <Sparkles size={14} /> Get Started
                    </button>
                    <button
                      onClick={() => navigateTo('service-detail', { slug: srv.slug })}
                      className="btn btn-secondary btn-sm"
                    >
                      View Details <ArrowRight size={14} />
                    </button>
                  </div>
                </div>

                {/* Deliverables & Authoritative Price Box */}
                <div style={{
                  backgroundColor: '#0B1220',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '1.75rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(148, 163, 184, 0.14)', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <span style={{ fontSize: '0.76rem', color: '#94A3B8', display: 'block' }}>Starting Investment</span>
                      <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#22D3EE' }}>
                        From ₹{Number(srv.startingPriceInr || 4999).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.74rem', color: '#34D399', fontWeight: 700, backgroundColor: 'rgba(16, 185, 129, 0.12)', padding: '0.22rem 0.55rem', borderRadius: '6px' }}>
                      {srv.billingNote || 'One-Time Milestone'}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
                    Included Features:
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.25rem' }}>
                    {(srv.includedFeatures || []).slice(0, 4).map((feat, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.85rem', color: '#94A3B8' }}>
                        <CheckCircle2 size={15} color="#10B981" style={{ flexShrink: 0, marginTop: '2px' }} /> {feat}
                      </div>
                    ))}
                  </div>

                  <div style={{ fontSize: '0.8rem', color: '#94A3B8', borderTop: '1px solid rgba(148, 163, 184, 0.14)', paddingTop: '0.85rem', lineHeight: 1.45 }}>
                    <strong style={{ color: '#FFFFFF' }}>Deliverables:</strong> {srv.deliverables}
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}
