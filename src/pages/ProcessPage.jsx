import React from 'react';
import { useApp } from '../context/AppContext';
import { 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  Layers, 
  Search, 
  FileText, 
  Palette, 
  Code2, 
  ShieldCheck, 
  Rocket, 
  LifeBuoy 
} from 'lucide-react';

export default function ProcessPage() {
  const { brandConfig, openStartProjectModal, navigateTo } = useApp();

  const stages = [
    {
      num: "01",
      title: "Discovery & Needs Analysis",
      icon: Search,
      desc: "We start by analyzing your business goals, target audience, brand identity, and required functional capabilities.",
      deliverables: ["Product Vision Document", "Competitor & Audience Analysis", "Technical Feasibility Audit"]
    },
    {
      num: "02",
      title: "Transparent Scope & Proposal",
      icon: FileText,
      desc: "You receive a clear, line-item scope of work with fixed milestones, transparent costs, and agreed delivery dates.",
      deliverables: ["Fixed Proposal & Architecture Specs", "Milestone Roadmap", "Transparent Statement of Work"]
    },
    {
      num: "03",
      title: "Wireframes & Design Approval",
      icon: Palette,
      desc: "We create interactive Figma prototypes or web staging mockups, refining layouts and typography until you approve.",
      deliverables: ["Design System & Tokens", "Interactive Mobile & Desktop Wireframes", "Client Approval Sign-Off"]
    },
    {
      num: "04",
      title: "Production Engineering & Milestones",
      icon: Code2,
      desc: "Our architects write clean, modular, semantic code with clean component boundaries, database schemas, and APIs.",
      deliverables: ["Component Codebase", "Database Migrations & Backend Endpoints", "Weekly Sprint Video Demos"]
    },
    {
      num: "05",
      title: "Multi-Device QA & Security Testing",
      icon: ShieldCheck,
      desc: "Comprehensive testing across iPhone, Android, tablets, and desktop resolutions. Rigorous security audits and Core Web Vitals checks.",
      deliverables: ["Lighthouse 95+ Audit Report", "Cross-Browser Compatibility Pass", "Security & OWASP Verification"]
    },
    {
      num: "06",
      title: "Client Staging Review & Revisions",
      icon: Layers,
      desc: "You test the private staging link with your own team. We incorporate feedback and fine-tune interactions.",
      deliverables: ["Private Staging URL", "Revision Iterations", "Final Client Acceptance"]
    },
    {
      num: "07",
      title: "Launch, Handover & Ongoing Support",
      icon: Rocket,
      desc: "Zero-downtime deployment to global edge networks, SSL domain configuration, Git repository handover, and optional care.",
      deliverables: ["Full Git Repository Access", "Domain & DNS Setup", "30-Day Post-Launch Warranty"]
    }
  ];

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Header */}
        <div style={{ textAlign: 'center', maxWidth: '750px', margin: '0 auto 4.5rem auto' }}>
          <span className="badge badge-primary" style={{ marginBottom: '1rem' }}>
            Structured Methodology
          </span>
          <h1 style={{
            fontSize: 'clamp(2.4rem, 5vw, 3.5rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: '1rem'
          }}>
            Our 7-Stage Engineering Process
          </h1>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            No guesswork, no missed deadlines. We follow a battle-tested roadmap designed to ensure predictable delivery, rigorous code quality, and total transparency.
          </p>
        </div>

        {/* 7 Stages Vertical Timeline */}
        <div style={{
          position: 'relative',
          maxWidth: '900px',
          margin: '0 auto 5rem auto'
        }}>
          {/* Vertical central connector line */}
          <div style={{
            position: 'absolute',
            top: '20px',
            bottom: '20px',
            left: '28px',
            width: '2px',
            backgroundColor: 'rgba(99, 102, 241, 0.25)',
            zIndex: 1
          }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            {stages.map((stage) => {
              const Icon = stage.icon;
              return (
                <div
                  key={stage.num}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '2rem',
                    position: 'relative',
                    zIndex: 2
                  }}
                >
                  {/* Step Number Badge / Icon Circle */}
                  <div style={{
                    width: '58px',
                    height: '58px',
                    borderRadius: '50%',
                    backgroundColor: '#0c111e',
                    border: '2px solid var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--primary-light)',
                    flexShrink: 0,
                    boxShadow: '0 0 20px rgba(99, 102, 241, 0.3)'
                  }}>
                    <Icon size={24} />
                  </div>

                  {/* Stage Card */}
                  <div
                    className="glass-panel"
                    style={{
                      flex: 1,
                      padding: '2rem',
                      borderRadius: 'var(--radius-lg)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary-light)' }}>
                        STAGE {stage.num}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '0.75rem' }}>
                      {stage.title}
                    </h3>

                    <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                      {stage.desc}
                    </p>

                    <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '1rem' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
                        Key Milestone Deliverables:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                        {stage.deliverables.map((deliv, idx) => (
                          <span
                            key={idx}
                            style={{
                              fontSize: '0.8rem',
                              padding: '0.3rem 0.75rem',
                              backgroundColor: 'rgba(255, 255, 255, 0.04)',
                              borderRadius: 'var(--radius-sm)',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                              color: 'var(--text-muted)'
                            }}
                          >
                            ✓ {deliv}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Banner */}
        <div style={{
          backgroundColor: '#0c1222',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem 2rem',
          textAlign: 'center'
        }}>
          <h2 style={{ fontSize: '1.8rem', color: '#fff', marginBottom: '0.75rem' }}>
            Ready to initiate Stage 01 for your project?
          </h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: '580px', margin: '0 auto 1.5rem auto' }}>
            Schedule an initial discovery consultation. We will analyze your requirements and prepare a detailed roadmap within 12 business hours.
          </p>
          <button
            onClick={openStartProjectModal}
            className="btn btn-primary btn-lg"
          >
            <Sparkles size={16} /> Start Project Discovery
          </button>
        </div>
      </div>
    </div>
  );
}
