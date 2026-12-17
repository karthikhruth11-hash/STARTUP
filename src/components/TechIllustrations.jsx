import React from 'react';

/**
 * Luxury Pearl White & Champagne Gold inline SVG architecture showcase
 * engineered without fake OS window chrome or repetitive status clutter.
 */
export function HeroTechVisual() {
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: '22px',
        background: 'linear-gradient(155deg, #FFFFFF 0%, #FDFBF7 60%, #F7F1E3 100%)',
        border: '1px solid rgba(200, 162, 74, 0.42)',
        boxShadow: '0 26px 60px -16px rgba(150, 112, 27, 0.22), 0 4px 16px rgba(15, 23, 42, 0.05)',
        padding: '1.35rem',
        overflow: 'hidden'
      }}
    >
      {/* Luxury Executive Header Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '0.85rem',
          marginBottom: '1rem',
          borderBottom: '1px solid rgba(200, 162, 74, 0.25)'
        }}
      >
        <span style={{ fontSize: '0.76rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0F172A' }}>
          KARVAN Enterprise Blueprint
        </span>
        <span
          style={{
            fontSize: '0.7rem',
            fontWeight: 800,
            color: '#96701B',
            background: '#F8F2E4',
            border: '1px solid rgba(200, 162, 74, 0.45)',
            padding: '0.2rem 0.65rem',
            borderRadius: '9999px'
          }}
        >
          ● 24/7 AI &amp; Cloud Sync
        </span>
      </div>

      {/* Inline Architecture SVG Diagram */}
      <svg
        viewBox="0 0 560 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: 'auto', display: 'block' }}
        aria-label="KARVAN White and Gold Full-Stack & AI Architecture"
      >
        <defs>
          <linearGradient id="kvGoldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#96701B" />
          </linearGradient>
          <linearGradient id="kvIvoryCard" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#FDFBF7" />
          </linearGradient>
        </defs>

        {/* Subtle Champagne Architectural Grid */}
        <path d="M0 80 H560 M0 160 H560 M0 240 H560 M140 0 V320 M280 0 V320 M420 0 V320" stroke="#C8A24A" strokeOpacity="0.11" />

        {/* Connection Curves */}
        <path d="M165 88 C215 88, 215 160, 245 160" stroke="url(#kvGoldGrad)" strokeWidth="2.2" strokeDasharray="5 4" />
        <path d="M165 232 C215 232, 215 160, 245 160" stroke="url(#kvGoldGrad)" strokeWidth="2.2" strokeDasharray="5 4" />
        <path d="M315 160 C350 160, 355 88, 395 88" stroke="#C8A24A" strokeWidth="2.2" />
        <path d="M315 160 C350 160, 355 232, 395 232" stroke="#96701B" strokeWidth="2.2" />

        {/* Left Top Node: Web & Mobile UI */}
        <rect x="20" y="42" width="145" height="92" rx="14" fill="url(#kvIvoryCard)" stroke="#C8A24A" strokeOpacity="0.55" />
        <rect x="34" y="56" width="28" height="28" rx="8" fill="#F8F2E4" stroke="#C8A24A" strokeWidth="1.2" />
        <path d="M42 70 L47 75 L55 65" stroke="#96701B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="72" y="69" fill="#0F172A" fontSize="12" fontWeight="800" fontFamily="Outfit, sans-serif">Frontend UI</text>
        <text x="72" y="84" fill="#64748B" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">React • Mobile</text>
        <rect x="34" y="96" width="116" height="8" rx="4" fill="#EFE7D4" />
        <rect x="34" y="96" width="102" height="8" rx="4" fill="url(#kvGoldGrad)" />
        <text x="34" y="122" fill="#96701B" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">LCP: 0.6s • 99/100</text>

        {/* Left Bottom Node: Security & Cloud */}
        <rect x="20" y="186" width="145" height="92" rx="14" fill="url(#kvIvoryCard)" stroke="#C8A24A" strokeOpacity="0.55" />
        <rect x="34" y="200" width="28" height="28" rx="8" fill="#F8F2E4" stroke="#C8A24A" strokeWidth="1.2" />
        <path d="M48 206 L56 210 V216 C56 221 52 224 48 226 C44 224 40 221 40 216 V210 Z" stroke="#96701B" strokeWidth="1.6" />
        <text x="72" y="213" fill="#0F172A" fontSize="12" fontWeight="800" fontFamily="Outfit, sans-serif">WAF &amp; Cloud</text>
        <text x="72" y="228" fill="#64748B" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">TLS • SQLi Guard</text>
        <rect x="34" y="242" width="116" height="20" rx="6" fill="#0F172A" />
        <text x="44" y="256" fill="#EAD18A" fontSize="10" fontFamily="JetBrains Mono, monospace">Zero-Trust ✓</text>

        {/* Center Core Node */}
        <circle cx="280" cy="160" r="46" fill="#0F172A" stroke="url(#kvGoldGrad)" strokeWidth="2.8" />
        <circle cx="280" cy="160" r="56" stroke="#C8A24A" strokeOpacity="0.35" strokeDasharray="4 4" />
        <text x="280" y="156" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800" fontFamily="Outfit, sans-serif">KARVAN</text>
        <text x="280" y="172" textAnchor="middle" fill="#EAD18A" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">CORE API</text>

        {/* Right Top Node: AI & ML */}
        <rect x="395" y="42" width="145" height="92" rx="14" fill="url(#kvIvoryCard)" stroke="#C8A24A" strokeOpacity="0.55" />
        <circle cx="423" cy="70" r="14" fill="#F8F2E4" stroke="#C8A24A" strokeWidth="1.2" />
        <circle cx="423" cy="70" r="5" fill="#96701B" />
        <text x="446" y="69" fill="#0F172A" fontSize="12" fontWeight="800" fontFamily="Outfit, sans-serif">AI &amp; ML Ops</text>
        <text x="446" y="84" fill="#64748B" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">Concierge • Scorer</text>
        <rect x="409" y="98" width="116" height="22" rx="6" fill="#F8F2E4" stroke="#D4AF37" strokeOpacity="0.5" />
        <text x="418" y="113" fill="#96701B" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">24/7 Automated</text>

        {/* Right Bottom Node: Payments & DB */}
        <rect x="395" y="186" width="145" height="92" rx="14" fill="url(#kvIvoryCard)" stroke="#C8A24A" strokeOpacity="0.55" />
        <rect x="409" y="200" width="28" height="28" rx="8" fill="#ECFDF5" stroke="#10B981" strokeWidth="1.2" />
        <text x="423" y="219" textAnchor="middle" fill="#059669" fontSize="13" fontWeight="800" fontFamily="Outfit, sans-serif">₹</text>
        <text x="446" y="213" fill="#0F172A" fontSize="12" fontWeight="800" fontFamily="Outfit, sans-serif">SQLite &amp; Pay</text>
        <text x="446" y="228" fill="#64748B" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">Server Verified</text>
        <rect x="409" y="242" width="116" height="20" rx="6" fill="#0F172A" />
        <text x="419" y="256" fill="#EAD18A" fontSize="9.5" fontFamily="JetBrains Mono, monospace">100% Ownership</text>
      </svg>

      {/* Bottom Telemetry Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '0.65rem',
          marginTop: '0.95rem',
          paddingTop: '0.9rem',
          borderTop: '1px solid rgba(200, 162, 74, 0.25)',
          fontSize: '0.75rem'
        }}
      >
        <div>
          <div style={{ color: '#64748B', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>Architecture</div>
          <div style={{ color: '#0F172A', fontWeight: 800 }}>Full-Stack + AI</div>
        </div>
        <div>
          <div style={{ color: '#64748B', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>Code Rights</div>
          <div style={{ color: '#96701B', fontWeight: 800 }}>100% Client Owned</div>
        </div>
        <div>
          <div style={{ color: '#64748B', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>Delivery</div>
          <div style={{ color: '#0F172A', fontWeight: 800 }}>3 – 14 Days</div>
        </div>
      </div>
    </div>
  );
}

export function TechCategoryGraphic({ category = 'web', title = 'KARVAN Architecture' }) {
  const palette = {
    'ai-chatbots': { from: '#C8A24A', to: '#EAD18A', label: 'AI & COGNITIVE SYSTEMS' },
    'business-textile': { from: '#96701B', to: '#D4AF37', label: 'COMMERCE & RETAIL' },
    'web-applications': { from: '#0F172A', to: '#C8A24A', label: 'SAAS & WEB APPS' },
    'mobile-apps': { from: '#96701B', to: '#F3DE9D', label: 'ANDROID & iOS APPS' },
    'creative-portfolios': { from: '#B58927', to: '#EAD18A', label: 'FLAGSHIP PORTFOLIOS' },
    cybersecurity: { from: '#0F172A', to: '#D4AF37', label: 'SECURITY & WAF' }
  }[category] || { from: '#96701B', to: '#D4AF37', label: 'DIGITAL ENGINEERING' };

  return (
    <svg
      viewBox="0 0 400 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', height: '100%', display: 'block', background: '#0F172A' }}
      aria-label={title}
    >
      <defs>
        <linearGradient id={`grad-${category}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.from} stopOpacity="0.28" />
          <stop offset="100%" stopColor={palette.to} stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill="#0F172A" />
      <rect width="400" height="200" fill={`url(#grad-${category})`} />
      <path d="M0 50 H400 M0 100 H400 M0 150 H400 M100 0 V200 M200 0 V200 M300 0 V200" stroke="#C8A24A" strokeOpacity="0.1" />
      <circle cx="320" cy="48" r="70" fill={palette.to} fillOpacity="0.14" />
      <rect x="28" y="34" width="210" height="118" rx="12" fill="#FFFFFF" stroke="#C8A24A" strokeOpacity="0.45" />
      <rect x="42" y="48" width="58" height="8" rx="4" fill={palette.to} />
      <rect x="42" y="66" width="160" height="10" rx="5" fill="#F1EDE3" />
      <rect x="42" y="84" width="130" height="10" rx="5" fill="#F1EDE3" />
      <rect x="42" y="108" width="76" height="26" rx="7" fill={palette.from} />
      <rect x="126" y="108" width="76" height="26" rx="7" fill="#FDFBF7" stroke="#C8A24A" />
      <rect x="256" y="54" width="116" height="92" rx="12" fill="#FFFFFF" stroke="#C8A24A" strokeOpacity="0.5" />
      <circle cx="314" cy="90" r="18" fill="#F8F2E4" stroke="#C8A24A" strokeWidth="1.5" />
      <path d="M306 90 L312 96 L323 84" stroke="#96701B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="314" y="128" textAnchor="middle" fill="#0F172A" fontSize="8.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
        {palette.label}
      </text>
    </svg>
  );
}
