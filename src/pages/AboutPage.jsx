import React from 'react';
import { useApp } from '../context/AppContext';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { 
  Sparkles, 
  ShieldCheck, 
  Code2, 
  Cpu, 
  Lock, 
  MessageCircle, 
  Mail, 
  ArrowRight, 
  ExternalLink,
  Layers, 
  CheckCircle2,
  Terminal,
  GraduationCap,
  Award,
  Globe,
  Zap,
  Activity,
  Bot
} from 'lucide-react';
import LinkedInIcon from '../components/icons/LinkedInIcon';

export default function AboutPage() {
  const { openStartProjectModal, navigateTo } = useApp();
  const { founderProfile } = BUSINESS_CONFIG;

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        
        {/* Header Breadcrumb */}
        <div style={{ textAlign: 'center', maxWidth: '820px', margin: '0 auto 3.5rem auto' }}>
          <span className="badge badge-primary" style={{ marginBottom: '1rem' }}>
            <Terminal size={13} /> Founder & Lead AI Architect Profile
          </span>
          <h1 style={{
            fontSize: 'clamp(2.4rem, 5vw, 3.8rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: '1rem',
            color: '#fff'
          }}>
            Meet Karthik C.
          </h1>
          <p style={{ fontSize: '1.15rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            {founderProfile.headline}
          </p>
        </div>

        {/* HERO FOUNDER CARD */}
        <div style={{
          backgroundColor: '#0a0d18',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem',
          marginBottom: '4.5rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '3.5rem',
          alignItems: 'center',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
        }}>
          {/* Left: Founder Portrait / Visual */}
          <div style={{ textAlign: 'center' }}>
            <div style={{
              width: '260px',
              height: '260px',
              margin: '0 auto 1.5rem auto',
              borderRadius: '28px',
              overflow: 'hidden',
              border: '3px solid rgba(99, 102, 241, 0.45)',
              backgroundColor: '#111827',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.8), 0 0 35px rgba(99, 102, 241, 0.3)',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <img
                src={BUSINESS_CONFIG.founderPhoto}
                alt="Karthik C., founder of KAVRON (Beyond Limits) & SAGW AI"
                onError={(e) => {
                  // Fallback to alternative asset path if needed
                  if (e.target.src.indexOf('karthik.jpg') === -1) {
                    e.target.src = '/assets/founder/karthik.jpg';
                  } else {
                    e.target.style.display = 'none';
                    e.target.nextSibling.style.display = 'flex';
                  }
                }}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover'
                }}
              />
              <div
                style={{
                  display: 'none',
                  width: '100%',
                  height: '100%',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#0f172a',
                  color: '#818cf8'
                }}
              >
                <div style={{ fontSize: '3.5rem', fontWeight: 800 }}>KC</div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.5rem' }}>Karthik C.</div>
              </div>
            </div>

            <h3 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#fff' }}>Karthik C.</h3>
            <p style={{ fontSize: '0.9rem', color: '#818cf8', fontWeight: 600, marginTop: '2px' }}>
              Founder & Lead AI Architect, KAVRON
            </p>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.3rem' }}>
              B.Tech in Artificial Intelligence (2024–2028)
            </div>

            {/* Direct Social & Contact Links */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.65rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
              <a
                href={BUSINESS_CONFIG.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ color: '#a78bfa', borderColor: 'rgba(167, 139, 250, 0.35)', gap: '0.4rem', textDecoration: 'none' }}
                title="LinkedIn Profile"
              >
                <LinkedInIcon size={15} /> LinkedIn <ExternalLink size={11} />
              </a>

              <a
                href={BUSINESS_CONFIG.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.35)', gap: '0.4rem', textDecoration: 'none' }}
                title="Karthik's Personal Portfolio"
              >
                <Globe size={15} /> Portfolio <ExternalLink size={11} />
              </a>

              <a
                href={BUSINESS_CONFIG.sagwAiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ color: '#f43f5e', borderColor: 'rgba(244, 63, 94, 0.35)', gap: '0.4rem', textDecoration: 'none' }}
                title="SAGW AI Live App"
              >
                <Bot size={15} /> SAGW AI <ExternalLink size={11} />
              </a>

              <a
                href={BUSINESS_CONFIG.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ color: '#22c55e', borderColor: 'rgba(34, 197, 94, 0.35)', gap: '0.4rem', textDecoration: 'none' }}
                title="WhatsApp Karthik"
              >
                <MessageCircle size={15} /> WhatsApp
              </a>

              <a
                href={`mailto:${BUSINESS_CONFIG.email}`}
                className="btn btn-secondary btn-sm"
                style={{ color: '#cbd5e1', borderColor: 'rgba(255, 255, 255, 0.15)', gap: '0.4rem', textDecoration: 'none' }}
                title="Email Karthik"
              >
                <Mail size={15} /> Email
              </a>
            </div>
          </div>

          {/* Right: Bio & Narrative */}
          <div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.75rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: 'var(--primary-light)',
              marginBottom: '0.75rem'
            }}>
              <Terminal size={14} /> Technology Entrepreneur & AI Engineer
            </div>

            <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#fff', marginBottom: '1.25rem', lineHeight: 1.2 }}>
              Engineering Resilient AI & High-Performance Software
            </h2>

            <p style={{ fontSize: '1rem', color: 'var(--text-muted)', lineHeight: 1.65, marginBottom: '1rem' }}>
              I am an AI architect, full-stack engineer, and cybersecurity specialist currently pursuing my B.Tech in Artificial Intelligence at Sri Venkateswara Perumal College of Engineering & Technology (SVPCET / JNTUA).
            </p>

            <p style={{ fontSize: '1rem', color: 'var(--text-muted)', lineHeight: 1.65, marginBottom: '1.75rem' }}>
              As the founder of <strong>KAVRON (Beyond Limits)</strong> and creator of <strong>SAGW AI (Safe AI Ground For Work)</strong>, I focus on delivering production-grade applications that combine intelligent multi-LLM cognitive capabilities, rigorous anti-spoofing security, and modern responsive design.
            </p>

            {/* Quick Stats / Highlights */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '1rem',
              padding: '1.25rem',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid rgba(255, 255, 255, 0.07)'
            }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase' }}>Academic Focus</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff', marginTop: '0.2rem' }}>B.Tech AI (2024–28)</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase' }}>Flagship AI App</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#818cf8', marginTop: '0.2rem' }}>SAGW AI (Live)</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase' }}>Client Code Policy</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#10b981', marginTop: '0.2rem' }}>100% Ownership</div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================
            FEATURE SECTION: SAGW AI (FLAGSHIP COGNITIVE WORKSPACE)
            ============================================================ */}
        <div style={{
          backgroundColor: '#070b16',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem',
          marginBottom: '4.5rem',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(99, 102, 241, 0.12)'
        }}>
          {/* Subtle gradient orb */}
          <div style={{
            position: 'absolute',
            top: '-50px',
            right: '-50px',
            width: '280px',
            height: '280px',
            background: 'radial-gradient(circle, rgba(99, 102, 241, 0.2), transparent 70%)',
            pointerEvents: 'none'
          }} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
            <div>
              <span className="badge badge-primary" style={{ marginBottom: '0.5rem' }}>
                <Bot size={13} /> Flagship AI Product
              </span>
              <h2 style={{ fontSize: '2.1rem', fontWeight: 800, color: '#fff' }}>
                SAGW AI (Safe AI Ground For Work) — Wednesday Pro
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '1rem', marginTop: '0.25rem' }}>
                Enterprise-grade Multi-LLM cognitive workspace & dynamic routing engine engineered by Karthik C.
              </p>
            </div>

            <a
              href={BUSINESS_CONFIG.sagwAiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.92rem',
                padding: '0.75rem 1.6rem',
                textDecoration: 'none',
                boxShadow: '0 4px 20px rgba(99, 102, 241, 0.45)'
              }}
            >
              <Zap size={16} /> Launch Live SAGW AI Workspace <ExternalLink size={14} />
            </a>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1.5rem',
            marginBottom: '2rem'
          }}>
            <div style={{
              backgroundColor: '#0c1222',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '14px',
              padding: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#818cf8', marginBottom: '0.75rem', fontWeight: 700 }}>
                <Cpu size={18} /> Multi-LLM Routing
              </div>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                Dynamic model orchestrator supporting GPT-4o, Claude 3.5 Sonnet, Llama 3, and Gemini 1.5 Pro with automatic fallback and latency routing.
              </p>
            </div>

            <div style={{
              backgroundColor: '#0c1222',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '14px',
              padding: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#10b981', marginBottom: '0.75rem', fontWeight: 700 }}>
                <ShieldCheck size={18} /> In-App WAF & Guardrails
              </div>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                Built-in prompt firewall and ethical validation engine that inspects prompts, suppresses hallucination risks, and sanitizes sensitive data.
              </p>
            </div>

            <div style={{
              backgroundColor: '#0c1222',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '14px',
              padding: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8', marginBottom: '0.75rem', fontWeight: 700 }}>
                <Layers size={18} /> Persistent Cognitive Memory
              </div>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                Vectorized context retention enabling continuous long-term recall across sessions, code debugging steps, and analytical inquiries.
              </p>
            </div>

            <div style={{
              backgroundColor: '#0c1222',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '14px',
              padding: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ec4899', marginBottom: '0.75rem', fontWeight: 700 }}>
                <Activity size={18} /> Real-Time Telemetry
              </div>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                High-performance dashboard tracking millisecond token generation rates, model consumption costs, and active memory buffer usage.
              </p>
            </div>
          </div>

          <div style={{
            padding: '1rem 1.5rem',
            backgroundColor: 'rgba(99, 102, 241, 0.08)',
            border: '1px solid rgba(99, 102, 241, 0.2)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            <span style={{ fontSize: '0.88rem', color: '#c7d2fe' }}>
              <strong>Direct URL:</strong> <a href={BUSINESS_CONFIG.sagwAiUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>{BUSINESS_CONFIG.sagwAiUrl}</a>
            </span>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
              Built & Maintained Solely by Karthik C.
            </span>
          </div>
        </div>

        {/* ============================================================
            SECTION: EDUCATION & PROFESSIONAL CREDENTIALS
            ============================================================ */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '2.5rem',
          marginBottom: '4.5rem'
        }}>
          {/* Education Card */}
          <div style={{
            backgroundColor: '#0b1120',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#818cf8', marginBottom: '1.25rem' }}>
              <GraduationCap size={24} />
              <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>Academic Background</h3>
            </div>

            <div style={{
              backgroundColor: '#0f172a',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              borderRadius: '12px',
              padding: '1.5rem',
              marginBottom: '1.25rem'
            }}>
              <span style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                padding: '0.2rem 0.6rem',
                borderRadius: '4px'
              }}>
                {founderProfile.education.period}
              </span>
              <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff', marginTop: '0.5rem', marginBottom: '0.25rem' }}>
                {founderProfile.education.degree}
              </h4>
              <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                {founderProfile.education.institution}
              </p>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem' }}>
                {founderProfile.education.location}
              </div>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Rigorous curriculum encompassing Deep Learning, Neural Network architectures, Natural Language Processing, Computer Vision heuristics, and Algorithmic Complexity.
            </p>
          </div>

          {/* Certifications Card */}
          <div style={{
            backgroundColor: '#0b1120',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#10b981', marginBottom: '1.25rem' }}>
              <Award size={24} />
              <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>Verified Certifications</h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {founderProfile.certifications.map((cert, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '10px',
                    padding: '0.9rem 1.15rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#fff' }}>{cert.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{cert.issuer}</div>
                  </div>
                  <CheckCircle2 size={16} color="#10b981" style={{ flexShrink: 0 }} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* SECTION: SKILLS & TOOLS (CHIP LIST) */}
        <div style={{ marginBottom: '4.5rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <span className="badge badge-cyan" style={{ marginBottom: '0.75rem' }}>
              Technical Capabilities
            </span>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, color: '#fff' }}>
              Skills & Engineering Stack
            </h2>
          </div>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '0.85rem',
            maxWidth: '900px',
            margin: '0 auto'
          }}>
            {founderProfile.techStack.map((tech, idx) => (
              <div
                key={idx}
                style={{
                  padding: '0.65rem 1.4rem',
                  backgroundColor: '#0c111e',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  color: '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)'
                }}
              >
                <Code2 size={16} color="var(--primary-light)" />
                <span>{tech}</span>
              </div>
            ))}
          </div>
        </div>

        {/* SECTION: FOCUS AREAS & WHAT HE BUILDS */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '2.5rem',
          marginBottom: '4.5rem'
        }}>
          {/* Focus Areas */}
          <div style={{
            backgroundColor: '#0b1120',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#818cf8', marginBottom: '1rem' }}>
              <Cpu size={22} />
              <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>Core Focus Areas</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {founderProfile.focusAreas.map((area, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--primary-light)', fontWeight: 800, fontSize: '1.1rem' }}>✓</span>
                  <span style={{ fontSize: '0.95rem', color: '#cbd5e1', lineHeight: 1.5 }}>{area}</span>
                </div>
              ))}
            </div>
          </div>

          {/* What Karthik Builds */}
          <div style={{
            backgroundColor: '#0b1120',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#06b6d4', marginBottom: '1rem' }}>
              <Layers size={22} />
              <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>What I Build</h3>
            </div>
            <p style={{ fontSize: '0.98rem', color: 'var(--text-muted)', lineHeight: 1.65, marginBottom: '1.5rem' }}>
              {founderProfile.whatHeBuilds}
            </p>
            <div style={{
              backgroundColor: 'rgba(6, 182, 212, 0.08)',
              border: '1px solid rgba(6, 182, 212, 0.2)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              fontSize: '0.88rem',
              color: '#67e8f9',
              lineHeight: 1.5
            }}>
              <strong>Verified Projects:</strong> SAGW AI (Wednesday Pro), SECURE Face Recognition, ShopSphere E-Commerce, College Examination Portals, and CyberSentinel Security Suite.
            </div>
            <div style={{ marginTop: '1.5rem' }}>
              <button
                onClick={() => navigateTo('portfolio')}
                className="btn btn-secondary btn-sm"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                View Completed Projects Album <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* SECTION: MISSION, VALUES & VISION */}
        <div style={{
          backgroundColor: '#070b16',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem 2.5rem',
          marginBottom: '4.5rem'
        }}>
          <div style={{ textAlign: 'center', maxWidth: '700px', margin: '0 auto 3rem auto' }}>
            <span className="badge badge-emerald" style={{ marginBottom: '0.75rem' }}>
              Foundational Values
            </span>
            <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#fff', marginBottom: '0.75rem' }}>
              Mission & Engineering Standards
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '1rem', lineHeight: 1.6 }}>
              {founderProfile.mission}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
            {founderProfile.values.map((val, idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: '#0d1322',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  borderRadius: '12px',
                  padding: '1.5rem',
                  display: 'flex',
                  gap: '0.85rem',
                  alignItems: 'baseline'
                }}
              >
                <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.92rem', color: '#e2e8f0', lineHeight: 1.5 }}>{val}</span>
              </div>
            ))}
          </div>

          {/* Long-term vision quote */}
          <div style={{
            marginTop: '3rem',
            padding: '1.75rem',
            backgroundColor: 'rgba(99, 102, 241, 0.05)',
            border: '1px solid rgba(99, 102, 241, 0.2)',
            borderRadius: 'var(--radius-lg)',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--primary-light)', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 700, marginBottom: '0.5rem' }}>
              Long-Term Vision
            </div>
            <p style={{ fontSize: '1.15rem', color: '#fff', fontStyle: 'italic', maxWidth: '680px', margin: '0 auto' }}>
              "{founderProfile.vision}"
            </p>
          </div>
        </div>

        {/* BOTTOM CTA */}
        <div style={{
          textAlign: 'center',
          backgroundColor: '#0d1222',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem 2rem'
        }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 800, color: '#fff', marginBottom: '0.75rem' }}>
            Work Directly with Karthik on Your Next Project
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '1rem', maxWidth: '600px', margin: '0 auto 2rem auto', lineHeight: 1.6 }}>
            Have a question, proposal, or website requirement? Reach out via WhatsApp, visit my portfolio, or submit a project brief.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <button onClick={openStartProjectModal} className="btn btn-primary" style={{ padding: '0.75rem 1.75rem' }}>
              <Sparkles size={16} /> Start a Project Brief
            </button>
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=Hi%20Karthik!%20I'm%20visiting%20the%20KAVRON%20About%20page%20and%20would%20like%20to%20connect.`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ padding: '0.75rem 1.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#22c55e', borderColor: 'rgba(34, 197, 94, 0.3)' }}
            >
              <MessageCircle size={17} /> Message on WhatsApp
            </a>
            <a
              href={BUSINESS_CONFIG.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ padding: '0.75rem 1.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.3)' }}
            >
              <Globe size={17} /> View Personal Portfolio
            </a>
          </div>
        </div>

      </div>
    </div>
  );
}
