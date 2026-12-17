import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  CreditCard,
  FileText,
  Landmark,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserCheck
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  LuxuryBarChart,
  LuxuryDonutChart,
  LuxuryScoreGauge
} from '../charts/PremiumCharts';

export default function FounderCommandOs() {
  const [subTab, setSubTab] = useState('executive');
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Forms & interactive refs
  const [salForm, setSalForm] = useState({ payeeName: '', payeeEmail: '', payeeType: 'EMPLOYEE', payPeriod: '2026-11', grossAmountInr: '', taxTdsInr: '0' });
  const [vendorForm, setVendorForm] = useState({ name: '', serviceType: 'Cloud Infrastructure', gstin: '', contactEmail: '' });
  const [poForm, setPoForm] = useState({ vendorId: '', description: '', amountInr: '', gstPercent: '18', approveImmediately: false });
  const [qbrForm, setQbrForm] = useState({ reportType: 'QBR', periodLabel: 'Q4 2026' });
  const [legalForm, setLegalForm] = useState({ agreementType: 'CLIENT_IP_NDA', partyEmail: '', title: '', summaryNote: '' });
  const [refundRefs, setRefundRefs] = useState({});
  const [policyDraft, setPolicyDraft] = useState({
    approvalMode: 'AI_AND_HUMAN',
    autoRunContinuous: false,
    aiAutoApprovePayments: true,
    aiAutoApproveExpenses: true,
    aiAutoApproveLeaves: true,
    aiAutoApprovePos: true,
    maxAutoPaymentInr: 10000,
    maxAutoExpenseInr: 5000,
    maxAutoPoInr: 10000,
    maxAutoLeaveDays: 3
  });

  const loadFounder = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/os/founder');
      setData(res);
      if (res?.aiApprovalHub?.policy) {
        setPolicyDraft(res.aiApprovalHub.policy);
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadFounder();
  }, [loadFounder]);

  const act = async (fn) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await fn();
      await loadFounder();
    } catch (err) {
      setError(err.message || 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  const m = data?.executiveMetrics || {};
  const pend = data?.pendingApprovals || { expenseClaims: [], leaves: [], purchaseOrders: [], refunds: [], totalCount: 0 };

  return (
    <div style={{ display: 'grid', gap: '1.2rem' }}>
      <div className="glass" style={{ padding: '1.2rem', borderRadius: '14px', border: '1px solid rgba(56,189,248,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Landmark size={18} color="#38bdf8" /> KARVAN Founder / CEO Executive Command Center
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Real-time cashflow, P&amp;L, runway, GST liabilities, all pending approvals, compliance &amp; QBR intelligence
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => { setNotice('Executive ledger refreshed.'); })}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        <div className="kav-subtabs" style={{ marginTop: '0.9rem' }}>
          {[
            ['executive', '1. Executive P&L & Cashflow'],
            ['approvals', `2. Pending Approvals (${pend.totalCount})`],
            ['accounting', '3. Salaries, Vendors, POs & Claims'],
            ['compliance', '4. Cybersecurity, Compliance & QBR BI']
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setSubTab(id); setError(''); setNotice(''); }} className={subTab === id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac' }}>{notice}</div>}

      {subTab === 'executive' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {/* White Luxury Executive Financial Visualizations */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
            <LuxuryBarChart
              title="Revenue vs Cash vs Costs Comparison"
              subtitle="Verified INR breakdown across major ledger buckets"
              theme="light"
              formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
              items={[
                { label: 'Gross Contracted Revenue', value: Number(m.grossContractedRevenueInr || 0), color: '#2563EB' },
                { label: 'Verified Collected Cash', value: Number(m.actualCollectedCashInr || 0), color: '#10B981' },
                { label: 'Available Cash Liquidity', value: Number(m.availableCashInr || 0), color: '#06B6D4' },
                { label: 'Operating Expenses + Claims', value: Number(m.operatingExpensesInr || 0) + Number(m.approvedExpenseClaimsInr || 0), color: '#F59E0B' },
                { label: 'Payroll & Salary Obligations', value: Number(m.employeeCompensationPaidInr || 0) + Number(m.salaryObligationsInr || 0), color: '#8B5CF6' }
              ]}
            />

            <LuxuryDonutChart
              title="Capital & Expense Allocation"
              subtitle="Distribution of liquidity vs obligations"
              centerLabel="Net Cash"
              centerValue={`₹${Number(m.availableCashInr || 0).toLocaleString('en-IN')}`}
              theme="light"
              formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
              segments={[
                { label: 'Available Cash', value: Math.max(0, Number(m.availableCashInr || 0)), color: '#10B981' },
                { label: 'Payroll & Comp', value: Number(m.employeeCompensationPaidInr || 0) + Number(m.salaryObligationsInr || 0), color: '#6366F1' },
                { label: 'Operating & POs', value: Number(m.operatingExpensesInr || 0) + Number(m.vendorLiabilitiesInr || 0), color: '#F59E0B' },
                { label: 'GST Reserve', value: Number(m.gstTaxLiabilitiesInr || 0), color: '#EC4899' }
              ]}
            />

            <div style={{ display: 'grid', gap: '0.85rem' }}>
              <LuxuryScoreGauge
                label="Collection Efficiency Ratio"
                valueText={`${Math.round((Number(m.actualCollectedCashInr || 0) / Math.max(1, Number(m.grossContractedRevenueInr || 1))) * 100)}%`}
                score={Math.round((Number(m.actualCollectedCashInr || 0) / Math.max(1, Number(m.grossContractedRevenueInr || 1))) * 100)}
                sublabel="Settled cash vs total booked value"
                color="#10B981"
                theme="light"
              />
              <LuxuryScoreGauge
                label="Estimated Runway Health"
                valueText={`${m.estimatedRunwayMonths ?? 0} mo`}
                score={Math.min(100, Math.round(Number(m.estimatedRunwayMonths || 0) * 8))}
                sublabel={`Monthly burn: ₹${Number(m.monthlyBurnInr || 0).toLocaleString('en-IN')}`}
                color="#2563EB"
                theme="light"
              />
            </div>
          </div>

          {/* Band 1: Revenue & Cash Inflow (Emerald) */}
          <div className="kav-section-band" style={{ borderColor: 'rgba(16,185,129,0.32)', background: 'linear-gradient(135deg, rgba(16,185,129,0.08) 0%, rgba(10,16,30,0.96) 75%)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#6ee7b7' }}>
                <TrendingUp size={16} color="#10b981" /> A. Revenue & Verified Cash Inflow
              </h4>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Contracted scope vs actual settled money</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.7rem' }}>
              {[
                ['Gross Contracted Revenue', m.grossContractedRevenueInr, 'Total value of signed projects & orders', '#cbd5e1'],
                ['Verified Collected Cash', m.actualCollectedCashInr, 'Money genuinely verified via gateway/UPI', '#4ade80'],
                ['Outstanding Receivables', m.outstandingReceivablesInr, 'Remaining balance owed by clients', '#fbbf24']
              ].map(([label, val, hint, color]) => (
                <div key={label} style={{ padding: '0.8rem', borderRadius: '10px', background: 'rgba(6,11,22,0.75)', border: '1px solid rgba(16,185,129,0.22)' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.74rem', fontWeight: 600 }}>{label}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color, margin: '0.2rem 0' }}>₹{Number(val || 0).toLocaleString('en-IN')}</div>
                  <div style={{ fontSize: '0.68rem', color: '#64748b' }}>{hint}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Band 2: Costs, Staff & Liabilities (Amber / Rose) */}
          <div className="kav-section-band" style={{ borderColor: 'rgba(245,158,11,0.32)', background: 'linear-gradient(135deg, rgba(245,158,11,0.07) 0%, rgba(10,16,30,0.96) 75%)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#fcd34d' }}>
                <CreditCard size={16} color="#f59e0b" /> B. Operating Costs, Payroll & Liabilities
              </h4>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Expenses, team payouts, vendors & GST obligations</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.65rem' }}>
              {[
                ['Operating Expenses', m.operatingExpensesInr],
                ['Approved Claims', m.approvedExpenseClaimsInr],
                ['Employee Paid Comp', m.employeeCompensationPaidInr],
                ['Salary Obligations', m.salaryObligationsInr],
                ['Vendor Liabilities (PO)', m.vendorLiabilitiesInr],
                ['GST Tax Collected', m.gstTaxLiabilitiesInr],
                ['AI & Cloud Spend', m.aiAndCloudSpendInr]
              ].map(([label, val]) => (
                <div key={label} style={{ padding: '0.75rem', borderRadius: '10px', background: 'rgba(6,11,22,0.75)', border: '1px solid rgba(245,158,11,0.2)' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.73rem', fontWeight: 600 }}>{label}</div>
                  <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>₹{Number(val || 0).toLocaleString('en-IN')}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Band 3: Net Profit & Runway (Cyan / Blue) */}
          <div className="kav-section-band" style={{ borderColor: 'rgba(34,211,238,0.35)', background: 'linear-gradient(135deg, rgba(34,211,238,0.1) 0%, rgba(10,16,30,0.96) 75%)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#67e8f9' }}>
                <BarChart3 size={16} color="#22d3ee" /> C. Net Cash Position & Company Runway
              </h4>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Real-time liquidity summary</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.7rem' }}>
              <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(6,11,22,0.8)', border: '1px solid rgba(34,211,238,0.28)' }}>
                <div style={{ color: '#93c5fd', fontSize: '0.74rem', fontWeight: 600 }}>Available Cash</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#4ade80', marginTop: '0.2rem' }}>₹{Number(m.availableCashInr || 0).toLocaleString('en-IN')}</div>
              </div>
              <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(6,11,22,0.8)', border: '1px solid rgba(34,211,238,0.28)' }}>
                <div style={{ color: '#93c5fd', fontSize: '0.74rem', fontWeight: 600 }}>Estimated Net P&amp;L</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: Number(m.estimatedProfitLossInr || 0) >= 0 ? '#4ade80' : '#fca5a5', marginTop: '0.2rem' }}>
                  ₹{Number(m.estimatedProfitLossInr || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div style={{ padding: '0.85rem', borderRadius: '10px', background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.35)' }}>
                <div style={{ color: '#67e8f9', fontSize: '0.74rem', fontWeight: 600 }}>Monthly Burn / Runway</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>
                  ₹{Number(m.monthlyBurnInr || 0).toLocaleString('en-IN')} ({m.estimatedRunwayMonths ?? 0} mo)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'approvals' && (
        <div style={{ display: 'grid', gap: '1.15rem' }}>
          {/* White Luxury AI + Human Co-Pilot Controls & Graph */}
          <div className="kav-white-panel" style={{ display: 'grid', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                  <span style={{ padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 800, backgroundColor: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
                    Built-In In-House AI Co-Pilot (No External AI Key Needed)
                  </span>
                  <span style={{ padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 800, backgroundColor: policyDraft.approvalMode === 'AI_AND_HUMAN' ? '#ECFDF5' : '#FEF3C7', color: policyDraft.approvalMode === 'AI_AND_HUMAN' ? '#047857' : '#B45309' }}>
                    {policyDraft.approvalMode === 'AI_AND_HUMAN'
                      ? (policyDraft.autoRunContinuous ? '● Continuous AI + Human Active' : '● Hybrid Mode Ready')
                      : '● Strict Human-Only Mode'}
                  </span>
                </div>
                <h4 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Bot size={18} color="#2563EB" /> Dual-Mode Approval Center (AI Auto-Confirm + Human Control)
                </h4>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#475569', maxWidth: '760px' }}>
                  Save daily time: let the built-in AI Agent verify &amp; accept clean UTR payments (zero fraud flags, within ₹ limit), routine expenses, leaves &amp; vendor POs — while escalating risky screenshots, refunds &amp; high-value contracts strictly to Human acceptance.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => act(async () => {
                    const r = await apiRequest('/api/admin/os/ai-approval', { method: 'POST', body: JSON.stringify({ actionType: 'RUN_AI_AGENT' }) });
                    const s = r.summary || {};
                    setNotice(`Built-In AI Agent ran: Confirmed ${s.paymentsConfirmed || 0} payment(s), ${s.claimsApproved || 0} claim(s), ${s.leavesApproved || 0} leave(s), ${s.posApproved || 0} PO(s); Escalated ${s.escalated || 0} item(s) for Human review.`);
                  })}
                >
                  <Bot size={14} /> Run AI Approval &amp; Payment Agent Now
                </button>
              </div>
            </div>

            {/* Policy Controls + Visual Graph */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', alignItems: 'start' }}>
              <div style={{ padding: '0.95rem', borderRadius: '12px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', display: 'grid', gap: '0.65rem', color: '#0B1220' }}>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setPolicyDraft((p) => ({ ...p, approvalMode: 'AI_AND_HUMAN' }))}
                    className={policyDraft.approvalMode === 'AI_AND_HUMAN' ? 'btn btn-primary btn-sm' : 'btn btn-light-outline btn-sm'}
                  >
                    <Bot size={13} /> AI + Human Co-Pilot
                  </button>
                  <button
                    type="button"
                    onClick={() => setPolicyDraft((p) => ({ ...p, approvalMode: 'HUMAN_ONLY', autoRunContinuous: false }))}
                    className={policyDraft.approvalMode === 'HUMAN_ONLY' ? 'btn btn-primary btn-sm' : 'btn btn-light-outline btn-sm'}
                  >
                    <UserCheck size={13} /> Human-Only Strict
                  </button>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', fontWeight: 700, color: '#0F172A', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(policyDraft.autoRunContinuous)}
                    disabled={policyDraft.approvalMode === 'HUMAN_ONLY'}
                    onChange={(e) => setPolicyDraft((p) => ({ ...p, autoRunContinuous: e.target.checked }))}
                  />
                  Continuous Auto-Confirm Clean Incoming Payments Daily
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem', fontSize: '0.76rem' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', fontWeight: 600 }}>
                    Max AI Payment (₹)
                    <input type="number" min="100" value={policyDraft.maxAutoPaymentInr} onChange={(e) => setPolicyDraft((p) => ({ ...p, maxAutoPaymentInr: Number(e.target.value) }))} style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0B1220' }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', fontWeight: 600 }}>
                    Max AI Claim (₹)
                    <input type="number" min="100" value={policyDraft.maxAutoExpenseInr} onChange={(e) => setPolicyDraft((p) => ({ ...p, maxAutoExpenseInr: Number(e.target.value) }))} style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0B1220' }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', fontWeight: 600 }}>
                    Max AI PO (₹)
                    <input type="number" min="100" value={policyDraft.maxAutoPoInr} onChange={(e) => setPolicyDraft((p) => ({ ...p, maxAutoPoInr: Number(e.target.value) }))} style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0B1220' }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', fontWeight: 600 }}>
                    Max AI Leave (Days)
                    <input type="number" min="1" value={policyDraft.maxAutoLeaveDays} onChange={(e) => setPolicyDraft((p) => ({ ...p, maxAutoLeaveDays: Number(e.target.value) }))} style={{ padding: '0.35rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0B1220' }} />
                  </label>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.75rem', fontWeight: 600 }}>
                  <label><input type="checkbox" checked={policyDraft.aiAutoApprovePayments} onChange={(e) => setPolicyDraft((p) => ({ ...p, aiAutoApprovePayments: e.target.checked }))} /> Auto-Confirm Clean Payments</label>
                  <label><input type="checkbox" checked={policyDraft.aiAutoApproveExpenses} onChange={(e) => setPolicyDraft((p) => ({ ...p, aiAutoApproveExpenses: e.target.checked }))} /> Claims</label>
                  <label><input type="checkbox" checked={policyDraft.aiAutoApproveLeaves} onChange={(e) => setPolicyDraft((p) => ({ ...p, aiAutoApproveLeaves: e.target.checked }))} /> Leaves</label>
                  <label><input type="checkbox" checked={policyDraft.aiAutoApprovePos} onChange={(e) => setPolicyDraft((p) => ({ ...p, aiAutoApprovePos: e.target.checked }))} /> Vendor POs</label>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => act(async () => {
                    await apiRequest('/api/admin/os/ai-approval', { method: 'POST', body: JSON.stringify({ actionType: 'UPDATE_POLICY', ...policyDraft }) });
                    setNotice(`Saved Co-Pilot Policy (${policyDraft.approvalMode}${policyDraft.autoRunContinuous ? ' + Continuous Daily Auto-Pilot' : ''}).`);
                  })}
                >
                  Save AI &amp; Human Rules
                </button>
              </div>

              <LuxuryDonutChart
                title="AI Confirmed vs Human Accepted Activity"
                subtitle="Live share of autonomous vs manual founder decisions"
                centerLabel="Decisions"
                centerValue={String((data?.aiApprovalHub?.stats?.aiApprovedCount || 0) + (data?.aiApprovalHub?.stats?.humanApprovedCount || 0) + (data?.aiApprovalHub?.stats?.escalatedCount || 0))}
                theme="light"
                segments={[
                  { label: 'AI Auto-Confirmed', value: data?.aiApprovalHub?.stats?.aiApprovedCount || 0, color: '#2563EB' },
                  { label: 'Human Accepted / Reviewed', value: data?.aiApprovalHub?.stats?.humanApprovedCount || 0, color: '#10B981' },
                  { label: 'Escalated to Human', value: data?.aiApprovalHub?.stats?.escalatedCount || 0, color: '#F59E0B' }
                ]}
              />
            </div>
          </div>

          {/* Pending Approvals & Payments Queue */}
          <div className="glass" style={{ padding: '1.15rem', borderRadius: '12px', display: 'grid', gap: '0.85rem' }}>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><AlertTriangle size={16} color="#fbbf24" /> Pending Payments &amp; Executive Approvals Queue ({pend.totalCount})</h4>
            {pend.totalCount === 0 && <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>All pending payments, expense claims, leaves, purchase orders, and refunds are cleared.</p>}

            {(pend.pendingPayments || []).map((pm) => (
              <div key={pm.orderId} style={{ padding: '0.8rem', borderRadius: '10px', background: pm.eligibleForAi ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.12)', border: `1px solid ${pm.eligibleForAi ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.35)'}`, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.82rem' }}>
                <div>
                  <div><strong>Client Payment {pm.orderId}</strong> • {pm.projectName} ({pm.customerName}) • <strong>₹{Number(pm.advanceInr || 0).toLocaleString('en-IN')}</strong></div>
                  <div style={{ fontSize: '0.75rem', color: pm.eligibleForAi ? '#86efac' : '#fde68a', marginTop: '0.2rem' }}>
                    UTR: <strong>{pm.utrNumber || 'Missing'}</strong> • {pm.reason}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                    await apiRequest('/api/admin/os/ai-approval', { method: 'POST', body: JSON.stringify({ actionType: 'HUMAN_PAYMENT_DECISION', orderId: pm.orderId, decision: 'APPROVE' }) });
                    setNotice(`Human Founder confirmed payment ${pm.orderId}.`);
                  })}><UserCheck size={13} /> Accept (Human)</button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !pm.eligibleForAi} onClick={() => act(async () => {
                    await apiRequest('/api/admin/os/ai-approval', { method: 'POST', body: JSON.stringify({ actionType: 'AI_APPROVE_SINGLE_PAYMENT', orderId: pm.orderId }) });
                    setNotice(`Built-In AI Agent verified & confirmed clean payment ${pm.orderId}.`);
                  })}><Bot size={13} /> AI Confirm</button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                    await apiRequest('/api/admin/os/ai-approval', { method: 'POST', body: JSON.stringify({ actionType: 'HUMAN_PAYMENT_DECISION', orderId: pm.orderId, decision: 'REJECT' }) });
                    setNotice(`Rejected payment ${pm.orderId}.`);
                  })}>Reject</button>
                </div>
              </div>
            ))}

          {pend.expenseClaims.map((cl) => (
            <div key={cl.id} style={{ padding: '0.7rem', borderRadius: '9px', background: 'rgba(251,191,36,0.1)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.82rem' }}>
              <div><strong>Expense Claim {cl.id}</strong> by {cl.claimant_email} • {cl.category} • <strong>₹{cl.amount_inr}</strong> ({cl.description})</div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'REVIEW_EXPENSE_CLAIM', claimId: cl.id, decision: 'APPROVE' }) });
                  setNotice(`Approved expense claim ${cl.id}.`);
                })}>Approve</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'REVIEW_EXPENSE_CLAIM', claimId: cl.id, decision: 'REJECT' }) });
                  setNotice(`Rejected expense claim ${cl.id}.`);
                })}>Reject</button>
              </div>
            </div>
          ))}

          {pend.leaves.map((lv) => (
            <div key={lv.id} style={{ padding: '0.7rem', borderRadius: '9px', background: 'rgba(56,189,248,0.1)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.82rem' }}>
              <div><strong>Leave Request {lv.id}</strong> • {lv.employee_email} ({lv.start_date} to {lv.end_date}): {lv.reason}</div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest(`/api/admin/enterprise/leave/${encodeURIComponent(lv.id)}/review`, { method: 'POST', body: JSON.stringify({ decision: 'APPROVE' }) });
                  setNotice(`Approved leave ${lv.id}.`);
                })}>Approve</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest(`/api/admin/enterprise/leave/${encodeURIComponent(lv.id)}/review`, { method: 'POST', body: JSON.stringify({ decision: 'REJECT' }) });
                  setNotice(`Rejected leave ${lv.id}.`);
                })}>Reject</button>
              </div>
            </div>
          ))}

          {pend.purchaseOrders.map((po) => (
            <div key={po.id} style={{ padding: '0.7rem', borderRadius: '9px', background: 'rgba(168,85,247,0.12)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.82rem' }}>
              <div><strong>Purchase Order {po.id}</strong> • Vendor {po.vendor_id} • <strong>₹{po.amount_inr}</strong> ({po.description})</div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'REVIEW_PO', poId: po.id, decision: 'APPROVE' }) });
                  setNotice(`Approved Purchase Order ${po.id}.`);
                })}>Approve PO</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'REVIEW_PO', poId: po.id, decision: 'REJECT' }) });
                  setNotice(`Rejected Purchase Order ${po.id}.`);
                })}>Reject PO</button>
              </div>
            </div>
          ))}

          {pend.refunds.map((rf) => (
            <div key={rf.id} style={{ padding: '0.7rem', borderRadius: '9px', background: 'rgba(239,68,68,0.12)', fontSize: '0.82rem' }}>
              <div><strong>Refund Request {rf.id}</strong> • {rf.customer_email} • <strong>₹{rf.amount_inr}</strong> (Payment {rf.payment_id}) — {rf.reason}</div>
              <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                <input
                  placeholder="Bank/Gateway Refund Reference"
                  value={refundRefs[rf.id] || ''}
                  onChange={(e) => setRefundRefs({ ...refundRefs, [rf.id]: e.target.value })}
                  style={{ flex: '1 1 180px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.06)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}
                />
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest(`/api/admin/enterprise/refunds/${encodeURIComponent(rf.id)}/process`, {
                    method: 'POST',
                    body: JSON.stringify({ action: 'APPROVE', refundReference: refundRefs[rf.id] || '' })
                  });
                  setNotice(`Approved refund ${rf.id}.`);
                })}>Approve Refund</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest(`/api/admin/enterprise/refunds/${encodeURIComponent(rf.id)}/process`, { method: 'POST', body: JSON.stringify({ action: 'REJECT' }) });
                  setNotice(`Rejected refund ${rf.id}.`);
                })}>Reject</button>
              </div>
            </div>
          ))}
          </div>

          {/* Decision Ledger (AI vs Human Audit Log) */}
          {(data?.aiApprovalHub?.recentRuns || []).length > 0 && (
            <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
              <h5 style={{ marginTop: 0, marginBottom: '0.6rem' }}>Recent AI &amp; Human Decision History ({data.aiApprovalHub.recentRuns.length})</h5>
              <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'grid', gap: '0.4rem', fontSize: '0.77rem' }}>
                {data.aiApprovalHub.recentRuns.map((run) => (
                  <div key={run.id} style={{ padding: '0.45rem 0.65rem', borderRadius: '8px', background: 'rgba(15,23,42,0.75)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span><strong>[{run.decision}]</strong> {run.target_category} {run.target_id} — {run.reason}</span>
                    <span style={{ color: '#94a3b8' }}>{run.decided_by} ({run.confidence_score}%)</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'accounting' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><CreditCard size={16} color="#38bdf8" /> Salary &amp; Contractor Payroll</h4>
            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <input placeholder="Payee Name" value={salForm.payeeName} onChange={(e) => setSalForm({ ...salForm, payeeName: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Payee Email" value={salForm.payeeEmail} onChange={(e) => setSalForm({ ...salForm, payeeEmail: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input type="number" placeholder="Gross INR" value={salForm.grossAmountInr} onChange={(e) => setSalForm({ ...salForm, grossAmountInr: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <input type="number" placeholder="TDS Tax INR" value={salForm.taxTdsInr} onChange={(e) => setSalForm({ ...salForm, taxTdsInr: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              </div>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !salForm.payeeName || !salForm.grossAmountInr} onClick={() => act(async () => {
                await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'RECORD_SALARY', ...salForm }) });
                setSalForm({ ...salForm, payeeName: '', payeeEmail: '', grossAmountInr: '' });
                setNotice('Payroll salary record approved & saved.');
              })}>Record Payroll Entry</button>
            </div>
            {(data?.accounting?.salaries || []).slice(0, 6).map((s) => (
              <div key={s.id} style={{ fontSize: '0.77rem', padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <strong>{s.payee_name}</strong> ({s.pay_period}) • Net ₹{s.net_amount_inr} (TDS ₹{s.tax_tds_inr})
              </div>
            ))}
            <h5 style={{ margin: '0.85rem 0 0.35rem' }}>Submitted Expense Claims ({(data?.accounting?.expenseClaims || []).length})</h5>
            {(data?.accounting?.expenseClaims || []).slice(0, 5).map((c) => (
              <div key={c.id} style={{ fontSize: '0.76rem', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <strong>{c.id}</strong> • {c.claimant_email} • ₹{c.amount_inr} — {c.status}
              </div>
            ))}
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Vendors ({(data?.accounting?.vendors || []).length}) &amp; Purchase Orders ({(data?.accounting?.purchaseOrders || []).length})</h4>
            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.75rem' }}>
              <input placeholder="Vendor Name (e.g. AWS India)" value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input placeholder="Service Type" value={vendorForm.serviceType} onChange={(e) => setVendorForm({ ...vendorForm, serviceType: e.target.value })} style={{ flex: 1, padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !vendorForm.name} onClick={() => act(async () => {
                  await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'CREATE_VENDOR', ...vendorForm }) });
                  setVendorForm({ name: '', serviceType: 'Cloud Infrastructure', gstin: '', contactEmail: '' });
                  setNotice('Vendor registered.');
                })}>Add Vendor</button>
              </div>
            </div>
            <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.75rem' }}>
              <select value={poForm.vendorId} onChange={(e) => setPoForm({ ...poForm, vendorId: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                <option value="">-- Select Vendor --</option>
                {(data?.accounting?.vendors || []).map((v) => <option key={v.id} value={v.id}>{v.name} ({v.service_type})</option>)}
              </select>
              <input placeholder="PO Description" value={poForm.description} onChange={(e) => setPoForm({ ...poForm, description: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input type="number" placeholder="PO Amount INR" value={poForm.amountInr} onChange={(e) => setPoForm({ ...poForm, amountInr: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <label style={{ fontSize: '0.78rem' }}><input type="checkbox" checked={poForm.approveImmediately} onChange={(e) => setPoForm({ ...poForm, approveImmediately: e.target.checked })} /> Approve PO immediately</label>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !poForm.vendorId || !poForm.amountInr} onClick={() => act(async () => {
                await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'CREATE_PO', ...poForm }) });
                setPoForm({ vendorId: '', description: '', amountInr: '', gstPercent: '18', approveImmediately: false });
                setNotice('Purchase Order recorded.');
              })}>Issue Purchase Order</button>
            </div>
            {(data?.accounting?.purchaseOrders || []).slice(0, 5).map((po) => (
              <div key={po.id} style={{ fontSize: '0.77rem', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <strong>{po.id}</strong> • Vendor {po.vendor_id} • ₹{po.amount_inr} — {po.status}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'compliance' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><ShieldCheck size={16} color="#4ade80" /> Indian Regulatory Readiness (DPDP, IT Act, GST)</h4>
            <p style={{ fontSize: '0.76rem', color: '#fde68a' }}>
              Technical controls are tracked below; formal statutory compliance requires legal counsel review. Suspicious/blocked auth events logged: <strong>{data?.securityAndCompliance?.suspiciousAuthEventsCount ?? 0}</strong>.
            </p>
            {(data?.securityAndCompliance?.compliance || []).map((c) => (
              <div key={c.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <strong>{c.framework}</strong>
                  <select value={c.status} onChange={(e) => act(async () => {
                    await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'UPDATE_COMPLIANCE', controlId: c.id, status: e.target.value }) });
                    setNotice(`Updated compliance status for ${c.id}.`);
                  })} style={{ padding: '0.2rem', borderRadius: '6px', background: 'rgba(15,23,42,0.9)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)', fontSize: '0.72rem' }}>
                    {['IN_PROGRESS', 'INTERNAL_CONTROLS_READY', 'LEGAL_COUNSEL_REVIEW_REQUIRED', 'VERIFIED_BY_COUNSEL'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>{c.control_title}</div>
                <div style={{ color: 'var(--text-secondary)' }}>{c.evidence_note}</div>
              </div>
            ))}
            <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
              <input placeholder="Legal Contract Title" value={legalForm.title} onChange={(e) => setLegalForm({ ...legalForm, title: e.target.value })} style={{ flex: '1 1 130px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <input placeholder="Party Email" value={legalForm.partyEmail} onChange={(e) => setLegalForm({ ...legalForm, partyEmail: e.target.value })} style={{ flex: '1 1 130px', padding: '0.35rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !legalForm.title || !legalForm.partyEmail} onClick={() => act(async () => {
                await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'LOG_LEGAL_AGREEMENT', ...legalForm }) });
                setLegalForm({ ...legalForm, title: '', partyEmail: '' });
                setNotice('Logged legal NDA/IP agreement record.');
              })}>Log Legal NDA/IP</button>
            </div>
            {(data?.securityAndCompliance?.legalContracts || []).slice(0, 4).map((lc) => (
              <div key={lc.id} style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                {lc.id}: {lc.title} ({lc.party_email}) — {lc.status}
              </div>
            ))}
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><BarChart3 size={16} color="#a855f7" /> Business Intelligence (QBR / ABR Generator)</h4>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
              <select value={qbrForm.reportType} onChange={(e) => setQbrForm({ ...qbrForm, reportType: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(15,23,42,0.85)', color: '#fff', border: '1px solid rgba(255,255,255,0.14)' }}>
                <option value="QBR">Quarterly Business Review (QBR)</option>
                <option value="ABR">Annual Business Review (ABR)</option>
              </select>
              <input value={qbrForm.periodLabel} onChange={(e) => setQbrForm({ ...qbrForm, periodLabel: e.target.value })} style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)' }} />
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                await apiRequest('/api/os/accounting-bi', { method: 'POST', body: JSON.stringify({ actionType: 'GENERATE_QBR', ...qbrForm }) });
                setNotice('Generated BI executive report from live SQLite ledger.');
              })}>Generate Report</button>
            </div>
            {(data?.businessIntelligence?.qbrReports || []).map((r) => (
              <div key={r.id} style={{ padding: '0.55rem', borderRadius: '8px', background: 'rgba(15,23,42,0.7)', marginBottom: '0.45rem', fontSize: '0.78rem' }}>
                <FileText size={12} style={{ verticalAlign: 'middle' }} /> <strong>{r.report_type} • {r.period_label}</strong>
                <div style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>{r.executive_summary}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
