import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, GitBranch, Send, Wallet } from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

export default function EmployeeV2Panels({ activeProject, projects = [], onUpdated }) {
  const [repoUrl, setRepoUrl] = useState('');
  const [branch, setBranch] = useState('main');
  const [submissionVersion, setSubmissionVersion] = useState('v1.0.0');
  const [repoNotes, setRepoNotes] = useState('');

  const [payoutRequests, setPayoutRequests] = useState([]);
  const [payProjectId, setPayProjectId] = useState(activeProject?.id || '');
  const [milestoneStage, setMilestoneStage] = useState('REPO_APPROVED');
  const [requestedAmountInr, setRequestedAmountInr] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('UPI');
  const [upiOrAccountDetails, setUpiOrAccountDetails] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadPayoutRequests = useCallback(async () => {
    try {
      const res = await apiRequest('/api/employee/payout-requests');
      if (res?.requests) setPayoutRequests(res.requests);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadPayoutRequests();
  }, [loadPayoutRequests]);

  useEffect(() => {
    if (activeProject?.id && !payProjectId) {
      setPayProjectId(activeProject.id);
    }
  }, [activeProject?.id, payProjectId]);

  const handleSubmitRepo = async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/employee/projects/${encodeURIComponent(activeProject.id)}/repo-submit`, {
        method: 'POST',
        body: JSON.stringify({ repoUrl, branch, submissionVersion, notes: repoNotes })
      });
      setNotice(`Repository submitted (${res.submission?.verificationStatus}). Commit SHA: ${res.submission?.commitSha || 'recorded'}`);
      setRepoUrl('');
      setRepoNotes('');
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmitPayoutRequest = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/employee/payout-requests', {
        method: 'POST',
        body: JSON.stringify({
          projectId: payProjectId || activeProject?.id,
          milestoneStage,
          requestedAmountInr: requestedAmountInr ? Number(requestedAmountInr) : undefined,
          payoutMethod,
          upiOrAccountDetails,
          notes: payNotes
        })
      });
      setNotice(`Payout request ${res.request?.id} submitted for Admin authorization.`);
      setRequestedAmountInr('');
      setPayNotes('');
      await loadPayoutRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
      {/* GitHub Repository Submission & Verification */}
      <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(34,211,238,0.22)', borderRadius: '16px', padding: '1.35rem' }}>
        <h4 style={{ color: '#fff', margin: '0 0 0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <GitBranch size={16} color="#22D3EE" /> GitHub Repository Submission
        </h4>
        {error && <div style={{ padding: '0.65rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.14)', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '0.7rem' }}>{error}</div>}
        {notice && <div style={{ padding: '0.65rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.14)', color: '#6ee7b7', fontSize: '0.8rem', marginBottom: '0.7rem' }}>{notice}</div>}

        {activeProject ? (
          <form onSubmit={handleSubmitRepo} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <input required className="form-control" placeholder="https://github.com/username/repository" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <input className="form-control" placeholder="Branch (main)" value={branch} onChange={(e) => setBranch(e.target.value)} />
              <input className="form-control" placeholder="Version (v1.0.0)" value={submissionVersion} onChange={(e) => setSubmissionVersion(e.target.value)} />
            </div>
            <textarea rows={2} className="form-control" placeholder="Build notes & verification steps..." value={repoNotes} onChange={(e) => setRepoNotes(e.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm"><Send size={13} /> Verify & Submit Repository</button>
          </form>
        ) : (
          <div style={{ color: '#64748b', fontSize: '0.84rem' }}>Select an assigned project above to submit a repository.</div>
        )}

        {(activeProject?.repoSubmissions || []).length > 0 && (
          <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 700 }}>Submission History</div>
            {activeProject.repoSubmissions.map((s) => (
              <div key={s.id} style={{ padding: '0.65rem', borderRadius: '8px', backgroundColor: '#070b14', fontSize: '0.76rem', color: '#cbd5e1' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#22D3EE', fontWeight: 700 }}>
                  <span>{s.submissionVersion} • {s.verificationStatus}</span>
                  <span>{s.adminReviewStatus}</span>
                </div>
                <div>SHA: <code>{s.commitSha || 'pending'}</code></div>
                {s.adminFeedback && <div style={{ color: '#fbbf24', marginTop: '0.2rem' }}>Admin Feedback: {s.adminFeedback}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Employee Compensation Request */}
      <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
        <h4 style={{ color: '#fff', margin: '0 0 0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Wallet size={16} color="#10b981" /> Request Compensation Payout
        </h4>
        <form onSubmit={handleSubmitPayoutRequest} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1rem' }}>
          <select className="form-control" style={{ backgroundColor: '#070b14', color: '#fff' }} value={payProjectId} onChange={(e) => setPayProjectId(e.target.value)} required>
            <option value="">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.projectName} (Share: ₹{Number(p.employeeShareInr || 0).toLocaleString('en-IN')})</option>
            ))}
          </select>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <select className="form-control" style={{ backgroundColor: '#070b14', color: '#fff' }} value={milestoneStage} onChange={(e) => setMilestoneStage(e.target.value)}>
              <option value="REPO_APPROVED">Repo Approved Milestone</option>
              <option value="FINAL_CLIENT_APPROVED">Final Handover Completion</option>
              <option value="CUSTOM">Agreed Custom Milestone</option>
            </select>
            <input type="number" className="form-control" placeholder="Amount ₹ (blank = max)" value={requestedAmountInr} onChange={(e) => setRequestedAmountInr(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '0.5rem' }}>
            <select className="form-control" style={{ backgroundColor: '#070b14', color: '#fff' }} value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value)}>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank NEFT/IMPS</option>
            </select>
            <input required className="form-control" placeholder="Your UPI ID or Masked Bank Acc *" value={upiOrAccountDetails} onChange={(e) => setUpiOrAccountDetails(e.target.value)} />
          </div>
          <input className="form-control" placeholder="Milestone reference note" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
          <button type="submit" className="btn btn-primary btn-sm">Submit Payout Request</button>
        </form>

        <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 700, marginBottom: '0.4rem' }}>My Payout Requests ({payoutRequests.length})</div>
        {payoutRequests.map((r) => (
          <div key={r.id} style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', backgroundColor: '#070b14', marginBottom: '0.4rem', fontSize: '0.76rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
            <span style={{ color: '#fff' }}>₹{r.requestedAmountInr.toLocaleString('en-IN')} ({r.milestoneStage})</span>
            <span style={{ color: r.status === 'APPROVED_PAID' ? '#10b981' : '#fbbf24', fontWeight: 700 }}>
              <CheckCircle2 size={11} style={{ verticalAlign: 'middle' }} /> {r.status} {r.receiptNumber ? `(${r.receiptNumber})` : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
