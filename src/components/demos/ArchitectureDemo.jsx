import React, { useState } from 'react';
import { Sparkles, ArrowRight, Compass, Ruler, Building, Calendar, Check, Layers, Award } from 'lucide-react';

export default function ArchitectureDemo({ accentColor, onCustomize }) {
  const [selectedMaterial, setSelectedMaterial] = useState('basalt');
  const [showInquiryModal, setShowInquiryModal] = useState(false);

  const materials = [
    { id: 'basalt', name: 'Volcanic Basalt', origin: 'Kyoto, Japan', texture: '#1c1f24', desc: 'Dense dark igneous stone with porous tactile honesty.' },
    { id: 'cedar', name: 'Smoked Nordic Cedar', origin: 'Nagano Alpine', texture: '#5c4033', desc: 'Slow-growth timber charred in accordance with Shou Sugi Ban tradition.' },
    { id: 'brass', name: 'Brushed Raw Brass', origin: 'Cologne, Germany', texture: '#a38048', desc: 'Unlacquered architectural metal that acquires a noble living patina over decades.' }
  ];

  const currentMat = materials.find(m => m.id === selectedMaterial);

  return (
    <div style={{
      backgroundColor: '#08080a',
      color: '#f4f4f5',
      fontFamily: "'Outfit', serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Editorial Header */}
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        borderBottom: '1px solid rgba(255, 255, 255, 0.15)',
        paddingBottom: '1.5rem',
        marginBottom: '3rem'
      }}>
        <div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, letterSpacing: '-0.03em', textTransform: 'uppercase' }}>
            MAYA LIN STUDIO
          </div>
          <div style={{ fontSize: '0.72rem', letterSpacing: '0.2em', color: '#a1a1aa', textTransform: 'uppercase' }}>
            Spatial Architecture & Environmental Form • Kyoto & Oslo
          </div>
        </div>

        <nav style={{ display: 'flex', gap: '2rem', fontSize: '0.82rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          <span style={{ color: '#fff', borderBottom: '1px solid #fff', paddingBottom: '2px' }}>Selected Monoliths</span>
          <span style={{ color: '#71717a' }}>Studio Philosophy</span>
          <span style={{ color: '#71717a' }}>Material Library</span>
          <button
            onClick={() => setShowInquiryModal(true)}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.4)',
              color: '#fff',
              padding: '0.4rem 1rem',
              fontSize: '0.75rem',
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              cursor: 'pointer'
            }}
          >
            Commission Brief
          </button>
        </nav>
      </header>

      {/* Hero Visual Section: Monolithic Architectural Statement */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '3rem',
        alignItems: 'center',
        marginBottom: '5rem'
      }}>
        <div>
          <div style={{
            fontSize: '0.75rem',
            letterSpacing: '0.25em',
            textTransform: 'uppercase',
            color: '#d4d4d8',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <Compass size={14} /> 35°41'22.1"N 139°41'30.2"E • ISSUE NO. 24
          </div>

          <h1 style={{
            fontSize: 'clamp(2.5rem, 5vw, 4.2rem)',
            fontWeight: 300,
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            marginBottom: '1.5rem',
            color: '#ffffff'
          }}>
            Silence in <em style={{ fontStyle: 'italic', fontWeight: 400, color: '#e4e4e7' }}>basalt</em> and cast light.
          </h1>

          <p style={{
            fontSize: '1.05rem',
            color: '#a1a1aa',
            lineHeight: 1.7,
            maxWidth: '520px',
            marginBottom: '2.5rem',
            fontFamily: "'Plus Jakarta Sans', sans-serif"
          }}>
            We design contemplative residential sanctuaries and cultural pavilions that emerge organically from topography. Rooted in brutalist structural honesty and Scandinavian naturalism.
          </p>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button
              onClick={onCustomize}
              style={{
                backgroundColor: '#f4f4f5',
                color: '#09090b',
                padding: '0.9rem 2rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Order This Architectural Website ($549)
            </button>
            <span style={{ fontSize: '0.82rem', color: '#71717a' }}>LEED Platinum Certified Architecture</span>
          </div>
        </div>

        {/* Architectural Blueprint Visual Card */}
        <div style={{
          backgroundColor: '#121216',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          padding: '2rem',
          position: 'relative',
          boxShadow: '0 30px 60px rgba(0, 0, 0, 0.7)'
        }}>
          {/* Blueprint Grid Lines */}
          <div style={{
            border: '1px dashed rgba(255, 255, 255, 0.2)',
            height: '280px',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '1.25rem',
            backgroundImage: 'radial-gradient(circle at center, rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
            backgroundSize: '20px 20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#71717a', fontFamily: 'monospace' }}>
              <span>PROJECT: THE OBSIDIAN PAVILION</span>
              <span>SCALE: 1:50 METRIC</span>
            </div>

            {/* Geometric Floorplan sketch */}
            <div style={{ textAlign: 'center' }}>
              <div style={{
                width: '160px',
                height: '110px',
                border: '2px solid rgba(255, 255, 255, 0.8)',
                margin: '0 auto',
                position: 'relative'
              }}>
                <div style={{ position: 'absolute', top: '-10px', right: '20px', background: '#121216', padding: '0 5px', fontSize: '0.65rem', color: '#d4d4d8' }}>
                  CENTRAL ATRIUM 18.4m²
                </div>
                <div style={{ width: '60px', height: '60px', borderRight: '1px solid rgba(255, 255, 255, 0.4)', borderBottom: '1px solid rgba(255, 255, 255, 0.4)' }} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#71717a', fontFamily: 'monospace' }}>
              <span>SECTION A-A' CANTILEVER</span>
              <span>ELEVATION: +420.00m</span>
            </div>
          </div>

          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: '#d4d4d8', letterSpacing: '0.05em' }}>
              Built in Kyoto, Japan • 2024
            </span>
            <span style={{ fontSize: '0.75rem', color: '#a1a1aa', border: '1px solid rgba(255,255,255,0.2)', padding: '0.2rem 0.6rem' }}>
              GOLD MEDAL CITATION
            </span>
          </div>
        </div>
      </div>

      {/* INTERACTIVE MATERIAL TACTILE PALETTE */}
      <div style={{
        backgroundColor: '#0f0f13',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        padding: '2.5rem',
        marginBottom: '5rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '1.5rem' }}>
          <div>
            <div style={{ fontSize: '0.75rem', letterSpacing: '0.2em', color: '#a1a1aa', textTransform: 'uppercase' }}>
              Tactile Palette Selector
            </div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 300, color: '#fff' }}>
              Indigenous & Sustainable Matter
            </h2>
          </div>
          <span style={{ fontSize: '0.8rem', color: '#71717a' }}>Select material to inspect architectural application</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
          {materials.map(mat => {
            const isSelected = selectedMaterial === mat.id;
            return (
              <div
                key={mat.id}
                onClick={() => setSelectedMaterial(mat.id)}
                style={{
                  padding: '1.5rem',
                  backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                  border: isSelected ? '1px solid #fff' : '1px solid rgba(255, 255, 255, 0.08)',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <div style={{ width: '36px', height: '36px', backgroundColor: mat.texture, borderRadius: '2px', marginBottom: '1rem', border: '1px solid rgba(255,255,255,0.2)' }} />
                <h4 style={{ fontSize: '1.1rem', color: '#fff', fontWeight: 400, marginBottom: '0.25rem' }}>{mat.name}</h4>
                <div style={{ fontSize: '0.75rem', color: '#a1a1aa', letterSpacing: '0.05em' }}>{mat.origin}</div>
              </div>
            );
          })}
        </div>

        {/* Selected Material Detail */}
        <div style={{
          padding: '1.25rem',
          backgroundColor: '#16161c',
          borderLeft: '3px solid #fff',
          fontSize: '0.9rem',
          color: '#d4d4d8',
          lineHeight: 1.6
        }}>
          <strong>{currentMat.name}:</strong> {currentMat.desc}
        </div>
      </div>

      {/* Selected Architectural Works */}
      <div style={{ marginBottom: '4rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 300, color: '#fff' }}>
            Built Sanctuaries (2022 - 2026)
          </h2>
          <span style={{ fontSize: '0.8rem', color: '#71717a', letterSpacing: '0.1em' }}>ARCHIVE 01 — 03</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>
          {[
            { name: "The Obsidian Pavilion", loc: "Basalt Valley, Kyoto", year: "2024", area: "1,200 m²", type: "Cultural Civic" },
            { name: "Komorebi Alpine Villa", loc: "Nagano Forest", year: "2025", area: "680 m²", type: "Private Residential" },
            { name: "Nordic Fjord Gallery", loc: "Bergen Coastline", year: "2026", area: "2,400 m²", type: "Museum Space" }
          ].map((project, idx) => (
            <div key={idx} style={{ borderTop: '1px solid rgba(255, 255, 255, 0.2)', paddingTop: '1.25rem' }}>
              <div style={{ fontSize: '0.75rem', color: '#71717a', letterSpacing: '0.1em', marginBottom: '0.35rem' }}>
                {project.type} • {project.year}
              </div>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 400, color: '#fff', marginBottom: '0.5rem' }}>
                {project.name}
              </h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#a1a1aa' }}>
                <span>{project.loc}</span>
                <span>{project.area}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Client Consultation Brief Modal Simulator */}
      {showInquiryModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.85)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1.5rem'
        }}>
          <div style={{
            backgroundColor: '#121216',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            padding: '2.5rem',
            maxWidth: '520px',
            width: '100%'
          }}>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 300, color: '#fff', marginBottom: '0.5rem' }}>
              Commission Architectural Brief
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#a1a1aa', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              Maya Lin Studio accepts a limited quota of 4 bespoke commissions annually. Please outline your location, site topography, and envisioned square meterage.
            </p>
            <input type="text" placeholder="Your Name or Estate Trustee" className="form-control" style={{ marginBottom: '1rem', background: '#0a0a0d', color: '#fff' }} />
            <input type="email" placeholder="Official Contact Email" className="form-control" style={{ marginBottom: '1rem', background: '#0a0a0d', color: '#fff' }} />
            <textarea placeholder="Site location, land parcel hectares, timeline..." rows="3" className="form-control" style={{ marginBottom: '1.5rem', background: '#0a0a0d', color: '#fff' }} />
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowInquiryModal(false)} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', padding: '0.6rem 1.25rem', cursor: 'pointer' }}>Cancel</button>
              <button onClick={() => { alert('Architectural brief received. Studio Director will contact you within 48h.'); setShowInquiryModal(false); }} style={{ background: '#fff', color: '#000', border: 'none', padding: '0.6rem 1.5rem', fontWeight: 700, cursor: 'pointer' }}>Submit Commission Brief</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
