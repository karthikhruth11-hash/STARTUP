import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileUp,
  Lock,
  Send,
  ShieldAlert,
  Sparkles,
  Wrench
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../utils/apiClient';
import { readFilesForUpload } from '../lifecycle/attachmentHelpers';

export const AI_SERVICE_CATEGORIES = [
  'AI Video Generation',
  'AI Video Editing',
  'AI Image Generation',
  'AI Photography',
  'AI Prompt Engineering',
  'AI Automation',
  'AI Chatbot Development',
  'AI Voice & Audio',
  'AI Tool Troubleshooting',
  'AI Content Writing',
  'AI Training & Consultation',
  'Custom AI Solution'
];

export const PROMPT_PACKAGES = [
  'Starter Prompt Pack',
  'Professional Prompt Pack',
  'Enterprise Custom AI Prompt System'
];

export default function AiServiceRequestForm({
  initialCategory = '',
  initialMode = 'AI_SERVICE',
  onSubmitted = null
}) {
  const { currentUser, navigateTo } = useApp();
  const [mode, setMode] = useState(initialMode === 'TROUBLESHOOTING' ? 'TROUBLESHOOTING' : 'AI_SERVICE');

  const [selectedCategories, setSelectedCategories] = useState(() => {
    if (initialMode === 'TROUBLESHOOTING') return ['AI Tool Troubleshooting'];
    return initialCategory ? [initialCategory] : ['AI Video Generation'];
  });
  const [clientName, setClientName] = useState(currentUser?.name || '');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [country, setCountry] = useState('India');
  const [city, setCity] = useState('');
  const [projectType, setProjectType] = useState('Business');
  const [promptPackageTier, setPromptPackageTier] = useState('Starter Prompt Pack');
  const [problemOrGoal, setProblemOrGoal] = useState('');
  const [expectedResult, setExpectedResult] = useState('');
  const [currentAiTool, setCurrentAiTool] = useState('');
  const [hasExistingAccount, setHasExistingAccount] = useState(false);
  const [hasReferenceAssets, setHasReferenceAssets] = useState(false);
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState('');
  const [expectedBudget, setExpectedBudget] = useState('');

  // Video Specs
  const [videoDuration, setVideoDuration] = useState('30-60 seconds');
  const [videoAspectRatio, setVideoAspectRatio] = useState('16:9 (YouTube / Web)');
  const [videoStyle, setVideoStyle] = useState('Cinematic Commercial');
  const [videoResolution, setVideoResolution] = useState('1080p HD');
  const [videoLanguage, setVideoLanguage] = useState('English');
  const [videoVoice, setVideoVoice] = useState('Professional Studio AI Voice');
  const [videoMusic, setVideoMusic] = useState('Yes - Upbeat Corporate');
  const [videoFormat, setVideoFormat] = useState('MP4');

  // Voice Compliance
  const [requestsVoiceLikeness, setRequestsVoiceLikeness] = useState(false);
  const [voiceConsentConfirmed, setVoiceConsentConfirmed] = useState(false);

  // Troubleshooting specific fields
  const [toolName, setToolName] = useState('');
  const [toolWebsite, setToolWebsite] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [currentResult, setCurrentResult] = useState('');
  const [deviceOs, setDeviceOs] = useState('');
  const [integrationDetails, setIntegrationDetails] = useState('');
  const [urgency, setUrgency] = useState('Standard');

  const [attachments, setAttachments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (initialMode === 'TROUBLESHOOTING') {
      setMode('TROUBLESHOOTING');
      setSelectedCategories(['AI Tool Troubleshooting']);
    } else if (initialCategory) {
      setMode('AI_SERVICE');
      setSelectedCategories((prev) => (prev.includes(initialCategory) ? prev : [initialCategory]));
    }
  }, [initialCategory, initialMode]);

  useEffect(() => {
    if (currentUser?.name && !clientName) setClientName(currentUser.name);
    if (currentUser?.phone && !phone) setPhone(currentUser.phone);
  }, [currentUser, clientName, phone]);

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length === 1 ? prev : prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const showVideoSpecs =
    mode === 'AI_SERVICE' &&
    selectedCategories.some((c) => c === 'AI Video Generation' || c === 'AI Video Editing');
  const showPromptPack =
    mode === 'AI_SERVICE' && selectedCategories.includes('AI Prompt Engineering');
  const showVoiceConsent =
    mode === 'AI_SERVICE' && selectedCategories.includes('AI Voice & Audio');

  const handleFileChange = async (e) => {
    setError('');
    const { files, errors } = await readFilesForUpload(e.target.files, 6, 8 * 1024 * 1024);
    if (errors.length > 0) setError(errors.join(' '));
    if (files.length > 0) setAttachments((prev) => [...prev, ...files].slice(0, 6));
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!currentUser) {
      setError('Please sign in with your verified email first so you can track quotations, approvals, and deliverables.');
      return;
    }

    const activeCategories =
      mode === 'TROUBLESHOOTING'
        ? Array.from(new Set([...selectedCategories, 'AI Tool Troubleshooting']))
        : selectedCategories;

    const payload = {
      requestType: mode,
      clientName: clientName.trim() || currentUser.name,
      companyName: companyName.trim(),
      phone: phone.trim(),
      country: country.trim(),
      city: city.trim(),
      selectedCategories: activeCategories,
      projectType,
      promptPackageTier: showPromptPack ? promptPackageTier : '',
      videoSpecs: showVideoSpecs
        ? {
            duration: videoDuration,
            aspectRatio: videoAspectRatio,
            style: videoStyle,
            resolution: videoResolution,
            language: videoLanguage,
            voice: videoVoice,
            backgroundMusic: videoMusic,
            outputFormat: videoFormat
          }
        : {},
      requestsVoiceLikeness: showVoiceConsent && requestsVoiceLikeness,
      voiceConsentConfirmed: showVoiceConsent ? voiceConsentConfirmed : false,
      problemOrGoal: problemOrGoal.trim(),
      expectedResult: expectedResult.trim(),
      currentAiTool: mode === 'TROUBLESHOOTING' ? toolName.trim() : currentAiTool.trim(),
      hasExistingAccount,
      hasReferenceAssets,
      preferredDeliveryDate,
      expectedBudget,
      attachments,
      troubleshootingDetails:
        mode === 'TROUBLESHOOTING'
          ? {
              toolName: toolName.trim(),
              toolWebsite: toolWebsite.trim(),
              errorMessage: errorMessage.trim(),
              expectedResult: expectedResult.trim(),
              currentResult: currentResult.trim(),
              deviceOs: deviceOs.trim(),
              integrationDetails: integrationDetails.trim(),
              urgency
            }
          : {}
    };

    setSubmitting(true);
    try {
      const data = await apiRequest('/api/ai-studio/requests', {
        method: 'POST',
        body: payload
      });
      setSuccessMsg(
        `Request ${data.request?.id || ''} submitted cleanly with status PENDING_REVIEW. The Administrator will assess feasibility, verified AI tools, and prepare your custom quotation.`
      );
      setProblemOrGoal('');
      setExpectedResult('');
      setErrorMessage('');
      setCurrentResult('');
      setAttachments([]);
      if (onSubmitted) onSubmitted(data.request);
    } catch (err) {
      setError(err.message || 'Could not submit AI service request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#0c111e',
        border: '1px solid rgba(34, 211, 238, 0.2)',
        borderRadius: '20px',
        padding: '2rem',
        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)'
      }}
    >
      {/* Mode Switcher */}
      <div
        style={{
          display: 'flex',
          gap: '0.75rem',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          paddingBottom: '1.25rem',
          marginBottom: '1.5rem'
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#22D3EE', letterSpacing: '0.08em' }}>
            MANAGED BY KAVRON AI DIVISION
          </span>
          <h3 style={{ color: '#fff', fontSize: '1.45rem', margin: '0.25rem 0 0' }}>
            {mode === 'TROUBLESHOOTING'
              ? 'AI Technical Support & Troubleshooting Request'
              : 'Request an AI Creative or Technical Service'}
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setMode('AI_SERVICE');
              setSelectedCategories((prev) =>
                prev.filter((c) => c !== 'AI Tool Troubleshooting').length > 0
                  ? prev.filter((c) => c !== 'AI Tool Troubleshooting')
                  : ['AI Video Generation']
              );
            }}
            className={mode === 'AI_SERVICE' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            style={{ gap: '0.4rem' }}
          >
            <Sparkles size={14} /> Creative / AI Solution Request
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('TROUBLESHOOTING');
              setSelectedCategories(['AI Tool Troubleshooting']);
            }}
            className={mode === 'TROUBLESHOOTING' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            style={{ gap: '0.4rem' }}
          >
            <Wrench size={14} /> AI Technical Support Ticket
          </button>
        </div>
      </div>

      {!currentUser && (
        <div
          style={{
            padding: '1rem 1.25rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(37, 99, 235, 0.14)',
            border: '1px solid rgba(37, 99, 235, 0.45)',
            color: '#bfdbfe',
            marginBottom: '1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ fontSize: '0.88rem' }}>
            <Lock size={14} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
            Sign in with your verified Gmail/account so quotations, deliverables, and private support threads sync directly to <strong>My AI Services</strong>.
          </div>
          <button type="button" onClick={() => navigateTo('login')} className="btn btn-primary btn-sm">
            Sign In / Verify Email
          </button>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: '10px',
            backgroundColor: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.45)',
            color: '#fca5a5',
            fontSize: '0.86rem',
            marginBottom: '1.25rem'
          }}
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div
          style={{
            padding: '1rem 1.15rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(16, 185, 129, 0.45)',
            color: '#6ee7b7',
            fontSize: '0.88rem',
            marginBottom: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap'
          }}
        >
          <span>
            <CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
            {successMsg}
          </span>
          <button type="button" onClick={() => navigateTo('dashboard')} className="btn btn-primary btn-sm">
            Open My AI Services
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
        {mode === 'AI_SERVICE' && (
          <div>
            <label style={{ display: 'block', color: '#cbd5e1', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.55rem' }}>
              Select AI Service Category (Multiple Supported) *
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {AI_SERVICE_CATEGORIES.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    style={{
                      padding: '0.45rem 0.85rem',
                      borderRadius: '9999px',
                      fontSize: '0.78rem',
                      fontWeight: active ? 700 : 500,
                      backgroundColor: active ? 'rgba(37, 99, 235, 0.28)' : 'rgba(255, 255, 255, 0.03)',
                      border: active ? '1px solid #22D3EE' : '1px solid rgba(255,255,255,0.1)',
                      color: active ? '#fff' : '#94a3b8',
                      cursor: 'pointer'
                    }}
                  >
                    {active ? '✓ ' : ''}
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Troubleshooting Security Warning */}
        {mode === 'TROUBLESHOOTING' && (
          <div
            style={{
              padding: '0.9rem 1.1rem',
              borderRadius: '10px',
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              color: '#fcd34d',
              fontSize: '0.83rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem'
            }}
          >
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <div>
              <strong>STRICT SECURITY RULE:</strong> Never enter your passwords, OTP codes, secret API keys (
              <code>sk-...</code>, <code>AIza...</code>, tokens), or private billing card numbers anywhere in this form. Requests containing detected credentials are automatically rejected.
            </div>
          </div>
        )}

        {/* Client Details Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.9rem' }}>
          <div>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Full Name *</label>
            <input
              type="text"
              required
              className="form-control"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Your Full Name"
              style={{ backgroundColor: '#070b14', color: '#fff' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Company / Brand Name</label>
            <input
              type="text"
              className="form-control"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Optional business or creator brand"
              style={{ backgroundColor: '#070b14', color: '#fff' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Phone / WhatsApp</label>
            <input
              type="text"
              className="form-control"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              style={{ backgroundColor: '#070b14', color: '#fff' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Country / City</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                type="text"
                className="form-control"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country"
                style={{ backgroundColor: '#070b14', color: '#fff' }}
              />
              <input
                type="text"
                className="form-control"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                style={{ backgroundColor: '#070b14', color: '#fff' }}
              />
            </div>
          </div>
        </div>

        {/* Dynamic Video Specifications */}
        {showVideoSpecs && (
          <div
            style={{
              padding: '1.15rem',
              borderRadius: '12px',
              backgroundColor: 'rgba(37, 99, 235, 0.08)',
              border: '1px solid rgba(37, 99, 235, 0.28)'
            }}
          >
            <div style={{ color: '#22D3EE', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              <Cpu size={14} style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
              AI Video Production & Editing Specifications
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Target Duration</label>
                <input type="text" className="form-control" value={videoDuration} onChange={(e) => setVideoDuration(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Aspect Ratio</label>
                <select className="form-control" value={videoAspectRatio} onChange={(e) => setVideoAspectRatio(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                  <option value="16:9 (YouTube / Web)">16:9 (YouTube / Web)</option>
                  <option value="9:16 (Reels / Shorts)">9:16 (Reels / Shorts)</option>
                  <option value="1:1 (Square Social)">1:1 (Square Social)</option>
                  <option value="4:5 (Instagram Feed)">4:5 (Instagram Feed)</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Resolution</label>
                <select className="form-control" value={videoResolution} onChange={(e) => setVideoResolution(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                  <option value="1080p HD">1080p HD</option>
                  <option value="4K UHD">4K UHD (Subject to tool limits)</option>
                  <option value="720p Preview">720p Draft / Fast Turnaround</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Visual Style</label>
                <input type="text" className="form-control" value={videoStyle} onChange={(e) => setVideoStyle(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Language</label>
                <input type="text" className="form-control" value={videoLanguage} onChange={(e) => setVideoLanguage(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Voice & Narration</label>
                <input type="text" className="form-control" value={videoVoice} onChange={(e) => setVideoVoice(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Background Music</label>
                <input type="text" className="form-control" value={videoMusic} onChange={(e) => setVideoMusic(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.25rem' }}>Output Format</label>
                <select className="form-control" value={videoFormat} onChange={(e) => setVideoFormat(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                  <option value="MP4">MP4 (H.264)</option>
                  <option value="MOV">MOV</option>
                  <option value="WebM">WebM</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Prompt Engineering Tier */}
        {showPromptPack && (
          <div>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>
              Prompt Engineering Package Tier
            </label>
            <select
              className="form-control"
              value={promptPackageTier}
              onChange={(e) => setPromptPackageTier(e.target.value)}
              style={{ backgroundColor: '#070b14', color: '#fff' }}
            >
              {PROMPT_PACKAGES.map((pkg) => (
                <option key={pkg} value={pkg}>
                  {pkg}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Voice Likeness Explicit Consent */}
        {showVoiceConsent && (
          <div
            style={{
              padding: '1rem',
              borderRadius: '10px',
              backgroundColor: 'rgba(139, 92, 246, 0.1)',
              border: '1px solid rgba(139, 92, 246, 0.35)',
              color: '#ddd6fe',
              fontSize: '0.84rem'
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginBottom: '0.5rem' }}>
              <input
                type="checkbox"
                checked={requestsVoiceLikeness}
                onChange={(e) => setRequestsVoiceLikeness(e.target.checked)}
              />
              <span>This project includes custom voice cloning or voice likeness modeling.</span>
            </label>
            {requestsVoiceLikeness && (
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer', color: '#fde68a' }}>
                <input
                  type="checkbox"
                  checked={voiceConsentConfirmed}
                  onChange={(e) => setVoiceConsentConfirmed(e.target.checked)}
                  style={{ marginTop: '0.2rem' }}
                />
                <span>
                  I confirm I hold explicit legal authorization and written consent from the voice owner for this commercial or creative synthesis request.
                </span>
              </label>
            )}
          </div>
        )}

        {/* Mode-specific Core Description */}
        {mode === 'TROUBLESHOOTING' ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>AI Tool Name *</label>
                <input
                  type="text"
                  required
                  className="form-control"
                  value={toolName}
                  onChange={(e) => setToolName(e.target.value)}
                  placeholder="e.g., ChatGPT, Midjourney, n8n, Gemini API..."
                  style={{ backgroundColor: '#070b14', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Tool Website / Platform URL</label>
                <input
                  type="text"
                  className="form-control"
                  value={toolWebsite}
                  onChange={(e) => setToolWebsite(e.target.value)}
                  placeholder="https://..."
                  style={{ backgroundColor: '#070b14', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Device / OS / Environment</label>
                <input
                  type="text"
                  className="form-control"
                  value={deviceOs}
                  onChange={(e) => setDeviceOs(e.target.value)}
                  placeholder="Windows 11 / Chrome / Node 20"
                  style={{ backgroundColor: '#070b14', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Urgency Level</label>
                <select className="form-control" value={urgency} onChange={(e) => setUrgency(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                  <option value="Standard">Standard (24–48h triage)</option>
                  <option value="High">High (Same-day priority)</option>
                  <option value="Critical">Critical (Production workflow blocked)</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Problem Description (What is breaking?) *</label>
              <textarea
                rows={3}
                required
                className="form-control"
                value={problemOrGoal}
                onChange={(e) => setProblemOrGoal(e.target.value)}
                placeholder="Describe clearly what step fails, what workflow you were running, and when it started..."
                style={{ backgroundColor: '#070b14', color: '#fff' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Error Message / Code (Redact any keys)</label>
                <textarea
                  rows={2}
                  className="form-control"
                  value={errorMessage}
                  onChange={(e) => setErrorMessage(e.target.value)}
                  placeholder="e.g., 429 QuotaExceeded, JSON parse error..."
                  style={{ backgroundColor: '#070b14', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>API / Webhook / Integration Context</label>
                <textarea
                  rows={2}
                  className="form-control"
                  value={integrationDetails}
                  onChange={(e) => setIntegrationDetails(e.target.value)}
                  placeholder="Describe integration architecture only — NO secret keys"
                  style={{ backgroundColor: '#070b14', color: '#fff' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Expected Result</label>
                <input type="text" className="form-control" value={expectedResult} onChange={(e) => setExpectedResult(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} placeholder="What should happen?" />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Current Result</label>
                <input type="text" className="form-control" value={currentResult} onChange={(e) => setCurrentResult(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} placeholder="What happens instead?" />
              </div>
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Project Type</label>
                <select className="form-control" value={projectType} onChange={(e) => setProjectType(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                  <option value="Business">Business / Commercial</option>
                  <option value="Creator / Social">Creator / Social Media</option>
                  <option value="Product / E-Commerce">Product / E-Commerce</option>
                  <option value="Enterprise Automation">Enterprise Automation</option>
                  <option value="Personal">Personal Project</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Preferred Delivery Date</label>
                <input type="date" className="form-control" value={preferredDeliveryDate} onChange={(e) => setPreferredDeliveryDate(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Expected Budget Range</label>
                <input type="text" className="form-control" value={expectedBudget} onChange={(e) => setExpectedBudget(e.target.value)} placeholder="e.g., ₹2,500 – ₹15,000" style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Current AI Tool (If Any)</label>
                <input type="text" className="form-control" value={currentAiTool} onChange={(e) => setCurrentAiTool(e.target.value)} placeholder="Optional existing tool" style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Project Problem, Creative Brief, or Goal *</label>
              <textarea
                rows={4}
                required
                className="form-control"
                value={problemOrGoal}
                onChange={(e) => setProblemOrGoal(e.target.value)}
                placeholder="Describe target audience, visuals/tone, workflow triggers, or deliverables needed..."
                style={{ backgroundColor: '#070b14', color: '#fff' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.3rem' }}>Expected Final Output / Acceptance Criteria</label>
              <input
                type="text"
                className="form-control"
                value={expectedResult}
                onChange={(e) => setExpectedResult(e.target.value)}
                placeholder="e.g., 3 captioned 9:16 promo reels + raw prompt documentation"
                style={{ backgroundColor: '#070b14', color: '#fff' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.84rem', color: '#cbd5e1' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={hasExistingAccount} onChange={(e) => setHasExistingAccount(e.target.checked)} />
                I already have an account/subscription for the target AI tool
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={hasReferenceAssets} onChange={(e) => setHasReferenceAssets(e.target.checked)} />
                I am attaching reference images, scripts, brand guidelines, or audio/video samples
              </label>
            </div>
          </>
        )}

        {/* Reference / Screenshot Uploads */}
        <div>
          <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.78rem', marginBottom: '0.35rem' }}>
            <FileUp size={13} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
            Attach Reference Files / Screenshots / Screen Recording (Max 6 files, 8 MB each; PNG, JPG, PDF, MP4, MOV, MP3, WAV, JSON, DOCX)
          </label>
          <input
            type="file"
            multiple
            onChange={handleFileChange}
            accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv,.json,.docx,.zip,.mp4,.webm,.mov,.mp3,.wav,.ogg"
            style={{ color: '#cbd5e1', fontSize: '0.82rem' }}
          />
          {attachments.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.6rem' }}>
              {attachments.map((f, idx) => (
                <span
                  key={`${f.name}-${idx}`}
                  style={{
                    fontSize: '0.76rem',
                    padding: '0.3rem 0.65rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(34,211,238,0.1)',
                    border: '1px solid rgba(34,211,238,0.3)',
                    color: '#a5f3fc',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem'
                  }}
                >
                  {f.name} ({Math.round((f.size || 0) / 1024)} KB)
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', fontWeight: 700 }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', paddingTop: '0.5rem' }}>
          <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
            <AlertTriangle size={12} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
            All quotations, third-party tool fees, and verified tools are reviewed individually by Admin before execution.
          </span>
          <button type="submit" disabled={submitting} className="btn btn-primary" style={{ gap: '0.5rem' }}>
            <Send size={16} />
            {submitting ? 'Submitting Request...' : mode === 'TROUBLESHOOTING' ? 'Submit Support Ticket' : 'Submit AI Service Request'}
          </button>
        </div>
      </form>
    </div>
  );
}
