import React, { useState } from 'react';
import { Dumbbell, Calendar, Clock, Trophy, Flame, CheckCircle2, User, Sparkles } from 'lucide-react';

export default function GymFitnessDemo({ accentColor, onCustomize }) {
  const [selectedDay, setSelectedDay] = useState('Mon');
  const [claimedPass, setClaimedPass] = useState(false);

  const schedule = {
    Mon: [
      { time: '06:00 AM', name: 'Hyrox Conditioning & MetCon', coach: 'Marcus Stone', intensity: 'High' },
      { time: '12:00 PM', name: 'Olympic Weightlifting Fundamentals', coach: 'Sarah Vance', intensity: 'Intermediate' },
      { time: '06:00 PM', name: 'Functional HIIT & Core Recovery', coach: 'Marcus Stone', intensity: 'High' }
    ],
    Tue: [
      { time: '07:00 AM', name: 'Powerlifting Squat & Bench Mechanics', coach: 'Coach Dave', intensity: 'Heavy' },
      { time: '05:30 PM', name: 'Kettlebell Flow & Contrast Plunge', coach: 'Elena Woods', intensity: 'Moderate' }
    ],
    Wed: [
      { time: '06:00 AM', name: 'MetCon Endurance & Rowing Intervals', coach: 'Marcus Stone', intensity: 'High' },
      { time: '06:30 PM', name: 'Mobility & Guided Infrared Recovery', coach: 'Elena Woods', intensity: 'Recovery' }
    ],
    Thu: [
      { time: '07:00 AM', name: 'Clean & Jerk Technique Clinic', coach: 'Sarah Vance', intensity: 'Advanced' },
      { time: '06:00 PM', name: 'Athletic Speed & Agility Drills', coach: 'Coach Dave', intensity: 'High' }
    ],
    Fri: [
      { time: '06:00 AM', name: 'Friday Benchmark WOD', coach: 'Marcus Stone', intensity: 'Max Effort' },
      { time: '05:00 PM', name: 'Community Lift & Cold Plunge Social', coach: 'All Coaches', intensity: 'All Levels' }
    ]
  };

  return (
    <div style={{
      backgroundColor: '#0a0a0c',
      color: '#f8fafc',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Top Banner */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(239, 68, 68, 0.3)',
        paddingBottom: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Flame size={28} color="#ef4444" />
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 900, letterSpacing: '0.02em', color: '#fff' }}>
              PULSEFIT ATHLETIC CLUB
            </div>
            <div style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: 800, letterSpacing: '0.15em' }}>
              PERFORMANCE STRENGTH • HYROX • CONTRAST RECOVERY
            </div>
          </div>
        </div>

        <button
          onClick={onCustomize}
          style={{
            backgroundColor: '#ef4444',
            color: '#fff',
            padding: '0.6rem 1.4rem',
            borderRadius: '6px',
            fontWeight: 800,
            fontSize: '0.85rem',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          Order Fitness Website ($499)
        </button>
      </header>

      {/* Hero Atmosphere */}
      <div style={{
        backgroundColor: '#120f12',
        border: '1px solid rgba(239, 68, 68, 0.3)',
        borderRadius: '16px',
        padding: '3rem 2.5rem',
        marginBottom: '3.5rem',
        backgroundImage: 'radial-gradient(circle at top right, rgba(239, 68, 68, 0.2), transparent 70%)'
      }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f87171', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
          ELITE COACHING • 15,000 SQ FT FACILITY
        </span>
        <h1 style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', fontWeight: 900, color: '#fff', margin: '0.5rem 0 1rem 0', lineHeight: 1.1 }}>
          Build Unbreakable Physical Resilience.
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1rem', maxWidth: '560px', marginBottom: '2rem', lineHeight: 1.6 }}>
          Eleiko competition bars, custom conditioning turf, cold plunge tubs, and guided functional training for athletes at every level.
        </p>

        {/* Free Pass Claim Box */}
        <div style={{
          backgroundColor: '#1c1518',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '12px',
          padding: '1.5rem',
          maxWidth: '520px'
        }}>
          {claimedPass ? (
            <div style={{ color: '#10b981', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckCircle2 size={20} /> 1-Day Trial Pass Activated! Check your phone for QR barcode.
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#fff', marginBottom: '0.4rem' }}>
                Claim Free 1-Day All-Access Pass
              </div>
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '1rem' }}>
                Includes full gym floor access, any group conditioning class, and infrared sauna recovery.
              </p>
              <button
                onClick={() => setClaimedPass(true)}
                style={{
                  backgroundColor: '#ef4444',
                  color: '#fff',
                  padding: '0.65rem 1.5rem',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                Claim Free Day Pass
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Class Timetable */}
      <div style={{ marginBottom: '4rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 900, color: '#fff' }}>Weekly Class Schedule</h2>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem' }}>Live daily coaching schedule with certified master trainers.</p>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(day => (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '6px',
                  backgroundColor: selectedDay === day ? '#ef4444' : 'rgba(255, 255, 255, 0.05)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                {day}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {(schedule[selectedDay] || []).map((c, i) => (
            <div
              key={i}
              style={{
                backgroundColor: '#121217',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                padding: '1.25rem',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#ef4444', minWidth: '95px' }}>
                  {c.time}
                </span>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>{c.name}</h3>
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Coach: {c.coach}</span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ fontSize: '0.72rem', backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#f87171', padding: '0.2rem 0.6rem', borderRadius: '4px', fontWeight: 700 }}>
                  {c.intensity}
                </span>
                <button
                  onClick={() => alert(`Seat reserved for ${c.name} at ${c.time}! See you on the turf.`)}
                  style={{
                    backgroundColor: '#fff',
                    color: '#000',
                    padding: '0.45rem 1rem',
                    borderRadius: '4px',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    border: 'none',
                    cursor: 'pointer'
                  }}
                >
                  Book Class
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
