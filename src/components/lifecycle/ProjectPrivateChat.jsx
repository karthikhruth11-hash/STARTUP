import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Lock, Send, Paperclip, CheckCheck, RefreshCw, Radio } from 'lucide-react';
import { apiRequest, getAuthToken } from '../../utils/apiClient';
import { readFilesForUpload } from './attachmentHelpers';

export default function ProjectPrivateChat({ projectId, channelType, title, currentUserEmail }) {
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);
  const [error, setError] = useState('');
  const typingTimerRef = useRef(null);
  const listBottomRef = useRef(null);

  const loadMessages = useCallback(async () => {
    if (!projectId || !channelType) return;
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(projectId)}/messages/${encodeURIComponent(channelType)}`);
      if (res?.success && Array.isArray(res.messages)) {
        setMessages(res.messages);
        setError('');
      }
    } catch (err) {
      setError(err.message || 'Unable to load conversation.');
    }
  }, [projectId, channelType]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    if (!projectId || !channelType) return undefined;
    const token = getAuthToken();
    const streamUrl = token ? `/api/lifecycle/stream?token=${encodeURIComponent(token)}` : '/api/lifecycle/stream';
    let es = null;
    try {
      es = new EventSource(streamUrl, { withCredentials: true });
      es.addEventListener('connected', () => setLiveConnected(true));
      es.addEventListener('chat:message', (evt) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.projectId === projectId && payload.channelType === channelType && payload.message) {
            setMessages((prev) => (prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]));
            // Mark read automatically if message came from peer while viewer has panel mounted
            if (String(payload.message.senderEmail || '').toLowerCase() !== String(currentUserEmail || '').toLowerCase()) {
              loadMessages();
            }
          }
        } catch {
          // ignore
        }
      });
      es.addEventListener('chat:read', (evt) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.projectId === projectId && payload.channelType === channelType) {
            setMessages((prev) => prev.map((m) => ({ ...m, isRead: true, readAt: m.readAt || payload.readAt })));
          }
        } catch {
          // ignore
        }
      });
      es.addEventListener('chat:typing', (evt) => {
        try {
          const payload = JSON.parse(evt.data);
          if (
            payload.projectId === projectId &&
            payload.channelType === channelType &&
            String(payload.senderEmail || '').toLowerCase() !== String(currentUserEmail || '').toLowerCase()
          ) {
            setPeerTyping(payload.isTyping ? `${payload.senderName || 'Partner'} is typing...` : '');
          }
        } catch {
          // ignore
        }
      });
      es.onerror = () => setLiveConnected(false);
    } catch {
      setLiveConnected(false);
    }
    return () => {
      if (es) es.close();
      setLiveConnected(false);
    };
  }, [projectId, channelType, currentUserEmail, loadMessages]);

  useEffect(() => {
    if (listBottomRef.current) {
      listBottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length]);

  const emitTypingSignal = (isTyping) => {
    if (!projectId || !channelType) return;
    apiRequest('/api/lifecycle/typing', {
      method: 'POST',
      body: JSON.stringify({ projectId, channelType, isTyping })
    }).catch(() => {});
  };

  const handleBodyChange = (val) => {
    setBody(val);
    emitTypingSignal(Boolean(val.trim()));
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => emitTypingSignal(false), 2000);
  };

  const handleAttach = async (e) => {
    const { files, errors } = await readFilesForUpload(e.target.files, 4);
    if (errors.length) setError(errors.join(' '));
    setAttachments((p) => [...p, ...files].slice(0, 4));
    e.target.value = '';
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!body.trim() && attachments.length === 0) return;
    setSending(true);
    setError('');
    emitTypingSignal(false);
    try {
      const res = await apiRequest(`/api/lifecycle/projects/${encodeURIComponent(projectId)}/messages/${encodeURIComponent(channelType)}`, {
        method: 'POST',
        body: JSON.stringify({ body: body.trim(), attachments })
      });
      if (res?.success && res.message) {
        setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
        setBody('');
        setAttachments([]);
      }
    } catch (err) {
      setError(err.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '14px', padding: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', paddingBottom: '0.65rem', borderBottom: '1px solid rgba(255,255,255,0.08)', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Lock size={15} color="#22D3EE" />
          <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.92rem' }}>{title}</span>
          <span style={{ fontSize: '0.68rem', color: liveConnected ? '#10b981' : '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
            <Radio size={10} /> {liveConnected ? 'Live' : 'Sync'}
          </span>
        </div>
        <button type="button" onClick={loadMessages} className="btn btn-secondary btn-sm" style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem', gap: '0.3rem' }}>
          <RefreshCw size={12} /> Sync
        </button>
      </div>

      {error && (
        <div style={{ padding: '0.6rem 0.85rem', backgroundColor: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', borderRadius: '8px', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
          {error}
        </div>
      )}

      <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '0.85rem', paddingRight: '0.25rem' }}>
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '1.75rem 1rem', color: '#64748b', fontSize: '0.83rem' }}>
            End-to-end server-isolated private channel. No messages yet.
          </div>
        ) : (
          messages.map((m) => {
            const isSelf = String(m.senderEmail || '').toLowerCase() === String(currentUserEmail || '').toLowerCase();
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isSelf ? 'flex-end' : 'flex-start',
                  maxWidth: '82%',
                  backgroundColor: isSelf ? '#1D4ED8' : '#111827',
                  border: isSelf ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '12px',
                  padding: '0.65rem 0.9rem',
                  color: '#fff',
                  fontSize: '0.84rem'
                }}
              >
                <div style={{ fontSize: '0.7rem', color: isSelf ? '#BFDBFE' : '#22D3EE', fontWeight: 700, marginBottom: '0.25rem' }}>
                  {m.senderName} ({m.senderRole})
                </div>
                {m.body && <div style={{ lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{m.body}</div>}
                {m.attachments?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.45rem' }}>
                    {m.attachments.map((att, idx) => (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        {String(att.type || '').startsWith('image/') && att.dataUrl && (
                          <img src={att.dataUrl} alt={att.name} style={{ maxWidth: '180px', maxHeight: '120px', borderRadius: '6px', objectFit: 'cover' }} />
                        )}
                        <a href={att.dataUrl} download={att.name} style={{ fontSize: '0.72rem', color: '#93C5FD', textDecoration: 'underline' }}>
                          📎 {att.name}
                        </a>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.35rem', marginTop: '0.3rem', fontSize: '0.66rem', color: 'rgba(255,255,255,0.6)' }}>
                  <span>{new Date(m.createdAt).toLocaleTimeString()}</span>
                  {isSelf && <CheckCheck size={12} color={m.isRead ? '#22D3EE' : 'rgba(255,255,255,0.5)'} title={m.isRead ? 'Read' : 'Sent'} />}
                </div>
              </div>
            );
          })
        )}
        <div ref={listBottomRef} />
      </div>

      {peerTyping && (
        <div style={{ fontSize: '0.74rem', color: '#22D3EE', marginBottom: '0.45rem', fontStyle: 'italic' }}>
          {peerTyping}
        </div>
      )}

      {attachments.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
          {attachments.map((a, i) => (
            <span key={i} style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', backgroundColor: 'rgba(34,211,238,0.12)', borderRadius: '6px', color: '#22D3EE' }}>
              {a.name}
            </span>
          ))}
        </div>
      )}

      <form onSubmit={handleSend} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', padding: '0.55rem' }} title="Attach file or image">
          <Paperclip size={15} />
          <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.zip,.docx" style={{ display: 'none' }} onChange={handleAttach} />
        </label>
        <input
          type="text"
          className="form-control"
          placeholder="Write a private message..."
          value={body}
          onChange={(e) => handleBodyChange(e.target.value)}
        />
        <button type="submit" disabled={sending} className="btn btn-primary btn-sm" style={{ padding: '0.55rem 0.95rem', gap: '0.35rem' }}>
          <Send size={14} /> Send
        </button>
      </form>
    </div>
  );
}
