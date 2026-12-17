import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Cpu,
  Film,
  GraduationCap,
  Layers,
  Mic,
  Scissors,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wrench
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/apiClient';
import AiServiceRequestForm from '../components/ai-studio/AiServiceRequestForm';

const SERVICE_DIVISIONS = [
  {
    code: 'A',
    category: 'AI Video Generation',
    mode: 'AI_SERVICE',
    icon: Film,
    accent: '#22D3EE',
    title: 'AI Video Generation',
    summary: 'Commercial-grade text-to-video and image-to-video campaigns tailored to duration, aspect ratio, style, resolution, voiceover, and soundtrack.',
    items: [
      'Text-to-Video & Image-to-Video Generation',
      'AI Advertisement, Promotional & Business Videos',
      'AI Product & Explainer / Presentation Videos',
      'AI Cinematic Scenes & Custom AI Animation',
      'YouTube Videos, Shorts & Instagram Reels'
    ]
  },
  {
    code: 'B',
    category: 'AI Video Editing',
    mode: 'AI_SERVICE',
    icon: Scissors,
    accent: '#38bdf8',
    title: 'AI Video Editing',
    summary: 'Precision post-production blending AI cleanup, voice syncing, scene detection, and multi-format resizing with human QA.',
    items: [
      'AI Video Editing, Background & Object Removal',
      'Multilingual Subtitles, Captions & AI Voice Sync',
      'Noise Removal, Audio Cleanup & Color Correction',
      'Scene Detection, Resizing (9:16 / 16:9 / 1:1)',
      'Long-to-Short Repurposing & Promotional Reels'
    ]
  },
  {
    code: 'C',
    category: 'AI Image Generation',
    mode: 'AI_SERVICE',
    icon: Camera,
    accent: '#818cf8',
    title: 'AI Image Generation & Photography',
    summary: 'Controlled brand imagery, commercial mockups, studio portraits, thumbnails, and background retouching without generic artifacts.',
    items: [
      'AI Brand Images, Marketing Banners & Ads',
      'AI Product Photography & E-Commerce Mockups',
      'AI Portraits, Concept Art & Background Replacement',
      'Thumbnail Creation, Upscaling & Image Restoration'
    ]
  },
  {
    code: 'D',
    category: 'AI Prompt Engineering',
    mode: 'AI_SERVICE',
    icon: Terminal,
    accent: '#34d399',
    title: 'AI Prompt Engineering',
    summary: 'Structured, repeatable prompt systems available in Starter, Professional, and Enterprise Custom AI Prompt System tiers.',
    items: [
      'Custom Image, Video & Writing Prompt Packs',
      'Business, Marketing & Developer Coding Prompts',
      'Chatbot / Agent System Instructions & Guardrails',
      'Workflow Prompt Optimization & JSON Schema Enforcement'
    ]
  },
  {
    code: 'E',
    category: 'AI Tool Troubleshooting',
    mode: 'TROUBLESHOOTING',
    icon: Wrench,
    accent: '#fbbf24',
    title: 'AI Tools Setup, Help & Troubleshooting',
    summary: 'Direct debugging for broken prompts, API/webhook errors, tool selection, workflow setup, and quality bottlenecks.',
    items: [
      'Diagnose AI Tool Errors & Broken Prompt Outputs',
      'Setup Workflows Across Verified AI Platforms',
      'Tool Comparison Based on Real Budget & Requirements',
      'Structured Issue Triage, Reproduction & Resolution'
    ]
  },
  {
    code: 'F',
    category: 'AI Automation',
    mode: 'AI_SERVICE',
    icon: Bot,
    accent: '#60a5fa',
    title: 'AI Automation, Chatbots & Custom Agents',
    summary: 'Production AI integrations connected safely to your customer support, documents, CRM, WhatsApp/Email, or internal tools.',
    items: [
      'Website & WhatsApp AI Chatbot Integration',
      'Customer Support, Lead Qualification & Email Automation',
      'Document / Knowledge Base Q&A Systems (RAG)',
      'AI Workflow Integration & Custom Agent Tooling'
    ]
  },
  {
    code: 'G',
    category: 'AI Voice & Audio',
    mode: 'AI_SERVICE',
    icon: Mic,
    accent: '#c084fc',
    title: 'AI Voice & Audio Services',
    summary: 'Commercial voiceovers, podcast cleanup, multilingual dubbing, and consent-verified audio production.',
    items: [
      'Licensed AI Voiceovers & Ad Narration',
      'Multilingual Dubbing & Script-Synced Audio',
      'Podcast Noise Removal & Studio Mastering',
      'Voice Likeness Only With Written Owner Consent'
    ]
  },
  {
    code: 'H',
    category: 'AI Training & Consultation',
    mode: 'AI_SERVICE',
    icon: GraduationCap,
    accent: '#2dd4bf',
    title: 'AI Training, Research & Consultation',
    summary: 'Vendor-neutral strategic guidance on selecting realistic AI tools, auditing workflows, and training teams.',
    items: [
      '1-on-1 Business AI Consultation & ROI Roadmap',
      'Corporate Team AI Productivity Workshops',
      'Honest AI Tool Selection & Limitation Review',
      'Custom Workflow Architecture Advisory'
    ]
  }
];

