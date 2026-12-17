import React, { useState } from 'react';
import { 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  ExternalLink, 
  Code2, 
  Play, 
  Download, 
  Smartphone, 
  Trophy, 
  Film, 
  Dna,
  Server,
  Layers,
  Radio,
  Cpu,
  Heart,
  TrendingUp,
  Scale,
  Music,
  Briefcase,
  Building2,
  Calendar,
  Shield,
  Zap,
  Sliders,
  Clock,
  Compass
} from 'lucide-react';

export default function GenericDistinctDemo({ template, accentColor, onCustomize }) {
  // ==========================================
  // 1. EXECUTIVE FINTECH QUANT (Marcus Vance)
  // ==========================================
  if (template.archetype === 'executive-navy' || template.id.includes('fintech')) {
    return (
      <div style={{ backgroundColor: '#070b16', color: '#f8fafc', fontFamily: "'Plus Jakarta Sans', sans-serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(251, 191, 36, 0.2)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fbbf24', letterSpacing: '-0.02em' }}>MARCUS VANCE ADVISORY</div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8', letterSpacing: '0.15em', marginTop: '2px' }}>QUANTITATIVE STRATEGY & HIGH-FREQUENCY EXECUTION</div>
          </div>
          <button 
            onClick={onCustomize} 
            style={{ 
              backgroundColor: '#fbbf24', 
              color: '#070b16', 
              border: 'none', 
              padding: '0.55rem 1.25rem', 
              borderRadius: '6px', 
              fontWeight: 800, 
              cursor: 'pointer',
              fontSize: '0.85rem'
            }}
          >
            Order This Fintech Website (${template.price})
          </button>
        </header>

        {/* Hero Banner */}
        <div style={{ backgroundColor: '#0d162a', border: '1px solid rgba(251, 191, 36, 0.3)', borderRadius: '14px', padding: '2.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#fbbf24', fontWeight: 700, letterSpacing: '0.1em', marginBottom: '0.75rem' }}>
            <TrendingUp size={16} /> $1.8B+ INSTITUTIONAL ASSETS ADVISED • SHARPE RATIO 2.84
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#fff', margin: '0 0 1rem 0', lineHeight: 1.15 }}>
            Algorithmic Alpha & Volatility Architecture
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '1.05rem', maxWidth: '640px', lineHeight: 1.6 }}>
            Advising tier-1 sovereign wealth funds and multi-strategy desks on execution microstructure, statistical arbitrage, and dark liquidity routing.
          </p>
        </div>

        {/* Key Metrics Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
          {template.demoContent.stats.map((s, idx) => (
            <div key={idx} style={{ backgroundColor: '#0b1222', border: '1px solid rgba(251, 191, 36, 0.15)', borderRadius: '10px', padding: '1.25rem' }}>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase' }}>{s.label}</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fbbf24', marginTop: '0.35rem' }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Strategies / Projects */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#0b1222', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '1.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: 700, textTransform: 'uppercase' }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.15rem', color: '#fff', margin: '0.5rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 2. CINEMATIC WIDESCREEN FILMMAKER (Liam O'Connor)
  // ==========================================
  if (template.archetype === 'cinematic-widescreen' || template.id.includes('film')) {
    return (
      <div style={{ backgroundColor: '#040406', color: '#f8fafc', fontFamily: "'Outfit', sans-serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(234, 179, 8, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#eab308', letterSpacing: '0.05em' }}>LIAM O'CONNOR</div>
            <div style={{ fontSize: '0.68rem', color: '#a1a1aa', letterSpacing: '0.2em' }}>DOCUMENTARY CINEMATOGRAPHER • 2.39:1 ANAMORPHIC FORMAT</div>
          </div>
          <button 
            onClick={onCustomize} 
            style={{ 
              backgroundColor: '#eab308', 
              color: '#000', 
              border: 'none', 
              padding: '0.55rem 1.25rem', 
              borderRadius: '4px', 
              fontWeight: 800, 
              cursor: 'pointer' 
            }}
          >
            Order Film Portfolio (${template.price})
          </button>
        </header>

        {/* 2.39:1 Anamorphic Cinema Reel Simulation */}
        <div style={{
          backgroundColor: '#0c0c12',
          border: '1px solid rgba(234, 179, 8, 0.25)',
          borderRadius: '12px',
          aspectRatio: '2.39 / 1',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '2.5rem',
          position: 'relative',
          boxShadow: '0 20px 50px rgba(0,0,0,0.9), 0 0 30px rgba(234, 179, 8, 0.15)'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: 'rgba(234, 179, 8, 0.2)',
            border: '2px solid #eab308',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            marginBottom: '1rem'
          }}>
            <Play size={28} color="#eab308" fill="#eab308" style={{ marginLeft: '4px' }} />
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#fff' }}>Echoes of the Arctic Tundra (Official 4K Showreel)</div>
          <div style={{ fontSize: '0.8rem', color: '#a1a1aa', marginTop: '0.35rem' }}>
            Sundance Film Festival Winner • Netflix Original Documentary • Shot on ARRI Alexa LF
          </div>
        </div>

        {/* Filmography Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#09090e', borderTop: '2px solid #eab308', padding: '1.5rem', borderRadius: '0 0 8px 8px' }}>
              <span style={{ fontSize: '0.72rem', color: '#eab308', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.15rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#a1a1aa', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 3. CLINICAL BIOTECH & GENOMICS (Dr. Priya Nair)
  // ==========================================
  if (template.archetype === 'clinical-teal' || template.id.includes('biotech')) {
    return (
      <div style={{ backgroundColor: '#040d0e', color: '#f8fafc', fontFamily: "'Plus Jakarta Sans', sans-serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(20, 184, 166, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#14b8a6' }}>DR. PRIYA NAIR, PHD</div>
            <div style={{ fontSize: '0.68rem', color: '#5eead4', letterSpacing: '0.15em' }}>COMPUTATIONAL ONCOLOGY & CRISPR THERAPEUTICS • STANFORD LAB</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#14b8a6', color: '#040d0e', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '6px', fontWeight: 800, cursor: 'pointer' }}>
            Order Biotech Site (${template.price})
          </button>
        </header>

        <div style={{ backgroundColor: '#081719', border: '1px solid rgba(20, 184, 166, 0.3)', borderRadius: '14px', padding: '2.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#5eead4', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.75rem' }}>
            <Dna size={18} /> CRISPR OFF-TARGET INFERENCE PLATFORM • NATURE MEDICINE 2024
          </div>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#fff', marginBottom: '1rem', lineHeight: 1.15 }}>
            Translating Single-Cell RNA Into Targeted Therapies
          </h1>
          <p style={{ color: '#99f6e4', fontSize: '1rem', maxWidth: '640px', lineHeight: 1.6 }}>
            Pioneering deep learning foundation models to predict neoantigen presentation across diverse HLA class-I patient profiles with single-base precision.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#061315', border: '1px solid rgba(20,184,166,0.25)', borderRadius: '10px', padding: '1.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#14b8a6', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.1rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.82rem', color: '#99f6e4', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 4. MOBILE APP ARCHITECT (Mateo Silva)
  // ==========================================
  if (template.archetype === 'phone-mockup-fluid' || template.id.includes('mobile')) {
    return (
      <div style={{ backgroundColor: '#070a14', color: '#f8fafc', fontFamily: "'Plus Jakarta Sans', sans-serif", padding: '2rem 1.5rem', minHeight: '100%', textAlign: 'center' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(14, 165, 233, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0ea5e9' }}>MATEO SILVA</div>
            <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>STAFF IOS & FLUTTER ENGINEER • 8.5M+ GLOBAL APP STORE DOWNLOADS</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#0ea5e9', color: '#fff', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '6px', fontWeight: 800, cursor: 'pointer' }}>
            Order Mobile Dev Site (${template.price})
          </button>
        </header>

        <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#fff', marginBottom: '0.75rem' }}>120Hz ProMotion Gestures & Local Sync</h1>
        <p style={{ color: '#94a3b8', fontSize: '0.95rem', maxWidth: '580px', margin: '0 auto 2.5rem auto' }}>
          Crafting ultra-tactile iOS and cross-platform experiences featured repeatedly on Apple’s App Store Today tab.
        </p>

        {/* Smartphone Frame Mockup */}
        <div style={{
          width: '280px',
          height: '460px',
          margin: '0 auto 3rem auto',
          backgroundColor: '#0f172a',
          borderRadius: '36px',
          border: '4px solid #334155',
          boxShadow: '0 25px 50px rgba(0,0,0,0.85), 0 0 40px rgba(14, 165, 233, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '1.5rem 1rem'
        }}>
          <div style={{ width: '80px', height: '18px', backgroundColor: '#000', borderRadius: '9999px', margin: '0 auto' }} />
          <div>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📱</div>
            <div style={{ fontWeight: 800, fontSize: '1.2rem', color: '#fff' }}>Aura Mindfulness App</div>
            <div style={{ fontSize: '0.78rem', color: '#0ea5e9', marginTop: '0.25rem' }}>4.9 ★ on App Store (4.2M Active Users)</div>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Interactive Swift UI Gesture Viewport</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', textAlign: 'left' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#0d1527', border: '1px solid rgba(14,165,233,0.2)', borderRadius: '10px', padding: '1.5rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#0ea5e9', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.1rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 5. 3D MOTION & CREATIVE TECHNOLOGIST (Sophia Vance)
  // ==========================================
  if (template.archetype === '3d-motion-dark' || template.id.includes('3d')) {
    return (
      <div style={{ backgroundColor: '#080511', color: '#f8fafc', fontFamily: "'Outfit', sans-serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(168, 85, 247, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#c084fc', letterSpacing: '-0.02em' }}>SOPHIA VANCE</div>
            <div style={{ fontSize: '0.68rem', color: '#d8b4fe', letterSpacing: '0.15em' }}>3D MOTION DIRECTOR & GLSL SHADER ARTIST • BERLIN</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#a855f7', color: '#fff', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '6px', fontWeight: 800, cursor: 'pointer' }}>
            Order 3D Motion Site (${template.price})
          </button>
        </header>

        {/* 3D Shader Viewport Simulation */}
        <div style={{
          backgroundColor: '#120b22',
          border: '1px solid rgba(168, 85, 247, 0.4)',
          borderRadius: '16px',
          padding: '3rem 2rem',
          textAlign: 'center',
          marginBottom: '2.5rem',
          boxShadow: '0 20px 50px rgba(0,0,0,0.8), 0 0 50px rgba(168, 85, 247, 0.2)'
        }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#c084fc', fontWeight: 700, letterSpacing: '0.1em', marginBottom: '0.75rem' }}>
            <Layers size={16} /> WEBGL 2.0 • OCTANE RAYTRACED COMPOSITING • GSAP 3D
          </div>
          <h1 style={{ fontSize: '2.6rem', fontWeight: 800, color: '#fff', margin: '0 0 1rem 0' }}>
            Sculpting Light, Fluid Dynamics & Digital Relics
          </h1>
          <p style={{ color: '#d8b4fe', fontSize: '1rem', maxWidth: '620px', margin: '0 auto 2rem auto', lineHeight: 1.6 }}>
            Creating mind-bending 3D brand experiences, holographic commercials, and spatial computing interfaces for global luxury and tech clients.
          </p>
          <div style={{ display: 'inline-flex', gap: '1rem' }}>
            <button style={{ backgroundColor: '#a855f7', color: '#fff', border: 'none', padding: '0.6rem 1.4rem', borderRadius: '9999px', fontWeight: 700, cursor: 'pointer' }}>
              Launch 3D Shader Viewport
            </button>
            <button style={{ backgroundColor: 'transparent', border: '1px solid #c084fc', color: '#c084fc', padding: '0.6rem 1.4rem', borderRadius: '9999px', fontWeight: 700, cursor: 'pointer' }}>
              Watch 2026 Reel
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#100a1d', border: '1px solid rgba(168,85,247,0.2)', borderRadius: '10px', padding: '1.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#c084fc', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.15rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#d8b4fe', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 6. CLOUD & DEVOPS INFRASTRUCTURE (David Chen)
  // ==========================================
  if (template.archetype === 'high-density-tech' || template.id.includes('devops')) {
    return (
      <div style={{ backgroundColor: '#050c14', color: '#f8fafc', fontFamily: "'JetBrains Mono', monospace", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(6, 182, 212, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#06b6d4' }}>DAVID CHEN // INFRASTRUCTURE</div>
            <div style={{ fontSize: '0.68rem', color: '#67e8f9', letterSpacing: '0.15em' }}>KUBERNETES GITOPS • TERRAFORM SRE • ZERO-DOWNTIME ARCHITECT</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#06b6d4', color: '#050c14', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '4px', fontWeight: 800, cursor: 'pointer' }}>
            Order DevOps Site (${template.price})
          </button>
        </header>

        {/* Cluster Telemetry Dashboard */}
        <div style={{ backgroundColor: '#091522', border: '1px solid rgba(6, 182, 212, 0.3)', borderRadius: '10px', padding: '1.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#06b6d4', fontWeight: 700 }}>LIVE CLUSTER STATUS: US-EAST-1 + EU-CENTRAL-1 (99.999% SLA)</span>
            <span style={{ fontSize: '0.75rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
              ALL NODES HEALTHY
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ backgroundColor: '#040b12', padding: '1rem', borderRadius: '6px', border: '1px solid rgba(6,182,212,0.2)' }}>
              <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>ACTIVE PODS</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#06b6d4', marginTop: '0.25rem' }}>2,480</div>
            </div>
            <div style={{ backgroundColor: '#040b12', padding: '1rem', borderRadius: '6px', border: '1px solid rgba(6,182,212,0.2)' }}>
              <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>AVG LATENCY</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981', marginTop: '0.25rem' }}>4.2ms</div>
            </div>
            <div style={{ backgroundColor: '#040b12', padding: '1rem', borderRadius: '6px', border: '1px solid rgba(6,182,212,0.2)' }}>
              <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>DEPLOYMENTS/DAY</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f59e0b', marginTop: '0.25rem' }}>140+</div>
            </div>
          </div>

          {/* GitOps Pipeline simulator */}
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.5rem' }}>AUTOMATED GITOPS ARGO-CD PIPELINE:</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {['1. Commit Push', '2. Unit Tests Pass', '3. Docker Build', '4. Vuln Scan Clear', '5. Prod Rollout'].map((step, idx) => (
              <span key={idx} style={{ backgroundColor: 'rgba(6,182,212,0.15)', border: '1px solid #06b6d4', color: '#67e8f9', padding: '0.35rem 0.75rem', borderRadius: '4px', fontSize: '0.72rem' }}>
                ✓ {step}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#091522', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '1.5rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#06b6d4', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.1rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 7. AUTONOMOUS ROBOTICS & MECHATRONICS (Viktor Vance)
  // ==========================================
  if (template.archetype === 'cyber-industrial' || template.id.includes('robotics')) {
    return (
      <div style={{ backgroundColor: '#0d0d0f', color: '#f8fafc', fontFamily: "'JetBrains Mono', monospace", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #f97316', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f97316' }}>VIKTOR VANCE // ROBOTICS LAB</div>
            <div style={{ fontSize: '0.68rem', color: '#fdba74', letterSpacing: '0.15em' }}>ROS2 • KINEMATIC TRAJECTORIES • QUADRUPED LOCOMOTION</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#f97316', color: '#0d0d0f', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '4px', fontWeight: 800, cursor: 'pointer' }}>
            Order Robotics Site (${template.price})
          </button>
        </header>

        <div style={{ backgroundColor: '#18181b', border: '1px solid rgba(249, 115, 22, 0.4)', borderRadius: '12px', padding: '2.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#f97316', fontWeight: 700, marginBottom: '0.75rem' }}>
            <Cpu size={16} /> 6-DOF INVERSE KINEMATICS • 1,000HZ CONTROL LOOP
          </div>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#fff', margin: '0 0 1rem 0' }}>
            Next-Gen Autonomous Mechatronic Hardware
          </h1>
          <p style={{ color: '#a1a1aa', fontSize: '1rem', maxWidth: '640px', lineHeight: 1.6 }}>
            Designing quadruped robots, high-torque brushless actuator modules, and real-time obstacle avoidance algorithms for extreme terrain navigation.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#141417', borderLeft: '3px solid #f97316', padding: '1.5rem', borderRadius: '0 8px 8px 0' }}>
              <span style={{ fontSize: '0.72rem', color: '#f97316', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.1rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.82rem', color: '#a1a1aa', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 8. LUXURY DESTINATION WEDDING PHOTOGRAPHY (Isabella Rossi)
  // ==========================================
  if (template.archetype === 'editorial-wedding' || template.id.includes('wedding')) {
    return (
      <div style={{ backgroundColor: '#0d0b09', color: '#fdf6ee', fontFamily: "'Outfit', serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(253, 230, 138, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fde68a', letterSpacing: '0.05em' }}>ISABELLA ROSSI</div>
            <div style={{ fontSize: '0.68rem', color: '#d4c5b3', letterSpacing: '0.2em' }}>LUXURY DESTINATION WEDDING PHOTOGRAPHER • LAKE COMO & TUSCANY</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#fde68a', color: '#0d0b09', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '9999px', fontWeight: 800, cursor: 'pointer' }}>
            Book 2026/2027 Dates (${template.price})
          </button>
        </header>

        <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3rem auto' }}>
          <span style={{ fontSize: '0.78rem', letterSpacing: '0.2em', color: '#fde68a', textTransform: 'uppercase' }}>VOGUE WEDDINGS FEATURED</span>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 700, color: '#fff', margin: '0.5rem 0 1rem 0', fontStyle: 'italic' }}>
            Timeless Love Stories Under Mediterranean Skies
          </h1>
          <p style={{ color: '#d4c5b3', fontSize: '1.05rem', lineHeight: 1.6 }}>
            Capturing intimate moments with medium-format film honesty, natural sunlight, and cinematic editorial romance.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#16130f', border: '1px solid rgba(253, 230, 138, 0.15)', borderRadius: '12px', padding: '1.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#fde68a', fontWeight: 600 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.2rem', color: '#fff', margin: '0.4rem 0', fontStyle: 'italic' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#d4c5b3', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 9. B2B SAAS GROWTH MARKETER (Ryan Miller)
  // ==========================================
  if (template.archetype === 'growth-dashboard' || template.id.includes('growth')) {
    return (
      <div style={{ backgroundColor: '#0a0a14', color: '#f8fafc', fontFamily: "'Plus Jakarta Sans', sans-serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(139, 92, 246, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#a78bfa' }}>RYAN MILLER // GROWTH LEAD</div>
            <div style={{ fontSize: '0.68rem', color: '#c4b5fd', letterSpacing: '0.15em' }}>B2B SAAS PLG • CONVERSION RATE OPTIMIZATION • $42M ARR GENERATED</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#8b5cf6', color: '#fff', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '6px', fontWeight: 800, cursor: 'pointer' }}>
            Order Growth Site (${template.price})
          </button>
        </header>

        <div style={{ backgroundColor: '#131126', border: '1px solid rgba(139, 92, 246, 0.3)', borderRadius: '14px', padding: '2.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#a78bfa', fontWeight: 700, marginBottom: '0.75rem' }}>
            <TrendingUp size={16} /> DATA-DRIVEN ACQUISITION & RETENTION LOOPS
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#fff', margin: '0 0 1rem 0' }}>
            Scaling SaaS from $1M to $25M ARR
          </h1>
          <p style={{ color: '#c4b5fd', fontSize: '1rem', maxWidth: '640px', lineHeight: 1.6 }}>
            Engineering product-led growth experiments, high-intent landing page funnels, and algorithmic customer retention mechanics.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#110f21', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '10px', padding: '1.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#a78bfa', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.15rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#c4b5fd', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 10. TECH & VC LEGAL COUNSEL (Ananya Rao)
  // ==========================================
  if (template.archetype === 'prestige-legal' || template.id.includes('legal')) {
    return (
      <div style={{ backgroundColor: '#060a12', color: '#f8fafc', fontFamily: "'Outfit', serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(212, 175, 55, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#d4af37', letterSpacing: '0.02em' }}>ANANYA RAO, ESQ.</div>
            <div style={{ fontSize: '0.68rem', color: '#cbd5e1', letterSpacing: '0.15em' }}>VENTURE CAPITAL & STARTUP COUNSEL • SILICON VALLEY & LONDON</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#d4af37', color: '#060a12', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '4px', fontWeight: 800, cursor: 'pointer' }}>
            Book Consultation (${template.price})
          </button>
        </header>

        <div style={{ backgroundColor: '#0b1424', border: '1px solid rgba(212, 175, 55, 0.25)', borderRadius: '12px', padding: '2.5rem', marginBottom: '2.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#d4af37', fontWeight: 700, marginBottom: '0.75rem' }}>
            <Scale size={16} /> $850M+ FINANCINGS CLOSED • DELAWARE C-CORP SPECIALIST
          </div>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#fff', margin: '0 0 1rem 0' }}>
            Strategic Legal Counsel for High-Growth Founders
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '1rem', maxWidth: '640px', lineHeight: 1.6 }}>
            Safeguarding intellectual property, structuring Series A–D venture rounds, and navigating cross-border M&A transactions.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#080f1d', border: '1px solid rgba(212,175,55,0.2)', borderRadius: '8px', padding: '1.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#d4af37', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.15rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#cbd5e1', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 11. AUDIO SOUND DESIGNER & PRODUCER (Lucas Silva)
  // ==========================================
  if (template.archetype === 'audio-synthesizer' || template.id.includes('audio')) {
    return (
      <div style={{ backgroundColor: '#090514', color: '#f8fafc', fontFamily: "'JetBrains Mono', monospace", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(217, 70, 239, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#d946ef' }}>LUCAS SILVA // SOUND LAB</div>
            <div style={{ fontSize: '0.68rem', color: '#f0abfc', letterSpacing: '0.15em' }}>DOLBY ATMOS • GAME AUDIO • MODULAR SYNTHESIS</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#d946ef', color: '#fff', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '4px', fontWeight: 800, cursor: 'pointer' }}>
            Order Sound Site (${template.price})
          </button>
        </header>

        {/* Audio Waveform Synthesizer Viewport */}
        <div style={{ backgroundColor: '#130a26', border: '1px solid rgba(217, 70, 239, 0.35)', borderRadius: '12px', padding: '2.5rem', marginBottom: '2.5rem', textAlign: 'center' }}>
          <Music size={40} color="#d946ef" style={{ margin: '0 auto 1rem auto' }} />
          <h1 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#fff', margin: '0 0 0.5rem 0' }}>Immersive Spatial Audio & Synthesis</h1>
          <p style={{ color: '#f0abfc', fontSize: '0.95rem', maxWidth: '600px', margin: '0 auto 2rem auto' }}>
            Composing adaptive soundtracks for AAA games, VR spatial soundscapes, and cinematic sci-fi trailers.
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: '6px', height: '60px', marginBottom: '1.5rem' }}>
            {[30, 60, 45, 90, 75, 40, 85, 95, 60, 35, 80, 50, 70, 90, 40, 65, 85, 30].map((h, idx) => (
              <div key={idx} style={{ width: '8px', height: `${h}%`, backgroundColor: '#d946ef', borderRadius: '4px' }} />
            ))}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#c084fc' }}>Mastering at 96kHz / 32-bit Float • Dolby Atmos Spatial Bed</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#120924', border: '1px solid rgba(217,70,239,0.2)', borderRadius: '8px', padding: '1.5rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#d946ef', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.1rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.82rem', color: '#f0abfc', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 12. BOUTIQUE PRODUCT AGENCY (DevCraft Studio)
  // ==========================================
  if (template.archetype === 'agency-brutalist' || template.id.includes('agency')) {
    return (
      <div style={{ backgroundColor: '#000', color: '#fff', fontFamily: "'Outfit', sans-serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #fff', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '-0.04em' }}>DEVCRAFT STUDIO</div>
            <div style={{ fontSize: '0.68rem', color: '#a1a1aa', letterSpacing: '0.15em' }}>DIGITAL PRODUCT AGENCY • ZURICH & NEW YORK</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#fff', color: '#000', border: 'none', padding: '0.6rem 1.4rem', fontWeight: 900, cursor: 'pointer', textTransform: 'uppercase' }}>
            Start Agency Project (${template.price})
          </button>
        </header>

        <div style={{ border: '2px solid #fff', padding: '3rem 2rem', marginBottom: '3rem' }}>
          <span style={{ fontSize: '0.75rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: '#a1a1aa' }}>AWWWARDS AGENCY OF THE YEAR 2025</span>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, textTransform: 'uppercase', lineHeight: 1.05, margin: '1rem 0' }}>
            We Design Websites People Remember.
          </h1>
          <p style={{ color: '#a1a1aa', fontSize: '1.1rem', maxWidth: '640px', lineHeight: 1.6 }}>
            Merging radical Swiss brutalist typography, micro-interactions, and bulletproof engineering for ambitious brands.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '2rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ border: '1px solid #333', padding: '1.5rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#fff', fontWeight: 700, textTransform: 'uppercase' }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: '0.5rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#888', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 13. LUXURY 5-STAR HOTEL & SPA (LuxeHaven)
  // ==========================================
  if (template.archetype === 'luxury-hotel' || template.id.includes('hotel')) {
    return (
      <div style={{ backgroundColor: '#05120d', color: '#f8fafc', fontFamily: "'Outfit', serif", padding: '2rem 1.5rem', minHeight: '100%' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(52, 211, 153, 0.3)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
          <div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#34d399', letterSpacing: '0.05em' }}>LUXEHAVEN HOTEL & SPA</div>
            <div style={{ fontSize: '0.68rem', color: '#a7f3d0', letterSpacing: '0.2em' }}>5-STAR SANCTUARY • AMALFI COAST & SANTORINI</div>
          </div>
          <button onClick={onCustomize} style={{ backgroundColor: '#34d399', color: '#05120d', border: 'none', padding: '0.55rem 1.4rem', borderRadius: '9999px', fontWeight: 800, cursor: 'pointer' }}>
            Book Penthouse Suite (${template.price})
          </button>
        </header>

        <div style={{ backgroundColor: '#082017', border: '1px solid rgba(52, 211, 153, 0.3)', borderRadius: '16px', padding: '3rem 2rem', textAlign: 'center', marginBottom: '2.5rem' }}>
          <span style={{ fontSize: '0.75rem', letterSpacing: '0.2em', color: '#34d399', textTransform: 'uppercase' }}>CONDÉ NAST TRAVELER GOLD LIST 2026</span>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 700, color: '#fff', margin: '0.75rem 0 1rem 0' }}>
            Unrivalled Mediterranean Tranquility
          </h1>
          <p style={{ color: '#a7f3d0', fontSize: '1.05rem', maxWidth: '640px', margin: '0 auto 2rem auto', lineHeight: 1.6 }}>
            Perched atop dramatic sea cliffs with infinity pools, private yacht charters, and Michelin-starred dining under olive groves.
          </p>
          <div style={{ display: 'inline-flex', gap: '1rem' }}>
            <button style={{ backgroundColor: '#34d399', color: '#05120d', border: 'none', padding: '0.6rem 1.5rem', borderRadius: '9999px', fontWeight: 800, cursor: 'pointer' }}>
              Check Room Availability
            </button>
            <button style={{ backgroundColor: 'transparent', border: '1px solid #34d399', color: '#34d399', padding: '0.6rem 1.5rem', borderRadius: '9999px', fontWeight: 800, cursor: 'pointer' }}>
              Explore Spa Treatments
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {template.demoContent.projects.map((p, i) => (
            <div key={i} style={{ backgroundColor: '#071a13', border: '1px solid rgba(52,211,153,0.2)', borderRadius: '10px', padding: '1.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: '#34d399', fontWeight: 700 }}>{p.tag}</span>
              <h3 style={{ fontSize: '1.2rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
              <p style={{ fontSize: '0.85rem', color: '#a7f3d0', lineHeight: 1.5 }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 14. DEFAULT BESPOKE FALLBACK (If any other)
  // ==========================================
  return (
    <div style={{ backgroundColor: '#0a0d18', color: '#f8fafc', padding: '2rem 1.5rem', minHeight: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1.25rem', marginBottom: '2.5rem' }}>
        <div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: accentColor }}>{template.name.toUpperCase()}</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{template.subcategory.toUpperCase()} FLAGSHIP DEMO</div>
        </div>
        <button onClick={onCustomize} className="btn btn-primary btn-sm" style={{ backgroundColor: accentColor, borderColor: accentColor }}>
          Order This Design (${template.price})
        </button>
      </header>

      <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: `1px solid ${accentColor}40`, borderRadius: '16px', padding: '2.5rem', marginBottom: '3rem' }}>
        <span style={{ fontSize: '0.75rem', color: accentColor, fontWeight: 700, textTransform: 'uppercase' }}>{template.demoContent.subtitle}</span>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#fff', margin: '0.5rem 0 1rem 0' }}>{template.tagline}</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1rem', maxWidth: '640px', lineHeight: 1.6 }}>{template.demoContent.bio}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
        {template.demoContent.projects.map((p, i) => (
          <div key={i} style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '1.5rem' }}>
            <span style={{ fontSize: '0.72rem', color: accentColor, fontWeight: 700 }}>{p.tag}</span>
            <h3 style={{ fontSize: '1.15rem', color: '#fff', margin: '0.4rem 0' }}>{p.name}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{p.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
