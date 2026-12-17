import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Monitor, 
  Tablet, 
  Smartphone, 
  Maximize2, 
  Minimize2, 
  ArrowLeft, 
  Sparkles, 
  MessageCircle, 
  QrCode, 
  ExternalLink,
  ShieldCheck,
  Globe,
  RefreshCw,
  AlertCircle,
  Play,
  Layers,
  CheckCircle2
} from 'lucide-react';
import { TEMPLATES_DATA } from '../data/templatesData';
import { BUSINESS_CONFIG } from '../config/businessConfig';

// Import All In-App Interactive Demo Components
import AIDemo from './demos/AIDemo';
import ClothingStoreDemo from './demos/ClothingStoreDemo';
import EcommerceStoreDemo from './demos/EcommerceStoreDemo';
import RestaurantDemo from './demos/RestaurantDemo';
import RealEstateDemo from './demos/RealEstateDemo';
import MedicalClinicDemo from './demos/MedicalClinicDemo';
import GymFitnessDemo from './demos/GymFitnessDemo';
import FashionPhotoDemo from './demos/FashionPhotoDemo';
import ArchitectureDemo from './demos/ArchitectureDemo';
import CyberSecurityDemo from './demos/CyberSecurityDemo';
import SaaSLandingDemo from './demos/SaaSLandingDemo';
import GameDevDemo from './demos/GameDevDemo';
import CreatorMediaDemo from './demos/CreatorMediaDemo';
import DesignSystemDemo from './demos/DesignSystemDemo';
import GenericDistinctDemo from './demos/GenericDistinctDemo';

// Mapping table for interactive components
const DEMO_COMPONENTS_MAP = {
  AIDemo,
  ClothingStoreDemo,
  EcommerceStoreDemo,
  RestaurantDemo,
  RealEstateDemo,
  MedicalClinicDemo,
  GymFitnessDemo,
  FashionPhotoDemo,
  ArchitectureDemo,
  CyberSecurityDemo,
  SaaSLandingDemo,
  GameDevDemo,
  CreatorMediaDemo,
  DesignSystemDemo,
  GenericDistinctDemo
};

