import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Search, Plus, Minus, HelpCircle, Sparkles } from 'lucide-react';

export default function FAQPage() {
  const { openStartProjectModal, brandConfig } = useApp();
  const [activeIdx, setActiveIdx] = useState(0);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');

  const faqItems = [
    {
      cat: "tech",
      q: "What types of websites and applications do you build?",
      a: "We engineer custom business flagships, portfolio showcases, web applications (SaaS platforms, admin dashboards, booking engines), native & cross-platform mobile apps (Flutter, iOS, Android), e-commerce storefronts, and customized AI chatbots integrated with vector databases."
    },
    {
      cat: "ownership",
      q: "Who owns the source code and designs after launch?",
      a: "You own 100% of all intellectual property, source code repositories, design assets, and database schemas upon project completion. Unlike proprietary website builders, there are no lock-ins, license fees, or restrictions."
    },
    {
      cat: "process",
      q: "How does the Live Demo and Customization workflow operate?",
      a: "Every template in our showcase is a functional design. You can test drive it in Desktop, Tablet, and Mobile viewports. Once you choose a template, our customization wizard lets you select your plan, add-ons (SEO, hosting, WhatsApp, AI), specify required pages, and submit your brand colors."
    },
    {
      cat: "timeline",
      q: "How long does a typical project take to launch?",
      a: "Starter and pre-configured website templates launch within 3 to 5 business days. Bespoke business websites take 1 to 2 weeks. Complex custom full-stack web applications and mobile apps typically require 3 to 6 weeks based on specifications."
    },
    {
      cat: "pricing",
      q: "How is a project quotation calculated?",
      a: "Our pricing is transparent and scope-based. We offer predefined packages (Starter $499, Professional $1,299, Business Premium $2,499) and modular add-ons. For custom enterprise software, we provide a detailed line-item statement of work."
    },
    {
      cat: "tech",
      q: "Can you work with an existing codebase or website?",
      a: "Yes. We frequently conduct code audits, upgrade legacy sites to modern high-speed React/Next.js architectures, optimize slow page loads to <1.2s LCP, and integrate new payment or AI APIs."
    },
    {
      cat: "hosting",
      q: "Do you provide hosting and custom domain setup?",
      a: "Yes. We handle full domain linking, DNS records, automated SSL certificate renewal, and high-speed global CDN deployment (Cloudflare, AWS, or Vercel) for sub-second global response times."
    },
    {
      cat: "revisions",
      q: "How do you handle revisions and client feedback?",
      a: "During our 7-stage delivery process, you receive a private staging preview link where you can test the application. Every project includes structured revision rounds until the agreed scope is completely satisfied."
    },
    {
      cat: "security",
      q: "How do you protect customer data and project security?",
      a: "We apply strict security best practices: server-side validation, parameterized database queries, bcrypt password hashing, CSRF/CORS protections, environment-variable credential isolation, and least-privilege cloud access."
    },
    {
      cat: "maintenance",
      q: "Can you maintain our application after launch?",
      a: "Yes. We offer optional ongoing maintenance covering weekly backups, dependency and security patches, Core Web Vitals performance tuning, and priority support for minor updates."
    }
  ];

  const filteredFaqs = faqItems.filter(f => {
    const matchesCat = selectedCat === 'all' || f.cat === selectedCat;
    const matchesSearch = !search || 
      f.q.toLowerCase().includes(search.toLowerCase()) || 
      f.a.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-6xl">
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
          <span className="badge badge-primary" style={{ marginBottom: '1rem' }}>
            Knowledge & Transparency
          </span>
          <h1 style={{
            fontSize: 'clamp(2.4rem, 5vw, 3.5rem)',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: '1rem'
          }}>
            Frequently Asked Questions
          </h1>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', maxWidth: '650px', margin: '0 auto 2rem auto' }}>
            Upfront, transparent answers regarding technical specifications, code ownership, pricing, and project milestones.
          </p>

          {/* Search Box */}
          <div style={{ maxWidth: '540px', margin: '0 auto' }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions (e.g. 'ownership', 'timeline', 'hosting')..."
                className="form-control"
                style={{ paddingLeft: '2.75rem' }}
              />
            </div>
          </div>
        </div>

        {/* Categories Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', marginBottom: '3rem' }}>
          {[
            { id: 'all', label: 'All Questions' },
            { id: 'ownership', label: 'Code Ownership' },
            { id: 'pricing', label: 'Pricing & Plans' },
            { id: 'timeline', label: 'Timelines & Delivery' },
            { id: 'tech', label: 'Tech Stack & Architecture' },
            { id: 'security', label: 'Security & Privacy' },
            { id: 'maintenance', label: 'Maintenance & Support' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setSelectedCat(tab.id)}
              style={{
                padding: '0.45rem 1rem',
                borderRadius: 'var(--radius-full)',
                backgroundColor: selectedCat === tab.id ? 'var(--primary)' : 'rgba(255, 255, 255, 0.04)',
                border: selectedCat === tab.id ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                color: selectedCat === tab.id ? '#fff' : 'var(--text-muted)',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* FAQs Accordion */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '4rem' }}>
          {filteredFaqs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              No answers matched your search. Try different terms or contact us directly.
            </div>
          ) : (
            filteredFaqs.map((faq, idx) => {
              const isOpen = activeIdx === idx;
              return (
                <div
                  key={idx}
                  onClick={() => setActiveIdx(isOpen ? null : idx)}
                  style={{
                    backgroundColor: isOpen ? 'rgba(99, 102, 241, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                    border: isOpen ? '1px solid var(--border-glow)' : '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '1.25rem 1.75rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1.1rem', color: '#fff', fontWeight: 600 }}>
                      {faq.q}
                    </h3>
                    <div style={{ color: isOpen ? 'var(--primary-light)' : 'var(--text-dim)', flexShrink: 0, marginLeft: '1rem' }}>
                      {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                    </div>
                  </div>

                  {isOpen && (
                    <p style={{
                      marginTop: '0.85rem',
                      paddingTop: '0.85rem',
                      borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                      fontSize: '0.95rem',
                      color: 'var(--text-muted)',
                      lineHeight: 1.65
                    }}>
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Still have questions banner */}
        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: 'var(--radius-xl)',
          padding: '2.5rem',
          textAlign: 'center'
        }}>
          <h3 style={{ fontSize: '1.5rem', color: '#fff', marginBottom: '0.5rem' }}>
            Have a unique question not listed here?
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
            Speak directly with Founder & Full-Stack Architect Karthik C. to review your specific project requirements.
          </p>
          <button
            onClick={openStartProjectModal}
            className="btn btn-primary"
          >
            <Sparkles size={15} /> Consult with Karthik C.
          </button>
        </div>
      </div>
    </div>
  );
}
