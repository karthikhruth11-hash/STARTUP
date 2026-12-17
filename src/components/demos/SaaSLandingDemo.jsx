import React, { useState } from 'react';
import { Sparkles, ArrowRight, Check, Code2, Database, Shield, Zap, Copy } from 'lucide-react';

export default function SaaSLandingDemo({ accentColor, onCustomize }) {
  const [isAnnual, setIsAnnual] = useState(true);
  const [activeCodeTab, setActiveCodeTab] = useState('python');
  const [copied, setCopied] = useState(false);

  const codeSnippets = {
    python: `import saaslaunch as sl

client = sl.Client(api_key="sk_live_mesh99")
pipeline = client.sync(
    source="postgres://cluster.internal",
    destination="snowflake://warehouse.analytics",
    schedule="realtime",
    encryption="soc2_aes256"
)
print(f"Pipeline online: {pipeline.id} - 0.4ms lag")`,
    typescript: `import { SaaSLaunch } from '@saaslaunch/sdk';

const client = new SaaSLaunch({ apiKey: process.env.API_KEY });
const sync = await client.pipelines.create({
  source: 'mongodb://production.cluster',
  destination: 'bigquery://datalake',
  autoSchemaMigration: true
});
console.log('Stream active:', sync.status);`,
    curl: `curl -X POST https://api.saaslaunch.dev/v1/sync \\
  -H "Authorization: Bearer sk_live_mesh99" \\
  -d '{"source": "mysql://db", "dest": "clickhouse://lake"}'`
  };

  const handleCopy = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{
      backgroundColor: '#05070e',
      color: '#f8fafc',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Top SaaS Pill */}
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          padding: '0.35rem 1rem',
          borderRadius: '9999px',
          backgroundColor: 'rgba(6, 182, 212, 0.12)',
          border: '1px solid rgba(6, 182, 212, 0.3)',
          color: '#67e8f9',
          fontSize: '0.78rem',
          fontWeight: 600
        }}>
          <Sparkles size={14} /> SaaSLaunch 3.0 • Real-time Data Sync Engine
        </div>
      </div>

      {/* Hero Headline */}
      <div style={{ textAlign: 'center', maxWidth: '780px', margin: '0 auto 3.5rem auto' }}>
        <h1 style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', fontWeight: 800, lineHeight: 1.15, marginBottom: '1.25rem' }}>
          Sync every data warehouse in <span style={{ color: '#06b6d4' }}>milliseconds</span>, not months.
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1.05rem', lineHeight: 1.6, marginBottom: '2rem' }}>
          Zero-ETL pipeline automation for modern data engineering teams. Sub-second replication, automated schema evolution, and SOC2 Type II compliance.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
          <button
            onClick={onCustomize}
            style={{
              backgroundColor: '#06b6d4',
              color: '#05070e',
              padding: '0.85rem 2rem',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '0.9rem',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Order This SaaS Landing Page ($499)
          </button>
        </div>
      </div>

      {/* Interactive Code API Sandbox */}
      <div style={{
        backgroundColor: '#0a0d18',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        maxWidth: '750px',
        margin: '0 auto 4rem auto',
        overflow: 'hidden'
      }}>
        <div style={{
          backgroundColor: '#0e1324',
          padding: '0.75rem 1.25rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {['python', 'typescript', 'curl'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveCodeTab(tab)}
                style={{
                  padding: '0.3rem 0.75rem',
                  borderRadius: '4px',
                  backgroundColor: activeCodeTab === tab ? '#06b6d4' : 'transparent',
                  color: activeCodeTab === tab ? '#05070e' : '#94a3b8',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textTransform: 'uppercase'
                }}
              >
                {tab}
              </button>
            ))}
          </div>

          <button onClick={handleCopy} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#94a3b8', background: 'none', border: 'none', fontSize: '0.75rem', cursor: 'pointer' }}>
            <Copy size={13} /> {copied ? 'Copied!' : 'Copy Code'}
          </button>
        </div>

        <pre style={{
          padding: '1.5rem',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '0.82rem',
          color: '#a5b4fc',
          lineHeight: 1.6,
          overflowX: 'auto',
          margin: 0
        }}>
          {codeSnippets[activeCodeTab]}
        </pre>
      </div>

      {/* Feature Bento Grid */}
      <div style={{ marginBottom: '4rem' }}>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, textAlign: 'center', marginBottom: '2rem' }}>
          Engineered for Zero Data Loss
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
          {[
            { title: "Zero-ETL Replicators", icon: Database, desc: "Native CDC stream listeners capturing sub-second changes from Postgres, MySQL, and DynamoDB." },
            { title: "Automated Schema Healing", icon: Zap, desc: "Automatic column migration detection preventing broken downstream reporting dashboards." },
            { title: "Client-Side Zero-Knowledge Keys", icon: Shield, desc: "End-to-end encrypted pipelines ensuring your enterprise data is never visible in transit." }
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={idx} style={{ backgroundColor: '#0b0f1e', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px', padding: '1.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: 'rgba(6, 182, 212, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#06b6d4', marginBottom: '1rem' }}>
                  <Icon size={20} />
                </div>
                <h3 style={{ fontSize: '1.15rem', color: '#fff', marginBottom: '0.5rem' }}>{item.title}</h3>
                <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.6 }}>{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
