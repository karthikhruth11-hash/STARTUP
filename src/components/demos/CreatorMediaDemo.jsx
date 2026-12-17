import React, { useState } from 'react';
import { Play, Pause, Video, Mic, Radio, Download, Sparkles, Send, Volume2 } from 'lucide-react';

export default function CreatorMediaDemo({ accentColor, onCustomize }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentEpisode, setCurrentEpisode] = useState("Ep. 142: How Autonomous AI Agents Will Replace Middle Management");
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const episodes = [
    { num: 142, title: "How Autonomous AI Agents Will Replace Middle Management", guest: "Dario Amodei", dur: "1h 14m" },
    { num: 141, title: "Building a $10M Bootstrapped SaaS with 4 Engineers", guest: "Jason Cohen", dur: "58m" },
    { num: 140, title: "Hardware Hacking: The Future of Neural Headsets", guest: "Dr. Maya Lin", dur: "1h 05m" }
  ];

  return (
    <div style={{
      backgroundColor: '#0c0712',
      color: '#f8fafc',
      fontFamily: "'Outfit', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Top Bar */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(249, 115, 22, 0.25)',
        paddingBottom: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#f97316' }}>
          EMILY WATSON
          <span style={{ display: 'block', fontSize: '0.68rem', color: '#fed7aa', letterSpacing: '0.15em' }}>
            TECH PODCAST HOST & DIGITAL PRODUCER
          </span>
        </div>

        <button
          onClick={onCustomize}
          style={{
            backgroundColor: '#f97316',
            color: '#fff',
            padding: '0.6rem 1.4rem',
            borderRadius: '9999px',
            fontWeight: 800,
            fontSize: '0.85rem',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          Order Creator Website ($499)
        </button>
      </header>

      {/* Hero Creator Showcase */}
      <div style={{
        backgroundColor: '#170e22',
        border: '1px solid rgba(249, 115, 22, 0.3)',
        borderRadius: '16px',
        padding: '3rem 2.5rem',
        marginBottom: '3.5rem',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '2.5rem',
        alignItems: 'center',
        backgroundImage: 'radial-gradient(circle at top right, rgba(249, 115, 22, 0.2), transparent 70%)'
      }}>
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#fb923c', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
            THE NEXT HORIZON PODCAST • TOP 20 ON APPLE TECH
          </span>
          <h1 style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', fontWeight: 800, color: '#fff', margin: '0.5rem 0 1rem 0', lineHeight: 1.15 }}>
            Demystifying Future Tech to 890k+ Builders.
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '1rem', lineHeight: 1.6, maxWidth: '520px', marginBottom: '2rem' }}>
            Deep-dive interviews with Silicon Valley founders, AI pioneers, and cybersecurity researchers. Sponsored by Intel, Notion, and Linear.
          </p>

          {/* Social Stats */}
          <div style={{ display: 'flex', gap: '2rem', fontSize: '0.85rem' }}>
            <div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f97316' }}>890K+</div>
              <div style={{ color: '#fed7aa', textTransform: 'uppercase', fontSize: '0.72rem' }}>YouTube Subs</div>
            </div>
            <div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff' }}>750K</div>
              <div style={{ color: '#94a3b8', textTransform: 'uppercase', fontSize: '0.72rem' }}>Monthly Streams</div>
            </div>
            <div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>68%</div>
              <div style={{ color: '#94a3b8', textTransform: 'uppercase', fontSize: '0.72rem' }}>Avg Retention</div>
            </div>
          </div>
        </div>

        {/* Live Audio Podcast Player Simulator */}
        <div style={{
          backgroundColor: '#100a18',
          border: '1px solid rgba(249, 115, 22, 0.3)',
          borderRadius: '16px',
          padding: '2rem',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f97316', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.75rem' }}>
            <Radio size={16} /> NOW STREAMING EPISODE
          </div>

          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginBottom: '1.25rem', lineHeight: 1.4 }}>
            {currentEpisode}
          </h3>

          {/* Scrubber */}
          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '9999px', overflow: 'hidden' }}>
              <div style={{ width: isPlaying ? '64%' : '32%', height: '100%', backgroundColor: '#f97316', transition: 'width 0.3s' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.35rem' }}>
              <span>24:18</span>
              <span>1:14:02</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                backgroundColor: '#f97316',
                border: 'none',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} style={{ marginLeft: '2px' }} />}
            </button>

            <span style={{ fontSize: '0.82rem', color: '#fed7aa', fontWeight: 600 }}>
              {isPlaying ? 'Playing • High Bitrate FLAC' : 'Click to Play Audio'}
            </span>
          </div>
        </div>
      </div>

      {/* Episodes Catalog */}
      <div style={{ marginBottom: '4rem' }}>
        <h2 style={{ fontSize: '1.6rem', color: '#fff', marginBottom: '1.5rem' }}>Recent Podcast Episodes</h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {episodes.map(ep => (
            <div
              key={ep.num}
              onClick={() => { setCurrentEpisode(`Ep. ${ep.num}: ${ep.title}`); setIsPlaying(true); }}
              style={{
                backgroundColor: '#120b1c',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                padding: '1.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                cursor: 'pointer'
              }}
            >
              <div>
                <span style={{ fontSize: '0.75rem', color: '#f97316', fontWeight: 700 }}>EPISODE #{ep.num} • {ep.dur}</span>
                <h4 style={{ fontSize: '1.05rem', color: '#fff', marginTop: '0.2rem' }}>{ep.title}</h4>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Special Guest: {ep.guest}</span>
              </div>
              <div style={{ color: '#f97316', fontSize: '0.82rem', fontWeight: 700 }}>
                ▶ Play
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
