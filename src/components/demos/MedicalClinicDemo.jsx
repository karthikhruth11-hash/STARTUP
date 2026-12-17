import React, { useState } from 'react';
import { HeartPulse, Calendar, Clock, UserCheck, Shield, Phone, CheckCircle2, Search } from 'lucide-react';

export default function MedicalClinicDemo({ accentColor, onCustomize }) {
  const [selectedDoctor, setSelectedDoctor] = useState('Dr. Sarah Chen, MD');
  const [selectedDate, setSelectedDate] = useState('2026-10-26');
  const [selectedSlot, setSelectedSlot] = useState('10:30 AM');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [insCheck, setInsCheck] = useState('');
  const [insStatus, setInsStatus] = useState(null);

  const doctors = [
    { name: "Dr. Sarah Chen, MD", spec: "Primary Care & Preventative Medicine", rating: "4.9 ★ (210 reviews)", edu: "Johns Hopkins University School of Medicine" },
    { name: "Dr. Jonathan Hayes, MD", spec: "Orthopedic Surgery & Sports Medicine", rating: "5.0 ★ (185 reviews)", edu: "Harvard Medical School" },
    { name: "Dr. Emily Rivera, MD", spec: "Cardiology & Vascular Health", rating: "4.9 ★ (140 reviews)", edu: "Stanford University Medicine" }
  ];

  const handleBooking = (e) => {
    e.preventDefault();
    setBookingConfirmed(true);
  };

  const handleInsuranceCheck = (e) => {
    e.preventDefault();
    if (!insCheck.trim()) return;
    setInsStatus(`✓ Verified: ${insCheck} is fully accepted at in-network tier at NovaHealth.`);
  };

  return (
    <div style={{
      backgroundColor: '#070f1e',
      color: '#f8fafc',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Top Clinic Header */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(2, 132, 199, 0.3)',
        paddingBottom: '1.5rem',
        marginBottom: '2.5rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <HeartPulse size={28} color="#0284c7" />
          <div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff' }}>
              NOVAHEALTH CLINIC
            </div>
            <div style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: 700, letterSpacing: '0.15em' }}>
              MULTI-SPECIALTY MEDICAL GROUP & DIAGNOSTICS
            </div>
          </div>
        </div>

        <button
          onClick={onCustomize}
          style={{
            backgroundColor: '#0284c7',
            color: '#fff',
            padding: '0.6rem 1.4rem',
            borderRadius: '6px',
            fontWeight: 700,
            fontSize: '0.85rem',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          Order Medical Clinic Site ($549)
        </button>
      </header>

      {/* Hero Atmosphere */}
      <div style={{
        backgroundColor: '#0b172e',
        border: '1px solid rgba(2, 132, 199, 0.3)',
        borderRadius: '16px',
        padding: '3rem 2.5rem',
        marginBottom: '3.5rem',
        backgroundImage: 'radial-gradient(circle at top right, rgba(2, 132, 199, 0.2), transparent 70%)'
      }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#38bdf8', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
          EVIDENCE-BASED CLINICAL CARE
        </span>
        <h1 style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.4rem)', fontWeight: 800, color: '#fff', margin: '0.5rem 0 1rem 0', lineHeight: 1.15 }}>
          Patient-Centered Healthcare & Diagnostic Precision.
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1rem', maxWidth: '600px', marginBottom: '2rem', lineHeight: 1.6 }}>
          Same-day urgent appointments, preventative annual screenings, board-certified physician consultations, and HIPAA-compliant telehealth portals.
        </p>

        {/* Insurance Checker */}
        <div style={{
          backgroundColor: '#071020',
          border: '1px solid rgba(2, 132, 199, 0.25)',
          borderRadius: '12px',
          padding: '1.5rem',
          maxWidth: '560px'
        }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fff', marginBottom: '0.4rem' }}>
            Instant Health Insurance In-Network Check
          </div>
          <form onSubmit={handleInsuranceCheck} style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={insCheck}
              onChange={(e) => setInsCheck(e.target.value)}
              placeholder="e.g. BlueCross, Aetna, UnitedHealthcare..."
              className="form-control"
              style={{ fontSize: '0.85rem' }}
            />
            <button
              type="submit"
              style={{
                backgroundColor: '#0284c7',
                color: '#fff',
                padding: '0.65rem 1.25rem',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.82rem',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Verify Network
            </button>
          </form>
          {insStatus && (
            <div style={{ color: '#10b981', fontSize: '0.82rem', fontWeight: 600, marginTop: '0.5rem' }}>
              {insStatus}
            </div>
          )}
        </div>
      </div>

      {/* Online Doctor Appointment Scheduler */}
      <div style={{
        backgroundColor: '#0b172e',
        border: '1px solid rgba(2, 132, 199, 0.2)',
        borderRadius: '16px',
        padding: '2.5rem',
        maxWidth: '850px',
        margin: '0 auto 4rem auto'
      }}>
        <h2 style={{ fontSize: '1.6rem', color: '#fff', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calendar size={20} color="#38bdf8" /> Book Doctor Appointment Online
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginBottom: '1.5rem' }}>
          Select your specialist, preferred date, and time slot.
        </p>

        {bookingConfirmed ? (
          <div style={{
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid #10b981',
            borderRadius: '12px',
            padding: '2rem',
            textAlign: 'center'
          }}>
            <CheckCircle2 size={36} color="#10b981" style={{ margin: '0 auto 1rem auto' }} />
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.4rem' }}>Consultation Confirmed!</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.6 }}>
              Appointment with <strong>{selectedDoctor}</strong> reserved for <strong>{selectedDate} at {selectedSlot}</strong>. Check your email for intake documentation.
            </p>
            <button onClick={() => setBookingConfirmed(false)} className="btn btn-secondary btn-sm" style={{ marginTop: '1.25rem' }}>
              Schedule Another
            </button>
          </div>
        ) : (
          <form onSubmit={handleBooking} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
            <div>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Physician / Specialty</label>
              <select
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className="form-control"
              >
                {doctors.map(d => (
                  <option key={d.name} value={d.name}>{d.name} ({d.spec.split('&')[0]})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Appointment Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="form-control"
              />
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Time Slot</label>
              <select
                value={selectedSlot}
                onChange={(e) => setSelectedSlot(e.target.value)}
                className="form-control"
              >
                <option>09:00 AM</option>
                <option>10:30 AM (Popular)</option>
                <option>01:15 PM</option>
                <option>03:45 PM</option>
              </select>
            </div>

            <div style={{ gridColumn: '1 / -1', marginTop: '0.75rem' }}>
              <button
                type="submit"
                style={{
                  width: '100%',
                  backgroundColor: '#0284c7',
                  color: '#fff',
                  padding: '0.85rem',
                  borderRadius: '6px',
                  fontWeight: 800,
                  fontSize: '0.95rem',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                Confirm Patient Consultation
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
