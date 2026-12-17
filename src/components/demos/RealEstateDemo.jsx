import React, { useState } from 'react';
import { Building2, Search, MapPin, Bed, Bath, Maximize, Calendar, DollarSign, Calculator, Eye, CheckCircle2 } from 'lucide-react';

export default function RealEstateDemo({ accentColor, onCustomize }) {
  const [selectedCity, setSelectedCity] = useState('all');
  const [minBeds, setMinBeds] = useState(0);
  const [virtualTourProp, setVirtualTourProp] = useState(null);

  // Mortgage Calculator state
  const [homePrice, setHomePrice] = useState(12000000);
  const [downPaymentPercent, setDownPaymentPercent] = useState(20);
  const [loanTermYears, setLoanTermYears] = useState(30);
  const interestRate = 0.065; // 6.5%

  const properties = [
    {
      id: 1,
      title: "The Bel Air Horizon Estate",
      city: "Los Angeles",
      address: "1048 Stradella Rd, Bel Air, CA",
      price: 14800000,
      beds: 6,
      baths: 9,
      sqft: "11,500",
      type: "Modern Architectural Villa",
      tag: "Trophy Asset",
      features: ["Zero-edge infinity pool", "1,200 bottle wine cellar", "Subterranean 8-car gallery"]
    },
    {
      id: 2,
      title: "TriBeCa Glass Penthouse & Terrace",
      city: "New York",
      address: "56 Leonard St, TriBeCa, NYC",
      price: 9250000,
      beds: 4,
      baths: 5,
      sqft: "5,800",
      type: "Duplex Penthouse",
      tag: "Skyline Views",
      features: ["Wraparound outdoor terrace", "Private elevator landing", "Boffi custom kitchen"]
    },
    {
      id: 3,
      title: "Venetian Islands Deepwater Sanctuary",
      city: "Miami",
      address: "214 San Marino Dr, Miami Beach, FL",
      price: 11500000,
      beds: 5,
      baths: 6,
      sqft: "7,200",
      type: "Waterfront Residence",
      tag: "Deepwater Yacht Dock",
      features: ["100ft private dock", "Rooftop summer kitchen", "Smart home automation"]
    }
  ];

  // Mortgage calculation formula
  const principal = homePrice * (1 - downPaymentPercent / 100);
  const monthlyRate = interestRate / 12;
  const numPayments = loanTermYears * 12;
  const monthlyPayment = Math.round(
    (principal * (monthlyRate * Math.pow(1 + monthlyRate, numPayments))) /
    (Math.pow(1 + monthlyRate, numPayments) - 1)
  );

  const filteredProps = properties.filter(p => {
    const cityMatch = selectedCity === 'all' || p.city.toLowerCase() === selectedCity.toLowerCase();
    const bedMatch = p.beds >= minBeds;
    return cityMatch && bedMatch;
  });

  return (
    <div style={{
      backgroundColor: '#070a12',
      color: '#f8fafc',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Header */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        paddingBottom: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        <div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
            APEX PRIME REALTY
          </div>
          <div style={{ fontSize: '0.68rem', letterSpacing: '0.2em', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 600 }}>
            GLOBAL LUXURY ESTATES & TROPHY ASSETS
          </div>
        </div>

        <nav style={{ display: 'flex', gap: '2rem', fontSize: '0.88rem', fontWeight: 500 }}>
          <span style={{ color: '#38bdf8', fontWeight: 700 }}>Exclusive Listings</span>
          <span style={{ color: '#94a3b8' }}>Virtual Tours</span>
          <span style={{ color: '#94a3b8' }}>Sold Portfolio</span>
          <span style={{ color: '#94a3b8' }}>Private Advisory</span>
        </nav>

        <button
          onClick={onCustomize}
          style={{
            backgroundColor: '#0284c7',
            color: '#fff',
            padding: '0.55rem 1.25rem',
            borderRadius: '6px',
            fontSize: '0.85rem',
            fontWeight: 700,
            border: 'none',
            cursor: 'pointer'
          }}
        >
          Order Realty Website ($649)
        </button>
      </header>

      {/* Hero & Search Engine Filter Bar */}
      <div style={{
        backgroundColor: '#0d1424',
        border: '1px solid rgba(56, 189, 248, 0.25)',
        borderRadius: '16px',
        padding: '3rem 2.5rem',
        marginBottom: '3.5rem',
        backgroundImage: 'radial-gradient(circle at top right, rgba(2, 132, 199, 0.2), transparent 70%)'
      }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#38bdf8' }}>
          OFF-MARKET & TROPHY RESIDENCES
        </span>
        <h1 style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.4rem)', fontWeight: 800, color: '#fff', margin: '0.5rem 0 1.5rem 0', lineHeight: 1.15 }}>
          Extraordinary Architectural Estates. Confidential Brokerage.
        </h1>

        {/* Filter Bar */}
        <div style={{
          backgroundColor: 'rgba(7, 10, 18, 0.85)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          padding: '1.25rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
          alignItems: 'center'
        }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Location</label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="form-control"
              style={{ padding: '0.65rem', fontSize: '0.88rem' }}
            >
              <option value="all">All Prime Markets</option>
              <option value="los angeles">Bel Air / Los Angeles</option>
              <option value="new york">TriBeCa / New York</option>
              <option value="miami">Miami Beach Waterfront</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Min Bedrooms</label>
            <select
              value={minBeds}
              onChange={(e) => setMinBeds(parseInt(e.target.value))}
              className="form-control"
              style={{ padding: '0.65rem', fontSize: '0.88rem' }}
            >
              <option value="0">Any Bedrooms</option>
              <option value="4">4+ Bedrooms</option>
              <option value="5">5+ Bedrooms</option>
              <option value="6">6+ Bedrooms</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <div style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: 600 }}>
              Showing {filteredProps.length} Luxury Listings
            </div>
          </div>
        </div>
      </div>

      {/* Property Listings Cards */}
      <div style={{ marginBottom: '4.5rem' }}>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '1.5rem', color: '#fff' }}>
          Curated Architectural Residences
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
          {filteredProps.map(prop => (
            <div
              key={prop.id}
              style={{
                backgroundColor: '#0c1222',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '1.75rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.72rem', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', padding: '0.2rem 0.6rem', borderRadius: '4px', fontWeight: 700 }}>
                    {prop.tag}
                  </span>
                  <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#10b981' }}>
                    ${(prop.price / 1000000).toFixed(2)}M
                  </span>
                </div>

                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.35rem' }}>
                  {prop.title}
                </h3>

                <div style={{ fontSize: '0.82rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '1.25rem' }}>
                  <MapPin size={14} color="#38bdf8" /> {prop.address}
                </div>

                {/* Specs row */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.85rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  marginBottom: '1.25rem',
                  fontSize: '0.82rem'
                }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Bed size={15} color="#38bdf8" /> {prop.beds} Beds</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Bath size={15} color="#38bdf8" /> {prop.baths} Baths</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Maximize size={15} color="#38bdf8" /> {prop.sqft} sq ft</span>
                </div>

                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '1.5rem' }}>
                  {prop.features.map((f, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ color: '#10b981' }}>✓</span> {f}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  onClick={() => setVirtualTourProp(prop)}
                  style={{
                    flex: 1,
                    backgroundColor: 'rgba(56, 189, 248, 0.15)',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    color: '#38bdf8',
                    padding: '0.65rem',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <Eye size={14} /> 3D Virtual Tour
                </button>

                <button
                  onClick={() => alert(`Private viewing appointment scheduled for ${prop.title}. A broker will contact you shortly.`)}
                  style={{
                    flex: 1,
                    backgroundColor: '#0284c7',
                    border: 'none',
                    color: '#fff',
                    padding: '0.65rem',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <Calendar size={14} /> Schedule Viewing
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Mortgage Calculator */}
      <div style={{
        backgroundColor: '#0d1424',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        padding: '2.5rem',
        maxWidth: '850px',
        margin: '0 auto 4rem auto'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8', marginBottom: '0.5rem', fontWeight: 700 }}>
          <Calculator size={18} /> Interactive Mortgage & Cashflow Estimator
        </div>
        <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '1.5rem' }}>
          Calculate Estimated Monthly Carrying Investment
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
          <div>
            <label className="form-label" style={{ fontSize: '0.8rem' }}>Purchase Price: ${(homePrice).toLocaleString()}</label>
            <input
              type="range"
              min="5000000"
              max="25000000"
              step="500000"
              value={homePrice}
              onChange={(e) => setHomePrice(parseInt(e.target.value))}
              style={{ width: '100%', cursor: 'pointer' }}
            />
          </div>

          <div>
            <label className="form-label" style={{ fontSize: '0.8rem' }}>Down Payment: {downPaymentPercent}% (${((homePrice * downPaymentPercent) / 100).toLocaleString()})</label>
            <input
              type="range"
              min="10"
              max="50"
              step="5"
              value={downPaymentPercent}
              onChange={(e) => setDownPaymentPercent(parseInt(e.target.value))}
              style={{ width: '100%', cursor: 'pointer' }}
            />
          </div>

          <div style={{
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            padding: '1rem',
            borderRadius: '8px',
            textAlign: 'center',
            border: '1px solid rgba(56, 189, 248, 0.3)'
          }}>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase' }}>Est. Monthly Payment</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#38bdf8' }}>${monthlyPayment.toLocaleString()}/mo</div>
            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>At 6.5% 30-Year Fixed Rate</div>
          </div>
        </div>
      </div>

      {/* 3D Virtual Tour Modal Simulator */}
      {virtualTourProp && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.88)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1.5rem'
        }}>
          <div style={{
            backgroundColor: '#0c1222',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            borderRadius: '16px',
            padding: '2rem',
            maxWidth: '680px',
            width: '100%'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <span className="badge badge-primary">360° Interactive Tour</span>
                <h3 style={{ fontSize: '1.3rem', color: '#fff', marginTop: '0.3rem' }}>{virtualTourProp.title}</h3>
              </div>
              <button onClick={() => setVirtualTourProp(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
            </div>

            {/* Virtual 3D Canvas Mockup */}
            <div style={{
              height: '280px',
              backgroundColor: '#040711',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              overflow: 'hidden'
            }}>
              <div style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: 'radial-gradient(circle, rgba(56, 189, 248, 0.15) 1px, transparent 1px)',
                backgroundSize: '30px 30px'
              }} />
              <Eye size={42} color="#38bdf8" style={{ marginBottom: '1rem', animation: 'floatAnim 3s infinite' }} />
              <div style={{ color: '#fff', fontWeight: 700, fontSize: '1.1rem' }}>Panoramic Floorplan & 3D Spatial Mesh Loaded</div>
              <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginTop: '0.35rem' }}>Drag with mouse to rotate through Main Living Gallery and Infinity Terrace</div>
            </div>

            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Matterport 3D Verified Scan</span>
              <button onClick={() => setVirtualTourProp(null)} className="btn btn-primary btn-sm">Close Tour</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