export default function AiStudioPage() {
  const { currentUser, navigateTo } = useApp();
  const [selectedCategory, setSelectedCategory] = useState('AI Video Generation');
  const [formMode, setFormMode] = useState('AI_SERVICE');
  const [integrationStatus, setIntegrationStatus] = useState(null);
  const formRef = useRef(null);

  useEffect(() => {
    let active = true;
    apiRequest('/api/ai-studio/status', { method: 'GET' })
      .then((res) => {
        if (active && res?.integrations) setIntegrationStatus(res.integrations);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSelectDivision = (category, mode) => {
    setSelectedCategory(category);
    setFormMode(mode);
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0B1220', paddingTop: '108px', paddingBottom: '5rem' }}>
      <div className="container">
        {/* Hero Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(17,24,39,0.96) 0%, rgba(11,18,32,0.98) 65%, rgba(37,99,235,0.18) 100%)',
            border: '1px solid rgba(34, 211, 238, 0.22)',
            borderRadius: '24px',
            padding: '2.75rem 2.25rem',
            marginBottom: '2.5rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center' }}>
            <div style={{ maxWidth: '760px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.3rem 0.85rem',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(34, 211, 238, 0.12)',
                  border: '1px solid rgba(34, 211, 238, 0.35)',
                  color: '#22D3EE',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  marginBottom: '1rem'
                }}
              >
                <Sparkles size={13} /> KAVRON AI SOLUTIONS & CREATIVE STUDIO
              </span>
              <h1 style={{ color: '#FFFFFF', fontSize: 'clamp(1.85rem, 3.6vw, 2.85rem)', lineHeight: 1.15, marginBottom: '0.85rem' }}>
                Managed AI Video, Image, Prompt Engineering & Technical Solutions
              </h1>
              <p style={{ color: '#94a3b8', fontSize: '1.02rem', lineHeight: 1.65, marginBottom: '1.35rem' }}>
                Submit your creative brief or AI tool issue. Every engagement is individually audited by our lead Administrator for realistic tool feasibility, custom commercial payment terms, transparent external tool costs, and verified final delivery.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handleSelectDivision('AI Video Generation', 'AI_SERVICE')}
                  className="btn btn-primary"
                  style={{ gap: '0.45rem' }}
                >
                  Request an AI Service <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectDivision('AI Tool Troubleshooting', 'TROUBLESHOOTING')}
                  className="btn btn-secondary"
                  style={{ gap: '0.45rem' }}
                >
                  <Wrench size={15} /> Report AI Tool Issue
                </button>
                {currentUser && (
                  <button type="button" onClick={() => navigateTo('dashboard')} className="btn btn-outline">
                    My AI Services ({currentUser.role})
                  </button>
                )}
              </div>
            </div>

            {/* Honest Operational Transparency Box */}
            <div
              style={{
                flex: '1 1 260px',
                maxWidth: '340px',
                backgroundColor: 'rgba(11, 18, 32, 0.85)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '16px',
                padding: '1.25rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#22D3EE', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.75rem' }}>
                <ShieldCheck size={16} /> Execution & Verification Standard
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.8rem', color: '#cbd5e1' }}>
                <li><CheckCircle2 size={13} color="#10b981" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} /> Human-managed feasibility & tool selection</li>
                <li><CheckCircle2 size={13} color="#10b981" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} /> Custom quotes (no hidden subscription markups)</li>
                <li><CheckCircle2 size={13} color="#10b981" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} /> Versioned previews (v1, v2, Final) & revisions</li>
                <li><CheckCircle2 size={13} color="#10b981" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} /> Honest AI capability & tool-limitation notices</li>
              </ul>
              {integrationStatus && (
                <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: '0.74rem', color: '#64748b' }}>
                  Workflow Mode: <strong style={{ color: '#94a3b8' }}>Admin-Managed Curated Studio</strong>
                  {integrationStatus.openaiConfigured || integrationStatus.geminiConfigured ? ' • Assisted API active' : ''}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 8 Service Divisions Grid (A - H) */}
        <div style={{ marginBottom: '3.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ color: '#FFFFFF', fontSize: '1.55rem', margin: 0 }}>
              <Layers size={20} style={{ verticalAlign: 'middle', color: '#22D3EE', marginRight: '0.5rem' }} />
              AI Service Divisions (A – H)
            </h2>
            <span style={{ color: '#64748b', fontSize: '0.84rem' }}>Click any division to pre-fill the service request form below</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
            {SERVICE_DIVISIONS.map((div) => {
              const Icon = div.icon;
              return (
                <div
                  key={div.code}
                  style={{
                    backgroundColor: '#111827',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '18px',
                    padding: '1.5rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '1rem'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '12px',
                          backgroundColor: 'rgba(37, 99, 235, 0.14)',
                          border: `1px solid ${div.accent}44`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: div.accent
                        }}
                      >
                        <Icon size={20} />
                      </div>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: div.accent, fontFamily: 'var(--font-mono)' }}>
                        DIVISION {div.code}
                      </span>
                    </div>
                    <h3 style={{ color: '#FFFFFF', fontSize: '1.15rem', marginBottom: '0.5rem' }}>{div.title}</h3>
                    <p style={{ color: '#94a3b8', fontSize: '0.84rem', lineHeight: 1.55, marginBottom: '0.85rem' }}>{div.summary}</p>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {div.items.map((item) => (
                        <li key={item} style={{ fontSize: '0.8rem', color: '#cbd5e1', display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                          <Cpu size={12} color={div.accent} style={{ flexShrink: 0, marginTop: '0.2rem' }} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectDivision(div.category, div.mode)}
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'space-between', borderColor: 'rgba(255,255,255,0.12)' }}
                  >
                    <span>{div.mode === 'TROUBLESHOOTING' ? 'Open Technical Support Ticket' : `Request ${div.title}`}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Request & Support Form */}
        <div ref={formRef}>
          <AiServiceRequestForm initialCategory={selectedCategory} initialMode={formMode} />
        </div>
      </div>
    </div>
  );
}
