import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Mail, Phone, MapPin, Sparkles, Send, CheckCircle2, Clock, ShieldCheck, MessageCircle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { BUSINESS_CONFIG } from '../config/businessConfig';

export default function ContactPage() {
  const { brandConfig, createEnquiry, startInboundSupportCall } = useApp();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('New Project Enquiry');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !email || !message) return;

    setIsSubmitting(true);
    setTimeout(() => {
      createEnquiry({
        name,
        email,
        phone,
        company: "Direct Contact Form",
        projectType: [subject],
        budget: "Flexible",
        timeline: "As soon as possible",
        description: message
      });

      try {
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      } catch (err) {}

      setIsSubmitting(false);
      setIsSent(true);
    }, 600);
  };

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Header */}
        <div style={{ textAlign: 'center', maxWidth: '750px', margin: '0 auto 4rem auto' }}>
          <span className="badge badge-primary" style={{ marginBottom: '1rem' }}>
            Direct Founder Communication
          </span>
          <h1 style={{
            fontSize: 'clamp(2.4rem, 5vw, 3.5rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: '1rem'
          }}>
            Let's Discuss Your Project
          </h1>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Have a project in mind, need a tailored quotation, or want to build a custom website or application? Founder & Architect Karthik C. is ready to assist.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '3rem',
          alignItems: 'flex-start'
        }}>
          {/* Left: Contact Info & Guarantees */}
          <div>
            <h2 style={{ fontSize: '1.8rem', color: '#fff', marginBottom: '1rem' }}>
              Direct Founder Advisory
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.98rem', lineHeight: 1.6, marginBottom: '2rem' }}>
              You communicate directly with Founder & Full-Stack Architect Karthik C. No salespeople, no middlemen — just real software architecture, customized delivery, and dedicated engineering.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(99, 102, 241, 0.15)',
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary-light)'
                }}>
                  <Mail size={20} />
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Official Business Email
                  </div>
                  <a href={`mailto:${BUSINESS_CONFIG.email}`} style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', textDecoration: 'none' }}>
                    {BUSINESS_CONFIG.email}
                  </a>
                </div>
              </div>

              {/* Direct In-Website Live Chat Concierge */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(99, 102, 241, 0.15)',
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#818cf8',
                  flexShrink: 0
                }}>
                  <MessageCircle size={20} />
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Direct In-Website Live Chat
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>
                      Live with Architect Karthik C.
                    </span>
                    <span className="badge badge-emerald" style={{ fontSize: '0.7rem' }}>
                      ● Online Now
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.2rem' }}>
                    Prefer not using WhatsApp? Chat right here on the website via text or voice note using the bottom-right widget!
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(37, 211, 102, 0.15)',
                  border: '1px solid rgba(37, 211, 102, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#25D366'
                }}>
                  <Phone size={20} />
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Business Phone & Dedicated AI Voice Helpline
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <a href={`tel:${BUSINESS_CONFIG.phone.replace(/\s+/g, '')}`} style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', textDecoration: 'none' }}>
                      {BUSINESS_CONFIG.phone}
                    </a>
                    <button
                      onClick={startInboundSupportCall}
                      className="badge"
                      style={{
                        backgroundColor: '#2563eb',
                        color: '#fff',
                        fontWeight: 800,
                        fontSize: '0.7rem',
                        padding: '0.2rem 0.6rem',
                        borderRadius: '4px',
                        border: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      📞 Call AI Voice Assistant
                    </button>
                    <a
                      href={BUSINESS_CONFIG.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="badge"
                      style={{
                        backgroundColor: '#25D366',
                        color: '#000',
                        fontWeight: 800,
                        fontSize: '0.7rem',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        textDecoration: 'none'
                      }}
                    >
                      Chat on WhatsApp ↗
                    </a>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#93c5fd', marginTop: '0.25rem' }}>
                    Speak naturally in Telugu (తెలుగు), Hindi (हिन्दी), or English with our automated AI assistant.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#10b981'
                }}>
                  <MapPin size={20} />
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Service Area & Operations
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: '#fff' }}>
                    {BUSINESS_CONFIG.location}
                  </div>
                </div>
              </div>
            </div>

            {/* Response time badge */}
            <div style={{
              padding: '1.25rem',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 'var(--radius-lg)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#10b981', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                <Clock size={16} /> 12-Hour SLA Response Time
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Karthik C. personally reviews every project inquiry and responds with an initial technical assessment and quote within 12 business hours.
              </p>
            </div>
          </div>

          {/* Right: Functional Contact Form */}
          <div style={{
            backgroundColor: '#0c111e',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)'
          }}>
            {isSent ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  color: '#10b981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.5rem auto'
                }}>
                  <CheckCircle2 size={32} />
                </div>
                <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '0.5rem' }}>
                  Message Sent Successfully!
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '2rem' }}>
                  Thank you, <strong>{name}</strong>. Your message has been logged in our development dispatch queue. We will contact you at <strong>{email}</strong> shortly.
                </p>
                <button
                  onClick={() => { setIsSent(false); setMessage(''); }}
                  className="btn btn-secondary btn-sm"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '0.5rem' }}>
                  Send a Direct Message
                </h3>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                  Provide your project overview and we will reply with an estimate.
                </p>

                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. David Sterling"
                    className="form-control"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="david@company.com"
                      className="form-control"
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Phone (optional)</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (555) 012-3456"
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Project Focus / Subject</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="form-control"
                  >
                    <option>Website Creation / Redesign</option>
                    <option>Custom Web Application / Dashboard</option>
                    <option>Mobile App Development (iOS/Android)</option>
                    <option>E-Commerce Storefront</option>
                    <option>AI Chatbot & Knowledge Base</option>
                    <option>General Architecture Consultation</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">How can we help your business? *</label>
                  <textarea
                    required
                    rows="4"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Briefly describe your requirements, key features, target deadline, or reference websites..."
                    className="form-control"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '0.85rem' }}
                >
                  <Send size={15} /> {isSubmitting ? 'Dispatching Message...' : 'Send Message to Team'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
