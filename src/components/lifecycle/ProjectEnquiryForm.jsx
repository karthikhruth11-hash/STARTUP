import React, { useState } from 'react';
import { Send, UploadCloud, CheckCircle2, AlertCircle, Trash2, FileText } from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { readFilesForUpload } from './attachmentHelpers';

const PROJECT_CATEGORIES = [
  'Business Website',
  'Company Website',
  'Portfolio Website',
  'E-commerce Website',
  'Educational Website',
  'College Management System',
  'Hospital Management System',
  'Web Application',
  'Mobile Application',
  'AI-powered Application',
  'Chatbot Development',
  'SaaS Platform',
  'Custom Software',
  'Other'
];

export default function ProjectEnquiryForm({ currentUser, onSubmitted }) {
  const [form, setForm] = useState({
    clientName: currentUser?.name || '',
    companyName: currentUser?.company || '',
    clientEmail: currentUser?.email || '',
    whatsappPhone: currentUser?.phone || '',
    country: 'India',
    city: '',
    projectName: '',
    projectCategory: 'Business Website',
    projectDescription: '',
    mainPurpose: '',
    targetAudience: '',
    existingUrl: '',
    referenceUrls: '',
    problemSolved: '',
    mainFeatures: '',
    expectedPages: '5 - 10 pages / modules',
    needsAdminDashboard: true,
    needsAuth: true,
    needsPayment: false,
    needsAi: false,
    needsDatabase: true,
    needsHosting: true,
    expectedBudget: '₹25,000 - ₹75,000',
    preferredDeliveryDate: '',
    priority: 'Standard',
    additionalRequirements: ''
  });

  const [attachments, setAttachments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  const setField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleFiles = async (e) => {
    setError('');
    const { files, errors } = await readFilesForUpload(e.target.files, 6);
    if (errors.length) setError(errors.join(' '));
    setAttachments((prev) => [...prev, ...files].slice(0, 6));
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/lifecycle/enquiries', {
        method: 'POST',
        body: JSON.stringify({ ...form, attachments })
      });
      if (res?.success && res.enquiry) {
        setConfirmation(res.enquiry);
        if (typeof onSubmitted === 'function') onSubmitted(res.enquiry);
      }
    } catch (err) {
      setError(err.message || 'Could not submit project enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(16, 185, 129, 0.45)', borderRadius: '16px', padding: '2rem', textAlign: 'center' }}>
        <CheckCircle2 size={44} color="#10b981" style={{ margin: '0 auto 1rem auto' }} />
        <h3 style={{ color: '#fff', fontSize: '1.35rem', marginBottom: '0.5rem' }}>Project Enquiry Submitted</h3>
        <p style={{ color: '#cbd5e1', fontSize: '0.92rem', maxWidth: '540px', margin: '0 auto 1rem auto', lineHeight: 1.6 }}>
          Enquiry ID: <strong style={{ color: '#22D3EE', fontFamily: 'var(--font-mono)' }}>{confirmation.id}</strong> — Status: <span className="badge badge-warning">{confirmation.status}</span>.
          Our team is reviewing your scope. No mandatory 10% advance is charged—once approved, you can review the quotation and milestone payment schedule.
        </p>
        <button type="button" onClick={() => setConfirmation(null)} className="btn btn-secondary btn-sm">
          Submit Another Project Enquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(37, 99, 235, 0.25)', borderRadius: '16px', padding: '1.75rem' }}>
        <div style={{ marginBottom: '1.25rem' }}>
          <span className="badge badge-primary" style={{ marginBottom: '0.4rem' }}>Step 1 • Form 1 (Before Payment)</span>
          <h3 style={{ color: '#fff', fontSize: '1.35rem', margin: '0.25rem 0 0 0' }}>Submit Your Project Requirements</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.35rem' }}>
            Complete this intake form (or start a ₹1 consultation chat / ₹100 consultancy first). Once reviewed, you will receive a formal quotation and configurable payment milestone schedule.
          </p>
        </div>

        {error && (
          <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem', marginBottom: '1.25rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <AlertCircle size={16} /> <span>{error}</span>
          </div>
        )}

        {/* A. Client Information */}
        <h4 style={{ color: '#22D3EE', fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>A. Client Information</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem', marginBottom: '1.5rem' }}>
          <div><label className="form-label">Full Name *</label><input required className="form-control" value={form.clientName} onChange={(e) => setField('clientName', e.target.value)} /></div>
          <div><label className="form-label">Business / Company Name</label><input className="form-control" value={form.companyName} onChange={(e) => setField('companyName', e.target.value)} /></div>
          <div><label className="form-label">Email Address *</label><input required type="email" disabled={Boolean(currentUser?.email)} className="form-control" value={form.clientEmail} onChange={(e) => setField('clientEmail', e.target.value)} /></div>
          <div><label className="form-label">WhatsApp / Mobile Number *</label><input required className="form-control" placeholder="+91 98490 12345" value={form.whatsappPhone} onChange={(e) => setField('whatsappPhone', e.target.value)} /></div>
          <div><label className="form-label">Country *</label><input required className="form-control" value={form.country} onChange={(e) => setField('country', e.target.value)} /></div>
          <div><label className="form-label">City *</label><input required className="form-control" value={form.city} onChange={(e) => setField('city', e.target.value)} /></div>
        </div>

        {/* B & C. Project Information & Category */}
        <h4 style={{ color: '#22D3EE', fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>B & C. Project Information</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
          <div><label className="form-label">Project Name *</label><input required className="form-control" placeholder="e.g. Nexus Commerce Platform" value={form.projectName} onChange={(e) => setField('projectName', e.target.value)} /></div>
          <div>
            <label className="form-label">Project Category *</label>
            <select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={form.projectCategory} onChange={(e) => setField('projectCategory', e.target.value)}>
              {PROJECT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div><label className="form-label">Main Purpose</label><input className="form-control" placeholder="e.g. Automate admissions & fee billing" value={form.mainPurpose} onChange={(e) => setField('mainPurpose', e.target.value)} /></div>
          <div><label className="form-label">Target Audience</label><input className="form-control" placeholder="e.g. Retail customers across India" value={form.targetAudience} onChange={(e) => setField('targetAudience', e.target.value)} /></div>
          <div><label className="form-label">Existing Website URL (Optional)</label><input className="form-control" placeholder="https://..." value={form.existingUrl} onChange={(e) => setField('existingUrl', e.target.value)} /></div>
          <div><label className="form-label">Reference Website URLs (Optional)</label><input className="form-control" placeholder="https://ref1.com, https://ref2.com" value={form.referenceUrls} onChange={(e) => setField('referenceUrls', e.target.value)} /></div>
        </div>
        <div style={{ marginBottom: '1.5rem' }}>
          <label className="form-label">Project Description *</label>
          <textarea required rows={3} className="form-control" placeholder="Describe what you want engineered..." value={form.projectDescription} onChange={(e) => setField('projectDescription', e.target.value)} />
        </div>

        {/* D. Initial Requirements */}
        <h4 style={{ color: '#22D3EE', fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>D. Initial Requirements</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
          <div><label className="form-label">What problem should this solve?</label><input className="form-control" value={form.problemSolved} onChange={(e) => setField('problemSolved', e.target.value)} /></div>
          <div><label className="form-label">Main features needed</label><input className="form-control" placeholder="e.g. Catalog, Cart, Analytics, Reports" value={form.mainFeatures} onChange={(e) => setField('mainFeatures', e.target.value)} /></div>
          <div><label className="form-label">Expected pages or modules</label><input className="form-control" value={form.expectedPages} onChange={(e) => setField('expectedPages', e.target.value)} /></div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.65rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)' }}>
          {[
            ['needsAdminDashboard', 'Need Admin Dashboard'],
            ['needsAuth', 'Need User Login & Registration'],
            ['needsPayment', 'Need Payment Integration'],
            ['needsAi', 'Need AI Integration'],
            ['needsDatabase', 'Need Database Integration'],
            ['needsHosting', 'Need Hosting & Deployment']
          ].map(([key, label]) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.83rem', color: '#e2e8f0', cursor: 'pointer' }}>
              <input type="checkbox" checked={Boolean(form[key])} onChange={(e) => setField(key, e.target.checked)} />
              <span>{label}</span>
            </label>
          ))}
        </div>

        {/* E. Budget & Timeline */}
        <h4 style={{ color: '#22D3EE', fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>E. Budget & Timeline</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
          <div><label className="form-label">Expected Budget</label><input className="form-control" placeholder="e.g. ₹50,000" value={form.expectedBudget} onChange={(e) => setField('expectedBudget', e.target.value)} /></div>
          <div><label className="form-label">Preferred Delivery Date</label><input type="date" className="form-control" value={form.preferredDeliveryDate} onChange={(e) => setField('preferredDeliveryDate', e.target.value)} /></div>
          <div>
            <label className="form-label">Project Priority</label>
            <select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={form.priority} onChange={(e) => setField('priority', e.target.value)}>
              <option value="Standard">Standard</option>
              <option value="High">High Priority</option>
              <option value="Urgent">Urgent / Express</option>
            </select>
          </div>
        </div>
        <div style={{ marginBottom: '1.5rem' }}>
          <label className="form-label">Additional Requirements</label>
          <textarea rows={2} className="form-control" value={form.additionalRequirements} onChange={(e) => setField('additionalRequirements', e.target.value)} />
        </div>

        {/* F. Attachments */}
        <h4 style={{ color: '#22D3EE', fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.75rem' }}>F. Attachments (PDF, PNG, JPG, ZIP — Max 4MB each)</h4>
        <div style={{ marginBottom: '1.5rem' }}>
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <UploadCloud size={15} /> Attach Reference Documents / Designs
            <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.zip" style={{ display: 'none' }} onChange={handleFiles} />
          </label>
          {attachments.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem' }}>
              {attachments.map((att, idx) => (
                <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.35rem 0.65rem', backgroundColor: 'rgba(37,99,235,0.12)', border: '1px solid rgba(37,99,235,0.35)', borderRadius: '8px', fontSize: '0.78rem', color: '#cbd5e1' }}>
                  <FileText size={13} />
                  <span>{att.name}</span>
                  <button type="button" onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer' }}>
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button type="submit" disabled={submitting} className="btn btn-primary" style={{ padding: '0.85rem 1.75rem', fontWeight: 700, gap: '0.5rem' }}>
          <Send size={16} /> {submitting ? 'Submitting Enquiry...' : 'Submit Project Requirements for Review'}
        </button>
      </div>
    </form>
  );
}
