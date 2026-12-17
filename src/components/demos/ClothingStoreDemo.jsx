import React, { useState } from 'react';
import { ShoppingBag, Heart, MessageCircle, Check, Star, ArrowRight, X, Sparkles } from 'lucide-react';

export default function ClothingStoreDemo({ accentColor, onCustomize }) {
  const [cart, setCart] = useState([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState({ 1: 'M', 2: 'S', 3: 'L', 4: 'M' });

  const products = [
    {
      id: 1,
      name: "Mulberry Silk Trench Coat",
      price: 340,
      category: "Outerwear",
      badge: "Limited Edition",
      desc: "Hand-finished 22-momme Mulberry silk with horn buttons and storm flap.",
      colors: ["#be185d", "#1e293b", "#d97706"]
    },
    {
      id: 2,
      name: "Raw Flax Minimalist Trousers",
      price: 195,
      category: "Bottoms",
      badge: "Organic",
      desc: "Breathable European flax linen with relaxed tailored drape and deep pleats.",
      colors: ["#78716c", "#1c1917", "#f5f5f4"]
    },
    {
      id: 3,
      name: "Mongolian Cashmere Turtleneck",
      price: 280,
      category: "Knitwear",
      badge: "Best Seller",
      desc: "Ultra-fine Grade A sustainable cashmere spun in Ulaanbaatar.",
      colors: ["#e2e8f0", "#94a3b8", "#334155"]
    },
    {
      id: 4,
      name: "Tuscan Vachetta Leather Tote",
      price: 420,
      category: "Leather Goods",
      badge: "Handcrafted",
      desc: "Vegetable-tanned full-grain leather with brass hardware and interior laptop sleeve.",
      colors: ["#7c2d12", "#18181b"]
    }
  ];

  const addToBag = (prod) => {
    setCart(prev => [...prev, { ...prod, size: selectedSizes[prod.id] || 'M' }]);
    setIsBagOpen(true);
  };

  const removeFromBag = (index) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const bagTotal = cart.reduce((sum, item) => sum + item.price, 0);

  const openWhatsAppEnquiry = (prodName) => {
    const text = encodeURIComponent(`Hello Velvet & Thread Atelier! I am interested in ordering: ${prodName}. Could you advise on sizing and fabric swatches?`);
    window.open(`https://wa.me/18005278449?text=${text}`, '_blank');
  };

  return (
    <div style={{
      backgroundColor: '#0a0a0e',
      color: '#f8fafc',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      minHeight: '100%',
      padding: '1.5rem'
    }}>
      {/* Top Boutique Announcement */}
      <div style={{
        backgroundColor: '#be185d',
        color: '#fff',
        textAlign: 'center',
        padding: '0.45rem',
        fontSize: '0.75rem',
        fontWeight: 700,
        letterSpacing: '0.12em',
        textTransform: 'uppercase'
      }}>
        Autumn Capsule 2026 • Complimentary International Express Courier on Orders $250+
      </div>

      {/* Boutique Navigation */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '1.75rem 0',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        marginBottom: '2.5rem'
      }}>
        <div style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
          VELVET & THREAD
          <span style={{ display: 'block', fontSize: '0.65rem', letterSpacing: '0.25em', color: '#be185d', fontWeight: 600 }}>
            ARTISAN TEXTILES & BESPOKE TAILORING
          </span>
        </div>

        <nav style={{ display: 'flex', gap: '2rem', fontSize: '0.88rem', fontWeight: 500 }}>
          <span style={{ color: '#be185d', fontWeight: 700 }}>Autumn Lookbook</span>
          <span style={{ color: '#94a3b8' }}>Mulberry Silks</span>
          <span style={{ color: '#94a3b8' }}>Raw Linens</span>
          <span style={{ color: '#94a3b8' }}>Flagship Stores</span>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button
            onClick={() => setIsBagOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              padding: '0.5rem 1rem',
              borderRadius: '9999px',
              color: '#fff',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <ShoppingBag size={16} color="#be185d" />
            Shopping Bag ({cart.length})
          </button>
        </div>
      </header>

      {/* Hero Lookbook Banner */}
      <div style={{
        backgroundColor: '#131118',
        border: '1px solid rgba(190, 24, 93, 0.25)',
        borderRadius: '16px',
        padding: '3rem 2.5rem',
        marginBottom: '3.5rem',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: '2.5rem',
        alignItems: 'center',
        backgroundImage: 'radial-gradient(circle at top right, rgba(190, 24, 93, 0.15), transparent 70%)'
      }}>
        <div>
          <span style={{
            fontSize: '0.72rem',
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: '#f472b6',
            fontWeight: 700,
            display: 'block',
            marginBottom: '0.75rem'
          }}>
            COLLECTION VOL. 08 • LIMITED RUN
          </span>

          <h1 style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.4rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '1rem' }}>
            Tactile Luxury. Organic Silks. Handcrafted Fits.
          </h1>

          <p style={{ color: '#94a3b8', fontSize: '1rem', lineHeight: 1.6, maxWidth: '480px', marginBottom: '2rem' }}>
            Ethically sourced botanical fibers and Mulberry silks tailored by master artisans in Florence and Tokyo.
          </p>

          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={onCustomize}
              style={{
                backgroundColor: '#be185d',
                color: '#fff',
                padding: '0.85rem 2rem',
                borderRadius: '8px',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Order This Boutique Store ($599)
            </button>
          </div>
        </div>

        <div style={{
          backgroundColor: '#1a1622',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '12px',
          padding: '2rem',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '0.85rem', color: '#f472b6', fontWeight: 700, marginBottom: '0.5rem' }}>
            WHATSAPP VIP CONCIERGE
          </div>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            Need a bespoke custom fit or fabric swatch consultation? Message our master tailor directly.
          </p>
          <button
            onClick={() => openWhatsAppEnquiry("Autumn Collection Consultation")}
            style={{
              backgroundColor: '#10b981',
              color: '#04060b',
              padding: '0.75rem 1.5rem',
              borderRadius: '9999px',
              fontWeight: 700,
              fontSize: '0.85rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            <MessageCircle size={16} /> Chat on WhatsApp
          </button>
        </div>
      </div>

      {/* Interactive Products Grid */}
      <div style={{ marginBottom: '4rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '2rem' }}>
          <div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Autumn Capsule Garments</h2>
            <p style={{ fontSize: '0.9rem', color: '#94a3b8' }}>Select your size and swatch to add to bag or order via WhatsApp.</p>
          </div>
          <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>4 Handcrafted Designs</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.75rem' }}>
          {products.map(prod => (
            <div
              key={prod.id}
              style={{
                backgroundColor: '#121218',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'rgba(190, 24, 93, 0.2)', color: '#f472b6', padding: '0.2rem 0.6rem', borderRadius: '4px' }}>
                    {prod.badge}
                  </span>
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff' }}>
                    ${prod.price}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff', marginBottom: '0.35rem' }}>
                  {prod.name}
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5, marginBottom: '1.25rem' }}>
                  {prod.desc}
                </p>

                {/* Size Selector */}
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.72rem', color: '#71717a', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Select Size:</div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {['XS', 'S', 'M', 'L'].map(sz => (
                      <button
                        key={sz}
                        onClick={() => setSelectedSizes(prev => ({ ...prev, [prod.id]: sz }))}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '4px',
                          backgroundColor: selectedSizes[prod.id] === sz ? '#be185d' : 'rgba(255, 255, 255, 0.05)',
                          border: selectedSizes[prod.id] === sz ? '1px solid #be185d' : '1px solid rgba(255, 255, 255, 0.15)',
                          color: '#fff',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '1rem' }}>
                <button
                  onClick={() => addToBag(prod)}
                  style={{
                    flex: 1,
                    backgroundColor: '#fff',
                    color: '#000',
                    border: 'none',
                    padding: '0.65rem',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <ShoppingBag size={14} /> Add to Bag
                </button>

                <button
                  onClick={() => openWhatsAppEnquiry(prod.name)}
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.15)',
                    border: '1px solid rgba(16, 185, 129, 0.4)',
                    color: '#10b981',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                  title="Enquire on WhatsApp"
                >
                  <MessageCircle size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Shopping Bag Slide-Over Drawer Simulator */}
      {isBagOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          justifyContent: 'flex-end',
          zIndex: 9999
        }}>
          <div style={{
            width: '100%',
            maxWidth: '420px',
            backgroundColor: '#121218',
            borderLeft: '1px solid rgba(255, 255, 255, 0.1)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Your Shopping Bag</h3>
                <button onClick={() => setIsBagOpen(false)} style={{ color: '#a1a1aa', background: 'none', border: 'none', cursor: 'pointer' }}>
                  <X size={20} />
                </button>
              </div>

              {cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 0', color: '#71717a' }}>
                  Your shopping bag is empty.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '50vh', overflowY: 'auto' }}>
                  {cart.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '6px' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{item.name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Size: {item.size} • ${item.price}</div>
                      </div>
                      <button onClick={() => removeFromBag(idx)} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer' }}>
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', fontWeight: 800, marginBottom: '1rem' }}>
                  <span>Subtotal:</span>
                  <span style={{ color: '#f472b6' }}>${bagTotal}</span>
                </div>
                <button
                  onClick={() => alert(`Simulated Checkout: Placing order for $${bagTotal}! This demonstrates working shopping bag & payment integration.`)}
                  style={{
                    width: '100%',
                    backgroundColor: '#be185d',
                    color: '#fff',
                    padding: '0.85rem',
                    borderRadius: '8px',
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer'
                  }}
                >
                  Proceed to Secure Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
