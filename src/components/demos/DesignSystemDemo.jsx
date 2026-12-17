import React, { useState } from 'react';
import { Sliders, CheckCircle2, Layout, Palette, Layers, Sparkles } from 'lucide-react';

export default function DesignSystemDemo({ accentColor, onCustomize }) {
  const [tokenRadius, setTokenRadius] = useState(12);
  const [tokenColor, setTokenColor] = useState('#8b5cf6');
  const [tokenDensity, setTokenDensity] = useState('standard');

  return (
    <div style={{
      backgroundColor: '#090812',
      color: '#f8fafc',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Figma Canvas Style Header */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(139, 92, 246, 0.3)',
        paddingBottom: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        <div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff' }}>
            ZARA KHAN
          </div>
          <div style={{ fontSize: '0.68rem', color: '#a78bfa', fontWeight: 700, letterSpacing: '0.15em' }}>
            STAFF PRODUCT DESIGNER & DESIGN SYSTEMS ARCHITECT • STRIPE & FIGMA
          </div>
        </div>

        <button
          onClick={onCustomize}
          style={{
            backgroundColor: '#8b5cf6',
            color: '#fff',
            padding: '0.6rem 1.4rem',
            borderRadius: `${tokenRadius}px`,
            fontWeight: 700,
            fontSize: '0.85rem',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          Order Design System Site ($499)
        </button>
      </header>

      {/* Hero */}
      <div style={{
        backgroundColor: '#120f24',
        border: '1px solid rgba(139, 92, 246, 0.3)',
        borderRadius: `${tokenRadius * 1.5}px`,
        padding: '3rem 2.5rem',
        marginBottom: '3.5rem'
      }}>
        <span className="badge badge-primary" style={{ marginBottom: '0.5rem' }}>FIGMA COMMUNITY • 65K+ INSTALLS</span>
        <h1 style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', fontWeight: 800, color: '#fff', margin: '0.5rem 0 1rem 0', lineHeight: 1.15 }}>
          Scalable Tokens. Accessible Micro-Interactions.
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1.05rem', maxWidth: '640px', marginBottom: '2rem', lineHeight: 1.6 }}>
          Helping teams bridge the chasm between Figma design files and production React component codebases with zero drift.
        </p>
      </div>

      {/* Live Interactive Design Token Customizer Box */}
      <div style={{
        backgroundColor: '#0f0c20',
        border: '1px solid rgba(139, 92, 246, 0.3)',
        borderRadius: '16px',
        padding: '2.5rem',
        marginBottom: '4rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#a78bfa', fontWeight: 700, marginBottom: '0.5rem' }}>
          <Sliders size={18} /> Interactive Design Token Live Playground
        </div>
        <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginBottom: '2rem' }}>
          Adjust the design system variables below to see the buttons, badges, and cards morph live on the canvas:
        </p>

        {/* Token Sliders */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2rem', marginBottom: '2.5rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', color: '#fff', marginBottom: '0.4rem', fontWeight: 600 }}>
              Token: <code>--border-radius</code> ({tokenRadius}px)
            </label>
            <input
              type="range"
              min="0"
              max="28"
              value={tokenRadius}
              onChange={(e) => setTokenRadius(parseInt(e.target.value))}
              style={{ width: '100%', cursor: 'pointer' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', color: '#fff', marginBottom: '0.4rem', fontWeight: 600 }}>
              Token: <code>--primary-color</code>
            </label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              {['#8b5cf6', '#06b6d4', '#10b981', '#f43f5e', '#f59e0b'].map(c => (
                <button
                  key={c}
                  onClick={() => setTokenColor(c)}
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    backgroundColor: c,
                    border: tokenColor === c ? '2px solid #fff' : 'none',
                    cursor: 'pointer'
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Live Morphing Component Sandbox Preview */}
        <div style={{
          backgroundColor: '#070510',
          border: '1px dashed rgba(139, 92, 246, 0.4)',
          borderRadius: '12px',
          padding: '2rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '1.5rem',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          {/* Button Variant 1 */}
          <button
            style={{
              backgroundColor: tokenColor,
              color: '#fff',
              border: 'none',
              padding: '0.75rem 1.5rem',
              borderRadius: `${tokenRadius}px`,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: `0 8px 20px ${tokenColor}40`
            }}
          >
            Primary Action Button
          </button>

          {/* Button Variant 2 */}
          <button
            style={{
              backgroundColor: 'transparent',
              border: `1px solid ${tokenColor}`,
              color: tokenColor,
              padding: '0.75rem 1.5rem',
              borderRadius: `${tokenRadius}px`,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Outline Secondary
          </button>

          {/* Badge */}
          <span style={{
            padding: '0.35rem 0.85rem',
            borderRadius: `${tokenRadius * 2}px`,
            backgroundColor: `${tokenColor}25`,
            color: '#fff',
            fontSize: '0.78rem',
            fontWeight: 700,
            border: `1px solid ${tokenColor}60`
          }}>
            Adaptive Badge Token
          </span>
        </div>
      </div>
    </div>
  );
}
