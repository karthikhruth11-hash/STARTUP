import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Flag,
  HelpCircle,
  History,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

export function VerificationLevelBadge({ level }) {
  const norm = String(level || 'CREATED').toUpperCase();
  if (norm === 'VERIFIED') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.22rem 0.6rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'rgba(16,185,129,0.16)', border: '1px solid rgba(16,185,129,0.45)', color: '#6ee7b7' }}>
        <CheckCircle2 size={11} /> Verified payment
      </span>
    );
  }
  if (norm === 'REJECTED') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.22rem 0.6rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'rgba(239,68,68,0.16)', border: '1px solid rgba(239,68,68,0.45)', color: '#fca5a5' }}>
        <XCircle size={11} /> Payment not verified
      </span>
    );
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.22rem 0.6rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'rgba(245,158,11,0.16)', border: '1px solid rgba(245,158,11,0.45)', color: '#fde68a' }}>
      <AlertTriangle size={11} /> Manual verification required
    </span>
  );
}

export default function AdminPaymentSecurityCenter({ currentUser }) {
  const [summary, setSummary] = useState(null);
  const [records, setRecords] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState('');
  const [reason, setReason] = useState('');
  const [authoritativeConfirmed, setAuthoritativeConfirmed] = useState(false);
  const [txOverride, setTxOverride] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadRecords = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest('/api/admin/payment-security/records');
      if (res?.success) {
        setSummary(res.summary);
        setRecords(res.records || []);
        setSelectedId((prev) => (prev && res.records?.some((r) => r.paymentId === prev) ? prev : res.records?.[0]?.paymentId || ''));
      }
    } catch (err) {
      setError(err.message || 'Could not load Payment Security Center.');
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const filtered = records.filter((r) => {
    if (filter === 'ALL') return true;
    if (filter === 'ESCALATED') return r.escalated;
    return r.verificationLevel === filter;
  });

  const active = filtered.find((r) => r.paymentId === selectedId) || filtered[0] || null;

  const handleReconcileGateway = async (paymentId) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/payment-security/${encodeURIComponent(paymentId)}/reconcile-gateway`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      setNotice(`Gateway check result: ${res.verificationLevel} — ${res.reason}`);
      await loadRecords();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (action) => {
    if (!active) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/payment-security/${encodeURIComponent(active.paymentId)}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          reason,
          authoritativeConfirmed,
          transactionRef: txOverride
        })
      });
      setNotice(`Security decision (${action}) recorded: ${res.verificationLevel}`);
      setReason('');
      setAuthoritativeConfirmed(false);
      await loadRecords();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: '1.4rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={20} color="#22D3EE" /> Payment Verification, Fraud Forensics & Ledger Center
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: '0.25rem 0 0' }}>
            Non-negotiable rule: Screenshots are supplementary fraud indicators only. Paid services unlock exclusively upon reconciled gateway or verified bank records ({currentUser?.email}).
          </p>
        </div>
        <button type="button" onClick={loadRecords} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
          <RefreshCw size={13} /> Refresh Ledger
        </button>
      </div>

      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
          {[
            ['Total Transactions', summary.total, '#fff'],
            ['Verified Payment', summary.verifiedCount, '#10b981'],
            ['Manual Review Needed', summary.underReviewCount, '#fbbf24'],
            ['Not Verified / Rejected', summary.rejectedCount, '#f87171'],
            ['Escalated Fraud Risk', summary.escalatedCount, '#c084fc']
          ].map(([label, val, col]) => (
            <div key={label} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '0.9rem' }}>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{label}</div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: col, marginTop: '0.15rem' }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filter Pills */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {['ALL', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'ESCALATED'].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={filter === f ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
          >
            {f}
          </button>
        ))}
      </div>

      {error && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem' }}>{error}</div>}
      {notice && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem' }}>{notice}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(270px, 0.9fr) minmax(350px, 1.5fr)', gap: '1.25rem' }}>
        {/* Left Queue */}
        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '720px', overflowY: 'auto' }}>
          <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.25rem' }}>Verification Queue ({filtered.length})</div>
          {filtered.length === 0 ? (
            <div style={{ color: '#64748b', fontSize: '0.82rem' }}>No transactions match this filter.</div>
          ) : (
            filtered.map((rec) => (
              <button
                key={rec.paymentId}
                type="button"
                onClick={() => setSelectedId(rec.paymentId)}
                style={{
                  textAlign: 'left',
                  padding: '0.75rem',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  backgroundColor: active?.paymentId === rec.paymentId ? 'rgba(37,99,235,0.2)' : 'rgba(255,255,255,0.02)',
                  border: active?.paymentId === rec.paymentId ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.07)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{rec.paymentId}</span>
                  <VerificationLevelBadge level={rec.verificationLevel} />
                </div>
                <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.88rem' }}>
                  {rec.customerName} • ₹{rec.requestedAmountInr.toLocaleString('en-IN')}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '0.73rem', marginTop: '0.2rem' }}>
                  {rec.projectId} • Risk Score: <strong style={{ color: rec.riskScore >= 45 ? '#f87171' : '#6ee7b7' }}>{rec.riskScore}/100</strong>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Right Forensic Inspection & Reconciliation Detail */}
        {active && (
          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#22D3EE' }}>{active.paymentId} • {active.sourceType}</div>
                <h3 style={{ color: '#fff', margin: '0.2rem 0' }}>{active.customerName} ({active.customerId || active.customerEmail})</h3>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Project/Ref: {active.projectId} ({active.projectName})</div>
              </div>
              <VerificationLevelBadge level={active.verificationLevel} />
            </div>

            {/* Transaction Comparison Matrix */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem', padding: '0.85rem', borderRadius: '10px', backgroundColor: '#070b14', fontSize: '0.78rem', color: '#cbd5e1' }}>
              <div>Requested: <strong style={{ color: '#fff' }}>₹{active.requestedAmountInr.toLocaleString('en-IN')}</strong></div>
              <div>Gateway Amount: <strong style={{ color: '#22D3EE' }}>{active.gatewayAmountInr !== null ? `₹${active.gatewayAmountInr.toLocaleString('en-IN')}` : 'Unconfirmed'}</strong></div>
              <div>UTR / Ref: <code>{active.utrNumber || 'None'}</code></div>
              <div>Gateway Txn ID: <code>{active.gatewayTransactionId || 'None'}</code></div>
              <div>Merchant Account: <code>{active.merchantAccount}</code></div>
              <div>Fraud Risk Score: <strong style={{ color: active.riskScore >= 45 ? '#f87171' : '#6ee7b7' }}>{active.riskScore}/100</strong></div>
            </div>

            {active.verificationReason && (
              <div style={{ padding: '0.7rem 0.9rem', borderRadius: '8px', backgroundColor: 'rgba(37,99,235,0.12)', color: '#bfdbfe', fontSize: '0.8rem' }}>
                <strong>Verification Summary:</strong> {active.verificationReason}
              </div>
            )}

            {/* Fraud & Duplicate Indicators */}
            {(active.fraudIndicators?.length > 0 || active.duplicateFlags?.length > 0) && (
              <div style={{ padding: '0.8rem', borderRadius: '10px', backgroundColor: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', fontSize: '0.78rem', color: '#fecaca' }}>
                <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}><ShieldAlert size={13} style={{ verticalAlign: 'middle' }} /> Fraud & Duplicate Detection Indicators</div>
                {[...(active.fraudIndicators || []), ...(active.duplicateFlags || [])].map((ind, idx) => (
                  <div key={idx}>• [{ind.severity}] {ind.code}: {ind.message}</div>
                ))}
              </div>
            )}

            {/* Uploaded Evidence & 10 Extracted Fields */}
            {active.evidence?.length > 0 && (
              <div style={{ padding: '0.9rem', borderRadius: '10px', backgroundColor: '#070b14', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ color: '#22D3EE', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                  <Eye size={13} style={{ verticalAlign: 'middle' }} /> Uploaded Payment Evidence ({active.evidence.length})
                </div>
                {active.evidence.map((ev) => (
                  <div key={ev.id} style={{ marginBottom: '0.75rem', paddingBottom: '0.65rem', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: '0.76rem', color: '#cbd5e1' }}>
                    <div><strong>{ev.fileName || 'Metadata Submission'}</strong> • Scan: <strong style={{ color: '#10b981' }}>{ev.malwareScanStatus}</strong> • SHA-256: <code>{(ev.fileSha256 || '').slice(0, 16) || 'N/A'}</code></div>
                    {ev.screenshotDataUrl && ev.fileMime.startsWith('image/') && (
                      <img src={ev.screenshotDataUrl} alt="Evidence" style={{ maxHeight: '160px', borderRadius: '6px', marginTop: '0.45rem' }} />
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.35rem', marginTop: '0.45rem', color: '#94a3b8' }}>
                      {Object.entries(ev.extractedDetails || {}).map(([k, v]) => (
                        <div key={k}><strong>{k}:</strong> {v || '—'}</div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Admin Actions */}
            <div style={{ padding: '1rem', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong style={{ color: '#fff', fontSize: '0.88rem' }}>Authoritative Admin Verification Actions</strong>
                <button type="button" disabled={busy} onClick={() => handleReconcileGateway(active.paymentId)} className="btn btn-secondary btn-sm">
                  Reconcile via Gateway API
                </button>
              </div>
              <input className="form-control" placeholder="Verified Bank/UPI Transaction Reference (if confirming settlement)" value={txOverride} onChange={(e) => setTxOverride(e.target.value)} />
              <textarea rows={2} className="form-control" placeholder="Mandatory documented reason for manual decision / info request / rejection..." value={reason} onChange={(e) => setReason(e.target.value)} />
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: '#fde68a', cursor: 'pointer' }}>
                <input type="checkbox" checked={authoritativeConfirmed} onChange={(e) => setAuthoritativeConfirmed(e.target.checked)} />
                I confirm actual bank/gateway settlement matches amount, currency, merchant account, and non-duplicate reference.
              </label>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button type="button" disabled={busy} onClick={() => handleDecision('APPROVE_AUTHORITATIVE')} className="btn btn-primary btn-sm">Approve Verified Settlement</button>
                <button type="button" disabled={busy} onClick={() => handleDecision('REQUEST_INFO')} className="btn btn-secondary btn-sm"><HelpCircle size={12} /> Request Info</button>
                <button type="button" disabled={busy} onClick={() => handleDecision('ESCALATE')} className="btn btn-secondary btn-sm" style={{ color: '#c084fc' }}><Flag size={12} /> Escalate</button>
                <button type="button" disabled={busy} onClick={() => handleDecision('REJECT')} className="btn btn-outline btn-sm" style={{ color: '#fca5a5', borderColor: '#ef4444' }}>Reject</button>
                <button type="button" disabled={busy} onClick={() => handleDecision('REFUND')} className="btn btn-outline btn-sm"><RotateCcw size={12} /> Refund / Chargeback</button>
              </div>
            </div>

            {/* Verification History & Immutable Ledger */}
            {active.history?.length > 0 && (
              <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                <div style={{ fontWeight: 700, color: '#cbd5e1', marginBottom: '0.35rem' }}><History size={12} style={{ verticalAlign: 'middle' }} /> Immutable Verification History</div>
                {active.history.map((h) => (
                  <div key={h.id} style={{ padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    [{new Date(h.created_at).toLocaleString()}] <strong>{h.action}</strong> ({h.previous_level || 'NEW'} → {h.new_level}) by {h.actor_email}: {h.reason}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
