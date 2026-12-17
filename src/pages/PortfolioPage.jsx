import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { COMPLETED_PROJECTS } from '../data/completedProjectsData';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { 
  Sparkles, 
  ExternalLink, 
  CheckCircle2, 
  Code2, 
  Cpu, 
  Layers, 
  ShieldCheck, 
  ArrowRight,
  MessageCircle,
  FolderGit2
} from 'lucide-react';

export default function PortfolioPage() {
  const { openStartProjectModal, navigateTo } = useApp();
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', 'AI Solutions', 'Web Application', 'Custom Software'];

  const filteredProjects = selectedCategory === 'All' 
    ? COMPLETED_PROJECTS 
    : COMPLETED_PROJECTS.filter(p => p.category === selectedCategory);

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Header */}
        <div style={{ textAlign: 'center', maxWidth: '800px', margin: '0 auto 3.5rem auto' }}>
          <span className="badge badge-primary" style={{ marginBottom: '1rem' }}>
            <FolderGit2 size={13} /> Verified Project Works
          </span>
          <h1 style={{
            fontSize: 'clamp(2.4rem, 5vw, 3.6rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: '1rem',
            color: '#fff'
          }}>
            Real Projects & Software Engineered by Karthik
          </h1>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Explore verified software systems, AI platforms, and web applications developed by Karthik C. Each project illustrates end-to-end architecture, clean code, and practical problem solving.
          </p>

          {/* Honest Transparency Note & External Portfolio Links */}
          <div style={{
            marginTop: '1.75rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem'
          }}>
            <div style={{
              padding: '0.85rem 1.5rem',
              backgroundColor: 'rgba(99, 102, 241, 0.08)',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              borderRadius: '9999px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.6rem',
              fontSize: '0.85rem',
              color: '#c7d2fe'
            }}>
              <ShieldCheck size={16} color="#818cf8" />
              <span>Verified Systems & Live Deployments Engineered by Karthik C.</span>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <a
                href={BUSINESS_CONFIG.sagwAiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
                style={{ fontSize: '0.82rem', gap: '0.4rem', textDecoration: 'none' }}
              >
                <Sparkles size={14} /> SAGW AI Live App <ExternalLink size={12} />
              </a>
              <a
                href={BUSINESS_CONFIG.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.82rem', gap: '0.4rem', textDecoration: 'none', color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.3)' }}
              >
                <ExternalLink size={14} /> Full Developer Portfolio
              </a>
              <a
                href={BUSINESS_CONFIG.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.82rem', gap: '0.4rem', textDecoration: 'none', color: '#a78bfa', borderColor: 'rgba(167, 139, 250, 0.3)' }}
              >
                LinkedIn Profile <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>

        {/* Category Filters */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '0.6rem',
          flexWrap: 'wrap',
          marginBottom: '3rem'
        }}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '9999px',
                fontSize: '0.88rem',
                fontWeight: 600,
                border: selectedCategory === cat ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                backgroundColor: selectedCategory === cat ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)',
                color: selectedCategory === cat ? '#fff' : 'var(--text-muted)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Projects Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '2rem',
          marginBottom: '5rem'
        }}>
          {filteredProjects.map((proj) => (
            <div
              key={proj.id}
              className="card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '2.25rem',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                backgroundColor: '#0a0d18',
                borderRadius: 'var(--radius-xl)',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Top Accent Strip */}
              <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '4px',
                backgroundColor: proj.accent
              }} />

              <div>
                {/* Badges */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: proj.accent,
                    backgroundColor: `${proj.accent}15`,
                    padding: '0.3rem 0.75rem',
                    borderRadius: '9999px'
                  }}>
                    {proj.category}
                  </span>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    color: '#94a3b8',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '6px'
                  }}>
                    {proj.statusBadge}
                  </span>
                </div>

                {/* Title */}
                <h3 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#fff', marginBottom: '0.35rem' }}>
                  {proj.title}
                </h3>
                <div style={{ fontSize: '0.88rem', color: proj.accent, fontWeight: 600, marginBottom: '1.25rem' }}>
                  {proj.subtitle}
                </div>

                {/* Problem & Solution */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                    The Challenge:
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '0.85rem' }}>
                    {proj.problem}
                  </p>
                  
                  <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                    Engineering Solution:
                  </div>
                  <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                    {proj.solution}
                  </p>
                </div>

                {/* Key Features */}
                <div style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  borderRadius: 'var(--radius-md)',
                  padding: '1rem',
                  marginBottom: '1.5rem'
                }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                    Key Architectural Features:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {proj.keyFeatures.map((feat, fIdx) => (
                      <div key={fIdx} style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', fontSize: '0.82rem', color: '#e2e8f0' }}>
                        <span style={{ color: proj.accent, fontWeight: 800 }}>•</span>
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tech Stack Chips */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                    Built With:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {proj.techStack.map((stk, sIdx) => (
                      <span
                        key={sIdx}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.25rem 0.6rem',
                          backgroundColor: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          borderRadius: '4px',
                          color: '#94a3b8'
                        }}
                      >
                        {stk}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div style={{
                paddingTop: '1.25rem',
                borderTop: '1px solid rgba(255, 255, 255, 0.07)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem'
              }}>
                {proj.liveUrl && (
                  <a
                    href={proj.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm"
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      textDecoration: 'none',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      gap: '0.45rem',
                      boxShadow: '0 4px 15px rgba(99, 102, 241, 0.35)'
                    }}
                  >
                    <ExternalLink size={15} /> Launch Live Production App ({proj.title.split('—')[0].trim()})
                  </a>
                )}

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}>
                  <button
                    onClick={openStartProjectModal}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.82rem', gap: '0.4rem' }}
                  >
                    <Sparkles size={14} /> Request Similar Solution
                  </button>

                  <a
                    href={`${BUSINESS_CONFIG.whatsappUrl}?text=Hi%20Karthik!%20I%20saw%20your%20project%20"${encodeURIComponent(proj.title)}"%20on%20KAVRON%20(Beyond%20Limits)%20and%20would%20like%20to%20discuss%20a%20similar%20project.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      color: '#22c55e',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      textDecoration: 'none'
                    }}
                  >
                    <MessageCircle size={15} /> Discuss on WhatsApp
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Callout Box */}
        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem 2.5rem',
          textAlign: 'center',
          maxWidth: '850px',
          margin: '0 auto'
        }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 800, color: '#fff', marginBottom: '0.75rem' }}>
            Have a Website or Custom Software Idea in Mind?
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '1rem', maxWidth: '600px', margin: '0 auto 2rem auto', lineHeight: 1.6 }}>
            Karthik personally reviews every project inquiry, drafts a custom scope and technical proposal, and requires only a 10% advance deposit to begin engineering.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <button onClick={openStartProjectModal} className="btn btn-primary" style={{ padding: '0.75rem 1.75rem' }}>
              <Sparkles size={16} /> Start Your Project With Karthik
            </button>
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=Hi%20Karthik!%20I'm%20ready%20to%20discuss%20a%20new%20project%20with%20KAVRON.`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ padding: '0.75rem 1.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <MessageCircle size={17} color="#22c55e" /> WhatsApp Karthik Directly
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
