import React, { useState, useEffect } from 'react';
import { Briefcase, CheckCircle2, MapPin, Send, Sparkles } from 'lucide-react';
import { apiRequest } from '../utils/apiClient';
import { useApp } from '../context/AppContext';

export default function CareersPage() {
  const { navigateTo } = useApp();
  const [vacancies, setVacancies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedVacancy, setSelectedVacancy] = useState(null);
  const [form, setForm] = useState({ candidateName: '', candidateEmail: '', candidatePhone: '', portfolioUrl: '', resumeFileName: 'resume.pdf', coverNote: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    apiRequest('/api/public/os/careers')
      .then((res) => setVacancies(res.vacancies || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleApply = async (e) => {
    e.preventDefault();
    if (!selectedVacancy) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/public/os/careers/apply', {
        method: 'POST',
        body: JSON.stringify({ vacancyId: selectedVacancy.id, ...form })
      });
      setSuccess(`Application submitted cleanly (Reference ${res.applicationId}). HR will review and contact you via email.`);
      setForm({ candidateName: '', candidateEmail: '', candidatePhone: '', portfolioUrl: '', resumeFileName: 'resume.pdf', coverNote: '' });
      setSelectedVacancy(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ paddingTop: '7.5rem', paddingBottom: '5rem' }}>
      <div className="max-w-7xl">
        <div className="glass" style={{ padding: '2rem', borderRadius: '18px', border: '1px solid rgba(56,189,248,0.22)', marginBottom: '2rem' }}>
          <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '2rem' }}>
            <Sparkles size={24} color="#38bdf8" /> KARVAN Careers &amp; Remote Talent Portal
          </h1>
          <p style={{ marginTop: '0.5rem', color: 'var(--text-secondary)', maxWidth: '680px' }}>
            Join KARVAN’s distributed engineering, AI, cybersecurity, design, and product teams. Candidate submissions are strictly private to authorized HR personnel.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.15rem' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => navigateTo('employee-apply')}>
              Complete Full Employee Registration (Resume &amp; Portfolio)
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateTo('recruitment-portal')}>
              Candidate Portal (Exams &amp; Live Interview Status)
            </button>
          </div>
        </div>

        {error && <div className="glass" style={{ padding: '0.85rem', borderLeft: '3px solid #ef4444', color: '#fca5a5', marginBottom: '1rem' }}>{error}</div>}
        {success && <div className="glass" style={{ padding: '0.85rem', borderLeft: '3px solid #22c55e', color: '#86efac', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><CheckCircle2 size={16} /> {success}</div>}

        {loading ? (
          <div style={{ color: 'var(--text-secondary)' }}>Loading open positions...</div>
        ) : vacancies.length === 0 ? (
          <div className="glass" style={{ padding: '1.5rem', borderRadius: '14px', color: 'var(--text-secondary)' }}>
            No public job openings posted right now. Check back soon or submit a staff application via Employee Portal.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
            {vacancies.map((v) => (
              <div key={v.id} className="glass" style={{ padding: '1.25rem', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <h3 style={{ marginTop: 0 }}>{v.title}</h3>
                <div style={{ fontSize: '0.82rem', color: '#93c5fd', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.6rem' }}>
                  <span><Briefcase size={13} style={{ verticalAlign: 'middle' }} /> {v.department_name || v.department_id}</span>
                  <span><MapPin size={13} style={{ verticalAlign: 'middle' }} /> {v.location}</span>
                  <span>{v.salary_range}</span>
                </div>
                <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.9rem' }}>{v.description_markdown}</pre>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedVacancy(v)}>
                  Apply Now
                </button>
              </div>
            ))}
          </div>
        )}

        {selectedVacancy && (
          <form onSubmit={handleApply} className="glass" style={{ marginTop: '2rem', padding: '1.5rem', borderRadius: '16px', maxWidth: '580px', border: '1px solid rgba(56,189,248,0.35)' }}>
            <h3 style={{ marginTop: 0 }}>Apply for {selectedVacancy.title}</h3>
            <div style={{ display: 'grid', gap: '0.65rem' }}>
              <input required placeholder="Full Name" value={form.candidateName} onChange={(e) => setForm({ ...form, candidateName: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }} />
              <input required type="email" placeholder="Email Address" value={form.candidateEmail} onChange={(e) => setForm({ ...form, candidateEmail: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }} />
              <input placeholder="Phone Number" value={form.candidatePhone} onChange={(e) => setForm({ ...form, candidatePhone: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }} />
              <input placeholder="GitHub / Portfolio URL" value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }} />
              <textarea rows={3} placeholder="Cover note & experience summary..." value={form.coverNote} onChange={(e) => setForm({ ...form, coverNote: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }} />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}><Send size={13} /> Submit Application</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedVacancy(null)}>Cancel</button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
