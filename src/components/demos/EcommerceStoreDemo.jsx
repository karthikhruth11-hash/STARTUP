import React, { useState } from 'react';
import { ShoppingBag, Search, Star, Heart, Check, Trash2, ArrowRight, X } from 'lucide-react';

export default function EcommerceStoreDemo({ accentColor, onCustomize }) {
  const [selectedCat, setSelectedCat] = useState('all');
  const [cart, setCart] = useState([
    { id: 1, name: "NovaFlow ANC Wireless Headphones", price: 299, qty: 1, img: "🎧" }
  ]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);

  const products = [
    { id: 1, name: "NovaFlow ANC Wireless Headphones", cat: "audio", price: 299, rating: 4.9, icon: "🎧", stock: "In Stock" },
    { id: 2, name: "KeyCraft Pro 75% Mechanical Keyboard", cat: "keyboards", price: 189, rating: 4.8, icon: "⌨️", stock: "Only 3 Left" },
    { id: 3, name: "Studio Desk Pad (Natural Merino Felt)", cat: "desk", price: 49, rating: 4.9, icon: "🖱️", stock: "In Stock" },
    { id: 4, name: "Aluminum MagSafe Charger Stand", cat: "accessories", price: 65, rating: 4.7, icon: "⚡", stock: "In Stock" }
  ];

  const addToCart = (p) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === p.id);
      if (existing) {
        return prev.map(item => item.id === p.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, { id: p.id, name: p.name, price: p.price, qty: 1, img: p.icon }];
    });
    setIsCartOpen(true);
  };

  const updateQty = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = item.qty + delta;
        return newQty > 0 ? { ...item, qty: newQty } : item;
      }
      return item;
    }));
  };

  const removeItem = (id) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const applyCoupon = (e) => {
    e.preventDefault();
    if (couponCode.toUpperCase() === 'SAVE20') {
      setDiscountPercent(20);
    } else {
      alert('Invalid coupon. Try using "SAVE20" for 20% off!');
    }
  };

  const rawSubtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discountAmount = Math.round(rawSubtotal * (discountPercent / 100));
  const finalTotal = rawSubtotal - discountAmount;

  return (
    <div style={{
      backgroundColor: '#070a14',
      color: '#f8fafc',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Top Ecom Header */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        paddingBottom: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#6366f1' }}>
          TECHSTORE PRO
          <span style={{ display: 'block', fontSize: '0.65rem', color: '#94a3b8', letterSpacing: '0.15em' }}>
            PRECISION DESK HARDWARE & AUDIO
          </span>
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button
            onClick={() => setIsCartOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#6366f1',
              color: '#fff',
              border: 'none',
              padding: '0.55rem 1.25rem',
              borderRadius: '9999px',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            <ShoppingBag size={16} /> Bag ({cart.reduce((s, i) => s + i.qty, 0)})
          </button>
        </div>
      </header>

      {/* Hero Storefront Banner */}
      <div style={{
        backgroundColor: '#0d1326',
        border: '1px solid rgba(99, 102, 241, 0.3)',
        borderRadius: '16px',
        padding: '2.5rem',
        marginBottom: '3rem',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '2rem'
      }}>
        <div>
          <span className="badge badge-primary" style={{ marginBottom: '0.5rem' }}>Full E-Commerce Architecture</span>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#fff', marginBottom: '0.75rem' }}>
            Acoustic Purity & Mechanical Tactility.
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.95rem', maxWidth: '520px', marginBottom: '1.5rem' }}>
            Live functional e-commerce demonstration with cart management, coupon codes, and checkout integration.
          </p>
          <button
            onClick={onCustomize}
            className="btn btn-primary"
          >
            Order This E-Commerce Store ($699)
          </button>
        </div>
        <div style={{ fontSize: '4.5rem' }}>🎧</div>
      </div>

      {/* Products Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', marginBottom: '4rem' }}>
        {products.map(p => (
          <div
            key={p.id}
            style={{
              backgroundColor: '#0c1120',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '12px',
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}
          >
            <div>
              <div style={{ fontSize: '3rem', textAlign: 'center', margin: '1rem 0' }}>{p.icon}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                <span style={{ color: '#f59e0b', fontWeight: 700 }}>★ {p.rating}</span>
                <span style={{ color: '#10b981' }}>{p.stock}</span>
              </div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', marginBottom: '0.5rem' }}>{p.name}</h3>
            </div>

            <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>${p.price}</span>
              <button
                onClick={() => addToCart(p)}
                style={{
                  backgroundColor: '#6366f1',
                  color: '#fff',
                  border: 'none',
                  padding: '0.45rem 1rem',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer'
                }}
              >
                Add to Cart
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Cart Drawer */}
      {isCartOpen && (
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
            backgroundColor: '#0c1120',
            borderLeft: '1px solid rgba(99, 102, 241, 0.3)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff' }}>Your Shopping Cart</h3>
                <button onClick={() => setIsCartOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={20} /></button>
              </div>

              {cart.map(item => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff' }}>{item.name}</div>
                    <div style={{ fontSize: '0.8rem', color: '#818cf8' }}>${item.price} x {item.qty}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <button onClick={() => updateQty(item.id, -1)} style={{ padding: '0.2rem 0.5rem', background: '#1e293b', border: 'none', color: '#fff', cursor: 'pointer', borderRadius: '4px' }}>-</button>
                    <span>{item.qty}</span>
                    <button onClick={() => updateQty(item.id, 1)} style={{ padding: '0.2rem 0.5rem', background: '#1e293b', border: 'none', color: '#fff', cursor: 'pointer', borderRadius: '4px' }}>+</button>
                    <button onClick={() => removeItem(item.id)} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', marginLeft: '0.5rem' }}><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              {/* Coupon Form */}
              <form onSubmit={applyCoupon} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <input
                  type="text"
                  placeholder="Coupon: SAVE20"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.8rem' }}
                />
                <button type="submit" className="btn btn-secondary btn-sm">Apply</button>
              </form>

              <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '1rem', marginBottom: '1.25rem' }}>
                {discountPercent > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10b981', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                    <span>Discount (SAVE20):</span>
                    <span>-${discountAmount}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.2rem', fontWeight: 800, color: '#fff' }}>
                  <span>Total:</span>
                  <span style={{ color: '#10b981' }}>${finalTotal}</span>
                </div>
              </div>

              <button
                onClick={() => alert(`Simulated Stripe Checkout for $${finalTotal}! Payment token authorized.`)}
                className="btn btn-primary"
                style={{ width: '100%', padding: '0.85rem' }}
              >
                Proceed to Stripe Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
