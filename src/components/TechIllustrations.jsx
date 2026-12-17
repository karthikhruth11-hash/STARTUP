import React from 'react';

/**
 * Clean, lightweight, high-resolution inline SVG technology illustrations
 * aligned with KAVRON's Midnight Navy (#0B1220), Royal Blue (#2563EB), and Electric Cyan (#22D3EE) palette.
 */
export function HeroTechVisual() {
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: '20px',
        background: 'linear-gradient(145deg, rgba(17, 24, 39, 0.95) 0%, rgba(11, 18, 32, 0.98) 100%)',
        border: '1px solid rgba(37, 99, 235, 0.3)',
        boxShadow: '0 28px 65px -15px rgba(2, 6, 23, 0.85), 0 0 40px rgba(37, 99, 235, 0.18)',
        padding: '1.35rem',
        overflow: 'hidden'
      }}
    >
      {/* Top Window Chrome */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '0.9rem',
          marginBottom: '1.1rem',
          borderBottom: '1px solid rgba(148, 163, 184, 0.14)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#EF4444' }} />
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#F59E0B' }} />
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#10B981' }} />
          <span style={{ marginLeft: '0.5rem', fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#94A3B8' }}>
            kavron.engine / production-stack
          </span>
        </div>
        <span
          style={{
            fontSize: '0.7rem',
            fontWeight: 700,
            color: '#22D3EE',
            background: 'rgba(34, 211, 238, 0.1)',
            border: '1px solid rgba(34, 211, 238, 0.3)',
            padding: '0.18rem 0.6rem',
            borderRadius: '9999px'
          }}
        >
          ● 99.9% Uptime SLA
        </span>
      </div>

      {/* Inline Architecture SVG Diagram */}
      <svg
        viewBox="0 0 560 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: 'auto', display: 'block' }}
        aria-label="KAVRON Full-Stack & AI Architecture Illustration"
      >
        <defs>
          <linearGradient id="kvBlueGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
          <linearGradient id="kvPanelGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E293B" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Subtle Grid */}
        <path d="M0 80 H560 M0 160 H560 M0 240 H560 M140 0 V320 M280 0 V320 M420 0 V320" stroke="#94A3B8" strokeOpacity="0.07" />

        {/* Connection Curves */}
        <path d="M165 88 C215 88, 215 160, 245 160" stroke="url(#kvBlueGrad)" strokeWidth="2.2" strokeDasharray="5 4" />
        <path d="M165 232 C215 232, 215 160, 245 160" stroke="url(#kvBlueGrad)" strokeWidth="2.2" strokeDasharray="5 4" />
        <path d="M315 160 C350 160, 355 88, 395 88" stroke="#22D3EE" strokeWidth="2.2" />
        <path d="M315 160 C350 160, 355 232, 395 232" stroke="#2563EB" strokeWidth="2.2" />

        {/* Left Top Node: Web & Mobile UI */}
        <rect x="20" y="42" width="145" height="92" rx="14" fill="url(#kvPanelGrad)" stroke="#2563EB" strokeOpacity="0.45" />
        <rect x="34" y="56" width="28" height="28" rx="8" fill="#2563EB" fillOpacity="0.2" stroke="#60A5FA" strokeWidth="1.2" />
        <path d="M42 70 L47 75 L55 65" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="72" y="69" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="Outfit, sans-serif">Frontend UI</text>
        <text x="72" y="84" fill="#94A3B8" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">React • Mobile</text>
        <rect x="34" y="96" width="116" height="8" rx="4" fill="#1E293B" />
        <rect x="34" y="96" width="94" height="8" rx="4" fill="url(#kvBlueGrad)" />
        <text x="34" y="122" fill="#22D3EE" fontSize="10" fontFamily="JetBrains Mono, monospace">LCP: 0.6s • 99/100</text>

        {/* Left Bottom Node: Security & Cloud */}
        <rect x="20" y="186" width="145" height="92" rx="14" fill="url(#kvPanelGrad)" stroke="#22D3EE" strokeOpacity="0.4" />
        <rect x="34" y="200" width="28" height="28" rx="8" fill="#22D3EE" fillOpacity="0.16" stroke="#22D3EE" strokeWidth="1.2" />
        <path d="M48 206 L56 210 V216 C56 221 52 224 48 226 C44 224 40 221 40 216 V210 Z" stroke="#22D3EE" strokeWidth="1.6" />
        <text x="72" y="213" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="Outfit, sans-serif">WAF &amp; Cloud</text>
        <text x="72" y="228" fill="#94A3B8" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">SSL • SQLi Guard</text>
        <rect x="34" y="242" width="116" height="20" rx="6" fill="#0B1220" stroke="#334155" />
        <text x="44" y="256" fill="#10B981" fontSize="10" fontFamily="JetBrains Mono, monospace">TLS 1.3 Verified ✓</text>

        {/* Center Core Node: KAVRON Engine */}
        <circle cx="280" cy="160" r="46" fill="#0B1220" stroke="url(#kvBlueGrad)" strokeWidth="2.5" />
        <circle cx="280" cy="160" r="56" stroke="#22D3EE" strokeOpacity="0.2" strokeDasharray="4 4" />
        <text x="280" y="156" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800" fontFamily="Outfit, sans-serif">KAVRON</text>
        <text x="280" y="172" textAnchor="middle" fill="#22D3EE" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">CORE API</text>

        {/* Right Top Node: AI & Automation */}
        <rect x="395" y="42" width="145" height="92" rx="14" fill="url(#kvPanelGrad)" stroke="#22D3EE" strokeOpacity="0.45" />
        <circle cx="423" cy="70" r="14" fill="#2563EB" fillOpacity="0.22" stroke="#22D3EE" strokeWidth="1.2" />
        <circle cx="423" cy="70" r="5" fill="#22D3EE" />
        <text x="446" y="69" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="Outfit, sans-serif">AI Agents</text>
        <text x="446" y="84" fill="#94A3B8" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">Multi-LLM • RAG</text>
        <rect x="409" y="98" width="116" height="22" rx="6" fill="#0B1220" stroke="#1E3A8A" />
        <text x="418" y="113" fill="#60A5FA" fontSize="9.5" fontFamily="JetBrains Mono, monospace">24/7 Smart Ops</text>

        {/* Right Bottom Node: Payments & DB */}
        <rect x="395" y="186" width="145" height="92" rx="14" fill="url(#kvPanelGrad)" stroke="#2563EB" strokeOpacity="0.45" />
        <rect x="409" y="200" width="28" height="28" rx="8" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeWidth="1.2" />
        <text x="423" y="219" textAnchor="middle" fill="#10B981" fontSize="13" fontWeight="800" fontFamily="Outfit, sans-serif">₹</text>
        <text x="446" y="213" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="Outfit, sans-serif">SQLite &amp; Pay</text>
        <text x="446" y="228" fill="#94A3B8" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">Server Verified</text>
        <rect x="409" y="242" width="116" height="20" rx="6" fill="#0B1220" stroke="#334155" />
        <text x="419" y="256" fill="#93C5FD" fontSize="9.5" fontFamily="JetBrains Mono, monospace">100% Ownership</text>
      </svg>

      {/* Bottom Telemetry Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '0.65rem',
          marginTop: '0.95rem',
          paddingTop: '0.9rem',
          borderTop: '1px solid rgba(148, 163, 184, 0.14)',
          fontSize: '0.75rem'
        }}
      >
        <div>
          <div style={{ color: '#64748B', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Architecture</div>
          <div style={{ color: '#FFFFFF', fontWeight: 700 }}>Full-Stack + AI</div>
        </div>
        <div>
          <div style={{ color: '#64748B', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Code Rights</div>
          <div style={{ color: '#22D3EE', fontWeight: 700 }}>100% Client Owned</div>
        </div>
        <div>
          <div style={{ color: '#64748B', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Delivery</div>
          <div style={{ color: '#FFFFFF', fontWeight: 700 }}>3 – 14 Days</div>
        </div>
      </div>
    </div>
  );
}

export function TechCategoryGraphic({ category = 'web', title = 'KAVRON Architecture' }) {
  const palette = {
    'ai-chatbots': { from: '#2563EB', to: '#22D3EE', label: 'AI & COGNITIVE SYSTEMS' },
    'business-textile': { from: '#1D4ED8', to: '#38BDF8', label: 'COMMERCE & RETAIL' },
    'web-applications': { from: '#2563EB', to: '#6366F1', label: 'SAAS & WEB APPS' },
    'mobile-apps': { from: '#0284C7', to: '#22D3EE', label: 'ANDROID & iOS APPS' },
    'creative-portfolios': { from: '#1E40AF', to: '#60A5FA', label: 'FLAGSHIP PORTFOLIOS' },
    cybersecurity: { from: '#0F172A', to: '#22D3EE', label: 'SECURITY & WAF' }
  }[category] || { from: '#2563EB', to: '#22D3EE', label: 'DIGITAL ENGINEERING' };

  return (
    <svg
      viewBox="0 0 400 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', height: '100%', display: 'block', background: '#0B1220' }}
      aria-label={title}
    >
      <defs>
        <linearGradient id={`grad-${category}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.from} stopOpacity="0.32" />
          <stop offset="100%" stopColor={palette.to} stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill="#0B1220" />
      <rect width="400" height="200" fill={`url(#grad-${category})`} />
      <path d="M0 50 H400 M0 100 H400 M0 150 H400 M100 0 V200 M200 0 V200 M300 0 V200" stroke="#94A3B8" strokeOpacity="0.08" />
      <circle cx="320" cy="48" r="70" fill={palette.to} fillOpacity="0.12" />
      <rect x="28" y="34" width="210" height="118" rx="12" fill="#111827" fillOpacity="0.92" stroke="#334155" />
      <rect x="42" y="48" width="58" height="8" rx="4" fill={palette.to} />
      <rect x="42" y="66" width="160" height="10" rx="5" fill="#1E293B" />
      <rect x="42" y="84" width="130" height="10" rx="5" fill="#1E293B" />
      <rect x="42" y="108" width="76" height="26" rx="7" fill={palette.from} />
      <rect x="126" y="108" width="76" height="26" rx="7" fill="#0B1220" stroke="#334155" />
      <rect x="256" y="54" width="116" height="92" rx="12" fill="#111827" fillOpacity="0.92" stroke="#2563EB" strokeOpacity="0.5" />
      <circle cx="314" cy="90" r="18" fill="#2563EB" fillOpacity="0.22" stroke="#22D3EE" strokeWidth="1.5" />
      <path d="M306 90 L312 96 L323 84" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="314" y="128" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        {palette.label}
      </text>
    </svg>
  );
}
