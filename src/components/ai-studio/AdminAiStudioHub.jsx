import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Copy,
  Cpu,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Users,
  Wrench
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import { readFilesForUpload } from '../lifecycle/attachmentHelpers';

export default function AdminAiStudioHub({ currentUser }) {
  const [subTab, setSubTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [tools, setTools] = useState([]);
  const [prompts, setPrompts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Review / Quote form state
  const [feasibilityNotes, setFeasibilityNotes] = useState('');
  const [selectedToolsStr, setSelectedToolsStr] = useState('');
  const [estimatedHours, setEstimatedHours] = useState(4);
  const [serviceChargeInr, setServiceChargeInr] = useState(2500);
  const [externalToolCostInr, setExternalToolCostInr] = useState(0);
  const [paymentTerms, setPaymentTerms] = useState('PARTIAL_ADVANCE');
  const [advancePercent, setAdvancePercent] = useState(50);
  const [limitationsNotice, setLimitationsNotice] = useState('AI outputs depend on source asset quality and third-party model constraints.');

  // Assign employee state
  const [assignEmpId, setAssignEmpId] = useState('');
  const [adminInstructions, setAdminInstructions] = useState('');

  // Troubleshooting form state
  const [trStatus, setTrStatus] = useState('Investigating');
  const [trRepro, setTrRepro] = useState('');
  const [trCause, setTrCause] = useState('');
  const [trActions, setTrActions] = useState('');
  const [trSolution, setTrSolution] = useState('');
  const [trResult, setTrResult] = useState('');
  const [trConfirmed, setTrConfirmed] = useState(false);
  const [trFiles, setTrFiles] = useState([]);

  // Creative workspace form state
  const [wsPrompts, setWsPrompts] = useState('');
  const [wsEditingNotes, setWsEditingNotes] = useState('');
  const [wsLimitations, setWsLimitations] = useState('');
  const [wsProgress, setWsProgress] = useState(60);
  const [verLabel, setVerLabel] = useState('v1 Draft');
  const [verNotes, setVerNotes] = useState('');
  const [verResolution, setVerResolution] = useState('1080p');
  const [verFormat, setVerFormat] = useState('MP4 / PNG');
  const [verFinal, setVerFinal] = useState(false);
  const [verFiles, setVerFiles] = useState([]);

  // Tool Directory form
  const [toolName, setToolName] = useState('');
  const [toolCat, setToolCat] = useState('AI Video Generation');
  const [toolUrl, setToolUrl] = useState('');
  const [toolCaps, setToolCaps] = useState('');
  const [toolPricing, setToolPricing] = useState('');
  const [toolLimits, setToolLimits] = useState('');
  const [toolStatus, setToolStatus] = useState('Verified');
  const [toolApiAvail, setToolApiAvail] = useState(false);

  // Prompt Library form
  const [prmId, setPrmId] = useState('');
  const [prmTitle, setPrmTitle] = useState('');
  const [prmCat, setPrmCat] = useState('AI Image Generation');
  const [prmText, setPrmText] = useState('');
  const [prmTags, setPrmTags] = useState('');
  const [prmVer, setPrmVer] = useState(1);
  const [prmLinkedReq, setPrmLinkedReq] = useState('');
  const [prmApprovedClient, setPrmApprovedClient] = useState(false);

  // Chats
  const [chatChannel, setChatChannel] = useState('CLIENT_ADMIN');
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatInput, setChatInput] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [reqRes, toolRes, prmRes, empRes, anaRes] = await Promise.all([
        apiRequest('/api/ai-studio/requests', { method: 'GET' }),
        apiRequest('/api/admin/ai-studio/tools', { method: 'GET' }),
        apiRequest('/api/admin/ai-studio/prompts', { method: 'GET' }),
        apiRequest('/api/admin/lifecycle/employees', { method: 'GET' }),
        apiRequest('/api/admin/ai-studio/analytics', { method: 'GET' })
      ]);
      const reqList = reqRes.requests || [];
      setRequests(reqList);
      setTools(toolRes.tools || []);
      setPrompts(prmRes.prompts || []);
      setEmployees((empRes.employees || []).filter((e) => e.status === 'Active'));
      setAnalytics(anaRes.metrics || null);
      setIntegrations(anaRes.integrations || null);
      setSelectedId((prev) => (prev && reqList.some((r) => r.id === prev) ? prev : reqList[0]?.id || ''));
    } catch (err) {
      setError(err.message || 'Could not load Admin AI Studio data.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeReq = requests.find((r) => r.id === selectedId) || requests[0] || null;

  useEffect(() => {
    if (!activeReq) return;
    setFeasibilityNotes(activeReq.feasibilityNotes || '');
    setSelectedToolsStr((activeReq.selectedTools || []).join(', '));
    if (activeReq.serviceChargeInr > 0) setServiceChargeInr(activeReq.serviceChargeInr);
    setExternalToolCostInr(activeReq.externalToolCostInr || 0);
    setPaymentTerms(activeReq.paymentTerms || 'PARTIAL_ADVANCE');
    setAdvancePercent(activeReq.advancePercent || 50);
    setAssignEmpId(activeReq.assignedEmployeeId || '');
    setAdminInstructions(activeReq.adminInstructions || '');
    setWsPrompts(activeReq.workspace?.promptDrafts || '');
    setWsEditingNotes(activeReq.workspace?.editingNotes || '');
    setWsLimitations(activeReq.workspace?.limitationDisclosures || '');
    setWsProgress(activeReq.progressPercent || 50);
    if (activeReq.troubleshootingTicket) {
      setTrStatus(activeReq.troubleshootingTicket.ticketStatus || 'Investigating');
      setTrRepro(activeReq.troubleshootingTicket.reproductionSteps || '');
      setTrCause(activeReq.troubleshootingTicket.possibleCause || '');
      setTrActions(activeReq.troubleshootingTicket.troubleshootingActions || '');
      setTrSolution(activeReq.troubleshootingTicket.solutionNotes || '');
      setTrResult(activeReq.troubleshootingTicket.finalResult || '');
      setTrConfirmed(Boolean(activeReq.troubleshootingTicket.confirmedResolved));
    }
  }, [activeReq]);

  const loadChat = useCallback(async (reqId, chan) => {
    if (!reqId) return;
    try {
      const res = await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(reqId)}/messages/${chan}`, { method: 'GET' });
      setChatMsgs(res.messages || []);
    } catch {
      setChatMsgs([]);
    }
  }, []);

  useEffect(() => {
    if (activeReq?.id) loadChat(activeReq.id, chatChannel);
  }, [activeReq?.id, chatChannel, loadChat]);

  const handleReviewAction = async (action) => {
    if (!activeReq) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/ai-studio/requests/${encodeURIComponent(activeReq.id)}/review`, {
        method: 'POST',
        body: {
          action,
          feasibilityNotes,
          selectedTools: selectedToolsStr.split(',').map((s) => s.trim()).filter(Boolean),
          estimatedHours: Number(estimatedHours),
          serviceChargeInr: Number(serviceChargeInr),
          externalToolCostInr: Number(externalToolCostInr),
          paymentTerms,
          advancePercent: Number(advancePercent),
          limitationsNotice
        }
      });
      setNotice(`AI Request ${activeReq.id} updated (${action}). Client notified.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssignEmployee = async () => {
    if (!activeReq || !assignEmpId) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/ai-studio/requests/${encodeURIComponent(activeReq.id)}/assign`, {
        method: 'POST',
        body: { employeeId: assignEmpId, adminInstructions }
      });
      setNotice(`Assigned employee ${assignEmpId} to ${activeReq.id}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleVerifyPayment = async (payId, action) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/ai-studio/payments/${encodeURIComponent(payId)}/verify`, {
        method: 'POST',
        body: { action }
      });
      setNotice(`Payment ${payId} ${action} processed.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveTroubleshooting = async (e) => {
    e.preventDefault();
    if (!activeReq) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/ai-studio/requests/${encodeURIComponent(activeReq.id)}/troubleshooting`, {
        method: 'POST',
        body: {
          ticketStatus: trStatus,
          reproductionSteps: trRepro,
          possibleCause: trCause,
          troubleshootingActions: trActions,
          solutionNotes: trSolution,
          finalResult: trResult,
          confirmedResolved: trConfirmed,
          solutionAttachments: trFiles
        }
      });
      setTrFiles([]);
      setNotice(`Troubleshooting ticket updated cleanly (${trStatus}).`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveWorkspace = async (deliverToClient) => {
    if (!activeReq) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(activeReq.id)}/workspace`, {
        method: 'POST',
        body: {
          promptDrafts: wsPrompts,
          editingNotes: wsEditingNotes,
          limitationDisclosures: wsLimitations,
          progressPercent: Number(wsProgress),
          deliverToClient,
          newVersion:
            verFiles.length > 0 || verNotes.trim()
              ? {
                  label: verLabel,
                  notes: verNotes,
                  resolution: verResolution,
                  outputFormat: verFormat,
                  isFinalApproved: verFinal,
                  files: verFiles
                }
              : undefined
        }
      });
      setVerFiles([]);
      setVerNotes('');
      setNotice(deliverToClient ? `Deliverables published to client for ${activeReq.id}!` : 'Creative workspace saved.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveTool = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/ai-studio/tools', {
        method: 'POST',
        body: {
          name: toolName,
          category: toolCat,
          officialWebsite: toolUrl,
          capabilities: toolCaps,
          pricingInfo: toolPricing,
          limitations: toolLimits,
          verificationStatus: toolStatus,
          apiAvailable: toolApiAvail
        }
      });
      setToolName('');
      setToolCaps('');
      setNotice('AI Tool Directory updated.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSavePrompt = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/ai-studio/prompts', {
        method: 'POST',
        body: {
          id: prmId || undefined,
          title: prmTitle,
          category: prmCat,
          promptText: prmText,
          tags: prmTags,
          versionNumber: Number(prmVer),
          linkedRequestId: prmLinkedReq || null,
          approvedForClientView: prmApprovedClient
        }
      });
      setPrmId('');
      setPrmTitle('');
      setPrmText('');
      setNotice('Internal AI Prompt saved.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!activeReq || !chatInput.trim()) return;
    setError('');
    try {
      await apiRequest(`/api/ai-studio/requests/${encodeURIComponent(activeReq.id)}/messages/${chatChannel}`, {
        method: 'POST',
        body: { body: chatInput }
      });
      setChatInput('');
      await loadChat(activeReq.id, chatChannel);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
        <div>
          <h2 style={{ color: '#FFFFFF', fontSize: '1.45rem', margin: 0 }}>
            <Sparkles size={19} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.45rem' }} />
            Admin AI Solutions, Studio & Troubleshooting Hub
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.84rem', margin: '0.2rem 0 0' }}>
            Authorized Admin: <strong style={{ color: '#22D3EE' }}>{currentUser?.email}</strong> • Feasibility Review, Custom Quotes, Tool Verification, Versions & Prompts
          </p>
        </div>
        <button type="button" onClick={loadAll} className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }}>
          <RefreshCw size={14} /> Refresh AI Hub
        </button>
      </div>

      {/* Sub-navigation */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {[
          { id: 'requests', label: `1. Requests & Quotes (${requests.length})`, icon: Cpu },
          { id: 'troubleshooting', label: '2. Troubleshooting Desk', icon: Wrench },
          { id: 'workspace', label: '3. Versions & Delivery', icon: CheckCircle2 },
          { id: 'prompts', label: `4. Internal Prompt Library (${prompts.length})`, icon: BookOpen },
          { id: 'tools', label: `5. Tool Directory (${tools.length}) & Analytics`, icon: BarChart3 }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={subTab === t.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              style={{ gap: '0.35rem' }}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {error && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: '0.84rem' }}>{error}</div>}
      {notice && <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#6ee7b7', fontSize: '0.84rem' }}>{notice}</div>}

      {/* Request Selector Strip for Tabs 1-3 */}
      {['requests', 'troubleshooting', 'workspace'].includes(subTab) && (
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', padding: '0.75rem', borderRadius: '12px', backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)' }}>
          {requests.length === 0 ? (
            <span style={{ fontSize: '0.84rem', color: '#64748b' }}>No client AI requests submitted yet.</span>
          ) : (
            requests.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={r.id === activeReq?.id ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              >
                {r.id} • {r.clientName} ({r.status})
              </button>
            ))
          )}
        </div>
      )}

      {/* TAB 1: REQUESTS, QUOTES, ASSIGNMENTS, PAYMENTS & CHATS */}
      {subTab === 'requests' && activeReq && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
              <h4 style={{ color: '#22D3EE', margin: '0 0 0.65rem' }}>{activeReq.id} — Client Specification</h4>
              <div style={{ fontSize: '0.82rem', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <div><strong>Client:</strong> {activeReq.clientName} ({activeReq.clientEmail})</div>
                <div><strong>Categories:</strong> {(activeReq.selectedCategories || []).join(', ')}</div>
                <div><strong>Brief / Problem:</strong> {activeReq.problemOrGoal}</div>
                {activeReq.expectedBudget && <div><strong>Client Budget Hint:</strong> {activeReq.expectedBudget}</div>}
                {Object.keys(activeReq.videoSpecs || {}).length > 0 && (
                  <div><strong>Video Specs:</strong> {JSON.stringify(activeReq.videoSpecs)}</div>
                )}
              </div>
            </div>

            {/* Feasibility & Custom Quotation */}
            <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(37,99,235,0.35)', borderRadius: '16px', padding: '1.35rem' }}>
              <h4 style={{ color: '#fff', margin: '0 0 0.75rem' }}>Feasibility Review & Custom Quotation</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <input type="text" className="form-control" placeholder="Selected AI Tools (comma separated)" value={selectedToolsStr} onChange={(e) => setSelectedToolsStr(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                <textarea rows={2} className="form-control" placeholder="Feasibility notes or info request message..." value={feasibilityNotes} onChange={(e) => setFeasibilityNotes(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Service Fee (INR)</label>
                    <input type="number" className="form-control" value={serviceChargeInr} onChange={(e) => setServiceChargeInr(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: '#94a3b8' }}>External AI Tool Cost (INR)</label>
                    <input type="number" className="form-control" value={externalToolCostInr} onChange={(e) => setExternalToolCostInr(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Payment Terms</label>
                    <select className="form-control" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                      <option value="FULL_ADVANCE">FULL_ADVANCE (100%)</option>
                      <option value="PARTIAL_ADVANCE">PARTIAL_ADVANCE</option>
                      <option value="MILESTONE">MILESTONE</option>
                      <option value="CUSTOM_QUOTATION">CUSTOM_QUOTATION</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Advance % (10-100)</label>
                    <input type="number" min={10} max={100} className="form-control" value={advancePercent} onChange={(e) => setAdvancePercent(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                  </div>
                </div>
                <input type="number" className="form-control" placeholder="Estimated hours" value={estimatedHours} onChange={(e) => setEstimatedHours(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                <input type="text" className="form-control" placeholder="AI output limitations notice" value={limitationsNotice} onChange={(e) => setLimitationsNotice(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => handleReviewAction('QUOTE')} className="btn btn-primary btn-sm">Send Custom Quote</button>
                  <button type="button" onClick={() => handleReviewAction('REQUEST_INFO')} className="btn btn-secondary btn-sm">Request Info</button>
                  <button type="button" onClick={() => handleReviewAction('REJECT')} className="btn btn-outline btn-sm" style={{ color: '#fca5a5', borderColor: '#ef4444' }}>Reject</button>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Employee Assignment */}
            <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
              <h4 style={{ color: '#fff', margin: '0 0 0.65rem' }}>
                <Users size={15} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} /> Assign Specialist Employee
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <select className="form-control" value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                  <option value="">Select Employee...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.id}) — {(emp.skills || []).slice(0, 3).join(', ')}
                    </option>
                  ))}
                </select>
                <textarea rows={2} className="form-control" placeholder="Admin execution instructions (private from client)..." value={adminInstructions} onChange={(e) => setAdminInstructions(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                <button type="button" onClick={handleAssignEmployee} className="btn btn-secondary btn-sm">Assign Employee to Request</button>
              </div>
            </div>

            {/* Payments Verification */}
            {(activeReq.payments || []).length > 0 && (
              <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '16px', padding: '1.35rem' }}>
                <h4 style={{ color: '#fff', margin: '0 0 0.65rem' }}>AI Service Payment Verification</h4>
                {activeReq.payments.map((p) => (
                  <div key={p.id} style={{ padding: '0.65rem', borderRadius: '8px', backgroundColor: '#070b14', marginBottom: '0.45rem', fontSize: '0.78rem' }}>
                    <div style={{ color: '#cbd5e1' }}>
                      <strong>{p.id}</strong> • ₹{p.amountInr.toLocaleString('en-IN')} • {p.status} • UTR: {p.utrNumber || 'Pending'}
                    </div>
                    {p.status !== 'VERIFIED' && (
                      <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.4rem' }}>
                        <button type="button" onClick={() => handleVerifyPayment(p.id, 'APPROVE')} className="btn btn-primary btn-sm">Verify & Activate</button>
                        <button type="button" onClick={() => handleVerifyPayment(p.id, 'REJECT')} className="btn btn-outline btn-sm" style={{ color: '#fca5a5' }}>Reject</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Isolated Dual Chats */}
            <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                <h4 style={{ color: '#fff', margin: 0, fontSize: '0.98rem' }}>
                  <MessageSquare size={15} color="#22D3EE" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
                  Isolated AI Chats
                </h4>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button type="button" onClick={() => setChatChannel('CLIENT_ADMIN')} className={chatChannel === 'CLIENT_ADMIN' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>Client Chat</button>
                  <button type="button" onClick={() => setChatChannel('ADMIN_EMPLOYEE')} className={chatChannel === 'ADMIN_EMPLOYEE' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}>Employee Chat</button>
                </div>
              </div>
              <div style={{ maxHeight: '170px', overflowY: 'auto', padding: '0.5rem', backgroundColor: '#070b14', borderRadius: '8px', marginBottom: '0.55rem' }}>
                {chatMsgs.map((m) => (
                  <div key={m.id} style={{ fontSize: '0.78rem', color: '#cbd5e1', marginBottom: '0.35rem' }}>
                    <strong style={{ color: '#22D3EE' }}>{m.senderName}:</strong> {m.body}
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.45rem' }}>
                <input type="text" className="form-control" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder={`Message in ${chatChannel}...`} style={{ backgroundColor: '#070b14', color: '#fff' }} />
                <button type="submit" className="btn btn-primary btn-sm"><Send size={14} /></button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TROUBLESHOOTING DESK */}
      {subTab === 'troubleshooting' && activeReq && (
        <form onSubmit={handleSaveTroubleshooting} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '16px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <h3 style={{ color: '#fde68a', margin: 0 }}>AI Tool Troubleshooting Workspace — {activeReq.id}</h3>
          {activeReq.troubleshootingTicket ? (
            <>
              <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                Tool: <strong>{activeReq.troubleshootingTicket.toolName}</strong> | Reported Error: <code>{activeReq.troubleshootingTicket.errorMessage}</code>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                <select className="form-control" value={trStatus} onChange={(e) => setTrStatus(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                  {['New Request', 'Investigating', 'Waiting for Client', 'Resolved', 'Closed'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input type="text" className="form-control" placeholder="Possible Cause" value={trCause} onChange={(e) => setTrCause(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              </div>
              <textarea rows={2} className="form-control" placeholder="Reproduction Steps" value={trRepro} onChange={(e) => setTrRepro(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <textarea rows={2} className="form-control" placeholder="Troubleshooting Actions Taken" value={trActions} onChange={(e) => setTrActions(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <textarea rows={3} className="form-control" placeholder="Verified Solution Notes (required before Resolved/Closed)" value={trSolution} onChange={(e) => setTrSolution(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <input type="text" className="form-control" placeholder="Final Verification Result" value={trResult} onChange={(e) => setTrResult(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <div>
                <label style={{ fontSize: '0.78rem', color: '#94a3b8', display: 'block', marginBottom: '0.3rem' }}>Attach Solution Screenshots / Video / Docs</label>
                <input type="file" multiple onChange={async (e) => { const { files } = await readFilesForUpload(e.target.files, 4, 8 * 1024 * 1024); setTrFiles(files); }} style={{ color: '#cbd5e1', fontSize: '0.8rem' }} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#6ee7b7', fontSize: '0.85rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={trConfirmed} onChange={(e) => setTrConfirmed(e.target.checked)} />
                Confirmed Resolved (Tested & verified end-to-end)
              </label>
              <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>Save Troubleshooting Update</button>
            </>
          ) : (
            <div style={{ color: '#94a3b8', fontSize: '0.86rem' }}>Selected request ({activeReq.id}) is not a Troubleshooting ticket. Pick a TROUBLESHOOTING request above.</div>
          )}
        </form>
      )}

      {/* TAB 3: CREATIVE WORKSPACE & VERSIONED DELIVERY */}
      {subTab === 'workspace' && activeReq && (
        <div style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <h3 style={{ color: '#fff', margin: 0 }}>Creative Workspace, Versioning & Final Delivery — {activeReq.id}</h3>
          <textarea rows={3} className="form-control" placeholder="Internal AI prompt drafts (never shown directly to client unless approved in Prompt Library)" value={wsPrompts} onChange={(e) => setWsPrompts(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
          <textarea rows={2} className="form-control" placeholder="Editing / Production notes" value={wsEditingNotes} onChange={(e) => setWsEditingNotes(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
          <input type="text" className="form-control" placeholder="Honest AI limitation disclosures" value={wsLimitations} onChange={(e) => setWsLimitations(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
            <input type="text" className="form-control" placeholder="Version Label (v1 Draft / Final)" value={verLabel} onChange={(e) => setVerLabel(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <input type="text" className="form-control" placeholder="Resolution / Metadata" value={verResolution} onChange={(e) => setVerResolution(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <input type="text" className="form-control" placeholder="Output Format (MP4, PNG, PDF...)" value={verFormat} onChange={(e) => setVerFormat(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <input type="number" min={0} max={100} className="form-control" value={wsProgress} onChange={(e) => setWsProgress(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
          </div>
          <input type="text" className="form-control" placeholder="Release notes for this version" value={verNotes} onChange={(e) => setVerNotes(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <input type="file" multiple onChange={async (e) => { const { files } = await readFilesForUpload(e.target.files, 6, 8 * 1024 * 1024); setVerFiles(files); }} style={{ color: '#cbd5e1', fontSize: '0.82rem' }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#6ee7b7', fontSize: '0.82rem' }}>
              <input type="checkbox" checked={verFinal} onChange={(e) => setVerFinal(e.target.checked)} /> Mark Version as Final Approved Output
            </label>
          </div>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => handleSaveWorkspace(false)} className="btn btn-secondary btn-sm">Save Draft / Add Version</button>
            <button type="button" onClick={() => handleSaveWorkspace(true)} className="btn btn-primary btn-sm">Deliver to Client (DELIVERED_PENDING_CLIENT)</button>
          </div>
        </div>
      )}

      {/* TAB 4: INTERNAL PROMPT LIBRARY */}
      {subTab === 'prompts' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
          <form onSubmit={handleSavePrompt} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <h4 style={{ color: '#fff', margin: 0 }}>{prmId ? `Edit Prompt ${prmId}` : 'Add Internal AI Prompt'}</h4>
            <input type="text" required className="form-control" placeholder="Prompt Title" value={prmTitle} onChange={(e) => setPrmTitle(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <input type="text" required className="form-control" placeholder="Category (e.g., AI Video Generation)" value={prmCat} onChange={(e) => setPrmCat(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <textarea rows={4} required className="form-control" placeholder="Prompt template / system instructions..." value={prmText} onChange={(e) => setPrmText(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: '0.5rem' }}>
              <input type="text" className="form-control" placeholder="Tags (comma separated)" value={prmTags} onChange={(e) => setPrmTags(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <input type="number" min={1} className="form-control" value={prmVer} onChange={(e) => setPrmVer(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            </div>
            <input type="text" className="form-control" placeholder="Optional Linked Request ID (e.g., AIS-2026-1234)" value={prmLinkedReq} onChange={(e) => setPrmLinkedReq(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#a7f3d0', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={prmApprovedClient} onChange={(e) => setPrmApprovedClient(e.target.checked)} />
              Approved for Client View (unchecked = strictly hidden internal library)
            </label>
            <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Save Prompt</button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {prompts.map((p) => (
              <div key={p.id} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <strong style={{ color: '#fff', fontSize: '0.9rem' }}>{p.title} (v{p.versionNumber})</strong>
                  <span style={{ fontSize: '0.72rem', color: p.approvedForClientView ? '#10b981' : '#fbbf24' }}>
                    {p.approvedForClientView ? 'Client Visible' : 'Internal Only'}
                  </span>
                </div>
                <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.76rem', color: '#94a3b8', margin: '0.25rem 0 0.5rem' }}>{p.promptText}</pre>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setPrmId('');
                    setPrmTitle(`${p.title} (Copy)`);
                    setPrmCat(p.category);
                    setPrmText(p.promptText);
                    setPrmTags((p.tags || []).join(', '));
                    setPrmVer((p.versionNumber || 1) + 1);
                    setPrmApprovedClient(false);
                  }}
                >
                  <Copy size={12} /> Duplicate as New Version
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: TOOL DIRECTORY & REAL ANALYTICS */}
      {subTab === 'tools' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {analytics && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.75rem' }}>
              {[
                { label: 'Total AI Requests', val: analytics.totalAiRequests },
                { label: 'Pending Review', val: analytics.pendingRequests },
                { label: 'Completed AI Projects', val: analytics.completedAiProjects },
                { label: 'Troubleshooting Resolved', val: `${analytics.resolvedIssues}/${analytics.aiTroubleshootingRequests}` },
                { label: 'Collected AI Revenue', val: `₹${analytics.aiServiceRevenueInr.toLocaleString('en-IN')}` },
                { label: 'External AI Tool Costs', val: `₹${analytics.externalAiToolCostsInr.toLocaleString('en-IN')}` },
                { label: 'Net AI Revenue', val: `₹${analytics.netAiServiceRevenueInr.toLocaleString('en-IN')}` }
              ].map((m) => (
                <div key={m.label} style={{ padding: '0.9rem', borderRadius: '12px', backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{m.label}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#22D3EE', marginTop: '0.2rem' }}>{m.val}</div>
                </div>
              ))}
            </div>
          )}

          {integrations && (
            <div style={{ padding: '0.85rem 1rem', borderRadius: '12px', backgroundColor: '#0c111e', border: '1px solid rgba(34,211,238,0.2)', fontSize: '0.8rem', color: '#cbd5e1' }}>
              <strong>Optional Server Integrations:</strong> OpenAI: {integrations.openaiConfigured ? 'Configured' : 'Not configured (manual mode)'} • Gemini: {integrations.geminiConfigured ? 'Configured' : 'Not configured (manual mode)'} • ElevenLabs: {integrations.elevenLabsConfigured ? 'Configured' : 'Not configured (manual mode)'}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
            <form onSubmit={handleSaveTool} style={{ backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <h4 style={{ color: '#fff', margin: 0 }}>Add / Verify AI Tool in Directory</h4>
              <input type="text" required className="form-control" placeholder="Tool Name" value={toolName} onChange={(e) => setToolName(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <input type="text" required className="form-control" placeholder="Category" value={toolCat} onChange={(e) => setToolCat(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <input type="text" className="form-control" placeholder="Official Website" value={toolUrl} onChange={(e) => setToolUrl(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <input type="text" className="form-control" placeholder="Capabilities" value={toolCaps} onChange={(e) => setToolCaps(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <input type="text" className="form-control" placeholder="Pricing Info" value={toolPricing} onChange={(e) => setToolPricing(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <input type="text" className="form-control" placeholder="Known Limitations" value={toolLimits} onChange={(e) => setToolLimits(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }} />
              <select className="form-control" value={toolStatus} onChange={(e) => setToolStatus(e.target.value)} style={{ backgroundColor: '#070b14', color: '#fff' }}>
                <option value="Verified">Verified</option>
                <option value="Needs Testing">Needs Testing</option>
                <option value="Unavailable">Unavailable</option>
              </select>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#cbd5e1', fontSize: '0.82rem' }}>
                <input type="checkbox" checked={toolApiAvail} onChange={(e) => setToolApiAvail(e.target.checked)} /> API Integration Available
              </label>
              <button type="submit" className="btn btn-primary btn-sm">Save AI Tool</button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {tools.map((t) => (
                <div key={t.id} style={{ padding: '0.9rem', borderRadius: '12px', backgroundColor: '#0c111e', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                    <strong style={{ color: '#fff' }}>{t.name}</strong>
                    <span style={{ color: t.verificationStatus === 'Verified' ? '#10b981' : '#fbbf24', fontWeight: 700 }}>{t.verificationStatus}</span>
                  </div>
                  <div style={{ color: '#94a3b8' }}>{t.category} • {t.pricingTier} • {t.capabilities}</div>
                  {t.limitations && <div style={{ color: '#64748b', marginTop: '0.2rem' }}>Limitations: {t.limitations}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
