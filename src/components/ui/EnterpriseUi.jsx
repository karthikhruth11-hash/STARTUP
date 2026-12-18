import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function EnterpriseCard({ title, subtitle, badge, actions, children, className = '' }) {
  return (
    <section className={`kav-ent-card ${className}`}>
      {(title || actions || badge) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.85rem', marginBottom: '1.1rem' }}>
          <div>
            {badge && <div style={{ marginBottom: '0.35rem' }}>{badge}</div>}
            {title && <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#f8fafc' }}>{title}</h3>}
            {subtitle && <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.45 }}>{subtitle}</p>}
          </div>
          {actions && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function EnterpriseStatCard({ label, value, hint, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: { accent: '#38bdf8', bg: 'rgba(37, 99, 235, 0.14)', border: 'rgba(56, 189, 248, 0.3)' },
    emerald: { accent: '#34d399', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(52, 211, 153, 0.3)' },
    amber: { accent: '#fbbf24', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(251, 191, 36, 0.3)' },
    rose: { accent: '#f87171', bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(248, 113, 113, 0.3)' },
    violet: { accent: '#a78bfa', bg: 'rgba(139, 92, 246, 0.14)', border: 'rgba(167, 139, 250, 0.3)' }
  }[tone] || { accent: '#38bdf8', bg: 'rgba(37, 99, 235, 0.14)', border: 'rgba(56, 189, 248, 0.3)' };

  return (
    <div className="kav-ent-stat" style={{ borderColor: tones.border }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
        <span style={{ fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#94a3b8' }}>
          {label}
        </span>
        {Icon && (
          <div style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: tones.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tones.accent, flexShrink: 0 }}>
            <Icon size={16} />
          </div>
        )}
      </div>
      <div style={{ marginTop: '0.55rem', fontSize: '1.55rem', fontWeight: 800, color: '#ffffff', lineHeight: 1.15 }}>
        {value}
      </div>
      {hint && <div style={{ marginTop: '0.35rem', fontSize: '0.74rem', color: tones.accent, fontWeight: 600 }}>{hint}</div>}
    </div>
  );
}

export function EnterpriseField({ label, hint, children }) {
  return (
    <div>
      {label && <label className="kav-ent-label">{label}</label>}
      {children}
      {hint && <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: '0.3rem' }}>{hint}</div>}
    </div>
  );
}

export function EnterpriseBadge({ children, tone = 'blue' }) {
  const map = {
    blue: { bg: 'rgba(37, 99, 235, 0.18)', color: '#93c5fd', border: 'rgba(59, 130, 246, 0.4)' },
    cyan: { bg: 'rgba(6, 182, 212, 0.18)', color: '#67e8f9', border: 'rgba(34, 211, 238, 0.4)' },
    emerald: { bg: 'rgba(16, 185, 129, 0.18)', color: '#6ee7b7', border: 'rgba(52, 211, 153, 0.4)' },
    amber: { bg: 'rgba(245, 158, 11, 0.18)', color: '#fde68a', border: 'rgba(251, 191, 36, 0.4)' },
    rose: { bg: 'rgba(239, 68, 68, 0.18)', color: '#fca5a5', border: 'rgba(248, 113, 113, 0.4)' },
    neutral: { bg: 'rgba(148, 163, 184, 0.14)', color: '#cbd5e1', border: 'rgba(148, 163, 184, 0.3)' }
  }[tone] || { bg: 'rgba(37, 99, 235, 0.18)', color: '#93c5fd', border: 'rgba(59, 130, 246, 0.4)' };

  return (
    <span className="kav-ent-badge" style={{ backgroundColor: map.bg, color: map.color, border: `1px solid ${map.border}` }}>
      {children}
    </span>
  );
}

export function EnterpriseToast({ type = 'info', message, onDismiss }) {
  if (!message) return null;
  const styles = {
    error: { bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(239, 68, 68, 0.45)', color: '#fecaca', Icon: AlertCircle },
    success: { bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.45)', color: '#a7f3d0', Icon: CheckCircle2 },
    info: { bg: 'rgba(37, 99, 235, 0.16)', border: 'rgba(59, 130, 246, 0.45)', color: '#bfdbfe', Icon: Info }
  }[type] || { bg: 'rgba(37, 99, 235, 0.16)', border: 'rgba(59, 130, 246, 0.45)', color: '#bfdbfe', Icon: Info };

  const IconComp = styles.Icon;
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '0.75rem',
      padding: '0.85rem 1rem',
      borderRadius: '12px',
      backgroundColor: styles.bg,
      border: `1px solid ${styles.border}`,
      color: styles.color,
      fontSize: '0.83rem',
      fontWeight: 600
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
        <IconComp size={16} style={{ flexShrink: 0 }} />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} style={{ background: 'none', border: 'none', color: styles.color, cursor: 'pointer', padding: '0.2rem' }}>
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export function EnterpriseConfirmModal({ open, title, message, confirmLabel = 'Confirm', tone = 'primary', onConfirm, onCancel }) {
  if (!open) return null;
  const btnClass = tone === 'danger' ? 'kav-ent-btn kav-ent-btn-danger' : tone === 'emerald' ? 'kav-ent-btn kav-ent-btn-emerald' : 'kav-ent-btn kav-ent-btn-primary';
  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(2, 6, 23, 0.78)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="kav-ent-card" style={{ maxWidth: '440px', width: '100%' }}>
        <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', color: '#fff' }}>{title}</h3>
        <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem', color: '#cbd5e1', lineHeight: 1.55 }}>{message}</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <button type="button" onClick={onCancel} className="kav-ent-btn kav-ent-btn-ghost">Cancel</button>
          <button type="button" onClick={onConfirm} className={btnClass}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function EnterpriseEmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="kav-ent-card-soft" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
      {Icon && (
        <div style={{ width: '48px', height: '48px', margin: '0 auto 0.85rem auto', borderRadius: '14px', backgroundColor: 'rgba(56, 189, 248, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38bdf8' }}>
          <Icon size={22} />
        </div>
      )}
      <div style={{ fontSize: '0.96rem', fontWeight: 700, color: '#f8fafc', marginBottom: '0.35rem' }}>{title}</div>
      {description && <div style={{ fontSize: '0.81rem', color: '#94a3b8', maxWidth: '440px', margin: '0 auto 1rem auto', lineHeight: 1.5 }}>{description}</div>}
      {action}
    </div>
  );
}

export function EnterpriseSkeleton({ rows = 3 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="kav-ent-skeleton" style={{ height: i === 0 ? '88px' : '58px' }} />
      ))}
    </div>
  );
}