export default function LiveDemoViewer() {
  const { 
    activeDemoId, 
    navigateTo, 
    openCustomizeModal, 
    openStartProjectModal,
    templateCustomPrices, 
    templates 
  } = useApp();

  const [device, setDevice] = useState('desktop'); // desktop, tablet, mobile
  const [viewerMode, setViewerMode] = useState('live-url'); // Default directly to verified live hosted URL
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  // Active template from dynamic catalog
  const activeList = templates && templates.length > 0 ? templates : TEMPLATES_DATA;
  const template = activeList.find(t => t.id === activeDemoId) || activeList[0] || TEMPLATES_DATA[0];
  const effectivePrice = (templateCustomPrices && templateCustomPrices[template.id]) || template.price;
  const priceInr = template.priceInr || Math.round(effectivePrice * 83);
  const advance10Inr = Math.round(priceInr * 0.1);
  const advance10Usd = Math.round(effectivePrice * 0.1);

  // The actual live website URL
  const targetUrl = template.externalUrl || 'https://wednesday-bro-ai-pro.vercel.app/';

  // Responsive device container widths
  const getContainerWidth = () => {
    if (isFullscreen) return '100vw';
    switch (device) {
      case 'mobile': return '410px';
      case 'tablet': return '768px';
      case 'desktop': 
      default: return '100%';
    }
  };

  // Resolve matching interactive component
  const resolveDemoComponent = () => {
    if (template.component && DEMO_COMPONENTS_MAP[template.component]) {
      return DEMO_COMPONENTS_MAP[template.component];
    }
    // Archetype fallback mappings
    switch (template.archetype) {
      case 'ai-mesh': return AIDemo;
      case 'clothing-store': return ClothingStoreDemo;
      case 'ecommerce-store': return EcommerceStoreDemo;
      case 'restaurant-gastronomy': return RestaurantDemo;
      case 'real-estate': return RealEstateDemo;
      case 'medical-clinic': return MedicalClinicDemo;
      case 'gym-fitness': return GymFitnessDemo;
      case 'fashion-photo': return FashionPhotoDemo;
      case 'architecture-studio': return ArchitectureDemo;
      case 'cyber-security': return CyberSecurityDemo;
      case 'saas-landing': return SaaSLandingDemo;
      case 'game-dev': return GameDevDemo;
      case 'creator-media': return CreatorMediaDemo;
      case 'design-system': return DesignSystemDemo;
      default: return GenericDistinctDemo;
    }
  };

  const InteractiveComponent = resolveDemoComponent();

  // Hire builder directly with this model pre-selected
  const handleHireForThisModel = () => {
    openStartProjectModal({
      templateName: template.name,
      subcategory: template.subcategory,
      externalUrl: template.externalUrl,
      features: (template.features || []).join(', '),
      budget: `₹${priceInr.toLocaleString()} / $${effectivePrice}`,
      projectType: template.category === 'mobile-apps' 
        ? 'Mobile Application (Android APK/AAB & iOS Flutter)'
        : (template.category === 'web-applications' || template.category === 'ai-chatbots')
          ? 'Web Application (React Frontend & Python/Node Backend)'
          : 'Website Creation (Business, Store, Portfolio, Landing Page)'
    });
  };

  return (
    <div style={{
      backgroundColor: '#05070d',
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      color: '#fff'
    }}>
      {/* =========================================================
          1. TOP LIVE DEMO TOOLBAR
         ========================================================= */}
      <div style={{
        position: 'sticky',
        top: 0,
        zIndex: 1000,
        backgroundColor: '#0a0e1a',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '0.65rem 1.25rem',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        backdropFilter: 'blur(16px)'
      }}>
        {/* Left: Back & Website Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <button
            onClick={() => navigateTo('explore')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: 'var(--text-muted)',
              fontSize: '0.85rem',
              fontWeight: 600,
              padding: '0.45rem 0.85rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-subtle)',
              cursor: 'pointer'
            }}
          >
            <ArrowLeft size={15} /> All Demos
          </button>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#fff', margin: 0 }}>
                {template.name}
              </h2>
              <span style={{
                fontSize: '0.7rem',
                backgroundColor: 'rgba(99, 102, 241, 0.2)',
                color: 'var(--primary-light)',
                border: '1px solid rgba(99, 102, 241, 0.35)',
                padding: '0.1rem 0.5rem',
                borderRadius: '9999px',
                fontWeight: 700
              }}>
                {template.subcategory}
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '2px' }}>
              Estimated Build: <strong style={{ color: '#fff' }}>₹{priceInr.toLocaleString()}</strong> (${effectivePrice}) • Start Consultation Chat: <strong style={{ color: '#10b981' }}>₹1</strong>
            </div>
          </div>
        </div>

        {/* Center: Interactive Mode & Viewport Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* View Mode Toggle: Interactive In-App Simulation vs Live URL */}
          <div style={{
            display: 'flex',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            padding: '2px'
          }}>
            {/* 1. Live Hosted URL (Primary Mode) */}
            <button
              onClick={() => setViewerMode('live-url')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: viewerMode === 'live-url' ? '#0284c7' : 'transparent',
                color: viewerMode === 'live-url' ? '#fff' : 'var(--text-muted)',
                transition: 'all 0.15s ease'
              }}
              title="Preview real hosted live website URL"
            >
              <Globe size={12} /> Live Hosted URL
            </button>

            {/* 2. Interactive Prototype Simulation */}
            <button
              onClick={() => setViewerMode('interactive')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: viewerMode === 'interactive' ? 'var(--primary)' : 'transparent',
                color: viewerMode === 'interactive' ? '#fff' : 'var(--text-muted)',
                transition: 'all 0.15s ease'
              }}
              title="Test interactive buttons, simulated cart, AI prompts, and real-time state"
            >
              <Play size={12} /> Interactive Prototype
            </button>
          </div>

          {/* Device viewport frame switcher */}
          <div style={{
            display: 'flex',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            padding: '2px'
          }}>
            <button
              onClick={() => setDevice('desktop')}
              style={{
                padding: '0.4rem 0.65rem',
                fontSize: '0.78rem',
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                backgroundColor: device === 'desktop' ? 'rgba(255, 255, 255, 0.15)' : 'transparent',
                color: device === 'desktop' ? '#fff' : 'var(--text-muted)'
              }}
              title="Desktop View (100% full width)"
            >
              <Monitor size={14} /> Desktop
            </button>

            <button
              onClick={() => setDevice('tablet')}
              style={{
                padding: '0.4rem 0.65rem',
                fontSize: '0.78rem',
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                backgroundColor: device === 'tablet' ? 'rgba(255, 255, 255, 0.15)' : 'transparent',
                color: device === 'tablet' ? '#fff' : 'var(--text-muted)'
              }}
              title="Tablet View (768px)"
            >
              <Tablet size={14} /> Tablet
            </button>

            <button
              onClick={() => setDevice('mobile')}
              style={{
                padding: '0.4rem 0.65rem',
                fontSize: '0.78rem',
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                backgroundColor: device === 'mobile' ? 'rgba(255, 255, 255, 0.15)' : 'transparent',
                color: device === 'mobile' ? '#fff' : 'var(--text-muted)'
              }}
              title="Mobile Device (410px)"
            >
              <Smartphone size={14} /> Mobile
            </button>
          </div>

          {/* Fullscreen toggle */}
          <button
            onClick={() => setIsFullscreen(f => !f)}
            style={{
              padding: '0.4rem 0.65rem',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              fontSize: '0.78rem'
            }}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>

        {/* Right: Direct Actions & CTAs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Primary CTA: Build a Website Like This */}
          <button
            onClick={handleHireForThisModel}
            className="btn btn-primary btn-sm"
            style={{
              backgroundColor: '#10b981',
              borderColor: '#10b981',
              fontWeight: 800,
              gap: '0.4rem',
              boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)'
            }}
            title="Hire Karthik C. to engineer a website modeled after this design"
          >
            <Sparkles size={14} /> Build a Website Like This For My Business
          </button>

          {/* Visit Live Hosted URL */}
          {template.externalUrl && (
            <a
              href={template.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              style={{
                color: '#38bdf8',
                borderColor: 'rgba(56, 189, 248, 0.4)',
                gap: '0.35rem'
              }}
              title="Open the real live website in a new window"
            >
              <ExternalLink size={14} /> Visit Live URL ↗
            </a>
          )}

          {/* WhatsApp Direct */}
          <a
            href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent(`Hi Karthik! I am reviewing the "${template.name}" (${template.subcategory}) live demo on KAVRON and would like to hire you to build a similar website for my project.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
            style={{
              color: '#22c55e',
              borderColor: 'rgba(34, 197, 94, 0.4)',
              gap: '0.35rem'
            }}
            title="Chat directly with Karthik on WhatsApp"
          >
            <MessageCircle size={14} /> WhatsApp
          </a>
        </div>
      </div>

      {/* =========================================================
          2. MAIN DEVICE FRAME CONTAINER
         ========================================================= */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isFullscreen ? '0' : '1.5rem 1rem',
        backgroundColor: '#04060b',
        overflowX: 'auto'
      }}>
        <div style={{
          width: getContainerWidth(),
          maxWidth: '100%',
          backgroundColor: '#0a0d16',
          borderRadius: isFullscreen ? '0' : (device === 'mobile' ? '32px' : '16px'),
          border: isFullscreen ? 'none' : '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: isFullscreen ? 'none' : '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(99, 102, 241, 0.1)',
          overflow: 'hidden',
          transition: 'width 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          minHeight: '85vh',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Simulated Browser Chrome Bar */}
          {!isFullscreen && (
            <div style={{
              backgroundColor: '#0f1422',
              padding: '0.65rem 1rem',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              fontSize: '0.75rem'
            }}>
              {/* Traffic Light Dots */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b', display: 'inline-block' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }} />
              </div>

              {/* Address Bar */}
              <div style={{
                flex: 1,
                maxWidth: '620px',
                margin: '0 auto',
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                padding: '0.25rem 1rem',
                borderRadius: '9999px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#38bdf8',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <Globe size={13} color="#10b981" />
                  <span>
                    {viewerMode === 'interactive' 
                      ? `kavron.internal/demo/${template.id} (${template.subcategory})` 
                      : targetUrl}
                  </span>
                </div>

                {viewerMode === 'live-url' && (
                  <button
                    onClick={() => setIframeKey(k => k + 1)}
                    style={{ color: 'var(--text-dim)', cursor: 'pointer', padding: '0.1rem', background: 'none', border: 'none' }}
                    title="Reload live page frame"
                  >
                    <RefreshCw size={12} />
                  </button>
                )}
              </div>

              {/* Live Status Badge */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }} />
                <span style={{ color: '#10b981', fontWeight: 700, fontSize: '0.72rem' }}>
                  {viewerMode === 'interactive' ? 'INTERACTIVE ENGINE' : 'VERIFIED LIVE URL'}
                </span>
              </div>
            </div>
          )}

          {/* Subheader Notice for Security & External Sites */}
          <div style={{
            padding: '0.45rem 1rem',
            backgroundColor: 'rgba(99, 102, 241, 0.08)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
            gap: '0.5rem',
            flexWrap: 'wrap'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <ShieldCheck size={14} color="#10b981" />
              <span>
                {viewerMode === 'interactive' 
                  ? `Interactive Live Prototype • Test real inputs & flows • Device: ${device.toUpperCase()}`
                  : `Real Live Web Project • Responsive Device Preview (${device.toUpperCase()})`}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                onClick={() => setViewerMode(m => m === 'interactive' ? 'live-url' : 'interactive')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary-light)',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}
              >
                Switch to {viewerMode === 'interactive' ? 'Live Hosted URL' : 'Interactive Prototype'}
              </button>

              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#67e8f9',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontWeight: 600,
                  textDecoration: 'underline'
                }}
              >
                Open Site In New Window <ExternalLink size={12} />
              </a>
            </div>
          </div>

          {/* Viewport Render Area: Either Hosted Iframe OR Interactive React Demo */}
          <div style={{ flex: 1, position: 'relative', width: '100%', minHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
            {viewerMode === 'live-url' ? (
              <>
                {/* Real Live Website Banner */}
                <div style={{
                  padding: '0.75rem 1.25rem',
                  backgroundColor: 'rgba(2, 132, 199, 0.15)',
                  borderBottom: '1px solid rgba(2, 132, 199, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <Globe size={16} color="#38bdf8" />
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fff' }}>
                        Live Hosted Website: <span style={{ color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>{targetUrl}</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>
                        Direct live production website. You can interact inside this frame or launch in full window.
                      </div>
                    </div>
                  </div>

                  <a
                    href={targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm"
                    style={{
                      backgroundColor: '#0284c7',
                      borderColor: '#0284c7',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      padding: '0.45rem 1.15rem',
                      gap: '0.4rem',
                      boxShadow: '0 0 15px rgba(2, 132, 199, 0.4)'
                    }}
                  >
                    <ExternalLink size={14} /> Open Live Site in Full Window ↗
                  </a>
                </div>

                <iframe
                  key={iframeKey}
                  src={targetUrl}
                  title={template.name}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  style={{
                    width: '100%',
                    flex: 1,
                    minHeight: '80vh',
                    border: 'none',
                    backgroundColor: '#ffffff'
                  }}
                />

                {/* Bottom fallback notice */}
                <div style={{
                  padding: '0.75rem 1.25rem',
                  backgroundColor: '#0a0d16',
                  borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    <AlertCircle size={15} color="#f59e0b" />
                    <span>
                      If an external enterprise host blocks inline frames via security headers, click <strong>Open Live Site in Full Window ↗</strong>.
                    </span>
                  </div>

                  <a
                    href={targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.4rem 0.9rem', fontSize: '0.8rem', color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.4)' }}
                  >
                    <ExternalLink size={13} /> Open Real Site ↗
                  </a>
                </div>
              </>
            ) : (
              <div style={{ flex: 1, overflowY: 'auto' }}>
                <InteractiveComponent 
                  accentColor={template.accentColor || '#6366f1'} 
                  onCustomize={() => handleHireForThisModel()}
                  template={template}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
