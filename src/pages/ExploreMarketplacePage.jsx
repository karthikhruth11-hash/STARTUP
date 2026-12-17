import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Search, 
  Sparkles, 
  Eye, 
  CheckCircle2, 
  Heart, 
  Layers, 
  Filter, 
  SlidersHorizontal,
  ArrowRight,
  QrCode,
  ExternalLink,
  Bot,
  ShoppingBag,
  Cpu,
  Smartphone,
  UserCheck,
  ShieldCheck,
  Check,
  MessageCircle,
  Play,
  Monitor,
  Globe
} from 'lucide-react';
import { TEMPLATES_DATA, CATEGORIES_LIST } from '../data/templatesData';
import { BUSINESS_CONFIG } from '../config/businessConfig';

export default function ExploreMarketplacePage() {
  const { 
    selectedCategory, 
    setSelectedCategory, 
    navigateTo, 
    routeParams,
    openCustomizeModal, 
    openStartProjectModal,
    savedTemplates, 
    toggleSaveTemplate,
    templates,
    templateCustomPrices 
  } = useApp();

  const [search, setSearch] = useState('');
  const [priceFilter, setPriceFilter] = useState('all'); // all, under100, 100to150, over150

  // Synchronize category if passed via navigation routeParams
  useEffect(() => {
    if (routeParams?.category) {
      setSelectedCategory(routeParams.category);
    }
  }, [routeParams]);

  const catalogList = templates && templates.length > 0 ? templates : TEMPLATES_DATA;

  // Filter templates
  const filteredTemplates = catalogList.filter(t => {
    // Category match
    const matchesCat = selectedCategory === 'all' || t.category === selectedCategory;

    // Search match
    const q = search.toLowerCase();
    const matchesSearch = !q || 
      t.name.toLowerCase().includes(q) || 
      t.subcategory.toLowerCase().includes(q) ||
      (t.tagline && t.tagline.toLowerCase().includes(q)) ||
      (t.description && t.description.toLowerCase().includes(q)) ||
      (t.externalUrl && t.externalUrl.toLowerCase().includes(q)) ||
      (t.stack && t.stack.some(s => s.toLowerCase().includes(q)));

    // Price match
    const effPrice = (templateCustomPrices && templateCustomPrices[t.id]) || t.price;
    let matchesPrice = true;
    if (priceFilter === 'under100') matchesPrice = effPrice < 100;
    else if (priceFilter === '100to150') matchesPrice = effPrice >= 100 && effPrice <= 150;
    else if (priceFilter === 'over150') matchesPrice = effPrice > 150;

    return matchesCat && matchesSearch && matchesPrice;
  });

  // Category Icon resolver
  const getCatIcon = (id) => {
    switch (id) {
      case 'ai-chatbots': return <Bot size={15} />;
      case 'business-textile': return <ShoppingBag size={15} />;
      case 'web-applications': return <Cpu size={15} />;
      case 'mobile-apps': return <Smartphone size={15} />;
      case 'creative-portfolios': return <UserCheck size={15} />;
      case 'cybersecurity': return <ShieldCheck size={15} />;
      default: return <Layers size={15} />;
    }
  };

  // Direct hire builder with this model pre-selected
  const handleHireForModel = (template) => {
    openStartProjectModal({
      templateName: template.name,
      subcategory: template.subcategory,
      externalUrl: template.externalUrl,
      features: (template.features || []).join(', '),
      budget: `₹${(template.priceInr || 11499).toLocaleString()} / $${template.price}`,
      projectType: template.category === 'mobile-apps' 
        ? 'Mobile Application (Android APK/AAB & iOS Flutter)'
        : (template.category === 'web-applications' || template.category === 'ai-chatbots')
          ? 'Web Application (React Frontend & Python/Node Backend)'
          : 'Website Creation (Business, Store, Portfolio, Landing Page)'
    });
  };

  return (
    <div style={{ paddingTop: '3rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Page Header */}
        <div style={{ marginBottom: '2.5rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.3rem 0.85rem',
            backgroundColor: 'rgba(99, 102, 241, 0.12)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: 'var(--radius-full)',
            color: '#a5b4fc',
            fontSize: '0.78rem',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            marginBottom: '1rem'
          }}>
            <Sparkles size={14} /> Websites We Build For Clients • Live Interactive Architectures
          </div>

          <h1 style={{
            fontSize: 'clamp(2.2rem, 4vw, 3.2rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: '0.75rem',
            color: '#fff'
          }}>
            Explore Client Websites & Interactive Live Demos
          </h1>
          <p style={{ fontSize: '1.05rem', color: 'var(--text-muted)', maxWidth: '780px', lineHeight: 1.6 }}>
            Browse verified website architectures we engineer for businesses, stores, clinics, and startups. Every site is built from scratch with clean code, sub-second speed, and 100% source code ownership. Click below to test live viewports or hire <strong style={{ color: '#fff' }}>Lead Architect Karthik C.</strong> to build a website for your business.
          </p>
        </div>

        {/* Domain Spotlight Quick-Filter Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
          marginBottom: '2rem'
        }}>
          {CATEGORIES_LIST.filter(c => c.id !== 'all').map(cat => {
            const isSelected = selectedCategory === cat.id;
            return (
              <div
                key={cat.id}
                onClick={() => setSelectedCategory(isSelected ? 'all' : cat.id)}
                style={{
                  padding: '1rem 1.15rem',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.18)' : '#0c111e',
                  border: isSelected ? '1px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.08)',
                  cursor: 'pointer',
                  transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  boxShadow: isSelected ? '0 0 20px rgba(99, 102, 241, 0.25)' : 'none'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <span style={{ color: isSelected ? 'var(--primary-light)' : '#38bdf8' }}>
                    {getCatIcon(cat.id)}
                  </span>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.45rem',
                    borderRadius: '9999px',
                    backgroundColor: isSelected ? 'var(--primary)' : 'rgba(255, 255, 255, 0.08)',
                    color: '#fff'
                  }}>
                    {catalogList.filter(t => t.category === cat.id).length} Demos
                  </span>
                </div>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#fff', marginBottom: '0.2rem' }}>
                  {cat.name}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', lineHeight: 1.35 }}>
                  {cat.description || 'Explore live solutions and custom architectures'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter & Search Bar */}
        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem',
          marginBottom: '2rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '1rem',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          {/* Search Input */}
          <div style={{
            position: 'relative',
            flex: '1',
            minWidth: '260px'
          }}>
            <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search domains (e.g. 'AI Chatbot', 'Textile', 'Clinic', 'SaaS', 'Flutter', 'Portfolio')..."
              className="form-control"
              style={{ paddingLeft: '2.75rem' }}
            />
          </div>

          {/* Price Range Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>Price Filter:</span>
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value)}
              className="form-control"
              style={{ width: 'auto', padding: '0.65rem 1rem', fontSize: '0.85rem' }}
            >
              <option value="all">All Tiers (Budget to Enterprise)</option>
              <option value="under100">Starter Under $100 (₹7,999)</option>
              <option value="100to150">Mid-Tier $100 - $150 (₹7,999 - ₹12,499)</option>
              <option value="over150">Flagship $150+ (₹12,500+)</option>
            </select>
          </div>
        </div>

        {/* Category Pills Filter Tabs */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '2rem'
        }}>
          {CATEGORIES_LIST.map(cat => {
            const isSelected = selectedCategory === cat.id;
            const count = cat.id === 'all' 
              ? catalogList.length 
              : catalogList.filter(t => t.category === cat.id).length;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                style={{
                  padding: '0.55rem 1.15rem',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: isSelected ? 'var(--primary)' : 'rgba(255, 255, 255, 0.04)',
                  border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                  color: isSelected ? '#fff' : 'var(--text-muted)',
                  fontSize: '0.85rem',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <span>{getCatIcon(cat.id)}</span>
                <span>{cat.name}</span>
                <span style={{
                  fontSize: '0.72rem',
                  padding: '0.1rem 0.45rem',
                  borderRadius: '9999px',
                  backgroundColor: isSelected ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                  color: isSelected ? '#fff' : 'var(--text-dim)'
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Results Counter */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.9rem', color: 'var(--text-dim)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            Showing <strong style={{ color: '#fff' }}>{filteredTemplates.length}</strong> website models in catalog
          </div>
          <div style={{ fontSize: '0.8rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sparkles size={14} /> 10% Advance Deposit Booking Active • Zero Subscription Lock-in
          </div>
        </div>

        {/* Templates Grid */}
        {filteredTemplates.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '4rem 2rem',
            backgroundColor: 'rgba(255, 255, 255, 0.02)',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--border-subtle)'
          }}>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>
              {search ? `No website models found matching "${search}"` : 'No website models found for this selection'}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Try searching a broader term (e.g., "AI", "Textile", "Store", "Portfolio") or reset filters.
            </p>
            <button
              onClick={() => { setSearch(''); setSelectedCategory('all'); setPriceFilter('all'); }}
              className="btn btn-secondary btn-sm"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.75rem' }}>
            {filteredTemplates.map(template => {
              const isSaved = savedTemplates.includes(template.id);
              const effPrice = (templateCustomPrices && templateCustomPrices[template.id]) || template.price;
              const effPriceInr = template.priceInr || Math.round(effPrice * 83);
              const advance10Inr = Math.round(effPriceInr * 0.1);
              const advance10Usd = Math.round(effPrice * 0.1);

              return (
                <div
                  key={template.id}
                  className="glass-panel"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 'var(--radius-lg)',
                    overflow: 'hidden',
                    backgroundColor: '#0c111e',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)',
                    transition: 'transform 0.2s ease, border-color 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.borderColor = 'rgba(99, 102, 241, 0.4)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.09)';
                  }}
                >
                  {/* Card Visual Header Box */}
                  <div style={{
                    height: '215px',
                    backgroundColor: '#090d18',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                    padding: '1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                    backgroundImage: `radial-gradient(circle at top right, ${template.accentColor || '#6366f1'}28, transparent 70%), url(${template.image || ''})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }}>
                    {/* Dark gradient overlay to ensure text readability */}
                    <div style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: 'rgba(5, 8, 16, 0.75)',
                      backdropFilter: 'blur(1px)'
                    }} />

                    {/* Top Pill & Wishlist */}
                    <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span style={{
                          backgroundColor: 'rgba(0, 0, 0, 0.8)',
                          border: '1px solid rgba(255, 255, 255, 0.15)',
                          color: '#fff',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '9999px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}>
                          {getCatIcon(template.category)}
                          <span>{template.subcategory}</span>
                        </span>

                        {template.externalUrl && (
                          <span style={{
                            backgroundColor: 'rgba(56, 189, 248, 0.25)',
                            border: '1px solid rgba(56, 189, 248, 0.45)',
                            color: '#38bdf8',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '4px'
                          }}>
                            🔗 Live Link
                          </span>
                        )}
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSaveTemplate(template.id);
                        }}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          backgroundColor: 'rgba(0, 0, 0, 0.65)',
                          border: '1px solid rgba(255, 255, 255, 0.15)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: isSaved ? '#f43f5e' : 'var(--text-muted)'
                        }}
                        title={isSaved ? "Saved to Wishlist" : "Save to Wishlist"}
                      >
                        <Heart size={15} fill={isSaved ? '#f43f5e' : 'none'} />
                      </button>
                    </div>

                    {/* Bottom Title & Specs */}
                    <div style={{ position: 'relative', zIndex: 1 }}>
                      <h3 style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '1.22rem',
                        fontWeight: 800,
                        color: '#fff',
                        marginBottom: '0.25rem',
                        lineHeight: 1.25,
                        textShadow: '0 2px 4px rgba(0,0,0,0.8)'
                      }}>
                        {template.name}
                      </h3>
                      <div style={{ fontSize: '0.75rem', color: '#cbd5e1', textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
                        Delivery: {template.deliveryDays} • Rating: {template.rating || 4.9} ★ ({template.reviewsCount || 25})
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div style={{ padding: '1.35rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                      {/* Pricing & 10% Advance badge */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        backgroundColor: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.07)',
                        padding: '0.65rem 0.85rem',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: '1rem'
                      }}>
                        <div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Total Project</div>
                          <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>
                            ₹{effPriceInr.toLocaleString()} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>(${effPrice})</span>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '9999px',
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            color: '#10b981',
                            fontSize: '0.75rem',
                            fontWeight: 800
                          }}>
                            <Sparkles size={11} /> 10% Deposit
                          </span>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#10b981', marginTop: '0.2rem' }}>
                            ₹{advance10Inr.toLocaleString()} (${advance10Usd})
                          </div>
                        </div>
                      </div>

                      <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.55, marginBottom: '1rem' }}>
                        {template.tagline || template.description}
                      </p>

                      {/* Stack Badges */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '1.15rem' }}>
                        {(template.stack || []).slice(0, 4).map((stk, idx) => (
                          <span
                            key={idx}
                            style={{
                              fontSize: '0.72rem',
                              padding: '0.2rem 0.55rem',
                              backgroundColor: 'rgba(255, 255, 255, 0.04)',
                              borderRadius: '4px',
                              color: 'var(--text-dim)',
                              border: '1px solid rgba(255, 255, 255, 0.06)'
                            }}
                          >
                            {stk}
                          </span>
                        ))}
                      </div>

                      {/* Included Features */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '1.25rem' }}>
                        {(template.features || []).slice(0, 3).map((feat, idx) => (
                          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                            <CheckCircle2 size={13} color="#10b981" /> {feat}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '1.15rem' }}>
                      {/* Primary Button: Hire Karthik for this Model */}
                      <button
                        onClick={() => handleHireForModel(template)}
                        className="btn btn-primary btn-sm"
                        style={{
                          width: '100%',
                          backgroundColor: '#10b981',
                          borderColor: '#10b981',
                          fontWeight: 800,
                          gap: '0.4rem',
                          justifyContent: 'center',
                          boxShadow: '0 4px 14px rgba(16, 185, 129, 0.25)'
                        }}
                        title="Start with ₹1 project consultation chat for this model"
                      >
                        <Sparkles size={14} /> Request This Build
                      </button>

                      {/* Secondary Buttons Row: Direct Live Demo (Opens Real Site) & Responsive Frame */}
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        {template.externalUrl ? (
                          <a
                            href={template.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{
                              flex: 2,
                              gap: '0.4rem',
                              justifyContent: 'center',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              color: '#38bdf8',
                              borderColor: 'rgba(56, 189, 248, 0.45)',
                              backgroundColor: 'rgba(56, 189, 248, 0.08)'
                            }}
                            title="Directly launch the real live running website in a new window"
                          >
                            <ExternalLink size={14} /> Open Live Demo ↗
                          </a>
                        ) : (
                          <button
                            onClick={() => navigateTo('demo', { id: template.id })}
                            className="btn btn-secondary btn-sm"
                            style={{ flex: 2, gap: '0.4rem', justifyContent: 'center', fontSize: '0.82rem', color: '#38bdf8' }}
                          >
                            <Eye size={13} /> View Demo
                          </button>
                        )}

                        <button
                          onClick={() => navigateTo('demo', { id: template.id })}
                          className="btn btn-secondary btn-sm"
                          style={{
                            flex: 1,
                            gap: '0.3rem',
                            justifyContent: 'center',
                            fontSize: '0.78rem',
                            color: 'var(--text-muted)'
                          }}
                          title="Open responsive device frame viewer (Desktop, Tablet, Mobile)"
                        >
                          <Monitor size={12} /> Responsive View
                        </button>

                        <a
                          href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent(`Hi Karthik! I would like to consult about building a website modeled after "${template.name}" (${template.subcategory || ''}).`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '0.45rem 0.75rem', justifyContent: 'center', color: '#22c55e', borderColor: 'rgba(34, 197, 94, 0.4)' }}
                          title="Chat directly with Lead Architect on WhatsApp"
                        >
                          <MessageCircle size={14} />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Callout: Custom Development & Admin Link Manager */}
        <div style={{
          marginTop: '4rem',
          backgroundColor: '#0c111e',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: 'var(--radius-xl)',
          padding: '2.5rem 2rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
          boxShadow: '0 20px 45px rgba(0, 0, 0, 0.6)'
        }}>
          <div>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.2rem 0.65rem',
              borderRadius: '9999px',
              backgroundColor: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#10b981',
              fontSize: '0.75rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              marginBottom: '0.5rem'
            }}>
              <CheckCircle2 size={13} /> 100% Bespoke Development
            </span>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff', margin: 0 }}>
              Need a Website or AI Architecture Not Listed Above?
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '640px', margin: '0.35rem 0 0 0', lineHeight: 1.55 }}>
              Share any hosted website, Figma file, or custom requirement. Start with just ₹1 for initial consultation chat (no mandatory 10% upfront advance), then agree on a milestone payment schedule after quotation review.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => openStartProjectModal()}
              className="btn btn-primary"
              style={{ padding: '0.75rem 1.5rem', fontWeight: 800, gap: '0.4rem' }}
            >
              <Sparkles size={16} /> Request Custom Architecture
            </button>
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik! I want to share a custom website link/design to discuss building it with KAVRON.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ padding: '0.75rem 1.5rem', gap: '0.45rem', color: '#22c55e', borderColor: 'rgba(34, 197, 94, 0.4)' }}
            >
              <MessageCircle size={16} /> WhatsApp Karthik Directly
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
