import React, { useState } from 'react';
import { Camera, Eye, Lock, Calendar, Star, Sparkles, Image, CheckCircle2 } from 'lucide-react';

export default function FashionPhotoDemo({ accentColor, onCustomize }) {
  const [selectedExif, setSelectedExif] = useState(0);
  const [proofingPassword, setProofingPassword] = useState('');
  const [proofingUnlocked, setProofingUnlocked] = useState(false);

  const photos = [
    {
      id: 1,
      title: "Velvet Shadows • Paris Fashion Week",
      client: "Vanity Fair Haute Couture",
      camera: "Leica M11 Monochrom",
      lens: "Noctilux-M 50mm f/0.95 ASPH",
      shutter: "1/1250s",
      aperture: "f/1.2",
      iso: "ISO 64",
      aspectRatio: "3/4"
    },
    {
      id: 2,
      title: "Solaris High Jewelry Campaign",
      client: "Bvlgari Fine Jewels",
      camera: "Hasselblad H6D-100c",
      lens: "HC 100mm f/2.2",
      shutter: "1/500s",
      aperture: "f/4.0",
      iso: "ISO 100",
      aspectRatio: "1/1"
    },
    {
      id: 3,
      title: "Nocturne Tokyo • Neon Portrait",
      client: "Vogue Japan Special Issue",
      camera: "Leica SL2",
      lens: "Summilux-SL 35mm f/1.4",
      shutter: "1/250s",
      aperture: "f/1.4",
      iso: "ISO 800",
      aspectRatio: "4/5"
    }
  ];

  const handleProofingLogin = (e) => {
    e.preventDefault();
    if (proofingPassword.toLowerCase() === 'chanel2026' || proofingPassword.length > 0) {
      setProofingUnlocked(true);
    }
  };

  return (
    <div style={{
      backgroundColor: '#050507',
      color: '#f8fafc',
      fontFamily: "'Outfit', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Header */}
      <header style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        paddingBottom: '1.5rem',
        marginBottom: '3rem'
      }}>
        <div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
            ELENA ROSTOVA
          </div>
          <div style={{ fontSize: '0.72rem', letterSpacing: '0.2em', color: '#ec4899', textTransform: 'uppercase' }}>
            HAUTE COUTURE & EDITORIAL PHOTOGRAPHER • PARIS & MILAN
          </div>
        </div>

        <nav style={{ display: 'flex', gap: '2rem', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          <span style={{ color: '#ec4899', fontWeight: 700 }}>Runway & Editorial</span>
          <span style={{ color: '#94a3b8' }}>High Jewelry</span>
          <span style={{ color: '#94a3b8' }}>Client Proofing</span>
          <span style={{ color: '#94a3b8' }}>Commission Rates</span>
        </nav>

        <button
          onClick={onCustomize}
          style={{
            backgroundColor: '#ec4899',
            color: '#fff',
            padding: '0.55rem 1.25rem',
            borderRadius: '9999px',
            fontSize: '0.82rem',
            fontWeight: 700,
            border: 'none',
            cursor: 'pointer'
          }}
        >
          Order Photography Site ($529)
        </button>
      </header>

      {/* Hero Visual Statement */}
      <div style={{
        marginBottom: '4rem',
        textAlign: 'center',
        padding: '3rem 1rem',
        backgroundImage: 'radial-gradient(circle at center, rgba(236, 72, 153, 0.12), transparent 70%)'
      }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#ec4899', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
          <Camera size={14} /> LEICA MASTER OF PHOTOGRAPHY 2024
        </div>
        <h1 style={{ fontSize: 'clamp(2.4rem, 5vw, 4rem)', fontWeight: 300, lineHeight: 1.1, color: '#fff', marginBottom: '1rem' }}>
          Shadows, couture & raw human spirit.
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1.05rem', maxWidth: '620px', margin: '0 auto 2rem auto', lineHeight: 1.6 }}>
          Documenting international fashion weeks, Chanel runway presentations, and luxury fragrance campaigns on analog 35mm film and digital medium format.
        </p>
      </div>

      {/* Fluid Photo Exhibition Cards with Live EXIF Inspector */}
      <div style={{ marginBottom: '5rem' }}>
        <h2 style={{ fontSize: '1.6rem', fontWeight: 300, color: '#fff', marginBottom: '1.5rem', letterSpacing: '0.05em' }}>
          Selected Editorial Works & Technical Metadata
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              onClick={() => setSelectedExif(idx)}
              style={{
                backgroundColor: '#0c0c12',
                border: selectedExif === idx ? '1px solid #ec4899' : '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '1.75rem',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: selectedExif === idx ? '0 0 30px rgba(236, 72, 153, 0.2)' : 'none'
              }}
            >
              {/* Simulated high-fashion film frame */}
              <div style={{
                height: '240px',
                backgroundColor: '#161620',
                borderRadius: '8px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '1rem',
                marginBottom: '1.25rem',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                position: 'relative'
              }}>
                <span style={{ fontSize: '0.65rem', fontFamily: 'monospace', color: '#ec4899', letterSpacing: '0.1em' }}>
                  FILM ROLL KODAK PORTRA 400 • FRAME 0{photo.id}
                </span>

                <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                  <Image size={36} color="#ec4899" style={{ margin: '0 auto 0.5rem auto' }} />
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>{photo.title}</div>
                  <div style={{ fontSize: '0.72rem', color: '#71717a' }}>Commissioned for {photo.client}</div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#a1a1aa', fontFamily: 'monospace' }}>
                  <span>{photo.shutter}</span>
                  <span>{photo.aperture}</span>
                  <span>{photo.iso}</span>
                </div>
              </div>

              <div style={{ fontSize: '0.8rem', color: '#ec4899', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.2rem' }}>
                {photo.camera}
              </div>
              <div style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 600, marginBottom: '0.2rem' }}>
                Lens: {photo.lens}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#71717a' }}>Click to inspect optical parameters</div>
            </div>
          ))}
        </div>
      </div>

      {/* Private Client Proofing Portal Lock Simulator */}
      <div style={{
        backgroundColor: '#0c0c12',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        padding: '2.5rem',
        maxWidth: '720px',
        margin: '0 auto 4rem auto'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ec4899', marginBottom: '0.5rem', fontWeight: 700 }}>
          <Lock size={18} /> Gated Private Client Proofing Vault
        </div>
        <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '0.5rem' }}>
          Review Unreleased Editorial Sessions
        </h3>
        <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
          Authorized art directors & fashion houses can enter their private access PIN to review contact sheets, watermarked proofs, and high-res selects.
        </p>

        {proofingUnlocked ? (
          <div style={{
            backgroundColor: 'rgba(236, 72, 153, 0.1)',
            border: '1px solid #ec4899',
            padding: '1.5rem',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <CheckCircle2 size={32} color="#ec4899" style={{ margin: '0 auto 0.75rem auto' }} />
            <div style={{ color: '#fff', fontWeight: 700, fontSize: '1.1rem' }}>Vault Unlocked: Chanel Haute Couture Autumn 2026</div>
            <div style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: '0.35rem' }}>48 Full-Resolution RAW Digital Proofs Ready for Download</div>
          </div>
        ) : (
          <form onSubmit={handleProofingLogin} style={{ display: 'flex', gap: '0.75rem' }}>
            <input
              type="password"
              value={proofingPassword}
              onChange={(e) => setProofingPassword(e.target.value)}
              placeholder="Enter client password (e.g. chanel2026)"
              className="form-control"
              style={{ flex: 1, backgroundColor: '#050507', border: '1px solid rgba(255, 255, 255, 0.15)', color: '#fff' }}
            />
            <button
              type="submit"
              style={{
                backgroundColor: '#ec4899',
                color: '#fff',
                padding: '0.75rem 1.5rem',
                borderRadius: '8px',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Unlock Vault
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
