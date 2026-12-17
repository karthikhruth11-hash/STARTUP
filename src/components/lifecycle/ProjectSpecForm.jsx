import React, { useState } from 'react';
import { CheckCircle2, Download, UploadCloud, FileText, Trash2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { readFilesForUpload } from './attachmentHelpers';

const DESIGN_STYLES = [
  'Premium Corporate',
  'Modern Minimal',
  'Professional Business',
  'Creative',
  'Luxury',
  'Futuristic',
  'Technology-Inspired',
  'Custom Design'
];

const DEFAULT_PAGES = [
  'Home', 'About Us', 'Services', 'Products', 'Portfolio', 'Contact',
  'Login', 'Registration', 'User Dashboard', 'Admin Dashboard', 'Blog', 'FAQ', 'Pricing'
];

const FUNCTIONAL_OPTIONS = [
  ['userAuthentication', 'User Authentication'],
  ['emailOtpVerification', 'Email OTP Verification'],
  ['adminDashboard', 'Admin Dashboard'],
  ['userDashboard', 'User Dashboard'],
  ['paymentIntegration', 'Payment Integration'],
  ['onlineBooking', 'Online Booking'],
  ['contactForms', 'Contact Forms'],
  ['emailNotifications', 'Email Notifications'],
  ['whatsappIntegration', 'WhatsApp Integration'],
  ['aiChatbot', 'AI Chatbot'],
  ['searchFunctionality', 'Search Functionality'],
  ['databaseManagement', 'Database Management'],
  ['fileUploads', 'File Uploads'],
  ['analytics', 'Analytics'],
  ['apiIntegration', 'API Integration'],
  ['multiLanguageSupport', 'Multi-language Support']
];

export default function ProjectSpecForm({ project, onSubmitted }) {
  const existing = project?.specifications;

  const [preferredWebsiteName, setPreferredWebsiteName] = useState(existing?.design?.preferredWebsiteName || project.projectName || '');
  const [colorTheme, setColorTheme] = useState(existing?.design?.colorTheme || 'Midnight Navy & Royal Blue');
  const [primaryColor, setPrimaryColor] = useState(existing?.design?.primaryColor || '#2563EB');
  const [secondaryColor, setSecondaryColor] = useState(existing?.design?.secondaryColor || '#22D3EE');
  const [backgroundColor, setBackgroundColor] = useState(existing?.design?.backgroundColor || '#0B1220');
  const [themeMode, setThemeMode] = useState(existing?.design?.themeMode || 'Dark');
  const [preferredFonts, setPreferredFonts] = useState(existing?.design?.preferredFonts || 'Inter, Plus Jakarta Sans');
  const [designStyle, setDesignStyle] = useState(existing?.design?.designStyle || 'Premium Corporate');
  const [referenceLinks, setReferenceLinks] = useState((existing?.design?.referenceLinks || []).join(', '));
  const [logoUrl, setLogoUrl] = useState(existing?.design?.logoUrl || '');
  const [bannerInfo, setBannerInfo] = useState(existing?.design?.bannerInfo || '');

  const [selectedPages, setSelectedPages] = useState(existing?.pages?.length ? existing.pages : ['Home', 'About Us', 'Services', 'Contact']);
  const [customPageInput, setCustomPageInput] = useState('');

  const [functional, setFunctional] = useState(existing?.functional || {
    userAuthentication: true,
    emailOtpVerification: true,
    adminDashboard: true,
    contactForms: true,
    databaseManagement: true
  });
  const [customFeatures, setCustomFeatures] = useState(existing?.functional?.customFeatures || '');

  const [techStack, setTechStack] = useState((existing?.technical?.techStack || []).join(', ') || 'React, Node.js, SQLite / MongoDB');
  const [frontendRequirements, setFrontendRequirements] = useState(existing?.technical?.frontend || '');
  const [backendRequirements, setBackendRequirements] = useState(existing?.technical?.backend || '');
  const [databaseRequirements, setDatabaseRequirements] = useState(existing?.technical?.database || '');
  const [apiRequirements, setApiRequirements] = useState(existing?.technical?.api || '');
  const [hostingRequirements, setHostingRequirements] = useState(existing?.technical?.hosting || '');
  const [domainRequirements, setDomainRequirements] = useState(existing?.technical?.domain || '');
  const [securityRequirements, setSecurityRequirements] = useState(existing?.technical?.security || '');
  const [performanceRequirements, setPerformanceRequirements] = useState(existing?.technical?.performance || '');
  const [seoRequirements, setSeoRequirements] = useState(existing?.technical?.seo || '');

  const [detailedExplanation, setDetailedExplanation] = useState(existing?.additional?.detailedExplanation || '');
  const [expectedUx, setExpectedUx] = useState(existing?.additional?.expectedUx || '');
  const [specialInstructions, setSpecialInstructions] = useState(existing?.additional?.specialInstructions || '');
  const [restrictions, setRestrictions] = useState(existing?.additional?.restrictions || '');
  const [additionalFeatures, setAdditionalFeatures] = useState(existing?.additional?.additionalFeatures || '');
  const [futureExpansionPlans, setFutureExpansionPlans] = useState(existing?.additional?.futureExpansionPlans || '');

  const [attachments, setAttachments] = useState(existing?.attachments || []);
  const [confirmedByClient, setConfirmedByClient] = useState(Boolean(existing?.confirmedByClient));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const togglePage = (p) => {
    setSelectedPages((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const addCustomPage = () => {
    const clean = customPageInput.trim();
    if (clean && !selectedPages.includes(clean)) {
      setSelectedPages((prev) => [...prev, clean]);
      setCustomPageInput('');
    }
  };

  const handleFiles = async (e) => {
    setError('');
    const { files, errors } = await readFilesForUpload(e.target.files, 6);
    if (errors.length) setError(errors.join(' '));
    setAttachments((prev) => [...prev, ...files].slice(0, 6));
    e.target.value = '';
  };

  const handleDownloadSpecDoc = () => {
    const md = existing?.specDocumentMarkdown;
    if (!md) return;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}_specifications.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!confirmedByClient) {
      setError('Please check the final confirmation box confirming these requirements.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(project.id)}/specifications`, {
        method: 'POST',
        body: JSON.stringify({
          preferredWebsiteName,
          colorTheme,
          primaryColor,
          secondaryColor,
          backgroundColor,
          themeMode,
          preferredFonts,
          designStyle,
          referenceLinks,
          logoUrl,
          bannerInfo,
          pages: selectedPages,
          functional: { ...functional, customFeatures },
          techStack,
          frontendRequirements,
          backendRequirements,
          databaseRequirements,
          apiRequirements,
          hostingRequirements,
          domainRequirements,
          securityRequirements,
          performanceRequirements,
          seoRequirements,
          detailedExplanation,
          expectedUx,
          specialInstructions,
          restrictions,
          additionalFeatures,
          futureExpansionPlans,
          attachments,
          confirmedByClient
        })
      });
      if (res?.success) {
        setNotice('✓ Detailed project specifications saved and specification document generated!');
        if (typeof onSubmitted === 'function') onSubmitted(res.project);
      }
    } catch (err) {
      setError(err.message || 'Could not submit project specifications.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(34,211,238,0.28)', borderRadius: '16px', padding: '1.75rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <span className="badge badge-success">Form 2 Unlocked • Quotation Approved</span>
          <h3 style={{ color: '#fff', fontSize: '1.3rem', margin: '0.4rem 0 0 0' }}>
            Complete Your Project Design & Development Requirements
          </h3>
          {existing?.status === 'CLARIFICATION_REQUESTED' && (
            <div style={{ marginTop: '0.65rem', padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(245,158,11,0.14)', border: '1px solid #f59e0b', color: '#fde68a', fontSize: '0.84rem' }}>
              <strong>Admin Clarification Request:</strong> {existing.adminClarificationNote}
            </div>
          )}
        </div>
        {existing?.specDocumentMarkdown && (
          <button type="button" onClick={handleDownloadSpecDoc} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
            <Download size={14} /> Download Spec Document
          </button>
        )}
      </div>

      {error && (
        <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem', marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
          <AlertCircle size={15} /> <span>{error}</span>
        </div>
      )}
      {notice && (
        <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.15)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem', marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
          <CheckCircle2 size={15} /> <span>{notice}</span>
        </div>
      )}

      {/* A. Design Requirements */}
      <h4 style={{ color: '#22D3EE', fontSize: '0.88rem', textTransform: 'uppercase', marginBottom: '0.75rem' }}>A. Website Design Requirements</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem', marginBottom: '1.35rem' }}>
        <div><label className="form-label">Preferred Website Name *</label><input required className="form-control" value={preferredWebsiteName} onChange={(e) => setPreferredWebsiteName(e.target.value)} /></div>
        <div><label className="form-label">Color Theme</label><input className="form-control" value={colorTheme} onChange={(e) => setColorTheme(e.target.value)} /></div>
        <div><label className="form-label">Primary Color</label><input className="form-control" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} /></div>
        <div><label className="form-label">Secondary Color</label><input className="form-control" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} /></div>
        <div><label className="form-label">Background Color</label><input className="form-control" value={backgroundColor} onChange={(e) => setBackgroundColor(e.target.value)} /></div>
        <div>
          <label className="form-label">Light or Dark Theme</label>
          <select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={themeMode} onChange={(e) => setThemeMode(e.target.value)}>
            <option value="Dark">Dark</option>
            <option value="Light">Light</option>
            <option value="Adaptive (Light & Dark)">Adaptive (Light & Dark)</option>
          </select>
        </div>
        <div><label className="form-label">Preferred Fonts</label><input className="form-control" value={preferredFonts} onChange={(e) => setPreferredFonts(e.target.value)} /></div>
        <div>
          <label className="form-label">Design Style</label>
          <select className="form-control" style={{ backgroundColor: '#090d18', color: '#fff' }} value={designStyle} onChange={(e) => setDesignStyle(e.target.value)}>
            {DESIGN_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div><label className="form-label">Reference Links</label><input className="form-control" value={referenceLinks} onChange={(e) => setReferenceLinks(e.target.value)} /></div>
        <div><label className="form-label">Logo URL / Note</label><input className="form-control" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} /></div>
        <div><label className="form-label">Banner & Image Notes</label><input className="form-control" value={bannerInfo} onChange={(e) => setBannerInfo(e.target.value)} /></div>
      </div>

      {/* B. Website Pages */}
      <h4 style={{ color: '#22D3EE', fontSize: '0.88rem', textTransform: 'uppercase', marginBottom: '0.65rem' }}>B. Website Pages</h4>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
        {Array.from(new Set([...DEFAULT_PAGES, ...selectedPages])).map((pg) => (
          <button
            key={pg}
            type="button"
            onClick={() => togglePage(pg)}
            style={{
              padding: '0.38rem 0.85rem',
              borderRadius: '999px',
              fontSize: '0.78rem',
              cursor: 'pointer',
              backgroundColor: selectedPages.includes(pg) ? 'rgba(37,99,235,0.28)' : 'rgba(255,255,255,0.03)',
              border: selectedPages.includes(pg) ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.1)',
              color: selectedPages.includes(pg) ? '#fff' : '#94a3b8'
            }}
          >
            {selectedPages.includes(pg) ? '✓ ' : ''}{pg}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', maxWidth: '380px', marginBottom: '1.35rem' }}>
        <input className="form-control" placeholder="Add custom page (e.g. Careers)" value={customPageInput} onChange={(e) => setCustomPageInput(e.target.value)} />
        <button type="button" onClick={addCustomPage} className="btn btn-secondary btn-sm">Add</button>
      </div>

      {/* C. Functional Requirements */}
      <h4 style={{ color: '#22D3EE', fontSize: '0.88rem', textTransform: 'uppercase', marginBottom: '0.65rem' }}>C. Functional Requirements</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem', padding: '1rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '10px', marginBottom: '0.85rem' }}>
        {FUNCTIONAL_OPTIONS.map(([k, lbl]) => (
          <label key={k} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', color: '#e2e8f0', cursor: 'pointer' }}>
            <input type="checkbox" checked={Boolean(functional[k])} onChange={(e) => setFunctional((p) => ({ ...p, [k]: e.target.checked }))} />
            <span>{lbl}</span>
          </label>
        ))}
      </div>
      <div style={{ marginBottom: '1.35rem' }}>
        <label className="form-label">Other Custom Features</label>
        <input className="form-control" placeholder="Specify any custom business workflows or modules" value={customFeatures} onChange={(e) => setCustomFeatures(e.target.value)} />
      </div>

      {/* D. Technical Requirements */}
      <h4 style={{ color: '#22D3EE', fontSize: '0.88rem', textTransform: 'uppercase', marginBottom: '0.65rem' }}>D. Technical Requirements</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem', marginBottom: '1.35rem' }}>
        <div><label className="form-label">Preferred Tech Stack</label><input className="form-control" value={techStack} onChange={(e) => setTechStack(e.target.value)} /></div>
        <div><label className="form-label">Frontend Requirements</label><input className="form-control" value={frontendRequirements} onChange={(e) => setFrontendRequirements(e.target.value)} /></div>
        <div><label className="form-label">Backend Requirements</label><input className="form-control" value={backendRequirements} onChange={(e) => setBackendRequirements(e.target.value)} /></div>
        <div><label className="form-label">Database Requirements</label><input className="form-control" value={databaseRequirements} onChange={(e) => setDatabaseRequirements(e.target.value)} /></div>
        <div><label className="form-label">API Requirements</label><input className="form-control" value={apiRequirements} onChange={(e) => setApiRequirements(e.target.value)} /></div>
        <div><label className="form-label">Hosting Requirements</label><input className="form-control" value={hostingRequirements} onChange={(e) => setHostingRequirements(e.target.value)} /></div>
        <div><label className="form-label">Domain Requirements</label><input className="form-control" value={domainRequirements} onChange={(e) => setDomainRequirements(e.target.value)} /></div>
        <div><label className="form-label">Security Requirements</label><input className="form-control" value={securityRequirements} onChange={(e) => setSecurityRequirements(e.target.value)} /></div>
        <div><label className="form-label">Performance Requirements</label><input className="form-control" value={performanceRequirements} onChange={(e) => setPerformanceRequirements(e.target.value)} /></div>
        <div><label className="form-label">SEO Requirements</label><input className="form-control" value={seoRequirements} onChange={(e) => setSeoRequirements(e.target.value)} /></div>
      </div>

      {/* E. Additional Information */}
      <h4 style={{ color: '#22D3EE', fontSize: '0.88rem', textTransform: 'uppercase', marginBottom: '0.65rem' }}>E. Additional Information & Brand Assets</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
        <div><label className="form-label">Detailed Explanation *</label><textarea required rows={2} className="form-control" value={detailedExplanation} onChange={(e) => setDetailedExplanation(e.target.value)} /></div>
        <div><label className="form-label">Expected User Experience</label><textarea rows={2} className="form-control" value={expectedUx} onChange={(e) => setExpectedUx(e.target.value)} /></div>
        <div><label className="form-label">Special Instructions</label><textarea rows={2} className="form-control" value={specialInstructions} onChange={(e) => setSpecialInstructions(e.target.value)} /></div>
        <div><label className="form-label">Important Restrictions</label><textarea rows={2} className="form-control" value={restrictions} onChange={(e) => setRestrictions(e.target.value)} /></div>
        <div><label className="form-label">Additional Features</label><input className="form-control" value={additionalFeatures} onChange={(e) => setAdditionalFeatures(e.target.value)} /></div>
        <div><label className="form-label">Future Expansion Plans</label><input className="form-control" value={futureExpansionPlans} onChange={(e) => setFutureExpansionPlans(e.target.value)} /></div>
      </div>

      <div style={{ marginBottom: '1.25rem' }}>
        <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <UploadCloud size={15} /> Upload Logo / Banners / Assets
          <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.zip" style={{ display: 'none' }} onChange={handleFiles} />
        </label>
        {attachments.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.65rem' }}>
            {attachments.map((att, idx) => (
              <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.3rem 0.65rem', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '6px', fontSize: '0.76rem', color: '#cbd5e1' }}>
                <FileText size={12} /> {att.name}
                <button type="button" onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer' }}>
                  <Trash2 size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* F. Final Confirmation */}
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', padding: '0.9rem 1rem', backgroundColor: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '10px', marginBottom: '1.25rem', cursor: 'pointer', fontSize: '0.84rem', color: '#e2e8f0' }}>
        <input type="checkbox" checked={confirmedByClient} onChange={(e) => setConfirmedByClient(e.target.checked)} style={{ marginTop: '0.2rem' }} />
        <span>I confirm that these submitted specifications represent our intended design and functional requirements.</span>
      </label>

      <button type="submit" disabled={saving} className="btn btn-primary" style={{ padding: '0.8rem 1.6rem', fontWeight: 700 }}>
        {saving ? 'Generating Specification Document...' : existing ? 'Update Project Specifications' : 'Submit Detailed Specifications'}
      </button>
    </form>
  );
}
