import React from 'react';
import { useApp } from '../context/AppContext';
import { Shield, FileText, ArrowLeft } from 'lucide-react';

export function PrivacyPolicyPage() {
  const { brandConfig, navigateTo } = useApp();

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-6xl">
        <button
          onClick={() => navigateTo('home')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            color: 'var(--text-muted)',
            marginBottom: '2rem',
            cursor: 'pointer'
          }}
        >
          <ArrowLeft size={16} /> Return to Home
        </button>

        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem',
          lineHeight: 1.7
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <Shield size={20} color="var(--primary-light)" />
            <span style={{ fontSize: '0.85rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Data Governance & Privacy
            </span>
          </div>

          <h1 style={{ fontSize: '2.4rem', color: '#fff', marginBottom: '1rem' }}>
            Privacy Policy
          </h1>
          <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem', marginBottom: '2rem' }}>
            Last Updated: October 2026 • Effective for {brandConfig.brandName}
          </p>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>1. Information We Collect</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              We collect personal and business information only when strictly necessary to prepare project quotations, communicate technical progress, and deliver contracted digital software. This includes: names, work email addresses, phone numbers, company names, and submitted project requirements.
            </p>
          </section>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>2. How Information Is Used</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Information collected is never sold, leased, or distributed to third-party advertisers. Data is exclusively utilized to:
            </p>
            <ul style={{ color: 'var(--text-muted)', fontSize: '0.95rem', paddingLeft: '1.5rem', marginTop: '0.5rem' }}>
              <li>Generate accurate project architectural scopes and proposals</li>
              <li>Authenticate customer access to private project tracking dashboards</li>
              <li>Process contracted invoices and milestone payments securely</li>
              <li>Provide essential post-launch security alerts and maintenance updates</li>
            </ul>
          </section>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>3. Data Security & Storage</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              All transmission is encrypted using industry-standard TLS/HTTPS. Credentials and administrative access tokens are hashed using bcrypt. Database queries utilize parameterization to prevent SQL injection vulnerabilities, and API secret keys are strictly isolated in server environments.
            </p>
          </section>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>4. Data Retention & Deletion</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Clients can request complete data export or permanent deletion of their account records, contact inquiries, and uploaded files at any time by contacting our privacy compliance lead at {brandConfig.email}.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export function TermsOfServicePage() {
  const { brandConfig, navigateTo } = useApp();

  return (
    <div style={{ paddingTop: '3.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-6xl">
        <button
          onClick={() => navigateTo('home')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            color: 'var(--text-muted)',
            marginBottom: '2rem',
            cursor: 'pointer'
          }}
        >
          <ArrowLeft size={16} /> Return to Home
        </button>

        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '3rem',
          lineHeight: 1.7
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <FileText size={20} color="var(--primary-light)" />
            <span style={{ fontSize: '0.85rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Legal Agreement
            </span>
          </div>

          <h1 style={{ fontSize: '2.4rem', color: '#fff', marginBottom: '1rem' }}>
            Terms of Service
          </h1>
          <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem', marginBottom: '2rem' }}>
            Last Updated: October 2026 • Governing Digital Development Agreements
          </p>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>1. 100% Client Code & Asset Ownership</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Upon receipt of final milestone payment, {brandConfig.brandName} grants the client 100% unencumbered ownership of all custom source code, CSS stylesheets, UI component files, and bespoke designs produced under the project scope. The client maintains complete freedom to modify, host, or transfer the code without ongoing royalties.
            </p>
          </section>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>2. Project Scope & Staging Review</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              All deliverables, feature lists, and estimated delivery dates are defined in the agreed project proposal. Development milestones are presented via private staging links for client inspection and revision feedback within the agreed review cycles.
            </p>
          </section>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>3. Third-Party Services & Infrastructure</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Costs for third-party hosting, domains, payment processor transaction fees, and paid AI API consumption (e.g. OpenAI or Anthropic tokens) are billed directly by the respective providers and are not marked up by {brandConfig.brandName}.
            </p>
          </section>

          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>4. Post-Launch Warranty</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Every completed project includes 14 to 60 days (depending on the selected plan tier) of comprehensive bug-fix warranty. Any defects discovered that deviate from the agreed specifications are resolved promptly at zero additional charge.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
