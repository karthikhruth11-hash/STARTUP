import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { apiRequest, getAuthToken } from '../../utils/apiClient';

export default function NotificationBell({ currentUser }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);

  const load = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await apiRequest('/api/notifications');
      if (res?.success) {
        setItems(res.notifications || []);
        setUnreadCount(Number(res.unreadCount || 0));
      }
    } catch {
      // ignore offline
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    load();
    if (!currentUser) return undefined;

    const token = getAuthToken();
    const streamUrl = token ? `/api/lifecycle/stream?token=${encodeURIComponent(token)}` : '/api/lifecycle/stream';
    let es = null;
    try {
      es = new EventSource(streamUrl, { withCredentials: true });
      es.addEventListener('notification:new', (evt) => {
        try {
          const notif = JSON.parse(evt.data);
          setItems((prev) => [notif, ...prev.filter((p) => p.id !== notif.id)]);
          setUnreadCount((c) => c + 1);
        } catch {
          load();
        }
      });
    } catch {
      // Fallback polling remains active below
    }

    const t = setInterval(load, 25000);
    return () => {
      clearInterval(t);
      if (es) es.close();
    };
  }, [currentUser, load]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!currentUser) return null;

  const markAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read', { method: 'PUT', body: JSON.stringify({}) });
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const markOneRead = async (notif) => {
    if (!notif || notif.isRead) return;
    try {
      await apiRequest('/api/notifications/read', {
        method: 'PUT',
        body: JSON.stringify({ notificationId: notif.id })
      });
      setItems((prev) => prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative', height: '100%', display: 'flex', alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            if (items.length === 0) setLoading(true);
            load();
          }
        }}
        className="notif-bell-btn"
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Bell size={14} />
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: '-5px',
            right: '-4px',
            minWidth: '16px',
            height: '16px',
            borderRadius: '999px',
            backgroundColor: '#2563EB',
            border: '1.5px solid #0B1220',
            color: '#fff',
            fontSize: '0.6rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 4px',
            pointerEvents: 'none'
          }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications panel"
          style={{
            position: 'absolute',
            right: '-60px',
            top: 'calc(100% + 10px)',
            width: '340px',
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: '420px',
            overflowY: 'auto',
            backgroundColor: '#0B1220',
            border: '1px solid rgba(37, 99, 235, 0.45)',
            borderRadius: '14px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.78)',
            padding: '0.85rem',
            zIndex: 9999
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', paddingBottom: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.85rem' }}>
              Notifications ({unreadCount} unread)
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              {unreadCount > 0 && (
                <button type="button" onClick={markAllRead} style={{ background: 'none', border: 'none', color: '#22D3EE', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <CheckCheck size={12} /> Mark all read
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', padding: '2px' }}>
                <X size={14} />
              </button>
            </div>
          </div>

          {loading && items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem', color: '#94A3B8', fontSize: '0.8rem' }}>
              Loading notifications...
            </div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem', color: '#64748B', fontSize: '0.8rem' }}>
              No notifications yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {items.slice(0, 15).map((n) => (
                <div
                  key={n.id}
                  onClick={() => markOneRead(n)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      markOneRead(n);
                    }
                  }}
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderRadius: '10px',
                    cursor: n.isRead ? 'default' : 'pointer',
                    backgroundColor: n.isRead ? 'rgba(255,255,255,0.02)' : 'rgba(37, 99, 235, 0.14)',
                    border: n.isRead ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(37, 99, 235, 0.35)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fff' }}>{n.title}</span>
                    {!n.isRead && (
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#22D3EE', flexShrink: 0 }} />
                    )}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#94A3B8', lineHeight: 1.4 }}>{n.message}</div>
                  <div style={{ fontSize: '0.66rem', color: '#64748B', marginTop: '0.3rem' }}>
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
