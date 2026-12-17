import React, { useState } from 'react';
import { Calendar, Clock, Users, UtensilsCrossed, Wine, CheckCircle2, Sparkles, MapPin } from 'lucide-react';

export default function RestaurantDemo({ accentColor, onCustomize }) {
  const [activeMenuTab, setActiveMenuTab] = useState('mains');
  const [resDate, setResDate] = useState('2026-10-25');
  const [resTime, setResTime] = useState('7:30 PM');
  const [resGuests, setResGuests] = useState('2 Guests');
  const [resArea, setResArea] = useState("Chef's Hearth Counter");
  const [isReserved, setIsReserved] = useState(false);

  const menu = {
    starters: [
      { name: "Hearth-Charred Sourdough & Cultured Butter", price: "$16", desc: "48-hour fermented heritage grain with smoked sea salt butter." },
      { name: "Hamachi Crudo & White Truffle Oil", price: "$24", desc: "Sashimi-grade yellowtail, pickled shallots, sea grapes, yuzu ponzu." },
      { name: "Ember-Roasted Heirloom Beets", price: "$19", desc: "Whipped goat curd, candied pistachios, 12-year balsamic reduction." }
    ],
    mains: [
      { name: "Dry-Aged Sonoma Duck Breast", price: "$48", desc: "Lavender blossom glaze, charred parsnip purée, fermented blackberry jus." },
      { name: "Hand-Rolled Black Truffle Agnolotti", price: "$38", desc: "Cultured mountain butter, 24-month Parmigiano-Reggiano, fresh Perigord truffle." },
      { name: "A5 Miyazaki Wagyu Striploin (6 oz)", price: "$95", desc: "Charcoal seared over white oak embers with bone marrow butter." }
    ],
    desserts: [
      { name: "Smoked Madagascar Vanilla Tart", price: "$18", desc: "Valrhona dark chocolate ganache, bourbon sea salt caramel." },
      { name: "Meyer Lemon Meringue Sphere", price: "$16", desc: "Basil gelée, shortbread crumble, toasted citrus foam." }
    ],
    cocktails: [
      { name: "Smoked Rosemary Old Fashioned", price: "$22", desc: "Small-batch rye, Demerara syrup, Angostura bitters, white-oak smoke dome." },
      { name: "Midnight in Kyoto", price: "$20", desc: "Japanese gin, elderflower liqueur, sparkling yuzu, lavender mist." }
    ]
  };

  const handleBooking = (e) => {
    e.preventDefault();
    setIsReserved(true);
  };

  return (
    <div style={{
      backgroundColor: '#0a0807',
      color: '#fdf6ee',
      fontFamily: "'Outfit', serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Restaurant Header */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(217, 119, 6, 0.2)',
        paddingBottom: '1.5rem',
        marginBottom: '3rem'
      }}>
        <div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#f59e0b' }}>
            BISTRO LUMINA
          </div>
          <div style={{ fontSize: '0.72rem', letterSpacing: '0.2em', color: '#d97706', textTransform: 'uppercase' }}>
            WOOD-FIRED HEARTH & GASTRONOMY • EST. 2021
          </div>
        </div>

        <nav style={{ display: 'flex', gap: '2rem', fontSize: '0.88rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          <span style={{ color: '#f59e0b', fontWeight: 700 }}>Menu</span>
          <span style={{ color: '#a8a29e' }}>Wine Cellar</span>
          <span style={{ color: '#a8a29e' }}>Private Dining</span>
          <span style={{ color: '#a8a29e' }}>The Hearth</span>
        </nav>

        <a
          href="#reserve"
          style={{
            backgroundColor: '#d97706',
            color: '#0a0807',
            padding: '0.5rem 1.25rem',
            borderRadius: '4px',
            fontSize: '0.82rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.08em'
          }}
        >
          Reserve Table
        </a>
      </header>

      {/* Hero Atmosphere */}
      <div style={{
        backgroundColor: '#140e0b',
        border: '1px solid rgba(217, 119, 6, 0.3)',
        borderRadius: '16px',
        padding: '3.5rem 2.5rem',
        marginBottom: '4rem',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '3rem',
        alignItems: 'center',
        backgroundImage: 'radial-gradient(circle at top right, rgba(217, 119, 6, 0.2), transparent 70%)'
      }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#f59e0b', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '1rem' }}>
            ★ Michelin Guide Selected 2024
          </div>

          <h1 style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', fontWeight: 300, lineHeight: 1.1, color: '#fff', marginBottom: '1rem' }}>
            Seasonal culinary art born over white-oak flames.
          </h1>

          <p style={{ color: '#a8a29e', fontSize: '1.05rem', lineHeight: 1.6, maxWidth: '520px', marginBottom: '2.5rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Experience farm-to-table tasting menus inspired by coastal terroir, artisanal smoke infusing, and rare vintage natural wines.
          </p>

          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={onCustomize}
              style={{
                backgroundColor: '#f59e0b',
                color: '#0a0807',
                padding: '0.9rem 2rem',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: '0.88rem',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Order This Restaurant Website ($549)
            </button>
          </div>
        </div>

        {/* Operating Hours & Location Box */}
        <div style={{
          backgroundColor: '#1b130f',
          border: '1px solid rgba(217, 119, 6, 0.2)',
          borderRadius: '12px',
          padding: '2rem',
          fontSize: '0.9rem'
        }}>
          <h3 style={{ fontSize: '1.15rem', color: '#f59e0b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <UtensilsCrossed size={18} /> Dinner & Tasting Hours
          </h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.6rem', borderBottom: '1px solid rgba(255,255,255,0.06)', marginBottom: '0.6rem' }}>
            <span style={{ color: '#a8a29e' }}>Wednesday — Sunday</span>
            <span style={{ color: '#fff', fontWeight: 700 }}>5:30 PM — 11:00 PM</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.6rem', borderBottom: '1px solid rgba(255,255,255,0.06)', marginBottom: '1rem' }}>
            <span style={{ color: '#a8a29e' }}>Monday & Tuesday</span>
            <span style={{ color: '#78716c' }}>Closed for Farm Harvest</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#a8a29e', fontSize: '0.85rem' }}>
            <MapPin size={16} color="#f59e0b" /> 482 Sonoma Vineyard Way, California
          </div>
        </div>
      </div>

      {/* Interactive Dinner Menu */}
      <div style={{ marginBottom: '5rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <h2 style={{ fontSize: '2.2rem', fontWeight: 400, color: '#fff', marginBottom: '0.5rem' }}>
            The Autumn Tasting Menu
          </h2>
          <p style={{ color: '#a8a29e', fontSize: '0.95rem' }}>Curated nightly by Executive Chef Antoine Rossi.</p>

          {/* Menu Category Switcher */}
          <div style={{ display: 'inline-flex', gap: '0.5rem', marginTop: '1.5rem', backgroundColor: '#140e0b', padding: '0.35rem', borderRadius: '8px', border: '1px solid rgba(217, 119, 6, 0.2)' }}>
            {[
              { id: 'starters', label: 'Starters' },
              { id: 'mains', label: 'Wood-Fired Mains' },
              { id: 'desserts', label: 'Pastry & Sweets' },
              { id: 'cocktails', label: 'Craft Cocktails' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveMenuTab(tab.id)}
                style={{
                  padding: '0.5rem 1.25rem',
                  borderRadius: '6px',
                  backgroundColor: activeMenuTab === tab.id ? '#d97706' : 'transparent',
                  color: activeMenuTab === tab.id ? '#0a0807' : '#a8a29e',
                  fontWeight: activeMenuTab === tab.id ? 800 : 500,
                  fontSize: '0.85rem',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Menu Items List */}
        <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {menu[activeMenuTab].map((item, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                borderBottom: '1px dashed rgba(217, 119, 6, 0.25)',
                paddingBottom: '1rem'
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.18rem', color: '#fff', fontWeight: 500, marginBottom: '0.25rem' }}>
                  {item.name}
                </h3>
                <p style={{ fontSize: '0.85rem', color: '#a8a29e', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  {item.desc}
                </p>
              </div>
              <span style={{ fontSize: '1.25rem', fontWeight: 700, color: '#f59e0b', marginLeft: '2rem' }}>
                {item.price}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Table Reservation Widget */}
      <div id="reserve" style={{
        backgroundColor: '#140e0b',
        border: '1px solid rgba(217, 119, 6, 0.3)',
        borderRadius: '16px',
        padding: '3rem 2.5rem',
        maxWidth: '850px',
        margin: '0 auto 4rem auto'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.8rem', color: '#fff', marginBottom: '0.5rem' }}>
            Book Your Table Experience
          </h2>
          <p style={{ color: '#a8a29e', fontSize: '0.9rem' }}>Instant confirmation. No deposit required for standard dining.</p>
        </div>

        {isReserved ? (
          <div style={{
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid #10b981',
            borderRadius: '12px',
            padding: '2rem',
            textAlign: 'center'
          }}>
            <CheckCircle2 size={36} color="#10b981" style={{ margin: '0 auto 1rem auto' }} />
            <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '0.5rem' }}>Reservation Confirmed!</h3>
            <p style={{ color: '#a8a29e', fontSize: '0.95rem', lineHeight: 1.6 }}>
              We have reserved a table for <strong>{resGuests}</strong> at the <strong>{resArea}</strong> on <strong>{resDate}</strong> at <strong>{resTime}</strong>. A confirmation SMS has been dispatched.
            </p>
            <button
              onClick={() => setIsReserved(false)}
              style={{ marginTop: '1.5rem', background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', padding: '0.5rem 1.25rem', borderRadius: '4px', cursor: 'pointer' }}
            >
              Book Another Experience
            </button>
          </div>
        ) : (
          <form onSubmit={handleBooking} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1.25rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.4rem', fontWeight: 700 }}>Date</label>
              <input
                type="date"
                value={resDate}
                onChange={(e) => setResDate(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', backgroundColor: '#0a0807', border: '1px solid rgba(217, 119, 6, 0.3)', borderRadius: '6px', color: '#fff' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.4rem', fontWeight: 700 }}>Time Slot</label>
              <select
                value={resTime}
                onChange={(e) => setResTime(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', backgroundColor: '#0a0807', border: '1px solid rgba(217, 119, 6, 0.3)', borderRadius: '6px', color: '#fff' }}
              >
                <option>5:30 PM</option>
                <option>6:30 PM</option>
                <option>7:30 PM (Peak)</option>
                <option>8:45 PM</option>
                <option>9:30 PM</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.4rem', fontWeight: 700 }}>Party Size</label>
              <select
                value={resGuests}
                onChange={(e) => setResGuests(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', backgroundColor: '#0a0807', border: '1px solid rgba(217, 119, 6, 0.3)', borderRadius: '6px', color: '#fff' }}
              >
                <option>1 Guest</option>
                <option>2 Guests</option>
                <option>4 Guests</option>
                <option>6 Guests</option>
                <option>Chef Table (8-12)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.4rem', fontWeight: 700 }}>Dining Area</label>
              <select
                value={resArea}
                onChange={(e) => setResArea(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', backgroundColor: '#0a0807', border: '1px solid rgba(217, 119, 6, 0.3)', borderRadius: '6px', color: '#fff' }}
              >
                <option>Chef's Hearth Counter</option>
                <option>Main Dining Room</option>
                <option>Wine Cellar Alcove</option>
                <option>Heated Garden Patio</option>
              </select>
            </div>

            <div style={{ gridColumn: '1 / -1', marginTop: '1rem' }}>
              <button
                type="submit"
                style={{
                  width: '100%',
                  backgroundColor: '#d97706',
                  color: '#0a0807',
                  padding: '1rem',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '1rem',
                  border: 'none',
                  cursor: 'pointer',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em'
                }}
              >
                Confirm Table Reservation
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
