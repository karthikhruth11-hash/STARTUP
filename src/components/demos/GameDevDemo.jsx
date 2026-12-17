import React, { useState } from 'react';
import { Gamepad2, Play, Volume2, VolumeX, Sparkles, Trophy, Download } from 'lucide-react';

export default function GameDevDemo({ accentColor, onCustomize }) {
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [score, setScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const handleClickTarget = () => {
    setScore(prev => prev + 100);
  };

  return (
    <div style={{
      backgroundColor: '#070714',
      color: '#f8fafc',
      fontFamily: "'Outfit', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem',
      position: 'relative'
    }}>
      {/* CRT Scanline Filter Overlay */}
      {crtEnabled && (
        <div style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%)',
          backgroundSize: '100% 4px',
          pointerEvents: 'none',
          zIndex: 10
        }} />
      )}

      {/* Top Arcade Controls */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '2px solid #38bdf8',
        paddingBottom: '1rem',
        marginBottom: '2.5rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Gamepad2 size={28} color="#38bdf8" />
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '0.05em', color: '#fff' }}>
              HIROSHI TANAKA
            </div>
            <div style={{ fontSize: '0.72rem', color: '#f43f5e', fontWeight: 700, letterSpacing: '0.15em' }}>
              INDIE GAME ARTISAN • PIXEL ODYSSEY
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            onClick={() => setCrtEnabled(!crtEnabled)}
            style={{
              backgroundColor: crtEnabled ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
              border: '1px solid #38bdf8',
              color: '#38bdf8',
              padding: '0.4rem 0.85rem',
              borderRadius: '4px',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            CRT Scanlines: {crtEnabled ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={onCustomize}
            style={{
              backgroundColor: '#f43f5e',
              color: '#fff',
              border: 'none',
              padding: '0.45rem 1.25rem',
              borderRadius: '4px',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            Order Game Dev Site ($499)
          </button>
        </div>
      </div>

      {/* Hero Visual Game Showcase */}
      <div style={{
        backgroundColor: '#0f0f26',
        border: '2px solid #38bdf8',
        borderRadius: '12px',
        padding: '2.5rem',
        marginBottom: '3.5rem',
        boxShadow: '0 0 35px rgba(56, 189, 248, 0.2)'
      }}>
        <div style={{ fontSize: '0.75rem', color: '#f43f5e', fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
          NOW ON STEAM • 98% OVERWHELMINGLY POSITIVE
        </div>
        <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.6rem)', fontWeight: 800, color: '#fff', marginBottom: '1rem', lineHeight: 1.15 }}>
          Katana Moon: Cyberpunk Odyssey
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1rem', maxWidth: '600px', lineHeight: 1.6, marginBottom: '2rem' }}>
          A 60FPS fluid action platformer featuring precise parry mechanics, handcrafted 16-bit animations, and a sprawling synthwave soundtrack.
        </p>

        {/* Playable Mini Game Box */}
        <div style={{
          backgroundColor: '#050510',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          borderRadius: '8px',
          padding: '1.5rem',
          textAlign: 'center',
          maxWidth: '540px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', fontSize: '0.85rem' }}>
            <span style={{ color: '#38bdf8', fontWeight: 700 }}>In-Browser Playable Minigame</span>
            <span style={{ color: '#facc15', fontWeight: 800 }}>SCORE: {score} PTS</span>
          </div>

          <div style={{
            height: '140px',
            backgroundColor: '#0a0a1f',
            borderRadius: '6px',
            border: '1px dashed #38bdf8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative'
          }}>
            <button
              onClick={handleClickTarget}
              style={{
                backgroundColor: '#f43f5e',
                color: '#fff',
                border: 'none',
                padding: '0.85rem 1.5rem',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
                animation: 'floatAnim 2s infinite'
              }}
            >
              CLICK TO PARRY (+100 PTS)
            </button>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.65rem' }}>
            Interactive Canvas Engine with WebAudio synthesis
          </div>
        </div>
      </div>
    </div>
  );
}
