import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Sparkles, 
  Menu, 
  X, 
  ArrowRight, 
  User, 
  ShieldCheck, 
  Search,
  MessageCircle,
  Briefcase,
  Layers,
  Zap,
  Globe,
  Sliders,
  LogOut,
  PhoneCall
} from 'lucide-react';
import { CATEGORIES_LIST } from '../data/templatesData';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { apiRequest } from '../utils/apiClient';
import NotificationBell from './lifecycle/NotificationBell';

export default function Navbar() {
  const { 
    brandConfig, 
    currencyMode,
    toggleCurrencyMode,
    currentPage, 
    navigateTo, 
    currentUser, 
    logout, 
    openStartProjectModal
  } = useApp();

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState('');

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Autonomous background heartbeat tick every 60s
  useEffect(() => {
    const runPulse = () => {
      apiRequest('/api/automation/heartbeat-tick', { method: 'POST', body: '{}' }).catch(() => {});
    };
    const initial = setTimeout(runPulse, 4000);
    const interval = setInterval(runPulse, 60000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, []);

  // Prevent background scrolling when mobile/tablet drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const handleNav = (page, params = {}) => {
    setMobileMenuOpen(false);
    navigateTo(page, params);
  };

  const handleDrawerSearchSubmit = (e) => {
    e.preventDefault();
    if (drawerSearch.trim()) {
      handleNav('explore');
    }
  };

  return (
    <>
      {/* ====================================================================
          1. TOP EXECUTIVE ANNOUNCEMENT / STATUS BAR (MONOCHROME LUXURY)
          ==================================================================== */}
      <div className="nav-top-banner">
        <div className="nav-top-inner">
          {/* Left: Project Status */}
          <div className="nav-top-left">
            <span className="status-indicator">
              <span className="status-dot" />
              Accepting Client Projects for Q4 2026
            </span>
            <span className="hide-on-tablet-down status-divider">/</span>
            <span className="hide-on-tablet-down status-subtext">
              Lead Architect Karthik C. • 100% Source Code Ownership & Sub-Second Latency
            </span>
          </div>

          {/* Right: Currency & Direct Executive Consultation */}
          <div className="nav-top-right">
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik, I would like to schedule a private consultation for a bespoke web development build.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="currency-toggle-btn hide-on-mobile"
              title="Direct WhatsApp Consultation"
            >
              <MessageCircle size={12} />
              <span>WhatsApp: +91 9177164536</span>
            </a>

            <button
              onClick={toggleCurrencyMode}
              className="currency-toggle-btn hide-on-mobile"
              title="Toggle Currency"
            >
              {currencyMode === 'inr' ? 'Currency: INR (₹)' : currencyMode === 'usd' ? 'Currency: USD ($)' : 'Currency: INR & USD'}
            </button>
          </div>
        </div>
      </div>

      {/* ====================================================================
          2. MAIN STICKY HEADER (RESPONSIVE FOR ALL SCREENS)
          ==================================================================== */}
      <header className={`main-header ${isScrolled ? 'header-scrolled' : ''}`}>
        <div className="header-container">
          {/* ----------------- BRAND LOGO ----------------- */}
          <div 
            onClick={() => handleNav('home')}
            className="brand-logo-wrap"
            role="button"
            tabIndex={0}
            aria-label={`${brandConfig.brandName} Home`}
          >
            {/* Kavron Official Logo Emblem */}
            <div className="brand-emblem" style={{ overflow: 'hidden', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.15)', backgroundColor: '#09090b' }}>
              <img 
                src="/kavron_logo.png" 
                alt="KAVRON Logo" 
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} 
              />
            </div>

            {/* Responsive Brand Text */}
            <div className="brand-text-block">
              <div className="brand-name" style={{ letterSpacing: '0.04em', fontWeight: 900, color: '#ffffff' }}>
                KAVRON
              </div>
              <div className="brand-tagline" style={{ letterSpacing: '0.14em', fontSize: '0.65rem', fontWeight: 600, color: '#a1a1aa' }}>
                BEYOND LIMITS
              </div>
            </div>
          </div>

          {/* ----------------- DESKTOP & LAPTOP NAV LINKS (>= 1024px) ----------------- */}
          <nav className="nav-desktop-links hide-on-tablet-down">
            <button
              onClick={() => handleNav('home')}
              className={`nav-text-btn ${currentPage === 'home' ? 'active' : ''}`}
            >
              Home
            </button>

            <button
              onClick={() => handleNav('explore')}
              className={`nav-text-btn ${currentPage === 'explore' || currentPage === 'category' ? 'active' : ''}`}
            >
              Work
            </button>

            <button
              onClick={() => handleNav('services')}
              className={`nav-text-btn ${currentPage === 'services' ? 'active' : ''}`}
            >
              Services
            </button>

            <button
              onClick={() => handleNav('ai-studio')}
              className={`nav-text-btn ${currentPage === 'ai-studio' ? 'active' : ''}`}
            >
              AI Studio
            </button>

            <button
              onClick={() => handleNav('process')}
              className={`nav-text-btn ${currentPage === 'process' ? 'active' : ''}`}
            >
              Process
            </button>

            <button
              onClick={() => handleNav('pricing')}
              className={`nav-text-btn ${currentPage === 'pricing' ? 'active' : ''}`}
            >
              Pricing
            </button>

            <button
              onClick={() => handleNav('about')}
              className={`nav-text-btn ${currentPage === 'about' ? 'active' : ''}`}
            >
              About
            </button>

            <button
              onClick={() => handleNav('careers')}
              className={`nav-text-btn ${currentPage === 'careers' ? 'active' : ''}`}
            >
              Careers
            </button>

            <button
              onClick={() => handleNav('contact')}
              className={`nav-text-btn ${currentPage === 'contact' ? 'active' : ''}`}
            >
              Contact
            </button>
          </nav>

          {/* ----------------- RIGHT ACTION CLUSTERS ----------------- */}
          
          {/* LAPTOP & DESKTOP ACTIONS (>= 1024px) */}
          <div className="nav-actions-desktop hide-on-tablet-down">
            {/* Live Chat Trigger */}
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('kavron_open_live_chat'))}
              className="livechat-btn-desktop"
              title="Chat directly with Lead Architect Karthik C."
            >
              <span className="status-dot-sm" />
              <MessageCircle size={14} />
              <span className="hide-on-compact-desktop">Live Chat</span>
            </button>

            {/* Direct WhatsApp Link */}
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik, I am visiting the KAVRON platform and would like to discuss a custom website development project.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="whatsapp-btn-desktop"
              title="Consult directly on WhatsApp (+91 9177164536)"
            >
              <MessageCircle size={14} />
              <span className="hide-on-compact-desktop">WhatsApp</span>
            </a>

            {/* Client Portal Authentication */}
            {currentUser ? (
              <div className="user-auth-cluster">
                <NotificationBell currentUser={currentUser} />
                <button
                  onClick={() => handleNav(
                    String(currentUser.role || '').toUpperCase() === 'ADMIN'
                      ? 'admin'
                      : String(currentUser.role || '').toUpperCase() === 'EMPLOYEE'
                        ? 'employee'
                        : 'dashboard'
                  )}
                  className="user-badge-btn"
                  title={
                    String(currentUser.role || '').toUpperCase() === 'ADMIN'
                      ? 'Founder Admin Dashboard'
                      : String(currentUser.role || '').toUpperCase() === 'EMPLOYEE'
                        ? 'Employee Workspace'
                        : 'Client Portal'
                  }
                >
                  <ShieldCheck size={14} color="#ffffff" />
                  <span>
                    {String(currentUser.role || '').toUpperCase() === 'ADMIN'
                      ? 'Admin'
                      : String(currentUser.role || '').toUpperCase() === 'EMPLOYEE'
                        ? 'Employee'
                        : 'Portal'}
                  </span>
                </button>
                <button
                  onClick={logout}
                  className="signout-icon-btn"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut size={13} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => handleNav('login')}
                className="signin-btn"
              >
                Sign In
              </button>
            )}

            {/* Stark White Primary CTA */}
            <button
              onClick={() => openStartProjectModal()}
              className="start-project-nav-btn"
            >
              <span>Start a Project</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* TABLET ACTIONS (768px - 1023px) */}
          <div className="nav-actions-tablet show-on-tablet-down-flex hide-on-mobile">
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik, I would like to discuss a website project.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="tablet-action-icon-btn"
              title="Chat on WhatsApp"
            >
              <MessageCircle size={16} />
            </a>

            <button
              onClick={() => openStartProjectModal()}
              className="tablet-start-btn"
            >
              Start Project
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="tablet-menu-trigger"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          {/* MOBILE ACTIONS (< 768px) */}
          <div className="nav-actions-mobile show-on-mobile-flex">
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik, I would like to discuss a website project.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mobile-round-action-btn"
              title="WhatsApp Karthik"
            >
              <MessageCircle size={16} />
            </a>

            <button
              onClick={() => openStartProjectModal()}
              className="mobile-round-action-btn mobile-cta-round"
              title="Start Project"
            >
              <Sparkles size={15} />
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="mobile-menu-trigger"
              aria-label="Open navigation menu"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* ====================================================================
          3. MINIMALIST MONOCHROME SLIDE DRAWER (TABLET & MOBILE)
          ==================================================================== */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-overlay">
          <div className="mobile-drawer-content">
            {/* Drawer Header */}
            <div className="drawer-header">
              <div className="drawer-brand">
                <span className="drawer-brand-title">KAVRON</span>
                <span className="drawer-brand-sub">Bespoke Web Development Studio</span>
              </div>
              <button 
                onClick={() => setMobileMenuOpen(false)}
                className="drawer-close-btn"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Search */}
            <form onSubmit={handleDrawerSearchSubmit} className="drawer-search-form">
              <Search size={15} className="search-icon" />
              <input
                type="text"
                placeholder="Search web solutions & systems..."
                value={drawerSearch}
                onChange={(e) => setDrawerSearch(e.target.value)}
                className="drawer-search-input"
              />
              <button type="submit" className="drawer-search-submit" aria-label="Search">
                <ArrowRight size={13} />
              </button>
            </form>

            {/* Clean Navigation Links */}
            <div className="drawer-nav-list">
              <button 
                onClick={() => handleNav('home')}
                className={`drawer-nav-item ${currentPage === 'home' ? 'active' : ''}`}
              >
                <span className="item-label">Home</span>
              </button>

              <button 
                onClick={() => handleNav('explore')}
                className={`drawer-nav-item ${currentPage === 'explore' || currentPage === 'category' ? 'active' : ''}`}
              >
                <div className="item-label-group">
                  <span className="item-label">Selected Client Work</span>
                  <span className="item-tag">Live Demos</span>
                </div>
              </button>

              <button 
                onClick={() => handleNav('services')}
                className={`drawer-nav-item ${currentPage === 'services' ? 'active' : ''}`}
              >
                <span className="item-label">Capabilities & Services</span>
              </button>

              <button 
                onClick={() => handleNav('ai-studio')}
                className={`drawer-nav-item ${currentPage === 'ai-studio' ? 'active' : ''}`}
              >
                <span className="item-label">AI Solutions & Creative Studio</span>
              </button>

              <button 
                onClick={() => handleNav('process')}
                className={`drawer-nav-item ${currentPage === 'process' ? 'active' : ''}`}
              >
                <span className="item-label">Our Engineering Process</span>
              </button>

              <button 
                onClick={() => handleNav('pricing')}
                className={`drawer-nav-item ${currentPage === 'pricing' ? 'active' : ''}`}
              >
                <span className="item-label">Milestone Pricing & Estimator</span>
              </button>

              <button 
                onClick={() => handleNav('about')}
                className={`drawer-nav-item ${currentPage === 'about' ? 'active' : ''}`}
              >
                <span className="item-label">About Karthik & Philosophy</span>
              </button>

              <button 
                onClick={() => handleNav('contact')}
                className={`drawer-nav-item ${currentPage === 'contact' ? 'active' : ''}`}
              >
                <span className="item-label">Contact & Direct Quote</span>
              </button>
            </div>

            {/* Call to Action Cards */}
            <div className="drawer-actions-card">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openStartProjectModal();
                }}
                className="drawer-action-btn-start"
              >
                <span>Start a Project</span>
                <ArrowRight size={15} />
              </button>

              <a
                href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik, I would like to discuss a website project.")}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="drawer-action-btn-wa"
              >
                <MessageCircle size={16} />
                <span>WhatsApp: +91 9177164536</span>
              </a>
            </div>

            {/* Direct Contact Card */}
            <div className="drawer-founder-card">
              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#ffffff', marginBottom: '0.25rem' }}>
                Direct Engineering Lead
              </div>
              <div style={{ fontSize: '0.8rem', color: '#a1a1aa', lineHeight: 1.6 }}>
                <div><strong>Karthik C.</strong> • Lead Architect</div>
                <div>Email: {BUSINESS_CONFIG.email}</div>
                <div>Hyderabad, India • Deploying Globally</div>
              </div>
            </div>

            {/* Footer Auth & Currency */}
            <div className="drawer-footer-controls">
              <button
                onClick={() => handleNav(
                  currentUser
                    ? (String(currentUser.role || '').toUpperCase() === 'ADMIN'
                        ? 'admin'
                        : String(currentUser.role || '').toUpperCase() === 'EMPLOYEE'
                          ? 'employee'
                          : 'dashboard')
                    : 'login'
                )}
                className="drawer-auth-btn"
              >
                <User size={15} />
                <span>
                  {currentUser
                    ? (String(currentUser.role || '').toUpperCase() === 'ADMIN'
                        ? 'Admin Portal'
                        : String(currentUser.role || '').toUpperCase() === 'EMPLOYEE'
                          ? 'Employee Portal'
                          : 'My Dashboard')
                    : 'Client Login'}
                </span>
              </button>

              <button
                onClick={toggleCurrencyMode}
                className="drawer-currency-btn"
                title="Toggle preferred currency"
              >
                <span>{currencyMode === 'inr' ? '₹ INR' : currencyMode === 'usd' ? '$ USD' : '₹ & $'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          4. SCOPED MONOCHROME LUXURY NAVBAR CSS
          ==================================================================== */}
      <style>{`
        /* Top Banner */
        .nav-top-banner {
          background-color: #070C17;
          border-bottom: 1px solid rgba(37, 99, 235, 0.2);
          padding: 0.38rem 0;
          font-size: 0.775rem;
          color: #94A3B8;
          position: relative;
          z-index: 1001;
        }
        .nav-top-inner {
          max-width: 1400px;
          width: 100%;
          margin: 0 auto;
          padding: 0 clamp(1rem, 2vw, 2rem);
          display: flex;
          align-items: center;
          justify-content: space-between;
          box-sizing: border-box;
          gap: 0.5rem;
        }
        .nav-top-left {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .status-indicator {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          color: #FFFFFF;
          font-weight: 600;
          font-size: 0.75rem;
          letter-spacing: 0.02em;
        }
        .status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background-color: #EAD18A;
          display: inline-block;
          box-shadow: 0 0 10px rgba(234, 209, 138, 0.9);
        }
        .status-dot-sm {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background-color: #C8A24A;
          display: inline-block;
        }
        .status-divider {
          color: rgba(148, 163, 184, 0.25);
        }
        .status-subtext {
          color: #94A3B8;
          font-size: 0.74rem;
        }
        .nav-top-right {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          white-space: nowrap;
        }
        .currency-toggle-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.2rem 0.68rem;
          background-color: rgba(200, 162, 74, 0.14);
          border: 1px solid rgba(200, 162, 74, 0.42);
          border-radius: 9999px;
          color: #F3DE9D;
          font-size: 0.72rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
          text-decoration: none;
        }
        .currency-toggle-btn:hover {
          background-color: rgba(200, 162, 74, 0.28);
          border-color: #EAD18A;
          color: #FFFFFF;
        }

        /* Main Header (Luxury White Pearl & Brushed Gold) */
        .main-header {
          position: sticky;
          top: 0;
          z-index: 1000;
          background-color: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(200, 162, 74, 0.28);
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.06);
          transition: all 0.25s ease;
          width: 100%;
        }
        .main-header.header-scrolled {
          background-color: rgba(253, 251, 247, 0.98);
          border-bottom: 1px solid rgba(200, 162, 74, 0.45);
          box-shadow: 0 10px 28px rgba(150, 112, 27, 0.12);
        }
        .header-container {
          max-width: 1380px;
          width: 100%;
          margin: 0 auto;
          padding: 0 clamp(0.85rem, 1.8vw, 1.65rem);
          display: flex;
          align-items: center;
          justify-content: space-between;
          box-sizing: border-box;
          height: 3.9rem;
          gap: 0.75rem;
        }

        /* Brand Logo */
        .brand-logo-wrap {
          display: flex;
          align-items: center;
          gap: 0.7rem;
          cursor: pointer;
          user-select: none;
          flex-shrink: 0;
        }
        .brand-emblem {
          width: 34px;
          height: 34px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          flex-shrink: 0;
        }
        .brand-text-block {
          display: flex;
          flex-direction: column;
        }
        .brand-name {
          font-family: var(--font-display);
          font-weight: 900;
          font-size: 1.08rem;
          letter-spacing: 0.03em;
          line-height: 1.1;
          color: #0F172A !important;
          white-space: nowrap;
        }
        .brand-tagline {
          font-size: 0.6rem;
          color: #96701B !important;
          font-weight: 700;
          letter-spacing: 0.14em;
          white-space: nowrap;
        }

        /* Desktop Nav Links */
        .nav-desktop-links {
          display: flex;
          align-items: center;
          gap: clamp(0.35rem, 0.9vw, 1.05rem);
          font-size: clamp(0.79rem, 0.85vw, 0.86rem);
          font-weight: 600;
          margin: 0 auto;
          flex-shrink: 0;
        }
        .nav-text-btn {
          color: #334155;
          font-weight: 600;
          padding: 0.42rem 0.32rem;
          transition: color 0.18s ease;
          background: transparent;
          border: none;
          cursor: pointer;
          white-space: nowrap;
          font-size: inherit;
          position: relative;
        }
        .nav-text-btn:hover {
          color: #96701B;
        }
        .nav-text-btn.active {
          color: #96701B;
          font-weight: 800;
        }
        .nav-text-btn.active::after {
          content: '';
          position: absolute;
          left: 0.25rem;
          right: 0.25rem;
          bottom: 0;
          height: 2px;
          border-radius: 9999px;
          background: linear-gradient(90deg, #C8A24A, #96701B);
        }

        /* Right Actions */
        .nav-actions-desktop {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-shrink: 0;
        }
        .livechat-btn-desktop, .whatsapp-btn-desktop {
          display: inline-flex;
          align-items: center;
          gap: 0.38rem;
          color: #0F172A;
          font-size: 0.78rem;
          font-weight: 700;
          padding: 0.44rem 0.72rem;
          border-radius: var(--radius-sm);
          background-color: #FDFBF7;
          border: 1px solid rgba(200, 162, 74, 0.4);
          cursor: pointer;
          transition: all 0.2s ease;
          white-space: nowrap;
          text-decoration: none;
        }
        .livechat-btn-desktop:hover, .whatsapp-btn-desktop:hover {
          background-color: #F7F1E3;
          border-color: #96701B;
        }
        .user-auth-cluster {
          display: inline-flex;
          align-items: center;
          background-color: #0F172A;
          border: 1px solid rgba(200, 162, 74, 0.48);
          border-radius: var(--radius-sm);
          overflow: visible;
          position: relative;
          height: 33px;
        }
        .user-badge-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0 0.6rem;
          height: 100%;
          background: transparent;
          border: none;
          color: #ffffff;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s ease;
          white-space: nowrap;
        }
        .user-badge-btn:hover {
          background-color: rgba(255, 255, 255, 0.08);
        }
        .notif-bell-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 100%;
          background: transparent;
          border: none;
          border-right: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: var(--radius-sm) 0 0 var(--radius-sm);
          color: #cbd5e1;
          cursor: pointer;
          position: relative;
          transition: all 0.15s ease;
        }
        .notif-bell-btn:hover {
          color: #ffffff;
          background-color: rgba(255, 255, 255, 0.1);
        }
        .signout-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 100%;
          background: transparent;
          border: none;
          border-left: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
          color: #71717a;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .signout-icon-btn:hover {
          color: #ffffff;
          background-color: rgba(255, 255, 255, 0.1);
        }
        .signin-btn {
          color: #0F172A;
          font-weight: 700;
          font-size: 0.8rem;
          padding: 0.42rem 0.72rem;
          border: 1px solid rgba(200, 162, 74, 0.38);
          border-radius: var(--radius-sm);
          background: #FFFFFF;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .signin-btn:hover {
          color: #96701B;
          border-color: #C8A24A;
          background: #FDFBF7;
        }
        .start-project-nav-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.5rem 1.05rem;
          font-size: 0.81rem;
          font-weight: 800;
          color: #0F172A;
          background: linear-gradient(135deg, #F3DE9D 0%, #D4AF37 55%, #C8A24A 100%);
          border: 1px solid rgba(150, 112, 27, 0.45);
          border-radius: var(--radius-sm);
          box-shadow: 0 4px 14px rgba(200, 162, 74, 0.34);
          cursor: pointer;
          transition: all 0.2s ease;
          white-space: nowrap;
        }
        .start-project-nav-btn:hover {
          background: linear-gradient(135deg, #FAE9B6 0%, #E0BE53 100%);
          box-shadow: 0 8px 20px rgba(200, 162, 74, 0.48);
          transform: translateY(-1px);
        }

        /* Compact Desktop */
        .show-on-compact-desktop { display: none; }
        @media (max-width: 1380px) {
          .hide-on-compact-desktop { display: none !important; }
          .show-on-compact-desktop { display: inline !important; }
          .nav-desktop-links { gap: 0.6rem; }
        }
        @media (max-width: 1140px) {
          .status-subtext, .status-divider { display: none !important; }
          .nav-desktop-links { gap: 0.45rem; }
        }

        /* Tablet Actions */
        .nav-actions-tablet {
          display: flex;
          align-items: center;
          gap: 0.55rem;
        }
        .tablet-action-icon-btn {
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: var(--radius-sm);
          background-color: #FDFBF7;
          border: 1px solid rgba(200, 162, 74, 0.42);
          color: #0F172A;
          cursor: pointer;
          text-decoration: none;
        }
        .tablet-start-btn {
          display: inline-flex;
          align-items: center;
          padding: 0.48rem 0.92rem;
          font-size: 0.8rem;
          font-weight: 800;
          color: #0F172A;
          background: linear-gradient(135deg, #F3DE9D 0%, #D4AF37 100%);
          border: 1px solid rgba(150, 112, 27, 0.45);
          border-radius: var(--radius-sm);
          cursor: pointer;
        }
        .tablet-menu-trigger, .mobile-menu-trigger {
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #0F172A;
          background-color: #FDFBF7;
          border: 1px solid rgba(200, 162, 74, 0.42);
          border-radius: var(--radius-sm);
          cursor: pointer;
        }

        /* Mobile Actions */
        .nav-actions-mobile {
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }
        .mobile-round-action-btn {
          width: 35px;
          height: 35px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: #FDFBF7;
          border: 1px solid rgba(200, 162, 74, 0.42);
          color: #0F172A;
          cursor: pointer;
          text-decoration: none;
        }
        .mobile-round-action-btn.mobile-cta-round {
          background-color: #ffffff;
          color: #000000;
          border: 1px solid #ffffff;
        }

        /* Drawer Overlay */
        .mobile-drawer-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background-color: rgba(0, 0, 0, 0.8);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          display: flex;
          justify-content: flex-end;
          animation: fadeIn 0.2s ease-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .mobile-drawer-content {
          width: min(400px, 100vw);
          height: 100%;
          background-color: #09090b;
          border-left: 1px solid rgba(255, 255, 255, 0.12);
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          overflow-y: auto;
          box-shadow: -15px 0 35px rgba(0, 0, 0, 0.9);
          animation: slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .drawer-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-bottom: 1rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .drawer-brand {
          display: flex;
          flex-direction: column;
        }
        .drawer-brand-title {
          font-weight: 800;
          font-size: 1.15rem;
          color: #ffffff;
          letter-spacing: 0.02em;
        }
        .drawer-brand-sub {
          font-size: 0.72rem;
          color: #a1a1aa;
        }
        .drawer-close-btn {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: rgba(255, 255, 255, 0.05);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.12);
          cursor: pointer;
        }
        .drawer-search-form {
          position: relative;
          display: flex;
          align-items: center;
        }
        .drawer-search-form .search-icon {
          position: absolute;
          left: 0.85rem;
          color: #71717a;
          pointer-events: none;
        }
        .drawer-search-input {
          width: 100%;
          padding: 0.65rem 2.4rem 0.65rem 2.3rem;
          background: rgba(18, 18, 20, 0.9);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: var(--radius-md);
          color: #ffffff;
          font-size: 0.85rem;
        }
        .drawer-search-submit {
          position: absolute;
          right: 0.5rem;
          width: 26px;
          height: 26px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.1);
          color: #ffffff;
          border-radius: 6px;
          border: none;
          cursor: pointer;
        }
        .drawer-nav-list {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .drawer-nav-item {
          display: flex;
          align-items: center;
          padding: 0.75rem 0.85rem;
          border-radius: var(--radius-md);
          background-color: rgba(255, 255, 255, 0.02);
          border: 1px solid transparent;
          color: #d4d4d8;
          font-size: 0.925rem;
          font-weight: 500;
          text-align: left;
          cursor: pointer;
          transition: all 0.15s ease;
          width: 100%;
        }
        .drawer-nav-item:hover, .drawer-nav-item.active {
          background-color: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.15);
          color: #ffffff;
        }
        .item-label-group {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
        }
        .item-tag {
          font-size: 0.68rem;
          padding: 0.15rem 0.45rem;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.08);
          color: #ffffff;
          font-weight: 600;
        }
        .drawer-actions-card {
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          padding: 1rem;
          background: rgba(18, 18, 20, 0.7);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: var(--radius-lg);
        }
        .drawer-action-btn-start {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.85rem 1rem;
          border-radius: var(--radius-md);
          background: #ffffff;
          color: #000000;
          font-weight: 700;
          cursor: pointer;
        }
        .drawer-action-btn-wa {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding: 0.85rem 1rem;
          border-radius: var(--radius-md);
          background-color: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: #ffffff;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          text-decoration: none;
        }
        .drawer-founder-card {
          padding: 0.85rem 1rem;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: var(--radius-md);
        }
        .drawer-footer-controls {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding-top: 0.5rem;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
        }
        .drawer-auth-btn {
          flex: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          padding: 0.65rem;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: var(--radius-md);
          color: #ffffff;
          font-weight: 600;
          font-size: 0.82rem;
          cursor: pointer;
        }
        .drawer-currency-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0.65rem 0.85rem;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: var(--radius-md);
          color: #ffffff;
          font-weight: 600;
          font-size: 0.78rem;
          cursor: pointer;
        }
      `}</style>
    </>
  );
}
