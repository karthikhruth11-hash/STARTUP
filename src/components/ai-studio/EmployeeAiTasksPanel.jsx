import React, { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, Sparkles, UploadCloud } from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { readFilesForUpload } from '../lifecycle/attachmentHelpers';

export default function EmployeeAiTasksPanel({ currentUserEmail }) {
  const [aiRequests, setAiRequests] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [promptDrafts, setPromptDrafts] = useState('');
  const [editingNotes, setEditingNotes] = useState('');
  const [progressPercent, setProgressPercent] = useState(50);
  const [verLabel, setVerLabel] = useState('Employee Draft');
  const [verNotes, setVerNotes] = useState('');
  const [verFiles, setVerFiles] = useState([]);
  const [submitForReview, setSubmitForReview] = useState(false);

  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAiTasks = useCallback(async () => {
    try {
      const res = await apiRequest('/api/ai-studio/requests', { method: 'GET' });
      const list = res.requests || [];
      setAiRequests(list);
      setSelectedId((prev) => (prev && list.some((r) => r.id === prev) ? prev : list[0]?.id || ''));
    } catch (err) {
      setError(err.message || 'Could not load assigned AI requests.');
    }
  }, []);

  useEffect(() => {
    loadAiTasks();
  }, [loadAiTasks]);

  const active = aiRequests.find((r) => r.id === selectedId) || aiRequests[0] || null;

  useEffect(() => {
    if (!active) return;
    setPromptDrafts(active.workspace?.promptDrafts || '');
    setEditingNotes(active.workspace?.editingNotes || '');
    setProgressPercent(Number(active.progressPercent || 40));
  }, [active]);

  const loadChat = useCallback(async (id) => {
    if (!id) return;
    try {
      const res = await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(id)}/messages/ADMIN_EMPLOYEE`, { method: 'GET' });
      setMessages(res.messages || []);
    } catch {
      setMessages([]);
    }
  }, []);

  useEffect(() => {
    if (active?.id) loadChat(active.id);
  }, [active?.id, loadChat]);

  const handleSaveWork = async (e) => {
    e.preventDefault();
    if (!active) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(active.id)}/workspace`, {
        method: 'POST',
        body: {
          promptDrafts,
          editingNotes,
          progressPercent: Number(progressPercent),
          submitForReview,
          newVersion:
            verFiles.length > 0 || verNotes.trim()
              ? { label: verLabel, notes: verNotes, files: verFiles }
              : undefined
        }
      });
      setVerFiles([]);
      setVerNotes('');
      setNotice(submitForReview ? 'AI deliverable submitted to Admin for review!' : 'AI workspace progress saved.');
      await loadAiTasks();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!active || !chatText.trim()) return;
    setError('');
    try {
      await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(active.id)}/messages/ADMIN_EMPLOYEE`, {
        method: 'POST',
        body: { body: chatText }
      });
      setChatText('');
      await loadChat(active.id);
    } catch (err) {
      setError(err.message);
    }
  };

  if (aiRequests.length === 0) {
    return (
      <div style={{ padding: '2.5rem', textAlign: 'center', backgroundColor: '#0c111e', borderRadius: '16px', color: '#94a3b8' }}>
        No AI Studio tasks are assigned to you yet.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {error && <div style={{ padding: '0.7rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem' }}>{error}</div>}
      {notice && <div style={{ padding: '0.7rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem' }}>{notice}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {aiRequests.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedId(r.id)}
            className={r.id === active?.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
          >
            <Sparkles size={13} /> {r.id} ({r.status})
          </button>
        ))}
      </div>

      {active && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
          <form onSubmit={handleSaveWork} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ color: '#22D3EE', margin: 0 }}>{active.id} — Assigned AI Task</h4>
            <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
              <div><strong>Categories:</strong> {(active.selectedCategories || []).join(', ')}</div>
              <div><strong>Approved Brief:</strong> {active.problemOrGoal}</div>
              <div><strong>Tools:</strong> {(active.selectedTools || []).join(', ') || 'Pending tool note'}</div>
              {active.adminInstructions && (
                <div style={{ marginTop: '0.45rem', padding: '0.6rem', borderRadius: '8px', backgroundColor: 'rgba(37,99,235,0.12)', color: '#bfdbfe' }}>
                  <strong>Admin Instructions:</strong> {active.adminInstructions}
                </div>
              )}
            </div>
            <textarea rows={3} className="form-control" placeholder="Prompt drafts & workflow notes..." value={promptDrafts} onChange={(e) => setPromptDrafts(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <textarea rows={2} className="form-control" placeholder="Editing / output notes..." value={editingNotes} onChange={(e) => setEditingNotes(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <div>
              <label style={{ fontSize: '0.76rem', color: '#94a3b8' }}>Progress ({progressPercent}%)</label>
              <input type="range" min={0} max={95} value={progressPercent} onChange={(e) => setProgressPercent(Number(e.target.value))} style={{ width: '100%' }} />
            </div>
            <input type="text" className="form-control" placeholder="New version label" value={verLabel} onChange={(e) => setVerLabel(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <input type="text" className="form-control" placeholder="Version notes" value={verNotes} onChange={(e) => setVerNotes(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', alignSelf: 'flex-start', gap: '0.35rem' }}>
              <UploadCloud size={14} /> Attach Deliverable Draft ({verFiles.length})
              <input
                type="file"
                multiple
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const { files } = await readFilesForUpload(e.target.files, 6, 8 * 1024 * 1024);
                  setVerFiles(files);
                }}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#a7f3d0', fontSize: '0.82rem' }}>
              <input type="checkbox" checked={submitForReview} onChange={(e) => setSubmitForReview(e.target.checked)} />
              Mark Ready & Submit to Admin Review
            </label>
            <button type="submit" className="btn btn-primary btn-sm"><Send size={14} /> Save AI Work Update</button>
          </form>

          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ color: '#fff', margin: 0 }}>
              <MessageSquare size={15} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
              Private Internal AI Chat (You ↔ Admin)
            </h4>
            <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Strictly isolated from client view ({currentUserEmail}).</div>
            <div style={{ flex: 1, maxHeight: '260px', overflowY: 'auto', padding: '0.6rem', backgroundColor: '#070b14', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {messages.map((m) => (
                <div key={m.id} style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                  <strong style={{ color: '#22D3EE' }}>{m.senderName}:</strong> {m.body}
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.45rem' }}>
              <input type="text" className="form-control" placeholder="Message Administrator..." value={chatText} onChange={(e) => setChatText(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <button type="submit" className="btn btn-primary btn-sm"><Send size={14} /></button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
