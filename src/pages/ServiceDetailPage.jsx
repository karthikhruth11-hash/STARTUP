import React from 'react';
import { useApp } from '../context/AppContext';
import { 
  ArrowLeft, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  Clock, 
  DollarSign, 
  ShieldCheck, 
  HelpCircle,
  Layers,
  ChevronRight
} from 'lucide-react';
import { SERVICES_DATA } from '../data/servicesData';

export default function ServiceDetailPage() {
  const { activeServiceSlug, navigateTo, openStartProjectModal, services } = useApp();

  const activeList = services && services.length > 0 ? services : SERVICES_DATA;
  const service = activeList.find(s => s.slug === activeServiceSlug) || activeList[0];

  return (
    <div style={{ paddingTop: '3rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Breadcrumb & Back */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '2rem', fontSize: '0.85rem' }}>
          <button
            onClick={() => navigateTo('services')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              color: 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <ArrowLeft size={14} /> All Services
          </button>
          <ChevronRight size={14} color="var(--text-dim)" />
          <span style={{ color: '#fff', fontWeight: 600 }}>{service.title}</span>
        </div>

        {/* Hero Banner */}
        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem 2.5rem',
          marginBottom: '3.5rem',
          backgroundImage: 'radial-gradient(circle at top right, rgba(99, 102, 241, 0.15), transparent 60%)'
        }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem' }}>
            <span className="badge badge-primary">{service.badge}</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-dim)' }}>Timeline: {service.timeline}</span>
          </div>

          <h1 style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.4rem)', color: '#fff', fontWeight: 800, marginBottom: '1rem', lineHeight: 1.15 }}>
            {service.title}
          </h1>

          <p style={{ fontSize: '1.2rem', color: 'var(--primary-light)', fontWeight: 600, marginBottom: '1rem' }}>
            {service.heroHighlight}
          </p>

          <p style={{ fontSize: '1.05rem', color: 'var(--text-muted)', maxWidth: '780px', lineHeight: 1.65, marginBottom: '2rem' }}>
            {service.shortDescription}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
            <button
              onClick={openStartProjectModal}
              className="btn btn-primary btn-lg"
              style={{ fontWeight: 800 }}
            >
              <Sparkles size={18} /> Hire Karthik to Build This ({service.indicativePrice})
            </button>
            <button
              onClick={() => navigateTo('pricing')}
              className="btn btn-secondary btn-lg"
            >
              View Project Development Rates
            </button>
          </div>

          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginTop: '1.5rem',
            padding: '0.45rem 1rem',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: '9999px',
            fontSize: '0.8rem',
            color: '#10b981',
            fontWeight: 700
          }}>
            <ShieldCheck size={14} /> Built Personally by Lead Architect Karthik C. • Zero Subscriptions • 10% Deposit to Start
          </div>
        </div>

        {/* Two Column Layout: Who It's For & Problems Solved */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '2rem',
          marginBottom: '3.5rem'
        }}>
          {/* Who is it for */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '1rem' }}>
              Who This Service Is For
            </h3>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              {service.whoIsItFor}
            </p>
            <div style={{
              padding: '1rem',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              fontSize: '0.85rem',
              color: 'var(--text-dim)'
            }}>
              <strong>Deliverable Package:</strong> {service.deliverables}
            </div>
          </div>

          {/* Problems Solved */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '1rem' }}>
              Typical Challenges We Solve
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {service.problemsSolved.map((prob, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                  <span style={{ color: '#ef4444', fontWeight: 700, fontSize: '0.9rem' }}>✕</span>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{prob}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Included Core Features */}
        <div style={{ marginBottom: '4rem' }}>
          <h2 style={{ fontSize: '2rem', color: '#fff', marginBottom: '1.5rem' }}>
            Included Engineering & Architecture Features
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
            {service.includedFeatures.map((feat, idx) => (
              <div
                key={idx}
                style={{
                  padding: '1.25rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem'
                }}
              >
                <CheckCircle2 size={18} color="var(--primary-light)" />
                <span style={{ fontSize: '0.92rem', color: '#fff', fontWeight: 500 }}>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 5-Step Process */}
        <div style={{ marginBottom: '4rem' }}>
          <h2 style={{ fontSize: '2rem', color: '#fff', marginBottom: '1.5rem' }}>
            Our 5-Stage Delivery Methodology
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
            {service.process.map(step => (
              <div
                key={step.step}
                className="glass-panel"
                style={{ padding: '1.5rem' }}
              >
                <div style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '1.4rem',
                  fontWeight: 800,
                  color: 'var(--primary-light)',
                  marginBottom: '0.5rem'
                }}>
                  {step.step}
                </div>
                <h4 style={{ fontSize: '1rem', color: '#fff', marginBottom: '0.45rem' }}>
                  {step.name}
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* FAQs */}
        <div style={{ marginBottom: '4rem' }}>
          <h2 style={{ fontSize: '2rem', color: '#fff', marginBottom: '1.5rem' }}>
            Service FAQs
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {service.faqs.map((faq, i) => (
              <div
                key={i}
                style={{
                  padding: '1.25rem 1.75rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <h4 style={{ fontSize: '1rem', color: '#fff', fontWeight: 600, marginBottom: '0.45rem' }}>
                  {faq.q}
                </h4>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        <div style={{
          backgroundColor: '#0c1222',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem 2rem',
          textAlign: 'center'
        }}>
          <h3 style={{ fontSize: '1.8rem', color: '#fff', marginBottom: '0.75rem' }}>
            Start Your {service.title} Project
          </h3>
          <p style={{ color: 'var(--text-muted)', maxWidth: '580px', margin: '0 auto 1.5rem auto' }}>
            Tell us about your requirements. We will prepare an architectural proposal within 12 business hours.
          </p>
          <button
            onClick={openStartProjectModal}
            className="btn btn-primary btn-lg"
          >
            <Sparkles size={16} /> Request Free Consultation
          </button>
        </div>
      </div>
    </div>
  );
}
