import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Camera,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Plug,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  LuxuryAreaLineChart,
  LuxuryBarChart,
  LuxuryDonutChart,
  LuxuryScoreGauge
} from '../charts/PremiumCharts';

export default function CompanyGrowthDashboard({ onNavigateSection }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Contextual AI response automatically tied to chart interactions
  const [selectedGraphInsight, setSelectedGraphInsight] = useState(null);

  // Interactive AI Architect & External AWS / Chatbot Connectors
  const [architectPrompt, setArchitectPrompt] = useState('');
  const [architectReply, setArchitectReply] = useState(null);
  const [snapLabel, setSnapLabel] = useState('');
  const [connForm, setConnForm] = useState({
    name: '',
    providerType: 'AWS_BEDROCK_AGENT',
    languageStack: 'AWS / Python / Node.js',
    endpointUrl: '',
    capabilitiesNote: ''
  });

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/os/growth-dashboard');
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load Company Growth Dashboard.');
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const act = async (fn) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await fn();
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  const health = data?.companyHealth || { healthScore: 0, companyStatus: 'LOADING', statusSummary: '', isProfitUp: true };
  const autoAi = data?.autoAiDiagnosis || {};
  const prj = data?.projectBreakdown || {};
  const fin = data?.financialAndShares || {};
  const snaps = data?.shareHistory || [];
  const recs = data?.aiRecommendations || [];
  const connectors = data?.connectors || [];
  const intStatus = data?.integrationStatus || {};

  const statusIsCritical = health.companyStatus === 'CRITICAL_ATTENTION';
  const statusIsSlow = health.companyStatus === 'SLOW_GROWTH';
  const verdictAccent = statusIsCritical ? '#EF4444' : statusIsSlow ? '#F59E0B' : '#10B981';

  const triggerAiRedirect = (sectionId, topicLabel = '') => {
    if (onNavigateSection && sectionId) {
      onNavigateSection(sectionId);
    } else if (topicLabel) {
      setArchitectPrompt(`Analyze "${topicLabel}" and generate an execution fix plan.`);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem', width: '100%' }}>
      {/* Unified Executive Status + Directly Integrated Autonomous AI Analysis */}
      <div
        className="kav-white-panel"
        style={{
          borderTop: `5px solid ${verdictAccent}`,
          display: 'grid',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
              <span style={{ padding: '0.24rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 800, backgroundColor: statusIsCritical ? '#FEF2F2' : statusIsSlow ? '#FFFBEB' : '#ECFDF5', color: verdictAccent, border: `1px solid ${verdictAccent}44` }}>
                {health.companyStatus === 'THRIVING_ELITE'
                  ? '● Company Thriving & High Growth'
                  : health.companyStatus === 'GROWING_STRONG'
                    ? '● Company Growing Positively'
                    : health.companyStatus === 'SLOW_GROWTH'
                      ? '▲ Slow Growth Alert — AI Recovery Active'
                      : '▼ Profit / Share Drop Detected — AI Recovery Active'}
              </span>
              <span style={{ padding: '0.24rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#EFF6FF', color: '#1D4ED8' }}>
                Share Index: {fin.shareIndexValue || 100} ({fin.shareDeltaPercent >= 0 ? `+${fin.shareDeltaPercent}%` : `${fin.shareDeltaPercent}%`})
              </span>
            </div>
            <h3 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: '#0B1220', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <TrendingUp size={21} color="#2563EB" /> KARVAN Full-Screen Company Growth, Shares &amp; Integrated AI Analyst
            </h3>
            <p style={{ margin: '0.3rem 0 0', fontSize: '0.86rem', color: '#475569', maxWidth: '880px' }}>
              {health.statusSummary} Tap or click any chart bar, donut slice, or share trajectory dot below to drill down with AI.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              placeholder="Snapshot label (optional)"
              value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)}
              style={{ padding: '0.42rem 0.65rem', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#0B1220', fontSize: '0.8rem' }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={() => act(async () => {
                await apiRequest('/api/admin/os/growth-dashboard', { method: 'POST', body: JSON.stringify({ actionType: 'RECORD_VALUATION_SNAPSHOT', label: snapLabel }) });
                setSnapLabel('');
                setNotice('Saved live Company Valuation & Share Index snapshot.');
              })}
            >
              <Camera size={13} /> Save Share Snapshot
            </button>
            <button type="button" className="btn btn-light-outline btn-sm" disabled={busy} onClick={() => act(async () => { setNotice('Growth & AI diagnostics refreshed.'); })}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>

        {/* DIRECTLY INTEGRATED AUTONOMOUS AI DIAGNOSIS BANNER */}
        {autoAi.verdictHeadline && (
          <div style={{ padding: '1rem 1.15rem', borderRadius: '14px', background: statusIsCritical ? 'linear-gradient(135deg, #FEF2F2 0%, #FFFFFF 100%)' : 'linear-gradient(135deg, #EFF6FF 0%, #F8FAFC 100%)', border: `1.5px solid ${statusIsCritical ? '#FCA5A5' : '#93C5FD'}`, display: 'grid', gap: '0.65rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: '#2563EB', color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Bot size={18} />
                </span>
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Integrated AI Executive Self-Diagnosis (Auto-Updated)
                  </div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0B1220' }}>{autoAi.verdictHeadline}</div>
                </div>
              </div>
              {onNavigateSection && autoAi.autoRedirectSection && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => triggerAiRedirect(autoAi.autoRedirectSection, autoAi.verdictHeadline)}
                >
                  AI Fix Now: {autoAi.autoRedirectLabel} <ArrowRight size={13} />
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.65rem', fontSize: '0.8rem', color: '#334155' }}>
              <div style={{ padding: '0.65rem 0.8rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                <strong style={{ color: '#0B1220' }}>Why Profits Moved:</strong>
                <div style={{ marginTop: '0.2rem', lineHeight: 1.45 }}>{autoAi.profitWhyText}</div>
              </div>
              <div style={{ padding: '0.65rem 0.8rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                <strong style={{ color: '#0B1220' }}>Why Share Index Changed:</strong>
                <div style={{ marginTop: '0.2rem', lineHeight: 1.45 }}>{autoAi.shareMovementReason}</div>
              </div>
            </div>
          </div>
        )}

        {/* 6 Clear Executive KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.75rem' }}>
          {[
            { label: 'Total Projects Taken', val: String(prj.totalProjectsTaken || 0), hint: `${prj.enquiriesTotal || 0} Enquiries • ${prj.crmLeadsTotal || 0} CRM Leads`, color: '#2563EB', sec: 'lifecycle-projects' },
            { label: 'Going Correctly / Active', val: String(prj.goingCorrectly || 0), hint: `${prj.completedCount || 0} Completed • ${prj.onTrackCount || 0} On Track`, color: '#10B981', sec: 'lifecycle-projects' },
            { label: 'Rejected / Cancelled', val: String(prj.rejectedOrCancelled || 0), hint: `${prj.atRiskOrDelayed || 0} At Risk • ${prj.crmLeadsLost || 0} Lost Leads`, color: '#EF4444', sec: 'lifecycle-enquiries' },
            { label: 'Verified Collected Cash', val: `₹${Number(fin.actualCollectedCashInr || 0).toLocaleString('en-IN')}`, hint: `Contracted: ₹${Number(fin.grossContractedRevenueInr || 0).toLocaleString('en-IN')}`, color: '#0EA5E9', sec: 'enterprise-suite' },
            {
              label: 'Net Profit Status',
              val: `₹${Number(fin.netProfitInr || 0).toLocaleString('en-IN')}`,
              hint: `Margin: ${fin.profitMarginPercent || 0}%`,
              color: Number(fin.netProfitInr || 0) >= 0 ? '#10B981' : '#EF4444',
              trend: Number(fin.netProfitInr || 0) >= 0 ? 'up' : 'down',
              sec: 'founder-os'
            },
            {
              label: 'Internal Valuation / Share',
              val: `₹${Number(fin.internalValuationInr || 0).toLocaleString('en-IN')}`,
              hint: `Share Index: ${fin.shareIndexValue || 100} (${fin.shareDeltaPercent >= 0 ? '+' : ''}${fin.shareDeltaPercent}%)`,
              color: '#7C3AED',
              trend: fin.shareDeltaPercent >= 0 ? 'up' : 'down',
              sec: 'company-growth'
            }
          ].map((kpi) => (
            <button
              key={kpi.label}
              type="button"
              onClick={() => triggerAiRedirect(kpi.sec, kpi.label)}
              style={{ textAlign: 'left', padding: '0.85rem', borderRadius: '12px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', cursor: 'pointer' }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>{kpi.label}</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: kpi.color, margin: '0.22rem 0', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                {kpi.val}
                {kpi.trend === 'up' && <ArrowUpRight size={16} color="#10B981" />}
                {kpi.trend === 'down' && <ArrowDownRight size={16} color="#EF4444" />}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#475569' }}>{kpi.hint}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Live Contextual AI Drilldown Callout whenever user touches/clicks ANY graph element */}
      {selectedGraphInsight && (
        <div style={{ padding: '0.95rem 1.2rem', borderRadius: '14px', background: 'linear-gradient(90deg, rgba(37,99,235,0.22) 0%, rgba(16,185,129,0.16) 100%)', border: '1px solid rgba(56,189,248,0.45)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#67e8f9', textTransform: 'uppercase' }}>
              <Bot size={12} /> AI Interactive Graph Drilldown
            </div>
            <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#ffffff', marginTop: '0.15rem' }}>
              {selectedGraphInsight.title}: {selectedGraphInsight.summary}
            </div>
          </div>
          {onNavigateSection && selectedGraphInsight.section && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigateSection(selectedGraphInsight.section)}>
              {selectedGraphInsight.cta} <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac' }}>{notice}</div>}

      {/* White Luxury Interactive Animated Graphs Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '1.15rem' }}>
        <LuxuryAreaLineChart
          title="Company Share Index Up / Down Trajectory"
          subtitle="Tracks performance valuation & profit health over recorded snapshots"
          badgeText={`Index ${fin.shareIndexValue || 100}`}
          accentColor={fin.shareDeltaPercent >= 0 ? '#10B981' : '#EF4444'}
          secondaryColor="#2563EB"
          theme="light"
          formatValue={(v) => `${Number(v).toFixed(1)} idx`}
          series={snaps.map((s) => ({ label: s.label, value: Number(s.share_index_value || 100), raw: s }))}
          onSelectPoint={(pt) =>
            setSelectedGraphInsight({
              title: `Share Snapshot (${pt.label})`,
              summary: `Index ${pt.value.toFixed(1)} — Net Profit ₹${Number(pt.meta?.raw?.net_profit_inr || fin.netProfitInr || 0).toLocaleString('en-IN')}. ${autoAi.shareMovementReason}`,
              section: 'founder-os',
              cta: 'Inspect Financial Ledger'
            })
          }
        />

        <LuxuryDonutChart
          title="Projects Taken vs Healthy vs Rejected"
          subtitle="Tap any slice to inspect project recovery actions"
          centerLabel="Total Taken"
          centerValue={String(prj.totalProjectsTaken || 0)}
          theme="light"
          segments={[
            { label: 'Going Correctly / Active', value: Math.max(0, (prj.goingCorrectly || 0) - (prj.completedCount || 0)), color: '#2563EB', insight: 'Active milestones progressing cleanly', section: 'lifecycle-projects' },
            { label: 'Completed Successfully', value: prj.completedCount || 0, color: '#10B981', insight: 'Ready to upsell Maintenance SLAs', section: 'enterprise-os' },
            { label: 'At Risk / Revision', value: prj.atRiskOrDelayed || 0, color: '#F59E0B', insight: 'Assign extra developer capacity immediately', section: 'lifecycle-projects' },
            { label: 'Rejected / Cancelled', value: prj.rejectedOrCancelled || 0, color: '#EF4444', insight: 'Follow up with custom quote revision', section: 'lifecycle-enquiries' }
          ]}
          onSelectSegment={(seg) =>
            setSelectedGraphInsight({
              title: `${seg.label} (${seg.val})`,
              summary: `${seg.insight} (${seg.pct}% of project activity).`,
              section: seg.section || 'lifecycle-projects',
              cta: `Open ${seg.label.split('/')[0].trim()}`
            })
          }
        />

        <LuxuryDonutChart
          title="70 / 30 Company Equity & Revenue Share"
          subtitle="Tap slice to inspect capital & developer pool"
          centerLabel="Collected"
          centerValue={`₹${Number(fin.actualCollectedCashInr || 0).toLocaleString('en-IN')}`}
          theme="light"
          formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
          segments={[
            { label: 'Founder Company Share (70%)', value: fin.founderRetainedShareInr || 0, color: '#7C3AED', insight: 'Company retained margin pool', section: 'founder-os' },
            { label: 'Developer Pool Share (30%)', value: fin.employeePoolShareInr || 0, color: '#06B6D4', insight: 'Reserved for 30% developer payouts', section: 'lifecycle-payouts' },
            { label: 'Operating Costs & Outflows', value: fin.totalCostsInr || 0, color: '#F59E0B', insight: 'Total expenses, POs, payouts & refunds', section: 'enterprise-suite' }
          ]}
          onSelectSegment={(seg) =>
            setSelectedGraphInsight({
              title: `${seg.label}`,
              summary: `₹${Number(seg.val || 0).toLocaleString('en-IN')} (${seg.pct}%) — ${seg.insight}.`,
              section: seg.section || 'founder-os',
              cta: 'Open Share & Ledger View'
            })
          }
        />
      </div>

      {/* Profit Breakdown & Health Gauge Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.15rem' }}>
        <LuxuryBarChart
          title="Company Profit & Cost Drivers"
          subtitle="Click any bar to run AI cost/collection check"
          theme="light"
          formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
          items={[
            { label: 'Gross Contracted Scope', value: Number(fin.grossContractedRevenueInr || 0), color: '#2563EB', insight: `₹${Number(autoAi.uncollectedReceivablesInr || 0).toLocaleString('en-IN')} still uncollected`, section: 'payments' },
            { label: 'Verified Collected Cash', value: Number(fin.actualCollectedCashInr || 0), color: '#10B981', insight: 'Settled revenue across projects & consultancy', section: 'enterprise-suite' },
            { label: 'Total Costs & Payouts', value: Number(fin.totalCostsInr || 0), color: '#F59E0B', insight: `${autoAi.costRatioPct || 0}% cost-to-cash ratio`, section: 'founder-os' },
            { label: 'Net Retained Profit', value: Math.max(0, Number(fin.netProfitInr || 0)), color: Number(fin.netProfitInr || 0) >= 0 ? '#059669' : '#EF4444', insight: `${fin.profitMarginPercent || 0}% net operating margin`, section: 'founder-os' }
          ]}
          onSelectBar={(bar) =>
            setSelectedGraphInsight({
              title: bar.label,
              summary: `₹${Number(bar.value || 0).toLocaleString('en-IN')} — ${bar.insight}.`,
              section: bar.section || 'founder-os',
              cta: 'Go To Financial Action'
            })
          }
        />

        <div style={{ display: 'grid', gap: '0.85rem' }}>
          <LuxuryScoreGauge
            label="Overall Company Health Score"
            valueText={`${health.healthScore} / 100`}
            score={health.healthScore}
            sublabel={health.companyStatus}
            color={verdictAccent}
            theme="light"
            detailText={health.statusSummary}
          />
          <LuxuryScoreGauge
            label="Profit Margin Ratio"
            valueText={`${fin.profitMarginPercent || 0}%`}
            score={Math.max(0, Math.min(100, Number(fin.profitMarginPercent || 0)))}
            sublabel={`Net: ₹${Number(fin.netProfitInr || 0).toLocaleString('en-IN')}`}
            color="#2563EB"
            theme="light"
            detailText={autoAi.profitWhyText}
          />
        </div>
      </div>

      {/* Integrated AI Growth Recommendations + Live Interactive AI Architect */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: '1.15rem' }}>
        <div className="kav-section-band" style={{ borderColor: 'rgba(245,158,11,0.35)' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#fcd34d' }}>
            <Activity size={17} color="#f59e0b" /> Automated AI Profit &amp; Growth Action Plan
          </h4>
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '-0.25rem' }}>
            Automatically detects weak spots and redirects you directly to resolve low profits, rejected enquiries, or slow growth.
          </p>
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {recs.map((rec) => (
              <div
                key={rec.id}
                style={{
                  padding: '0.8rem',
                  borderRadius: '10px',
                  backgroundColor: rec.severity === 'CRITICAL' ? 'rgba(239,68,68,0.12)' : rec.severity === 'WARNING' ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)',
                  border: `1px solid ${rec.severity === 'CRITICAL' ? 'rgba(239,68,68,0.35)' : rec.severity === 'WARNING' ? 'rgba(245,158,11,0.3)' : 'rgba(16,185,129,0.3)'}`
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.84rem', color: '#fff', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    {rec.severity === 'CRITICAL' ? <AlertTriangle size={14} color="#f87171" /> : rec.severity === 'WARNING' ? <AlertTriangle size={14} color="#fbbf24" /> : <CheckCircle2 size={14} color="#4ade80" />}
                    {rec.title}
                  </strong>
                  {onNavigateSection && rec.targetSection && (
                    <button type="button" className="btn btn-secondary btn-sm" style={{ fontSize: '0.72rem' }} onClick={() => onNavigateSection(rec.targetSection)}>
                      {rec.actionLabel} <ExternalLink size={11} />
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#cbd5e1', marginTop: '0.3rem', lineHeight: 1.45 }}>{rec.detail}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive AI Architect */}
        <div className="kav-section-band" style={{ borderColor: 'rgba(168,85,247,0.38)' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#d8b4fe' }}>
            <Bot size={17} color="#a855f7" /> Interactive AI Architect &amp; Profit Loss Investigator
          </h4>
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '-0.25rem' }}>
            Ask why profits dipped, which project risks exist, or how to scale — runs live cloud AI when configured or local SQLite diagnostic AI immediately.
          </p>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <textarea
              rows={3}
              placeholder="e.g. Why are profits down and how can we recover rejected leads?"
              value={architectPrompt}
              onChange={(e) => setArchitectPrompt(e.target.value)}
              style={{ padding: '0.55rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)', fontSize: '0.82rem' }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || architectPrompt.trim().length < 4}
              onClick={() => act(async () => {
                const res = await apiRequest('/api/admin/os/growth-dashboard', { method: 'POST', body: JSON.stringify({ actionType: 'ASK_AI_GROWTH_ARCHITECT', prompt: architectPrompt }) });
                setArchitectReply(res);
              })}
            >
              <Sparkles size={13} /> Analyze With AI Architect
            </button>
          </div>
          {architectReply && (
            <div style={{ marginTop: '0.75rem', padding: '0.8rem', borderRadius: '10px', backgroundColor: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.3)' }}>
              <div style={{ fontSize: '0.7rem', color: '#d8b4fe', fontWeight: 700, marginBottom: '0.35rem' }}>
                Provider Mode: {architectReply.providerMode}
              </div>
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.78rem', color: '#f8fafc', lineHeight: 1.5 }}>
                {architectReply.answer}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* External AI / AWS / Previous Chatbot Connectors Hub */}
      <div className="kav-section-band" style={{ borderColor: 'rgba(34,211,238,0.35)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#67e8f9' }}>
              <Plug size={17} color="#22d3ee" /> Connect Previous AI Projects, AWS Agents &amp; External Chatbots
            </h4>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
              Register &amp; test your existing AWS Bedrock/Lambda agents, custom chatbots, or Python/Node AI microservices.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.72rem' }}>
            {[
              ['AWS SDK', intStatus.awsConfigured],
              ['OpenAI', intStatus.openaiConfigured],
              ['Gemini', intStatus.geminiConfigured]
            ].map(([label, ok]) => (
              <span key={label} style={{ padding: '0.2rem 0.55rem', borderRadius: '9999px', backgroundColor: ok ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.14)', color: ok ? '#6ee7b7' : '#fde68a', border: `1px solid ${ok ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.3)'}` }}>
                {label}: {ok ? 'Connected' : 'Env Key Optional'}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem' }}>
          <div style={{ display: 'grid', gap: '0.45rem' }}>
            <input placeholder="Bot / AWS Agent Name (e.g. Karthik Sales Chatbot)" value={connForm.name} onChange={(e) => setConnForm({ ...connForm, name: e.target.value })} style={{ padding: '0.42rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <select value={connForm.providerType} onChange={(e) => setConnForm({ ...connForm, providerType: e.target.value })} style={{ flex: 1, padding: '0.42rem', borderRadius: '8px', background: 'rgba(15,23,42,0.9)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                <option value="AWS_BEDROCK_AGENT">AWS Bedrock / Lex Agent</option>
                <option value="AWS_API_GATEWAY">AWS Lambda / API Gateway</option>
                <option value="CUSTOM_CHATBOT">Previous Project Chatbot</option>
                <option value="PYTHON_FASTAPI_AGENT">Python / FastAPI ML Service</option>
                <option value="NODE_MICROSERVICE">Node.js Agent Service</option>
              </select>
              <input placeholder="Tech stack (Python, AWS...)" value={connForm.languageStack} onChange={(e) => setConnForm({ ...connForm, languageStack: e.target.value })} style={{ flex: 1, padding: '0.42rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            </div>
            <input placeholder="Public HTTPS Endpoint URL (optional, e.g. https://api.mybot.com/health)" value={connForm.endpointUrl} onChange={(e) => setConnForm({ ...connForm, endpointUrl: e.target.value })} style={{ padding: '0.42rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <input placeholder="What this AI agent/chatbot handles..." value={connForm.capabilitiesNote} onChange={(e) => setConnForm({ ...connForm, capabilitiesNote: e.target.value })} style={{ padding: '0.42rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || connForm.name.trim().length < 2}
              onClick={() => act(async () => {
                await apiRequest('/api/admin/os/growth-dashboard', { method: 'POST', body: JSON.stringify({ actionType: 'REGISTER_EXTERNAL_CONNECTOR', ...connForm }) });
                setConnForm({ name: '', providerType: 'AWS_BEDROCK_AGENT', languageStack: 'AWS / Python / Node.js', endpointUrl: '', capabilitiesNote: '' });
                setNotice('Connected AI agent / AWS endpoint saved to KARVAN OS registry.');
              })}
            >
              <Cpu size={13} /> Register External AI Agent
            </button>
          </div>

          <div style={{ display: 'grid', gap: '0.45rem', alignContent: 'start' }}>
            {connectors.length === 0 ? (
              <div style={{ padding: '1rem', borderRadius: '10px', background: 'rgba(255,255,255,0.02)', color: '#94a3b8', fontSize: '0.8rem' }}>
                No external chatbots or AWS agents registered yet. Add any endpoint URL or bot profile on the left to integrate it into KAVRON.
              </div>
            ) : (
              connectors.map((c) => (
                <div key={c.id} style={{ padding: '0.65rem', borderRadius: '9px', background: 'rgba(15,23,42,0.8)', border: '1px solid rgba(34,211,238,0.2)', fontSize: '0.78rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <strong>{c.name}</strong>
                    <span className="badge badge-primary" style={{ fontSize: '0.66rem' }}>{c.status}</span>
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: '0.73rem', marginTop: '0.2rem' }}>
                    {c.provider_type} • {c.language_stack} {c.endpoint_url ? `• ${c.endpoint_url}` : ''}
                  </div>
                  {c.capabilities_note && <div style={{ color: '#cbd5e1', fontSize: '0.73rem', marginTop: '0.15rem' }}>{c.capabilities_note}</div>}
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem' }}>
                    {c.endpoint_url && (
                      <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                        const res = await apiRequest('/api/admin/os/growth-dashboard', { method: 'POST', body: JSON.stringify({ actionType: 'TEST_EXTERNAL_CONNECTOR', connectorId: c.id }) });
                        setNotice(`${c.name} probe status: ${res.status}`);
                      })}><ShieldCheck size={12} /> Ping Health</button>
                    )}
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                      await apiRequest('/api/admin/os/growth-dashboard', { method: 'POST', body: JSON.stringify({ actionType: 'DELETE_EXTERNAL_CONNECTOR', connectorId: c.id }) });
                      setNotice(`Removed connector ${c.name}.`);
                    })}><Trash2 size={12} /> Remove</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
