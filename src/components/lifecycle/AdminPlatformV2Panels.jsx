import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Database,
  GitBranch,
  LifeBuoy,
  RefreshCw,
  Shield,
  Sliders,
  Sparkles,
  UploadCloud,
  Wallet
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import ProjectPrivateChat from './ProjectPrivateChat';

export default function AdminPlatformV2Panels({ currentUser }) {
  const [section, setSection] = useState('consultancy');
  const [entryCfg, setEntryCfg] = useState({
    standardChatEnabled: true,
    standardChatFeeInr: 1,
    standardChatEligibility: '',
    advancedConsultancyEnabled: true,
    advancedConsultancyFeeInr: 100,
    advancedConsultancyEligibility: ''
  });
  const [bookings, setBookings] = useState([]);
  const [projects, setProjects] = useState([]);
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);
  const [users, setUsers] = useState([]);
  const [backups, setBackups] = useState([]);
  const [dbHealth, setDbHealth] = useState(null);
  const [optimizingDb, setOptimizingDb] = useState(false);

  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [repoFeedback, setRepoFeedback] = useState({});
  const [txRefs, setTxRefs] = useState({});
  const [supportReplies, setSupportReplies] = useState({});
  const [draftingTicketId, setDraftingTicketId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [cfgR, bookR, prjR, pReqR, supR, usrR, bkpR, dbhR] = await Promise.all([
        apiRequest('/api/lifecycle/entry-options'),
        apiRequest('/api/consultancy/bookings'),
        apiRequest('/api/lifecycle/projects'),
        apiRequest('/api/employee/payout-requests'),
        apiRequest('/api/support/tickets'),
        apiRequest('/api/admin/users'),
        apiRequest('/api/admin/system/backups'),
        apiRequest('/api/admin/system/db-health').catch(() => null)
      ]);
      if (cfgR?.config) setEntryCfg(cfgR.config);
      setBookings(bookR?.bookings || []);
      setProjects(prjR?.projects || []);
      setPayoutRequests(pReqR?.requests || []);
      setSupportTickets(supR?.tickets || []);
      setUsers(usrR?.users || []);
      setBackups(bkpR?.backups || []);
      if (dbhR?.health) setDbHealth(dbhR.health);
      if (bookR?.bookings?.length && !selectedBookingId) {
        setSelectedBookingId(bookR.bookings[0].id);
      }
    } catch (err) {
      setError(err.message || 'Could not load Admin V2 controls.');
    }
  }, [selectedBookingId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const saveEntryConfig = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/lifecycle/entry-options', {
        method: 'PUT',
        body: JSON.stringify(entryCfg)
      });
      setNotice('Entry & Consultancy fees updated cleanly.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const verifyBookingPayment = async (bookingId, adminAction) => {
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/consultancy/verify-payment', {
        method: 'POST',
        body: JSON.stringify({ bookingId, adminAction })
      });
      setNotice(`Booking ${bookingId} marked ${adminAction}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReviewRepo = async (submissionId, decision, clientVisible) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/lifecycle/repo-submissions/${encodeURIComponent(submissionId)}/review`, {
        method: 'PUT',
        body: JSON.stringify({ decision, feedback: repoFeedback[submissionId] || '', clientVisible })
      });
      setNotice(`Repository ${submissionId} updated (${decision}).`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTransferRepo = async (submissionId) => {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/lifecycle/repo-submissions/${encodeURIComponent(submissionId)}/transfer`, {
        method: 'POST',
        body: JSON.stringify({ mode: 'IMPORT_PRESERVE_HISTORY', clientVisible: true })
      });
      setNotice(`Repository transferred: ${res.transferResult?.companyRepoUrl}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeployVercel = async (projectId, repoOwner, repoName, branch) => {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/admin/lifecycle/projects/${encodeURIComponent(projectId)}/vercel-deploy`, {
        method: 'POST',
        body: JSON.stringify({ githubOwner: repoOwner, githubRepo: repoName, branch })
      });
      setNotice(`Vercel Deployment triggered: ${res.deployment?.previewUrl}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReviewPayoutReq = async (reqId, action) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/lifecycle/payout-requests/${encodeURIComponent(reqId)}/review`, {
        method: 'PUT',
        body: JSON.stringify({
          action,
          confirmed: true,
          transactionReference: txRefs[reqId] || ''
        })
      });
      setNotice(`Employee payout request ${reqId} ${action} processed.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateTicket = async (ticketId, status) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/support/tickets/${encodeURIComponent(ticketId)}`, {
        method: 'PUT',
        body: JSON.stringify({ status, adminResponse: supportReplies[ticketId] || '' })
      });
      setNotice(`Support ticket ${ticketId} marked ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleUserStatus = async (u) => {
    const nextStatus = u.status === 'Suspended' ? 'Active' : 'Suspended';
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}/access-status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus, reason: `Updated by ${currentUser.email}` })
      });
      setNotice(`User ${u.email} status set to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateBackup = async () => {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/admin/system/backups', { method: 'POST', body: JSON.stringify({ label: 'admin' }) });
      setNotice(`Verified SQLite hot backup created: ${res.backup?.fileName} (SHA-256 recorded).`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOptimizeDatabase = async () => {
    setError('');
    setNotice('');
    setOptimizingDb(true);
    try {
      const res = await apiRequest('/api/admin/system/db-optimize', {
        method: 'POST',
        body: JSON.stringify({ cleanDuplicates: true, cleanStaleOtps: true, cleanExpiredSessions: true, runVacuum: true })
      });
      const r = res.cleanupReport || {};
      setNotice(
        `Database optimized cleanly! Backup: ${res.backup?.fileName} | Duplicates removed: ${r.duplicatesRemoved || 0} | Stale OTPs removed: ${r.staleOtpsRemoved || 0} | WAL checkpoint + ANALYZE + VACUUM completed.`
      );
      if (res.healthAfter) setDbHealth(res.healthAfter);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setOptimizingDb(false);
    }
  };

  const activeBooking = bookings.find((b) => b.id === selectedBookingId) || bookings[0] || null;
  const allRepoSubs = projects.flatMap((p) => (p.repoSubmissions || []).map((s) => ({ ...s, projectName: p.projectName })));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: '1.35rem', margin: 0 }}>Platform Controls: ₹1/₹100 Entry, GitHub/Vercel, Payout Requests & Backups</h2>
          <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: '0.2rem 0 0' }}>
            Owner-exclusive operations ({currentUser?.email})
          </p>
        </div>
        <button type="button" onClick={loadAll} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {[
          { id: 'consultancy', label: `1. Entry Fees & Consultancy (${bookings.length})`, icon: Sliders },
          { id: 'repos', label: `2. GitHub Repos & Vercel (${allRepoSubs.length})`, icon: GitBranch },
          { id: 'payout-requests', label: `3. Employee Payout Requests (${payoutRequests.filter((r) => r.status === 'PENDING').length})`, icon: Wallet },
          { id: 'support-access', label: `4. Support (${supportTickets.length}) & Access Control`, icon: LifeBuoy },
          { id: 'backups', label: `5. SQLite Backups (${backups.length})`, icon: Database }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={section === t.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              style={{ gap: '0.35rem' }}
            >
              <Icon size={13} /> {t.label}
            </button>
          );
        })}
      </div>

      {error && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem' }}>{error}</div>}
      {notice && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem' }}>{notice}</div>}

      {/* SECTION 1: ENTRY ACCESS CONFIG & CONSULTANCY BOOKINGS */}
      {section === 'consultancy' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
          <form onSubmit={saveEntryConfig} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <h4 style={{ color: '#fff', margin: 0 }}>Configure Customer Entry Pricing & Eligibility</h4>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#cbd5e1', fontSize: '0.82rem' }}>
              <input type="checkbox" checked={entryCfg.standardChatEnabled} onChange={(e) => setEntryCfg((p) => ({ ...p, standardChatEnabled: e.target.checked }))} />
              Enable Option A: Standard Project Chat
            </label>
            <input type="number" min={1} className="form-control" value={entryCfg.standardChatFeeInr} onChange={(e) => setEntryCfg((p) => ({ ...p, standardChatFeeInr: Number(e.target.value) }))} placeholder="Standard Chat Fee (₹)" />
            <input type="text" className="form-control" value={entryCfg.standardChatEligibility} onChange={(e) => setEntryCfg((p) => ({ ...p, standardChatEligibility: e.target.value }))} placeholder="Eligibility description" />

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#cbd5e1', fontSize: '0.82rem', marginTop: '0.4rem' }}>
              <input type="checkbox" checked={entryCfg.advancedConsultancyEnabled} onChange={(e) => setEntryCfg((p) => ({ ...p, advancedConsultancyEnabled: e.target.checked }))} />
              Enable Option B: Advanced Consultancy
            </label>
            <input type="number" min={1} className="form-control" value={entryCfg.advancedConsultancyFeeInr} onChange={(e) => setEntryCfg((p) => ({ ...p, advancedConsultancyFeeInr: Number(e.target.value) }))} placeholder="Advanced Consultancy Fee (₹)" />
            <input type="text" className="form-control" value={entryCfg.advancedConsultancyEligibility} onChange={(e) => setEntryCfg((p) => ({ ...p, advancedConsultancyEligibility: e.target.value }))} placeholder="Eligibility description" />
            <button type="submit" className="btn btn-primary btn-sm">Save Entry Access Settings</button>
          </form>

          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ color: '#fff', margin: 0 }}>Paid Consultancy Bookings ({bookings.length})</h4>
            {bookings.map((b) => (
              <div key={b.id} style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: '#070b14', border: b.id === activeBooking?.id ? '1px solid #2563EB' : '1px solid rgba(255,255,255,0.08)', fontSize: '0.8rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <button type="button" onClick={() => setSelectedBookingId(b.id)} style={{ background: 'none', border: 'none', color: '#22D3EE', fontWeight: 700, cursor: 'pointer', padding: 0 }}>
                    {b.id} • {b.clientName} (₹{b.feeInr} {b.optionType})
                  </button>
                  <span className="badge badge-primary">{b.paymentStatus}</span>
                </div>
                {b.utrNumber && <div style={{ color: '#94a3b8', marginTop: '0.25rem' }}>UTR: {b.utrNumber}</div>}
                {b.paymentStatus !== 'VERIFIED' && (
                  <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.45rem' }}>
                    <button type="button" onClick={() => verifyBookingPayment(b.id, 'APPROVE')} className="btn btn-primary btn-sm">Verify & Unlock</button>
                    <button type="button" onClick={() => verifyBookingPayment(b.id, 'REJECT')} className="btn btn-outline btn-sm" style={{ color: '#fca5a5' }}>Reject</button>
                  </div>
                )}
              </div>
            ))}
            {activeBooking?.chatUnlocked && (
              <ProjectPrivateChat
                projectId={activeBooking.id}
                channelType="CLIENT_ADMIN"
                title={`Consultation Room (${activeBooking.clientName})`}
                currentUserEmail={currentUser.email}
              />
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: REPOSITORIES & VERCEL */}
      {section === 'repos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {allRepoSubs.length === 0 ? (
            <div style={{ padding: '2rem', backgroundColor: '#0c111e', borderRadius: '14px', color: '#94a3b8' }}>No employee GitHub repository submissions yet.</div>
          ) : (
            allRepoSubs.map((sub) => (
              <div key={sub.id} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.2rem', fontSize: '0.82rem', color: '#cbd5e1' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.4rem' }}>
                  <strong style={{ color: '#22D3EE' }}>{sub.id} • {sub.projectName} ({sub.submissionVersion})</strong>
                  <span className="badge badge-primary">{sub.adminReviewStatus} • Transfer: {sub.transferStatus}</span>
                </div>
                <div>Repo: <a href={sub.repoUrl} target="_blank" rel="noreferrer" style={{ color: '#93c5fd' }}>{sub.repoUrl}</a> ({sub.branch}) • SHA: <code>{sub.commitSha || 'N/A'}</code> • Verification: <strong>{sub.verificationStatus}</strong></div>
                {sub.companyRepoUrl && <div style={{ color: '#10b981', marginTop: '0.25rem' }}>Company Repo: {sub.companyRepoUrl}</div>}
                {sub.vercelPreviewUrl && <div style={{ color: '#38bdf8', marginTop: '0.25rem' }}>Vercel Preview: {sub.vercelPreviewUrl}</div>}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.65rem' }}>
                  <input className="form-control" style={{ flex: 1, minWidth: '200px' }} placeholder="Admin code review feedback..." value={repoFeedback[sub.id] ?? sub.adminFeedback ?? ''} onChange={(e) => setRepoFeedback((p) => ({ ...p, [sub.id]: e.target.value }))} />
                  <button type="button" onClick={() => handleReviewRepo(sub.id, 'APPROVED', false)} className="btn btn-primary btn-sm">Approve Repo</button>
                  <button type="button" onClick={() => handleReviewRepo(sub.id, 'APPROVED', true)} className="btn btn-secondary btn-sm">Approve & Share w/ Client</button>
                  <button type="button" onClick={() => handleReviewRepo(sub.id, 'REVISION_REQUESTED', false)} className="btn btn-outline btn-sm" style={{ color: '#fca5a5' }}>Request Revision</button>
                  <button type="button" onClick={() => handleTransferRepo(sub.id)} className="btn btn-secondary btn-sm">Transfer to Company Org</button>
                  <button type="button" onClick={() => handleDeployVercel(sub.projectId, sub.repoOwner, sub.repoName, sub.branch)} className="btn btn-secondary btn-sm">
                    <UploadCloud size={12} /> Trigger Vercel Deploy
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 3: EMPLOYEE PAYOUT REQUESTS */}
      {section === 'payout-requests' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {payoutRequests.length === 0 ? (
            <div style={{ padding: '2rem', backgroundColor: '#0c111e', borderRadius: '14px', color: '#94a3b8' }}>No employee payout requests yet.</div>
          ) : (
            payoutRequests.map((req) => (
              <div key={req.id} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1.15rem', fontSize: '0.82rem', color: '#cbd5e1' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong style={{ color: '#fff' }}>{req.id} • {req.employeeEmail} • ₹{req.requestedAmountInr.toLocaleString('en-IN')} ({req.milestoneStage})</strong>
                  <span className="badge badge-primary">{req.status}</span>
                </div>
                <div style={{ color: '#94a3b8', marginTop: '0.25rem' }}>Method: {req.payoutMethod} ({req.payoutDetailsMasked})</div>
                {req.status === 'PENDING' && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                    <input className="form-control" style={{ maxWidth: '240px' }} placeholder="Bank / UPI Transaction Ref *" value={txRefs[req.id] || ''} onChange={(e) => setTxRefs((p) => ({ ...p, [req.id]: e.target.value }))} />
                    <button type="button" onClick={() => handleReviewPayoutReq(req.id, 'APPROVE')} className="btn btn-primary btn-sm">Approve & Mark Paid</button>
                    <button type="button" onClick={() => handleReviewPayoutReq(req.id, 'REJECT')} className="btn btn-outline btn-sm" style={{ color: '#fca5a5' }}>Reject</button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 4: SUPPORT TICKETS & CUSTOMER ACCESS CONTROL */}
      {section === 'support-access' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ color: '#fff', margin: 0 }}>Customer Support & Complaint Queue ({supportTickets.length})</h4>
            {supportTickets.map((t) => (
              <div key={t.id} style={{ padding: '0.8rem', borderRadius: '10px', backgroundColor: '#070b14', fontSize: '0.8rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#22D3EE', fontWeight: 700 }}>
                  <span>{t.id} • {t.clientName}</span>
                  <span>{t.status}</span>
                </div>
                <div style={{ color: '#fff', fontWeight: 600, margin: '0.2rem 0' }}>{t.subject}</div>
                <div style={{ color: '#94a3b8', marginBottom: '0.5rem' }}>{t.description}</div>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <input className="form-control" style={{ flex: 1 }} placeholder="Admin response..." value={supportReplies[t.id] ?? t.adminResponse ?? ''} onChange={(e) => setSupportReplies((p) => ({ ...p, [t.id]: e.target.value }))} />
                  <button
                    type="button"
                    disabled={draftingTicketId === t.id}
                    onClick={async () => {
                      setDraftingTicketId(t.id);
                      try {
                        const ai = await apiRequest('/api/public/ai-concierge', {
                          method: 'POST',
                          body: JSON.stringify({
                            channel: 'customer_support',
                            customerName: t.clientName,
                            customerEmail: t.clientEmail,
                            threadId: `admin_ticket_${t.id}`,
                            message: `Customer ${t.clientName} opened support ticket ${t.id} (${t.priority} / ${t.category}): Subject "${t.subject}". Message: "${t.description}". Draft a warm, helpful human reply as KARVAN Sole Founder & Support.`
                          })
                        });
                        if (ai?.reply) setSupportReplies((p) => ({ ...p, [t.id]: ai.reply }));
                      } catch (err) {
                        setError(err.message || 'Could not draft AI reply.');
                      } finally {
                        setDraftingTicketId('');
                      }
                    }}
                    className="btn btn-outline btn-sm"
                    style={{ gap: '0.25rem' }}
                  >
                    <Sparkles size={12} /> {draftingTicketId === t.id ? 'Drafting...' : 'AI Draft'}
                  </button>
                  <button type="button" onClick={() => handleUpdateTicket(t.id, 'IN_PROGRESS')} className="btn btn-secondary btn-sm">In Progress</button>
                  <button type="button" onClick={() => handleUpdateTicket(t.id, 'RESOLVED')} className="btn btn-primary btn-sm">Resolve</button>
                </div>
              </div>
            ))}
          </div>

          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <h4 style={{ color: '#fff', margin: 0 }}><Shield size={15} color="#22D3EE" style={{ verticalAlign: 'middle' }} /> User Access Management</h4>
            {users.map((u) => (
              <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.65rem', borderRadius: '8px', backgroundColor: '#070b14', fontSize: '0.78rem', gap: '0.5rem' }}>
                <div>
                  <strong style={{ color: '#fff' }}>{u.name}</strong> ({u.role})
                  <div style={{ color: '#64748b' }}>{u.email} • {u.status}</div>
                </div>
                {u.role !== 'ADMIN' && (
                  <button type="button" onClick={() => handleToggleUserStatus(u)} className="btn btn-outline btn-sm" style={{ color: u.status === 'Suspended' ? '#6ee7b7' : '#fca5a5' }}>
                    {u.status === 'Suspended' ? 'Reactivate' : 'Suspend Access'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 5: DATABASE HEALTH INSPECTOR, OPTIMIZER & HOT BACKUPS */}
      {section === 'backups' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {dbHealth && (
            <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(34,211,238,0.2)', borderRadius: '16px', padding: '1.35rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.6rem' }}>
                <div>
                  <h4 style={{ color: '#fff', margin: 0 }}>SQLite Database Health & Schema Telemetry</h4>
                  <div style={{ color: '#94a3b8', fontSize: '0.78rem', marginTop: '0.2rem' }}>
                    Integrity: <strong style={{ color: dbHealth.integrityStatus === 'ok' ? '#10b981' : '#ef4444' }}>{String(dbHealth.integrityStatus).toUpperCase()}</strong> •
                    FK Violations: <strong>{dbHealth.foreignKeyViolations}</strong> •
                    Journal: <strong>{String(dbHealth.pragmas?.journalMode).toUpperCase()}</strong> •
                    Busy Timeout: <strong>{dbHealth.pragmas?.busyTimeoutMs}ms</strong>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={optimizingDb}
                  onClick={handleOptimizeDatabase}
                  className="btn btn-primary btn-sm"
                >
                  {optimizingDb ? 'Optimizing...' : 'Backup, Clean & Optimize DB'}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem', marginBottom: '1rem' }}>
                <div style={{ padding: '0.7rem', borderRadius: '10px', backgroundColor: '#070b14', fontSize: '0.78rem' }}>
                  <div style={{ color: '#94a3b8' }}>Tables / Indexes</div>
                  <strong style={{ color: '#fff', fontSize: '1rem' }}>{dbHealth.totalTables} / {dbHealth.totalIndexes}</strong>
                </div>
                <div style={{ padding: '0.7rem', borderRadius: '10px', backgroundColor: '#070b14', fontSize: '0.78rem' }}>
                  <div style={{ color: '#94a3b8' }}>DB + WAL Size</div>
                  <strong style={{ color: '#22D3EE', fontSize: '1rem' }}>{Math.round((dbHealth.sizeBytes + dbHealth.walSizeBytes) / 1024)} KB</strong>
                </div>
                <div style={{ padding: '0.7rem', borderRadius: '10px', backgroundColor: '#070b14', fontSize: '0.78rem' }}>
                  <div style={{ color: '#94a3b8' }}>Duplicate Enquiries</div>
                  <strong style={{ color: dbHealth.cleanliness?.duplicateEnquiriesCount > 0 ? '#fbbf24' : '#10b981', fontSize: '1rem' }}>
                    {dbHealth.cleanliness?.duplicateEnquiriesCount ?? 0}
                  </strong>
                </div>
                <div style={{ padding: '0.7rem', borderRadius: '10px', backgroundColor: '#070b14', fontSize: '0.78rem' }}>
                  <div style={{ color: '#94a3b8' }}>Stale OTP / Expired Sessions</div>
                  <strong style={{ color: (dbHealth.cleanliness?.staleOtpChallengesCount || 0) > 0 ? '#fbbf24' : '#10b981', fontSize: '1rem' }}>
                    {(dbHealth.cleanliness?.staleOtpChallengesCount ?? 0)} / {(dbHealth.cleanliness?.expiredSessionsCount ?? 0)}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {(dbHealth.nonEmptyTables || []).map((t) => (
                  <span key={t.table} style={{ padding: '0.28rem 0.55rem', borderRadius: '8px', backgroundColor: '#070b14', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.73rem', color: '#cbd5e1' }}>
                    {t.table}: <strong style={{ color: '#fff' }}>{t.rows}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.6rem' }}>
              <h4 style={{ color: '#fff', margin: 0 }}>SQLite WAL Atomic Backups & SHA-256 Verification</h4>
              <button type="button" onClick={handleCreateBackup} className="btn btn-primary btn-sm">Create Verified Hot Backup</button>
            </div>
            {backups.map((b) => (
              <div key={b.fileName} style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: '#070b14', marginBottom: '0.5rem', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <strong style={{ color: '#22D3EE' }}>{b.fileName}</strong>
                  <div style={{ color: '#94a3b8' }}>Size: {Math.round(b.sizeBytes / 1024)} KB • SHA-256: <code>{b.sha256.slice(0, 16)}...</code></div>
                </div>
                <span style={{ color: b.checksumVerified ? '#10b981' : '#fbbf24', fontWeight: 700 }}>
                  <CheckCircle2 size={13} style={{ verticalAlign: 'middle' }} /> {b.checksumVerified ? 'Integrity Verified' : 'Unverified'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
