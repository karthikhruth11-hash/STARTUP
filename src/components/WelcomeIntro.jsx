import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Sparkles, ArrowRight, ShieldCheck, Zap } from 'lucide-react';

export default function WelcomeIntro() {
  const { brandConfig, dismissWelcome } = useApp();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // 3 second auto-progress timer
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => dismissWelcome(), 300);
          return 100;
        }
        return prev + 2;
      });
    }, 60);

    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 99999,
      backgroundColor: '#06080e',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem',
      backgroundImage: `
        radial-gradient(circle 500px at 50% 40%, rgba(99, 102, 241, 0.18), transparent 70%),
        radial-gradient(circle 350px at 70% 65%, rgba(6, 182, 212, 0.12), transparent 60%)
      `
    }}>
      {/* Background Animated Ring */}
      <div style={{
        position: 'absolute',
        width: '420px',
        height: '420px',
        borderRadius: '50%',
        border: '1px solid rgba(99, 102, 241, 0.25)',
        animation: 'pulseGlow 4s ease-in-out infinite',
        pointerEvents: 'none'
      }} />

      {/* Center Animated Geometric Emblem */}
      <div style={{
        width: '100px',
        height: '100px',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '2rem'
      }}>
        <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }}>
          <defs>
            <linearGradient id="welcomeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
          </defs>
          <polygon
            points="50,6 94,28 94,72 50,94 6,72 6,28"
            fill="#090d18"
            stroke="url(#welcomeGrad)"
            strokeWidth="4"
            style={{
              filter: 'drop-shadow(0 0 16px rgba(99, 102, 241, 0.6))'
            }}
          />
          <path
            d="M32 32 L68 32 L36 68 L72 68"
            fill="none"
            stroke="url(#welcomeGrad)"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Typography */}
      <div style={{ textAlign: 'center', maxWidth: '600px', zIndex: 10 }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.35rem 1rem',
          background: 'rgba(99, 102, 241, 0.12)',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: '9999px',
          color: '#a5b4fc',
          fontSize: '0.8rem',
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          marginBottom: '1.25rem'
        }}>
          <Sparkles size={14} /> Welcome to the Next-Gen Digital Studio
        </div>

        <h1 style={{
          fontSize: 'clamp(2rem, 5vw, 3.25rem)',
          fontWeight: 800,
          letterSpacing: '-0.03em',
          marginBottom: '0.75rem',
          background: 'linear-gradient(135deg, #ffffff 40%, #94a3b8 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          {brandConfig.brandName}
        </h1>

        <p style={{
          fontSize: '1.2rem',
          color: 'var(--primary-light)',
          fontWeight: 600,
          marginBottom: '0.75rem'
        }}>
          "{brandConfig.tagline}"
        </p>

        <p style={{
          fontSize: '0.95rem',
          color: 'var(--text-muted)',
          maxWidth: '480px',
          margin: '0 auto 2rem auto',
          lineHeight: 1.6
        }}>
          {brandConfig.supportingMsg}
        </p>

        {/* Progress Bar */}
        <div style={{
          width: '280px',
          height: '4px',
          background: 'rgba(255, 255, 255, 0.1)',
          borderRadius: '9999px',
          margin: '0 auto 1.5rem auto',
          overflow: 'hidden',
          position: 'relative'
        }}>
          <div style={{
            height: '100%',
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #6366f1, #06b6d4)',
            transition: 'width 60ms linear',
            borderRadius: '9999px',
            boxShadow: '0 0 12px #6366f1'
          }} />
        </div>

        {/* Skip Button */}
        <button
          onClick={dismissWelcome}
          style={{
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            color: 'var(--text-muted)',
            padding: '0.6rem 1.4rem',
            borderRadius: '9999px',
            fontSize: '0.85rem',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            transition: 'all 0.2s ease',
            cursor: 'pointer'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = '#fff';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.35)';
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = 'var(--text-muted)';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
          }}
        >
          Enter Platform Now <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
