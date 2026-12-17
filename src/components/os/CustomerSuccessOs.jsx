import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  HeartHandshake,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Star
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

export default function CustomerSuccessOs() {
  const [subTab, setSubTab] = useState('maintenance');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [csData, setCsData] = useState({ packages: [], subscriptions: [] });
  const [mktData, setMktData] = useState({ products: [], subscriptions: [] });
  const [prefs, setPrefs] = useState({ in_app_enabled: 1, email_enabled: 1, project_alerts: 1, payment_alerts: 1, security_alerts: 1 });
  const [domainInput, setDomainInput] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [cs, mkt, pf] = await Promise.all([
        apiRequest('/api/os/customer-success'),
        apiRequest('/api/os/marketplace'),
        apiRequest('/api/os/notifications/preferences')
      ]);
      setCsData(cs);
      setMktData(mkt);
      setPrefs(pf.preferences || {});
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const act = async (fn) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await fn();
      await loadAll();
    } catch (err) {
      setError(err.message || 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.2rem' }}>
      <div className="glass" style={{ padding: '1.15rem', borderRadius: '14px', border: '1px solid rgba(34,197,94,0.28)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <HeartHandshake size={18} color="#4ade80" /> Customer Success, Maintenance Plans &amp; Digital Store
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Active website SLA maintenance, domain/hosting renewal dates, SaaS products &amp; notification preferences
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadAll}><RefreshCw size={13} /> Sync</button>
        </div>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
          {[
            ['maintenance', `Maintenance & SLA (${csData.subscriptions.length})`],
            ['marketplace', `Digital & SaaS Store (${mktData.products.length})`],
            ['notifications', 'Notification Preferences']
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setSubTab(id); setError(''); setNotice(''); }} className={subTab === id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #ef4444', color: '#fca5a5' }}>{error}</div>}
      {notice && <div className="glass" style={{ padding: '0.75rem', borderLeft: '3px solid #22c55e', color: '#86efac' }}>{notice}</div>}

      {subTab === 'maintenance' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem' }}>
          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>Available Maintenance Packages</h4>
            <input placeholder="Optional your domain (e.g. yoursite.in)" value={domainInput} onChange={(e) => setDomainInput(e.target.value)} style={{ width: '100%', padding: '0.4rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.12)', marginBottom: '0.6rem' }} />
            {csData.packages.map((p) => (
              <div key={p.id} style={{ padding: '0.65rem', borderRadius: '9px', background: 'rgba(15,23,42,0.7)', marginBottom: '0.5rem', fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{p.name} — ₹{p.monthly_price_inr}/mo</strong>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                    await apiRequest('/api/os/customer-success', { method: 'POST', body: JSON.stringify({ packageId: p.id, domainName: domainInput }) });
                    setNotice(`Requested ${p.name} maintenance subscription.`);
                  })}>Subscribe</button>
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.76rem' }}>SLA: {p.sla_response_hours}h response • {p.included_hours} dev hrs/mo</div>
              </div>
            ))}
          </div>

          <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
            <h4 style={{ marginTop: 0 }}>My Active Maintenance &amp; Renewals</h4>
            {csData.subscriptions.length === 0 ? <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>No maintenance subscriptions yet.</p> : csData.subscriptions.map((s) => (
              <div key={s.id} style={{ padding: '0.65rem', borderRadius: '9px', background: 'rgba(34,197,94,0.08)', marginBottom: '0.5rem', fontSize: '0.8rem' }}>
                <strong>{s.package_name}</strong> • {s.status} • Domain: {s.domain_name || 'N/A'}
                <div style={{ color: 'var(--text-secondary)' }}>CS Manager: {s.cs_manager_email} • Next Renewal: {s.next_renewal_date} {s.domain_renewal_date ? `• Domain Exp: ${s.domain_renewal_date}` : ''}</div>
                {!s.csat_score && (
                  <div style={{ marginTop: '0.35rem', display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    <Star size={12} color="#fbbf24" /> Rate CSAT:
                    {[5, 4, 3].map((n) => (
                      <button key={n} type="button" className="btn btn-secondary btn-sm" onClick={() => act(async () => {
                        await apiRequest('/api/os/customer-success', { method: 'POST', body: JSON.stringify({ subscriptionId: s.id, csatScore: n }) });
                        setNotice(`Submitted CSAT rating ${n}/5.`);
                      })}>{n}★</button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {mktData.subscriptions.length > 0 && (
              <div style={{ marginTop: '0.9rem' }}>
                <h5 style={{ margin: '0 0 0.4rem' }}>My SaaS &amp; Digital Product Orders ({mktData.subscriptions.length})</h5>
                {mktData.subscriptions.map((ms) => (
                  <div key={ms.id} style={{ fontSize: '0.78rem', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <strong>{ms.product_title}</strong> • ₹{ms.price_inr} — {ms.status} {ms.renews_at ? `(Renews ${ms.renews_at})` : ''}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'marketplace' && (
        <div className="glass" style={{ padding: '1rem', borderRadius: '12px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><ShoppingBag size={16} color="#38bdf8" /> Digital Products &amp; SaaS Plans</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.75rem' }}>
            {mktData.products.map((pr) => (
              <div key={pr.id} style={{ padding: '0.75rem', borderRadius: '10px', background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.82rem' }}>
                <strong>{pr.title}</strong>
                <div style={{ color: '#4ade80', margin: '0.25rem 0' }}>₹{pr.price_inr} ({pr.billing_cycle})</div>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{pr.description}</p>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
                  await apiRequest('/api/os/marketplace', { method: 'POST', body: JSON.stringify({ productId: pr.id }) });
                  setNotice(`Order initiated for ${pr.title} (pending verified payment).`);
                })}><Sparkles size={12} /> Select Plan</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'notifications' && (
        <div className="glass" style={{ padding: '1rem', borderRadius: '12px', maxWidth: '460px' }}>
          <h4 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}><Bell size={16} color="#a855f7" /> Notification Preferences</h4>
          <div style={{ display: 'grid', gap: '0.5rem', fontSize: '0.84rem' }}>
            {[
              ['in_app_enabled', 'In-App Notifications'],
              ['email_enabled', 'Email Delivery Alerts'],
              ['project_alerts', 'Project Milestone & Preview Updates'],
              ['payment_alerts', 'Verified Payment & Invoice Alerts'],
              ['security_alerts', 'Security & Account Login Alerts']
            ].map(([k, label]) => (
              <label key={k}>
                <input type="checkbox" checked={Boolean(prefs[k])} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked ? 1 : 0 })} /> {label}
              </label>
            ))}
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(async () => {
              await apiRequest('/api/os/notifications/preferences', {
                method: 'POST',
                body: JSON.stringify({
                  inAppEnabled: Boolean(prefs.in_app_enabled),
                  emailEnabled: Boolean(prefs.email_enabled),
                  projectAlerts: Boolean(prefs.project_alerts),
                  paymentAlerts: Boolean(prefs.payment_alerts),
                  securityAlerts: Boolean(prefs.security_alerts)
                })
              });
              setNotice('Notification preferences saved.');
            })}>Save Preferences</button>
          </div>
        </div>
      )}
    </div>
  );
}
