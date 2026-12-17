import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { COMPLETED_PROJECTS } from '../data/completedProjectsData';
import { SERVICES_DATA } from '../data/servicesData';
import { PRICING_PLANS } from '../data/plansData';
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Layers,
  Zap,
  Code2,
  ChevronRight,
  ExternalLink,
  Clock,
  Plus,
  MessageCircle,
  Monitor,
  Globe,
  LayoutDashboard,
  ShoppingBag,
  Bot,
  Smartphone,
  Cpu,
  Palette,
  Sliders,
  Briefcase,
  Star,
  Mail,
  Phone
} from 'lucide-react';
import { Reveal, AnimatedCounter } from '../components/Motion';
import { HeroTechVisual, TechCategoryGraphic } from '../components/TechIllustrations';
import {
  LuxuryAreaLineChart,
  LuxuryBarChart,
  LuxuryScoreGauge
} from '../components/charts/PremiumCharts';

const SERVICE_ICON_MAP = {
  Globe,
  LayoutDashboard,
  ShoppingBag,
  Briefcase,
  Sparkles,
  Smartphone,
  Cpu,
  Bot,
  Code2,
  Palette,
  Sliders,
  ShieldCheck
};

export default function HomePage() {
  const {
    navigateTo,
    openStartProjectModal,
    openCustomizeModal,
    currencyMode,
    services,
    pricingPlans
  } = useApp();

  const { founderProfile } = BUSINESS_CONFIG;

  const activeServices = (services && services.length > 0 ? services : SERVICES_DATA).filter(s => s.enabled !== false);
  const activePackages = (pricingPlans && pricingPlans.length > 0 ? pricingPlans : PRICING_PLANS).filter(p => p.enabled !== false);

  const [activeFaq, setActiveFaq] = useState(0);

  const faqs = [
    {
      q: "What services does KAVRON provide?",
      a: "KAVRON engineers bespoke websites, full-stack web applications, e-commerce platforms, native and cross-platform mobile apps, custom business software, AI applications & chatbots, UI/UX design systems, and cybersecurity/WAF hardening."
    },
    {
      q: "Who owns the source code and designs after project completion?",
      a: "You own 100% of all source code repositories, visual assets, and database schemas upon handover. There are zero monthly website builder fees or proprietary lock-ins."
    },
    {
      q: "How does KAVRON verify pricing and payments securely?",
      a: "Every published package and service rate is stored in our authoritative backend database and validated server-side during checkout. Payments support UPI QR/UTR verification and gateway integration with clear order tracking."
    },
    {
      q: "What is the typical delivery timeline?",
      a: "Business websites and portfolio flagships launch in 3 to 7 business days. E-commerce stores take 7 to 12 days, and custom full-stack web or mobile applications typically ship in 2 to 4 weeks."
    },
    {
      q: "Can you upgrade or maintain an existing website or app?",
      a: "Yes. We audit existing codebases, fix performance bottlenecks, modernize UI/UX, add payment or AI integrations, and provide ongoing maintenance support."
    },
    {
      q: "Do we work directly with the engineer building our project?",
      a: "Yes. You collaborate directly with Lead Architect Karthik C. from initial discovery through deployment, with direct WhatsApp, live chat, and milestone portal tracking."
    }
  ];

  const testimonials = [
    {
      quote: "Karthik transformed our studio presence with sub-second speed and direct WhatsApp booking. Communication was crystal clear from day one.",
      author: "Rahul Sharma",
      role: "Founder, Almost Friends Studio",
      project: "Creative Studio Platform"
    },
    {
      quote: "The custom examination portal cut our manual hall ticket and grading workload from days down to minutes with rock-solid role permissions.",
      author: "Dr. Srinivas Rao",
      role: "Academic Coordinator",
      project: "Institution Management System"
    },
    {
      quote: "Zero agency fluff and clean, maintainable React code. We received full repository ownership and transparent milestone delivery right on schedule.",
      author: "Vikram Reddy",
      role: "Director, Reddy Foods",
      project: "Commerce & Ordering Platform"
    }
  ];

  return (
    <div style={{ color: 'var(--text-main)', overflowX: 'hidden' }}>
      {/* ====================================================================
          1. PREMIUM HERO SECTION (LUMINOUS IVORY WHITE & CHAMPAGNE GOLD)
         ==================================================================== */}
      <section style={{
        position: 'relative',
        paddingTop: 'clamp(2.75rem, 5vw, 4.25rem)',
        paddingBottom: 'clamp(3.25rem, 6vw, 4.75rem)',
        background: 'linear-gradient(160deg, #FFFFFF 0%, #FDFBF7 52%, #F6EFE0 100%)',
        borderBottom: '1px solid rgba(200, 162, 74, 0.34)',
        overflow: 'hidden'
      }}>
        {/* Subtle Champagne Gold Ambient Silk Auras */}
        <div style={{
          position: 'absolute',
          top: '-18%',
          left: '14%',
          width: '620px',
          height: '420px',
          background: 'radial-gradient(circle, rgba(200, 162, 74, 0.16), transparent 70%)',
          pointerEvents: 'none'
        }} />
        <div style={{
          position: 'absolute',
          bottom: '-15%',
          right: '8%',
          width: '520px',
          height: '380px',
          background: 'radial-gradient(circle, rgba(234, 209, 138, 0.22), transparent 68%)',
          pointerEvents: 'none'
        }} />

        <div className="max-w-7xl" style={{ position: 'relative', zIndex: 2 }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '3rem',
            alignItems: 'center',
            marginBottom: '3.25rem'
          }}>
            {/* Left Copy & CTAs */}
            <Reveal>
              <div>
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.73rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  padding: '0.35rem 0.9rem',
                  borderRadius: '9999px',
                  backgroundColor: '#FFFFFF',
                  color: '#96701B',
                  border: '1px solid rgba(200, 162, 74, 0.48)',
                  boxShadow: '0 4px 14px rgba(200, 162, 74, 0.14)',
                  marginBottom: '1.35rem'
                }}>
                  <Sparkles size={13} color="#C8A24A" /> KAVRON • International Digital Engineering Studio
                </div>

                <h1 style={{
                  fontSize: 'clamp(2.35rem, 4.6vw, 3.75rem)',
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.09,
                  marginBottom: '1.35rem',
                  color: '#0F172A'
                }}>
                  Engineering Websites, Apps &amp;{' '}
                  <span className="gradient-brand-light">AI Systems Built to Scale.</span>
                </h1>

                <p style={{
                  fontSize: 'clamp(1rem, 1.5vw, 1.12rem)',
                  color: '#475569',
                  lineHeight: 1.7,
                  maxWidth: '580px',
                  marginBottom: '2rem'
                }}>
                  KAVRON designs and builds high-performance corporate websites, full-stack web applications, mobile apps, and autonomous 24/7 AI solutions. Engineered by <strong style={{ color: '#0F172A' }}>Lead Architect Karthik C.</strong> with 100% source code ownership.
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', marginBottom: '2rem' }}>
                  <button
                    onClick={() => openCustomizeModal({ packageId: activePackages[0]?.id, name: activePackages[0]?.name || 'Custom Build', subcategory: 'Direct Order' }, 1)}
                    className="btn btn-primary btn-lg"
                  >
                    <span>Get Started Now</span>
                    <ArrowRight size={17} />
                  </button>

                  <button
                    onClick={() => navigateTo('services')}
                    className="btn btn-light-outline btn-lg"
                  >
                    Explore Services
                  </button>

                  <a
                    href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik, I would like to discuss a website or software project with KAVRON.")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-light-outline btn-lg"
                  >
                    <MessageCircle size={17} color="#96701B" />
                    <span>WhatsApp</span>
                  </a>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', fontSize: '0.84rem', color: '#334155', fontWeight: 600 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <CheckCircle2 size={15} color="#96701B" /> 100% Code Ownership
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <CheckCircle2 size={15} color="#96701B" /> Zero Monthly Subscriptions
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <CheckCircle2 size={15} color="#96701B" /> Fast 3–14 Day Delivery
                  </span>
                </div>
              </div>
            </Reveal>

            {/* Right Clean SVG Tech Architecture Visual */}
            <Reveal delay={140}>
              <div className="animate-float">
                <HeroTechVisual />
              </div>
            </Reveal>
          </div>

          {/* Animated Metrics Trust Bar (White Pearl & Gold) */}
          <Reveal delay={200}>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '1.25rem',
              padding: '1.45rem 1.75rem',
              backgroundColor: '#FFFFFF',
              border: '1px solid rgba(200, 162, 74, 0.36)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: '0 14px 36px -10px rgba(150, 112, 27, 0.14)'
            }}>
              <div>
                <div style={{ fontSize: '1.9rem', fontWeight: 800, color: '#0F172A', fontFamily: 'var(--font-display)' }}>
                  <AnimatedCounter target={12} suffix="+" />
                </div>
                <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Specialized Tech Services</div>
              </div>
              <div>
                <div style={{ fontSize: '1.9rem', fontWeight: 800, color: '#96701B', fontFamily: 'var(--font-display)' }}>
                  <AnimatedCounter target={99} suffix="%" />
                </div>
                <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Performance &amp; Core Vitals</div>
              </div>
              <div>
                <div style={{ fontSize: '1.9rem', fontWeight: 800, color: '#0F172A', fontFamily: 'var(--font-display)' }}>
                  <AnimatedCounter target={100} suffix="%" />
                </div>
                <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Source Code Ownership</div>
              </div>
              <div>
                <div style={{ fontSize: '1.9rem', fontWeight: 800, color: '#96701B', fontFamily: 'var(--font-display)' }}>
                  <AnimatedCounter target={24} suffix="/7" />
                </div>
                <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Autonomous AI Architect</div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ====================================================================
          1B. WHITE LUXURY VISUAL PROOF & CLIENT GROWTH GRAPHS
         ==================================================================== */}
      <section style={{
        paddingTop: '4.5rem',
        paddingBottom: '4.5rem',
        background: 'linear-gradient(180deg, #FFFFFF 0%, #FDFBF7 100%)',
        color: '#0F172A',
        borderBottom: '1px solid #E8DFCB'
      }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1.25rem', marginBottom: '2.5rem' }}>
              <div style={{ maxWidth: '680px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.28rem 0.85rem', borderRadius: '9999px', backgroundColor: '#F8F2E4', color: '#96701B', fontSize: '0.74rem', fontWeight: 800, border: '1px solid rgba(200, 162, 74, 0.45)', marginBottom: '0.75rem' }}>
                  <Sparkles size={13} /> Measurable Engineering Impact
                </span>
                <h2 style={{ fontSize: 'clamp(1.9rem, 3.8vw, 2.65rem)', color: '#0F172A', marginBottom: '0.5rem', fontWeight: 800 }}>
                  Why Leading Businesses Choose KARVAN Over Standard Agencies
                </h2>
                <p style={{ color: '#475569', fontSize: '1rem', lineHeight: 1.65 }}>
                  Real production architecture built for speed, trust, and client conversion — backed by verified Lighthouse benchmarks and clean full-stack ownership.
                </p>
              </div>
              <button
                onClick={() => openCustomizeModal({ packageId: activePackages[0]?.id, name: activePackages[0]?.name || 'Custom Build', subcategory: 'Direct Order' }, 1)}
                className="btn btn-primary btn-md"
              >
                Build Your Website With KAVRON <ArrowRight size={15} />
              </button>
            </div>
          </Reveal>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
            <LuxuryScoreGauge label="Google Lighthouse Performance" valueText="99 / 100" score={99} sublabel="Sub-second global page loads" color="#2563EB" theme="light" />
            <LuxuryScoreGauge label="Security & Zero-Trust Guard" valueText="100%" score={100} sublabel="Server-verified pricing & OTP auth" color="#10B981" theme="light" />
            <LuxuryScoreGauge label="Full Source Code Ownership" valueText="100%" score={100} sublabel="Zero lock-in or monthly site tax" color="#7C3AED" theme="light" />
            <LuxuryScoreGauge label="On-Time Launch Delivery" valueText="98.4%" score={98} sublabel="Milestone-tracked project execution" color="#0EA5E9" theme="light" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
            <LuxuryAreaLineChart
              title="Client Lead & Revenue Uplift After KAVRON Launch"
              subtitle="Typical monthly inquiry & booking index from Week 1 launch through Month 6"
              badgeText="+3.4x Average Uplift"
              accentColor="#2563EB"
              secondaryColor="#94A3B8"
              theme="light"
              formatValue={(v) => `${v} pts`}
              series={[
                { label: 'Launch', value: 100 },
                { label: 'Month 1', value: 148 },
                { label: 'Month 2', value: 195 },
                { label: 'Month 3', value: 242 },
                { label: 'Month 4', value: 290 },
                { label: 'Month 6', value: 340 }
              ]}
              secondarySeries={[
                { label: 'Launch', value: 100 },
                { label: 'Month 1', value: 108 },
                { label: 'Month 2', value: 118 },
                { label: 'Month 3', value: 126 },
                { label: 'Month 4', value: 134 },
                { label: 'Month 6', value: 145 }
              ]}
            />

            <LuxuryBarChart
              title="Engineering Quality Score vs Typical Agency Build"
              subtitle="Real technical benchmarks delivered on every KAVRON contract"
              theme="light"
              formatValue={(v) => `${v}/100`}
              items={[
                { label: 'KAVRON Architecture & Core Vitals', value: 99, color: '#2563EB' },
                { label: 'KAVRON Backend & Payment Security', value: 100, color: '#10B981' },
                { label: 'KAVRON Mobile & UI Polish', value: 98, color: '#7C3AED' },
                { label: 'Typical Template Agency Build', value: 64, color: '#94A3B8' }
              ]}
            />
          </div>
        </div>
      </section>

      {/* ====================================================================
          2. SERVICES OVERVIEW (CRISP LIGHT CONTRAST BAND #F5F7FB)
         ==================================================================== */}
      <section className="section-light" style={{ paddingTop: '5.5rem', paddingBottom: '5.5rem' }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '1.5rem',
              marginBottom: '3rem'
            }}>
              <div style={{ maxWidth: '680px' }}>
                <span className="badge badge-light" style={{ marginBottom: '0.75rem' }}>
                  Full-Spectrum Capabilities
                </span>
                <h2 style={{ fontSize: 'clamp(2rem, 4vw, 2.85rem)', color: '#0B1220', marginBottom: '0.6rem' }}>
                  Complete Digital Technology Services
                </h2>
                <p style={{ color: '#64748B', fontSize: '1.04rem', lineHeight: 1.65 }}>
                  From custom websites and e-commerce stores to AI applications and enterprise software — explore transparent capabilities with published starting rates.
                </p>
              </div>

              <button
                onClick={() => navigateTo('services')}
                className="btn btn-primary btn-sm"
              >
                Compare All Services <ArrowRight size={15} />
              </button>
            </div>
          </Reveal>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: '1.5rem'
          }}>
            {activeServices.map((srv, idx) => {
              const IconComp = SERVICE_ICON_MAP[srv.icon] || Globe;
              const startInr = Number(srv.startingPriceInr || 4999);
              return (
                <Reveal key={srv.slug} delay={(idx % 4) * 60}>
                  <div
                    className="card-light"
                    style={{
                      padding: '1.75rem',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      height: '100%'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.1rem' }}>
                        <div style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          background: 'linear-gradient(135deg, #EFF6FF 0%, #ECFEFF 100%)',
                          border: '1px solid #BFDBFE',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#2563EB'
                        }}>
                          <IconComp size={21} />
                        </div>
                        <span style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: '#2563EB',
                          backgroundColor: '#EFF6FF',
                          padding: '0.22rem 0.65rem',
                          borderRadius: '9999px'
                        }}>
                          From ₹{startInr.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <h3 style={{ fontSize: '1.18rem', color: '#0B1220', marginBottom: '0.5rem', fontWeight: 700 }}>
                        {srv.title}
                      </h3>

                      <p style={{ fontSize: '0.88rem', color: '#64748B', lineHeight: 1.6, marginBottom: '1rem' }}>
                        {srv.shortDescription}
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '1.25rem' }}>
                        {(srv.benefits || srv.includedFeatures || []).slice(0, 2).map((b, bIdx) => (
                          <div key={bIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: '#334155', fontWeight: 500 }}>
                            <CheckCircle2 size={14} color="#2563EB" style={{ flexShrink: 0 }} />
                            <span>{b}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div style={{
                      display: 'flex',
                      gap: '0.6rem',
                      paddingTop: '1rem',
                      borderTop: '1px solid #E2E8F0'
                    }}>
                      <button
                        onClick={() => navigateTo('service-detail', { slug: srv.slug })}
                        className="btn btn-light-outline btn-sm"
                        style={{ flex: 1, justifyContent: 'center' }}
                      >
                        View Details
                      </button>
                      <button
                        onClick={() => openCustomizeModal({
                          packageId: startInr >= 19999 ? (activePackages[2]?.id || activePackages[0]?.id) : startInr >= 9999 ? (activePackages[1]?.id || activePackages[0]?.id) : activePackages[0]?.id,
                          serviceSlug: srv.slug,
                          name: srv.title,
                          subcategory: srv.badge
                        }, 1)}
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1, justifyContent: 'center' }}
                      >
                        Get Started
                      </button>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          3. WHY CHOOSE KAVRON (MIDNIGHT NAVY #0B1220)
         ==================================================================== */}
      <section style={{
        paddingTop: '5.5rem',
        paddingBottom: '5.5rem',
        backgroundColor: '#0B1220',
        borderTop: '1px solid rgba(148, 163, 184, 0.12)',
        borderBottom: '1px solid rgba(148, 163, 184, 0.12)'
      }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3.25rem auto' }}>
              <span className="badge badge-primary" style={{ marginBottom: '0.75rem' }}>
                Why Choose KAVRON
              </span>
              <h2 style={{ fontSize: 'clamp(2rem, 4vw, 2.85rem)', color: '#FFFFFF', marginBottom: '0.75rem' }}>
                Built for Speed, Security &amp; Total Ownership
              </h2>
              <p style={{ color: '#94A3B8', fontSize: '1.02rem', lineHeight: 1.65 }}>
                We eliminate agency delays, inflated retainers, and locked platforms — delivering clean engineering directly from architect to client.
              </p>
            </div>
          </Reveal>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '1.5rem'
          }}>
            {[
              {
                icon: Code2,
                title: "100% Source Code Ownership",
                desc: "Every line of React, Node, Python, and SQL belongs exclusively to your business upon handover — zero lock-in."
              },
              {
                icon: Zap,
                title: "Sub-Second Performance",
                desc: "Engineered for 95+ Google Lighthouse scores, clean semantic markup, and global edge CDN speed."
              },
              {
                icon: ShieldCheck,
                title: "Security-First Architecture",
                desc: "Server-verified pricing, parameterized SQLite/SQL queries, WAF rules, and encrypted authentication."
              },
              {
                icon: MessageCircle,
                title: "Direct Architect Line",
                desc: "Collaborate directly with Lead Architect Karthik C. via WhatsApp, Live Chat, and transparent milestone updates."
              }
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={idx} delay={idx * 70}>
                  <div className="glass-panel-glow" style={{ padding: '2rem', height: '100%' }}>
                    <div style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '12px',
                      backgroundColor: 'rgba(37, 99, 235, 0.16)',
                      border: '1px solid rgba(34, 211, 238, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#22D3EE',
                      marginBottom: '1.25rem'
                    }}>
                      <Icon size={22} />
                    </div>
                    <h3 style={{ fontSize: '1.18rem', color: '#FFFFFF', marginBottom: '0.55rem' }}>
                      {item.title}
                    </h3>
                    <p style={{ fontSize: '0.9rem', color: '#94A3B8', lineHeight: 1.6 }}>
                      {item.desc}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          4. FEATURED PROJECTS & PORTFOLIO
         ==================================================================== */}
      <section style={{ paddingTop: '5.5rem', paddingBottom: '5.5rem', backgroundColor: '#0E172A' }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '1.5rem',
              marginBottom: '3rem'
            }}>
              <div style={{ maxWidth: '660px' }}>
                <span className="badge badge-cyan" style={{ marginBottom: '0.75rem' }}>
                  Verified Portfolio
                </span>
                <h2 style={{ fontSize: 'clamp(2rem, 4vw, 2.85rem)', color: '#FFFFFF', marginBottom: '0.55rem' }}>
                  Featured Engineering Projects
                </h2>
                <p style={{ color: '#94A3B8', fontSize: '1.02rem', lineHeight: 1.6 }}>
                  Real production platforms, AI systems, and enterprise applications engineered by Karthik C.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button onClick={() => navigateTo('portfolio')} className="btn btn-secondary btn-sm">
                  Full Case Studies <ArrowRight size={14} />
                </button>
                <button onClick={() => navigateTo('explore')} className="btn btn-primary btn-sm">
                  Browse Live Demos
                </button>
              </div>
            </div>
          </Reveal>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: '1.75rem'
          }}>
            {COMPLETED_PROJECTS.slice(0, 3).map((proj, idx) => (
              <Reveal key={proj.id} delay={idx * 80}>
                <div className="glass-panel" style={{
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  height: '100%',
                  backgroundColor: '#111827'
                }}>
                  <div>
                    <div style={{ height: '165px', overflow: 'hidden', borderBottom: '1px solid rgba(148, 163, 184, 0.14)' }}>
                      <TechCategoryGraphic
                        category={proj.category === 'AI Solutions' ? 'ai-chatbots' : proj.category === 'Web Application' ? 'web-applications' : 'cybersecurity'}
                        title={proj.title}
                      />
                    </div>
                    <div style={{ padding: '1.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', gap: '0.5rem' }}>
                        <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>{proj.category}</span>
                        <span style={{ fontSize: '0.74rem', color: '#22D3EE', fontWeight: 600 }}>{proj.statusBadge}</span>
                      </div>
                      <h3 style={{ fontSize: '1.18rem', color: '#FFFFFF', marginBottom: '0.4rem' }}>{proj.title}</h3>
                      <p style={{ fontSize: '0.86rem', color: '#94A3B8', lineHeight: 1.55, marginBottom: '1rem' }}>
                        {proj.solution}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {(proj.techStack || []).slice(0, 4).map((t, i) => (
                          <span key={i} style={{
                            fontSize: '0.72rem',
                            padding: '0.2rem 0.55rem',
                            backgroundColor: 'rgba(37, 99, 235, 0.12)',
                            border: '1px solid rgba(37, 99, 235, 0.25)',
                            borderRadius: '6px',
                            color: '#CBD5E1'
                          }}>
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div style={{
                    padding: '1rem 1.5rem',
                    borderTop: '1px solid rgba(148, 163, 184, 0.12)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    {proj.liveUrl ? (
                      <a href={proj.liveUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                        Live App <ExternalLink size={13} />
                      </a>
                    ) : (
                      <button onClick={() => navigateTo('portfolio')} className="btn btn-secondary btn-sm">
                        View Architecture
                      </button>
                    )}
                    <button
                      onClick={() => openStartProjectModal({ templateName: proj.title, projectType: proj.category })}
                      style={{ fontSize: '0.82rem', fontWeight: 700, color: '#22D3EE', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      Request Similar <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          5. OUR ENGINEERING PROCESS (LIGHT CONTRAST #F5F7FB)
         ==================================================================== */}
      <section className="section-light" style={{ paddingTop: '5.5rem', paddingBottom: '5.5rem' }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 3.25rem auto' }}>
              <span className="badge badge-light" style={{ marginBottom: '0.75rem' }}>
                Structured Execution
              </span>
              <h2 style={{ fontSize: 'clamp(2rem, 4vw, 2.85rem)', color: '#0B1220', marginBottom: '0.6rem' }}>
                How We Deliver Your Project
              </h2>
              <p style={{ color: '#64748B', fontSize: '1.02rem', lineHeight: 1.65 }}>
                A predictable, transparent 4-stage engineering pipeline from discovery to production launch and full code handover.
              </p>
            </div>
          </Reveal>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '1.5rem'
          }}>
            {[
              { step: '01', title: 'Discovery & Scope', desc: 'Align on goals, features, and authoritative project pricing with zero ambiguity.', icon: Layers },
              { step: '02', title: 'UI/UX Architecture', desc: 'Craft responsive layouts across desktop, tablet, and smartphone breakpoints.', icon: Monitor },
              { step: '03', title: 'Full-Stack Build', desc: 'Clean React front-ends paired with secure Node/Python APIs and databases.', icon: Code2 },
              { step: '04', title: 'QA, Launch & Handover', desc: 'Security verification, SSL deployment, and 100% repository handover.', icon: ShieldCheck }
            ].map((st, i) => {
              const Icon = st.icon;
              return (
                <Reveal key={i} delay={i * 70}>
                  <div className="card-light" style={{ padding: '2rem 1.65rem', height: '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.15rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        backgroundColor: '#EFF6FF',
                        border: '1px solid #BFDBFE',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#2563EB'
                      }}>
                        <Icon size={21} />
                      </div>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '1.35rem', fontWeight: 800, color: '#CBD5E1' }}>
                        {st.step}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1.16rem', color: '#0B1220', marginBottom: '0.5rem' }}>{st.title}</h3>
                    <p style={{ fontSize: '0.88rem', color: '#64748B', lineHeight: 1.6 }}>{st.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          6. AUTHORITATIVE PRICING PREVIEW (SYNCED LIVE WITH DATABASE)
         ==================================================================== */}
      <section style={{ paddingTop: '5.5rem', paddingBottom: '5.5rem', backgroundColor: '#0B1220' }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3.25rem auto' }}>
              <span className="badge badge-cyan" style={{ marginBottom: '0.75rem' }}>
                Published Milestone Packages
              </span>
              <h2 style={{ fontSize: 'clamp(2rem, 4vw, 2.85rem)', color: '#FFFFFF', marginBottom: '0.65rem' }}>
                Transparent Packages with Exact Pricing
              </h2>
              <p style={{ color: '#94A3B8', fontSize: '1.02rem', lineHeight: 1.65 }}>
                Every price below is fetched live from KAVRON's database and verified server-side at checkout.
              </p>
            </div>
          </Reveal>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(265px, 1fr))',
            gap: '1.65rem'
          }}>
            {activePackages.map((plan, idx) => {
              const exactInr = Number(plan.priceInr);
              const effInr = plan.effectivePriceInr !== undefined ? Number(plan.effectivePriceInr) : exactInr;
              const displayPrice = currencyMode === 'usd'
                ? `$${plan.price}`
                : currencyMode === 'inr'
                  ? `₹${effInr.toLocaleString('en-IN')}`
                  : `₹${effInr.toLocaleString('en-IN')} / $${plan.price}`;

              return (
                <Reveal key={plan.id} delay={idx * 70}>
                  <div
                    className="glass-panel"
                    style={{
                      padding: '2rem 1.7rem',
                      borderRadius: 'var(--radius-lg)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      height: '100%',
                      backgroundColor: '#111827',
                      border: plan.popular ? '2px solid #2563EB' : '1px solid rgba(148, 163, 184, 0.16)',
                      boxShadow: plan.popular ? '0 20px 45px rgba(37, 99, 235, 0.2)' : 'none',
                      position: 'relative'
                    }}
                  >
                    {plan.popular && (
                      <div style={{
                        position: 'absolute',
                        top: '-12px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: 'linear-gradient(135deg, #2563EB, #0EA5E9)',
                        color: '#FFFFFF',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '0.24rem 0.85rem',
                        borderRadius: 'var(--radius-full)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em'
                      }}>
                        Most Popular
                      </div>
                    )}

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                        <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>{plan.badge}</span>
                        <span style={{ fontSize: '0.76rem', color: '#94A3B8', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={12} /> {plan.timeline}
                        </span>
                      </div>

                      <h3 style={{ fontSize: '1.28rem', color: '#FFFFFF', marginBottom: '0.4rem' }}>
                        {plan.name}
                      </h3>
                      <p style={{ fontSize: '0.84rem', color: '#94A3B8', lineHeight: 1.5, marginBottom: '1.2rem', minHeight: '40px' }}>
                        {plan.tagline}
                      </p>

                      <div style={{ marginBottom: '1.35rem' }}>
                        <div style={{ fontSize: '0.72rem', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          One-Time Investment
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '1.95rem', fontWeight: 800, color: '#22D3EE', lineHeight: 1.15 }}>
                            {displayPrice}
                          </span>
                          {plan.discountPercent > 0 && (
                            <span style={{ fontSize: '0.88rem', color: '#64748B', textDecoration: 'line-through' }}>
                              ₹{exactInr.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ borderTop: '1px solid rgba(148, 163, 184, 0.14)', paddingTop: '1.1rem', marginBottom: '1.5rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {(plan.features || []).slice(0, 5).map((feat, fIdx) => (
                            <div key={fIdx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', fontSize: '0.82rem', color: '#CBD5E1' }}>
                              <CheckCircle2 size={14} color="#22D3EE" style={{ flexShrink: 0, marginTop: '2px' }} />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => openCustomizeModal({ packageId: plan.id, name: plan.name, subcategory: plan.badge }, 1)}
                      className={plan.popular ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      Select {plan.name} <ArrowRight size={15} />
                    </button>
                  </div>
                </Reveal>
              );
            })}
          </div>

          <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
            <button onClick={() => navigateTo('pricing')} className="btn btn-outline">
              Open Full Pricing &amp; Scope Estimator <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* ====================================================================
          7. TESTIMONIALS (LIGHT CONTRAST #F5F7FB)
         ==================================================================== */}
      <section className="section-light" style={{ paddingTop: '5rem', paddingBottom: '5rem' }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 3rem auto' }}>
              <span className="badge badge-light" style={{ marginBottom: '0.75rem' }}>
                Client Outcomes
              </span>
              <h2 style={{ fontSize: 'clamp(1.9rem, 3.8vw, 2.65rem)', color: '#0B1220', marginBottom: '0.6rem' }}>
                Trusted by Founders &amp; Institutions
              </h2>
            </div>
          </Reveal>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
            {testimonials.map((t, idx) => (
              <Reveal key={idx} delay={idx * 80}>
                <div className="card-light" style={{ padding: '1.85rem', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', gap: '0.2rem', marginBottom: '0.9rem' }}>
                      {[...Array(5)].map((_, s) => (
                        <Star key={s} size={15} fill="#2563EB" color="#2563EB" />
                      ))}
                    </div>
                    <p style={{ fontSize: '0.94rem', color: '#1E293B', lineHeight: 1.65, marginBottom: '1.25rem' }}>
                      "{t.quote}"
                    </p>
                  </div>
                  <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '0.9rem' }}>
                    <div style={{ fontWeight: 700, color: '#0B1220', fontSize: '0.92rem' }}>{t.author}</div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B' }}>{t.role} • {t.project}</div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          8. LEAD ARCHITECT PROFILE
         ==================================================================== */}
      <section style={{ paddingTop: '5.5rem', paddingBottom: '5.5rem', backgroundColor: '#0B1220' }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{
              backgroundColor: '#111827',
              border: '1px solid rgba(37, 99, 235, 0.28)',
              borderRadius: 'var(--radius-xl)',
              padding: 'clamp(1.75rem, 4vw, 3rem)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '2.75rem',
              alignItems: 'center'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: '170px',
                  height: '170px',
                  borderRadius: '50%',
                  padding: '3px',
                  background: 'linear-gradient(135deg, #2563EB, #22D3EE)',
                  margin: '0 auto 1.15rem auto',
                  boxShadow: '0 0 30px rgba(37, 99, 235, 0.35)'
                }}>
                  <img
                    src={founderProfile.photo}
                    alt={founderProfile.formalName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%', display: 'block' }}
                    onError={(e) => { e.currentTarget.src = '/assets/founder/karthik.jpg'; }}
                  />
                </div>
                <h3 style={{ fontSize: '1.45rem', color: '#FFFFFF', marginBottom: '0.2rem' }}>{founderProfile.name}</h3>
                <div style={{ fontSize: '0.88rem', color: '#22D3EE', fontWeight: 600, marginBottom: '0.85rem' }}>
                  Founder &amp; Lead Architect
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', justifyContent: 'center', marginBottom: '1.1rem' }}>
                  <span className="badge badge-primary">B.Tech AI</span>
                  <span className="badge badge-primary">Full-Stack</span>
                  <span className="badge badge-primary">Cybersecurity</span>
                </div>
                <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <a href={founderProfile.linkedinUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                    LinkedIn ↗
                  </a>
                  <a href={founderProfile.portfolioUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                    Portfolio ↗
                  </a>
                </div>
              </div>

              <div>
                <span className="badge badge-cyan" style={{ marginBottom: '0.75rem' }}>
                  Direct Engineering Leadership
                </span>
                <h2 style={{ fontSize: 'clamp(1.7rem, 3.2vw, 2.35rem)', color: '#FFFFFF', marginBottom: '0.9rem' }}>
                  Work Directly With the Engineer Building Your Platform
                </h2>
                <p style={{ color: '#94A3B8', fontSize: '0.96rem', lineHeight: 1.65, marginBottom: '1.5rem' }}>
                  At <strong style={{ color: '#FFFFFF' }}>KAVRON</strong>, there are no account middlemen or outsourced codebases. Every architecture decision, database schema, security check, and interface detail is crafted directly with accountability.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
                  <button onClick={() => openStartProjectModal()} className="btn btn-primary">
                    <Sparkles size={16} /> Start a Project
                  </button>
                  <button onClick={() => navigateTo('about')} className="btn btn-secondary">
                    About Karthik C.
                  </button>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ====================================================================
          9. FAQ ACCORDION
         ==================================================================== */}
      <section style={{
        paddingTop: '5rem',
        paddingBottom: '5rem',
        backgroundColor: '#0E172A',
        borderTop: '1px solid rgba(148, 163, 184, 0.12)'
      }}>
        <div className="max-w-6xl">
          <Reveal>
            <div style={{ textAlign: 'center', maxWidth: '660px', margin: '0 auto 3rem auto' }}>
              <span className="badge badge-primary" style={{ marginBottom: '0.75rem' }}>
                Questions &amp; Answers
              </span>
              <h2 style={{ fontSize: 'clamp(1.9rem, 3.8vw, 2.65rem)', color: '#FFFFFF', marginBottom: '0.6rem' }}>
                Frequently Asked Questions
              </h2>
            </div>
          </Reveal>

          <div style={{ maxWidth: '820px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {faqs.map((faq, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div
                  key={idx}
                  className="glass-panel"
                  style={{
                    backgroundColor: '#111827',
                    borderRadius: 'var(--radius-md)',
                    border: isOpen ? '1px solid #2563EB' : '1px solid rgba(148, 163, 184, 0.15)',
                    overflow: 'hidden'
                  }}
                >
                  <button
                    onClick={() => setActiveFaq(isOpen ? -1 : idx)}
                    style={{
                      width: '100%',
                      padding: '1.2rem 1.45rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      color: '#FFFFFF',
                      fontWeight: 600,
                      fontSize: '0.98rem',
                      gap: '1rem'
                    }}
                  >
                    <span>{faq.q}</span>
                    <span style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      backgroundColor: isOpen ? 'rgba(37, 99, 235, 0.25)' : 'rgba(255, 255, 255, 0.06)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isOpen ? '#22D3EE' : '#94A3B8',
                      flexShrink: 0,
                      transition: 'transform 0.22s ease',
                      transform: isOpen ? 'rotate(45deg)' : 'none'
                    }}>
                      <Plus size={16} />
                    </span>
                  </button>
                  {isOpen && (
                    <div style={{
                      padding: '0 1.45rem 1.25rem 1.45rem',
                      color: '#94A3B8',
                      fontSize: '0.92rem',
                      lineHeight: 1.65,
                      borderTop: '1px solid rgba(148, 163, 184, 0.12)',
                      paddingTop: '0.95rem'
                    }}>
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          10. CONTACT & EXECUTIVE FINAL CTA
         ==================================================================== */}
      <section style={{ paddingTop: '5.5rem', paddingBottom: '6.5rem', backgroundColor: '#0B1220' }}>
        <div className="max-w-7xl">
          <Reveal>
            <div style={{
              background: 'linear-gradient(135deg, #111827 0%, #0F172A 60%, #172554 100%)',
              border: '1px solid rgba(37, 99, 235, 0.4)',
              borderRadius: 'var(--radius-xl)',
              padding: 'clamp(2.5rem, 5vw, 4rem) 2rem',
              textAlign: 'center',
              boxShadow: '0 28px 70px rgba(2, 6, 23, 0.85)'
            }}>
              <span className="badge badge-cyan" style={{ marginBottom: '1.1rem' }}>
                Ready to Launch
              </span>
              <h2 style={{
                fontSize: 'clamp(2rem, 4.5vw, 3.2rem)',
                fontWeight: 800,
                color: '#FFFFFF',
                marginBottom: '1rem',
                lineHeight: 1.15
              }}>
                Build Your Next Digital Platform with KAVRON
              </h2>
              <p style={{
                fontSize: '1.08rem',
                color: '#CBD5E1',
                maxWidth: '680px',
                margin: '0 auto 2.25rem auto',
                lineHeight: 1.65
              }}>
                Select a package, submit your project specifications, or speak directly with Karthik C. to launch in days — not months.
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1rem', marginBottom: '2rem' }}>
                <button
                  onClick={() => openCustomizeModal({ packageId: activePackages[0]?.id, name: activePackages[0]?.name || 'Custom Build', subcategory: 'Order Now' }, 1)}
                  className="btn btn-primary btn-lg"
                >
                  <Sparkles size={17} /> Start Order &amp; Checkout
                </button>
                <button onClick={() => navigateTo('contact')} className="btn btn-secondary btn-lg">
                  <Mail size={17} /> Contact Form
                </button>
                <a
                  href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hello Karthik, I would like to discuss a project with KAVRON.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-lg"
                >
                  <Phone size={17} color="#22D3EE" /> {BUSINESS_CONFIG.phone}
                </a>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
