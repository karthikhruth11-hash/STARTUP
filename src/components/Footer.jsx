import React from 'react';
import { useApp } from '../context/AppContext';
import { Sparkles, Mail, Phone, ArrowUpRight, Globe, ExternalLink, Bot } from 'lucide-react';
import LinkedInIcon from './icons/LinkedInIcon';
import { SERVICES_DATA } from '../data/servicesData';
import { CATEGORIES_LIST } from '../data/templatesData';

export default function Footer() {
  const { brandConfig, navigateTo, openStartProjectModal, services } = useApp();
  const activeServices = (services && services.length > 0 ? services : SERVICES_DATA).filter(s => s.enabled !== false);

  return (
    <footer style={{
      backgroundColor: '#070C17',
      borderTop: '1px solid rgba(37, 99, 235, 0.24)',
      paddingTop: '5rem',
      paddingBottom: '3.5rem',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Subtle Blue/Cyan Ambient Lighting */}
      <div style={{
        position: 'absolute',
        bottom: 0,
        left: '50%',
        transform: 'translateX(-50%)',
        width: '900px',
        height: '320px',
        background: 'radial-gradient(ellipse at center, rgba(37, 99, 235, 0.14), transparent 70%)',
        pointerEvents: 'none'
      }} />

      <div className="max-w-7xl">
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '3rem',
          marginBottom: '4rem'
        }}>
          {/* Brand Info */}
          <div className="footer-brand-col" style={{ gridColumn: 'span 2', minWidth: 0 }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              marginBottom: '1.25rem'
            }}>
              <img
                src={brandConfig.logoImage || '/kavron_logo.png'}
                alt={brandConfig.brandName}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  objectFit: 'contain',
                  border: '1px solid rgba(255, 255, 255, 0.15)'
                }}
              />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: '1.3rem',
                  color: '#ffffff',
                  letterSpacing: '0.02em',
                  lineHeight: 1.1
                }}>
                  {brandConfig.brandName}
                </span>
                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  color: '#a1a1aa',
                  textTransform: 'uppercase'
                }}>
                  {brandConfig.tagline || 'BEYOND LIMITS'}
                </span>
              </div>
            </div>

            <p style={{
              fontSize: '0.925rem',
              color: 'var(--text-muted)',
              lineHeight: 1.6,
              marginBottom: '1.5rem',
              maxWidth: '380px'
            }}>
              {brandConfig.supportingMsg}
            </p>

            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              fontSize: '0.875rem',
              color: 'var(--text-muted)',
              marginBottom: '1.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Mail size={15} color="#ffffff" />
                <a href={`mailto:${brandConfig.email}`} style={{ color: '#ffffff', transition: 'color 0.2s' }}>
                  {brandConfig.email}
                </a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Phone size={15} color="#ffffff" />
                <a href={brandConfig.whatsappUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#ffffff', textDecoration: 'none' }}>
                  {brandConfig.phone} (WhatsApp Consultation)
                </a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <LinkedInIcon size={15} />
                <a href={brandConfig.linkedinUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#d4d4d8', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  Karthik C. on LinkedIn <ExternalLink size={11} />
                </a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Globe size={15} color="#ffffff" />
                <a href={brandConfig.portfolioUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#d4d4d8', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  Lead Developer Portfolio <ExternalLink size={11} />
                </a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Bot size={15} color="#ffffff" />
                <a href={brandConfig.sagwAiUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#d4d4d8', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  SAGW AI Cognitive Workspace <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <button
              onClick={openStartProjectModal}
              className="btn btn-primary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
            >
              <Sparkles size={14} /> Request a Consultation
            </button>
          </div>

          {/* Core Services */}
          <div>
            <h4 style={{
              fontSize: '0.92rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: '#ffffff',
              marginBottom: '1.25rem'
            }}>
              Development Capabilities
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem' }}>
              {activeServices.slice(0, 6).map((srv) => (
                <li key={srv.slug}>
                  <button
                    onClick={() => navigateTo('service-detail', { slug: srv.slug })}
                    style={{
                      color: 'var(--text-muted)',
                      textAlign: 'left',
                      transition: 'color 0.2s ease',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                    onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                  >
                    {srv.title}
                  </button>
                </li>
              ))}
              <li>
                <button
                  onClick={() => navigateTo('services')}
                  style={{
                    color: '#ffffff',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                >
                  View All Services <ArrowUpRight size={14} />
                </button>
              </li>
            </ul>
          </div>

          {/* Explore Designs */}
          <div>
            <h4 style={{
              fontSize: '0.92rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: '#ffffff',
              marginBottom: '1.25rem'
            }}>
              Selected Client Work
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem' }}>
              {CATEGORIES_LIST.slice(1, 7).map((cat) => (
                <li key={cat.id}>
                  <button
                    onClick={() => navigateTo('category', { category: cat.id })}
                    style={{
                      color: 'var(--text-muted)',
                      textAlign: 'left',
                      transition: 'color 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                    onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                  >
                    {cat.name} ({cat.count})
                  </button>
                </li>
              ))}
              <li>
                <button
                  onClick={() => navigateTo('explore')}
                  style={{
                    color: '#ffffff',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                >
                  Browse All Architectures <ArrowUpRight size={14} />
                </button>
              </li>
            </ul>
          </div>

          {/* Company & Resources */}
          <div>
            <h4 style={{
              fontSize: '0.92rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: '#ffffff',
              marginBottom: '1.25rem'
            }}>
              Studio & Philosophy
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem' }}>
              <li>
                <button
                  onClick={() => navigateTo('portfolio')}
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  Portfolio & Verified Builds
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('about')}
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  About Karthik C.
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('process')}
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  Our 4-Stage Process
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('pricing')}
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  Milestone Pricing
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('faq')}
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  Frequently Asked Questions
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('privacy')}
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigateTo('terms')}
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div style={{
          paddingTop: '2rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          fontSize: '0.825rem',
          color: 'var(--text-dim)'
        }}>
          <div>
            © 2026 {brandConfig.brandName} • {brandConfig.tagline || 'BEYOND LIMITS'}. All rights reserved. Founded & Engineered by Karthik C.
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <span>Security-First Architecture</span>
            <span>/</span>
            <span>100% Client Code Ownership</span>
            <span>/</span>
            <button
              onClick={() => navigateTo('admin')}
              style={{ color: 'var(--text-dim)', fontSize: '0.8rem', cursor: 'pointer' }}
            >
              Admin Portal
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
