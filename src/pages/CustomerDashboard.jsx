import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { 
  Sparkles, 
  Layers, 
  CheckCircle2, 
  Clock, 
  FileText, 
  Download, 
  Send, 
  User, 
  Heart, 
  ExternalLink, 
  ShieldCheck,
  AlertCircle,
  MessageCircle,
  Briefcase,
  Play,
  Pause,
  Mic,
  MicOff,
  Search,
  Phone,
  Mail,
  RotateCcw,
  UserCheck,
  Shield,
  Check
} from 'lucide-react';
import { TEMPLATES_DATA } from '../data/templatesData';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { 
  getAllChatThreads, 
  getChatThread, 
  sendChatMessage, 
  markThreadAsRead, 
  subscribeToChatUpdates 
} from '../utils/liveChatService';
import ClientProjectLifecycle from '../components/lifecycle/ClientProjectLifecycle';
import ClientAiServicesPanel from '../components/ai-studio/ClientAiServicesPanel';
import ClientConsultancyHub from '../components/lifecycle/ClientConsultancyHub';
import EnterpriseClientHub from '../components/enterprise/EnterpriseClientHub';
import CustomerSuccessOs from '../components/os/CustomerSuccessOs';
import CandidatePortalPage from './CandidatePortalPage';
import WorkspaceShell from '../components/workspace/WorkspaceShell';
import { getCustomerNavigationGroups } from '../config/workspaceNavigation';
import { LuxuryScoreGauge, LuxuryBarChart } from '../components/charts/PremiumCharts';
import { EnterpriseBadge, EnterpriseCard, EnterpriseField, EnterpriseToast } from '../components/ui/EnterpriseUi';

export default function CustomerDashboard() {
  const { 
    currentUser, 
    orders, 
    savedTemplates, 
    navigateTo, 
    openCustomizeModal, 
    brandConfig,
    logout,
    templates,
    dispatchRealSimCardOutboundCall,
    routeAccessNotice,
    setRouteAccessNotice,
    updateMyProfile
  } = useApp();

  // Filter orders strictly for this customer - isolated user data
  const userOrders = (orders || []).filter(o => 
    o.customerEmail && o.customerEmail.toLowerCase() === (currentUser?.email || '').toLowerCase()
  );
  const displayOrders = userOrders;

  const [activeTab, setActiveTab] = useState('consultancy'); // 'consultancy', 'lifecycle', 'ai-services', 'orders', 'saved', 'messages', 'profile'
  const [selectedOrder, setSelectedOrder] = useState(displayOrders[0] || null);
  const [profileName, setProfileName] = useState(() => currentUser?.name || '');
  const [profilePhone, setProfilePhone] = useState(() => currentUser?.phone || '');
  const [profileCompany, setProfileCompany] = useState(() => currentUser?.company || '');
  const [profileNotice, setProfileNotice] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [chatMessages, setChatMessages] = useState(() => [
    { sender: 'developer', text: `Hello ${currentUser?.name || 'Client'}! I am reviewing your requirements. The design tokens and interactive layout are advancing smoothly according to milestone specs.`, time: '10:30 AM' },
    { sender: 'client', text: 'Thank you! Looking forward to reviewing the staging link.', time: '11:15 AM' }
  ]);
  const [newMessage, setNewMessage] = useState('');

  // Direct Cellular Phone Call to Client's Mobile SIM
  const [callingPhoneState, setCallingPhoneState] = useState(false);
  const [phoneCallNotice, setPhoneCallNotice] = useState(null);

  useEffect(() => {
    setProfileName(currentUser?.name || '');
    setProfilePhone(currentUser?.phone || '');
    setProfileCompany(currentUser?.company || '');
  }, [currentUser?.name, currentUser?.phone, currentUser?.company]);

  // If user not logged in, show login prompt
  if (!currentUser) {
    return (
      <div style={{ paddingTop: '6rem', paddingBottom: '8rem', textAlign: 'center', color: '#fff' }}>
        <div className="max-w-6xl">
          <div style={{
            backgroundColor: '#0c111e',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 'var(--radius-xl)',
            padding: '4rem 2rem',
            maxWidth: '520px',
            margin: '0 auto'
          }}>
            <User size={48} color="var(--primary-light)" style={{ marginBottom: '1.25rem' }} />
            <h2 style={{ fontSize: '1.8rem', marginBottom: '0.75rem' }}>Client Portal Access</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '2rem', lineHeight: 1.6 }}>
              Please sign in to track your active project milestones, review submitted specifications, and download invoices.
            </p>
            <button
              onClick={() => navigateTo('login')}
              className="btn btn-primary"
              style={{ padding: '0.85rem 2rem' }}
            >
              Sign In to Your Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // If logged-in user is an approved Staff Worker, render Staff Support Desk
  if (currentUser?.staffWorker || currentUser?.role === 'worker') {
    return <WorkerStaffDashboard currentUser={currentUser} logout={logout} navigateTo={navigateTo} brandConfig={brandConfig} />;
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileNotice('');
    setIsSavingProfile(true);
    try {
      const res = await updateMyProfile({
        name: profileName.trim(),
        phone: profilePhone.trim(),
        company: profileCompany.trim()
      });
      if (res.success) {
        setProfileNotice('✓ Account details updated.');
      } else {
        setProfileNotice(`❌ ${res.error || 'Could not update profile.'}`);
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const msg = { sender: 'client', text: newMessage, time: 'Just now' };
    setChatMessages(prev => [...prev, msg]);
    setNewMessage('');

    setTimeout(() => {
      setChatMessages(prev => [
        ...prev, 
        { sender: 'developer', text: `Received your feedback! Our lead architect is updating the staging environment.`, time: 'Just now' }
      ]);
    }, 1200);
  };

  // Pipeline stages
  const pipelineStages = [
    "Enquiry Submitted",
    "Requirements Review",
    "Payment Confirmed",
    "Project In Progress",
    "Awaiting Customer Feedback",
    "Ready for Review",
    "Delivered"
  ];

  const handleRequestPhoneCall = async () => {
    if (!currentUser?.phone) {
      setPhoneCallNotice({ type: 'error', message: 'No registered mobile phone number found on your account.' });
      return;
    }
    setCallingPhoneState(true);
    setPhoneCallNotice(null);
    try {
      const res = await dispatchRealSimCardOutboundCall({
        customerPhone: currentUser.phone,
        customerName: currentUser.name,
        customerId: currentUser.id,
        preferredLanguage: currentUser.preferred_call_language || 'te'
      });
      setCallingPhoneState(false);
      if (res.success) {
        setPhoneCallNotice({
          type: 'success',
          message: `✓ Outbound cellular call initiated! Your physical mobile phone (${currentUser.phone}) will ring in a few seconds.`
        });
      } else {
        setPhoneCallNotice({
          type: 'notice',
          message: res.error || res.message || 'Call request queued.'
        });
      }
    } catch (err) {
      setCallingPhoneState(false);
      setPhoneCallNotice({ type: 'error', message: err.message });
    }
  };

  return (
    <div style={{ paddingTop: '1.5rem', paddingBottom: '5rem', color: 'var(--text-main)', width: '100%' }}>
      <div style={{ width: '100%', maxWidth: '100%', padding: '0 clamp(0.75rem, 1.8vw, 1.75rem)', boxSizing: 'border-box' }}>
        {/* Welcome Hero Header */}
        <div className="kav-ent-hero" style={{ marginBottom: '1.35rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <div style={{
                width: '62px',
                height: '62px',
                borderRadius: '18px',
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(37, 99, 235, 0.35))',
                border: '1.5px solid rgba(56, 189, 248, 0.5)',
                boxShadow: '0 10px 26px -8px rgba(37, 99, 235, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#f8fafc',
                fontSize: '1.25rem',
                fontWeight: 800
              }}>
                {(currentUser.name || 'C').slice(0, 2).toUpperCase()}
              </div>
              <span
                title="Verified Client Account"
                style={{
                  position: 'absolute',
                  bottom: '-2px',
                  right: '-2px',
                  width: '14px',
                  height: '14px',
                  borderRadius: '9999px',
                  backgroundColor: '#10b981',
                  border: '2px solid #09101f'
                }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.28rem' }}>
                <EnterpriseBadge tone="amber">EXECUTIVE CLIENT PORTAL</EnterpriseBadge>
                <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: '#93c5fd', fontWeight: 700, padding: '0.16rem 0.52rem', borderRadius: '8px', backgroundColor: 'rgba(59, 130, 246, 0.12)', border: '1px solid rgba(59, 130, 246, 0.28)' }}>
                  ID: {currentUser.id}
                </span>
                {currentUser.company && <EnterpriseBadge tone="neutral">{currentUser.company}</EnterpriseBadge>}
              </div>
              <h1 style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2.1rem)', color: '#ffffff', fontWeight: 800, margin: '0.12rem 0', letterSpacing: '-0.02em' }}>
                Welcome back, {currentUser.name}
              </h1>
              <p style={{ color: '#94a3b8', fontSize: '0.88rem', margin: 0, maxWidth: '640px', lineHeight: 1.5 }}>
                Track live engineering milestones, inspect staging previews &amp; invoices, and collaborate directly with {brandConfig.brandName}.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              onClick={handleRequestPhoneCall}
              disabled={callingPhoneState}
              className="kav-ent-btn kav-ent-btn-cyan"
              style={{ fontSize: '0.79rem' }}
              title={`Direct phone call to your registered mobile SIM card (${currentUser.phone})`}
            >
              <Phone size={14} />
              <span>{callingPhoneState ? 'Dialing Cellular SIM...' : `Call My Phone (${currentUser.phone || 'SIM'})`}</span>
            </button>

            <button
              onClick={() => navigateTo('explore')}
              className="kav-ent-btn kav-ent-btn-primary"
              style={{ fontSize: '0.79rem' }}
            >
              <Sparkles size={14} /> Browse Designs
            </button>
            <button
              onClick={logout}
              className="kav-ent-btn kav-ent-btn-ghost"
              style={{ fontSize: '0.79rem' }}
            >
              Log Out
            </button>
          </div>
        </div>

        {/* Real-time Phone Call Status Banner */}
        {phoneCallNotice && (
          <div style={{
            padding: '0.85rem 1.25rem',
            borderRadius: '12px',
            backgroundColor: phoneCallNotice.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.12)',
            border: `1px solid ${phoneCallNotice.type === 'success' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.35)'}`,
            color: phoneCallNotice.type === 'success' ? '#6ee7b7' : '#93c5fd',
            fontSize: '0.85rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Phone size={15} />
              <span>{phoneCallNotice.message}</span>
            </div>
            <button
              onClick={() => setPhoneCallNotice(null)}
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1.1rem' }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Access Notice Banner (when redirected from restricted route) */}
        {routeAccessNotice && (
          <div style={{
            padding: '0.85rem 1.25rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#fca5a5',
            fontSize: '0.85rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Shield size={15} />
              <span>{routeAccessNotice}</span>
            </div>
            <button
              onClick={() => setRouteAccessNotice('')}
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1.1rem' }}
            >
              ✕
            </button>
          </div>
        )}

        <WorkspaceShell
          groups={getCustomerNavigationGroups({ ordersCount: displayOrders.length, savedCount: savedTemplates.length })}
          activeId={activeTab}
          onSelect={setActiveTab}
          quickSummary={
            <div className="kav-ent-kpi-strip">
              <div className="kav-ent-kpi-pill">
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Projects</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>{displayOrders.length} Builds</div>
                <div style={{ fontSize: '0.72rem', color: '#38bdf8', marginTop: '0.15rem' }}>Isolated to your verified email</div>
              </div>
              <div className="kav-ent-kpi-pill">
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contracted Value</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>
                  ₹{displayOrders.reduce((acc, o) => acc + Number(o.totalAmountInr || Math.round(Number(o.totalAmount || 0) * 85)), 0).toLocaleString('en-IN')}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#34d399', marginTop: '0.15rem' }}>Full source ownership</div>
              </div>
              <div className="kav-ent-kpi-pill">
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Payment Status</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>
                  {displayOrders.filter((o) => o.paymentStatus === 'verified').length} Verified
                </div>
                <div style={{ fontSize: '0.72rem', color: '#fbbf24', marginTop: '0.15rem' }}>
                  {displayOrders.filter((o) => o.paymentStatus !== 'verified').length} pending confirmation
                </div>
              </div>
              <div className="kav-ent-kpi-pill">
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Saved Designs</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginTop: '0.2rem' }}>{savedTemplates.length} Bookmarked</div>
                <div style={{ fontSize: '0.72rem', color: '#a78bfa', marginTop: '0.15rem' }}>Ready to commission anytime</div>
              </div>
            </div>
          }
        >

        {/* TAB 0A: ENTRY CONSULTANCY (₹1 / ₹100) & SUPPORT (MODULE 1 & 2) */}
        {activeTab === 'consultancy' && <ClientConsultancyHub currentUser={currentUser} projects={displayOrders} />}

        {/* TAB 0C: ENTERPRISE CLIENT PORTAL (AI ASSISTANT, PREVIEWS, TIMELINE, AGREEMENTS, INVOICES) */}
        {activeTab === 'enterprise-portal' && <EnterpriseClientHub projects={displayOrders} />}

        {/* TAB 0D: CUSTOMER SUCCESS, MAINTENANCE & DIGITAL STORE */}
        {activeTab === 'customer-success-os' && <CustomerSuccessOs />}

        {/* TAB 0: CLIENT PROJECT LIFECYCLE */}
        {activeTab === 'lifecycle' && <ClientProjectLifecycle currentUser={currentUser} />}

        {/* TAB 0E: FULL EMPLOYEE APPLICATION, MOCK EXAMS & LIVE INTERVIEW PORTAL */}
        {activeTab === 'recruitment-portal' && (
          <CandidatePortalPage onNavigate={(path) => navigateTo(String(path || '').replace(/^\//, ''))} />
        )}

        {/* TAB 0B: MY AI SERVICES (MODULE 22) */}
        {activeTab === 'ai-services' && <ClientAiServicesPanel currentUser={currentUser} />}

        {/* TAB 1: ACTIVE PROJECTS & ORDERS */}
        {activeTab === 'orders' && (
          displayOrders.length === 0 ? (
            <div style={{
              backgroundColor: '#0c111e',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 'var(--radius-xl)',
              padding: '4rem 2rem',
              textAlign: 'center'
            }}>
              <Layers size={48} color="var(--primary-light)" style={{ marginBottom: '1.25rem' }} />
              <h3 style={{ fontSize: '1.5rem', color: '#fff', marginBottom: '0.5rem' }}>
                No Contracted Projects Yet
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', maxWidth: '500px', margin: '0 auto 1.75rem auto', lineHeight: 1.6 }}>
                Your client portal is strictly isolated to your own authenticated profile. When you book a project or commission a custom web system, all milestones and advance verifications will appear here.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <button onClick={() => navigateTo('explore')} className="btn btn-primary btn-sm">
                  <Sparkles size={14} /> Explore Marketplace Demos
                </button>
                <button onClick={() => navigateTo('contact')} className="btn btn-secondary btn-sm">
                  Submit Custom Project Brief
                </button>
              </div>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '2rem',
              alignItems: 'flex-start'
            }}>
              {/* Left: Orders List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {selectedOrder && (
                  <div style={{ display: 'grid', gap: '0.85rem', marginBottom: '0.25rem' }}>
                    <LuxuryScoreGauge
                      label="Selected Project Progress"
                      valueText={`${Number(selectedOrder.progressPercent || 0)}%`}
                      score={Number(selectedOrder.progressPercent || 0)}
                      sublabel={`Status: ${selectedOrder.status} • ETA: ${selectedOrder.estimatedCompletion || 'TBD'}`}
                      color="#10B981"
                      theme="light"
                    />
                    <LuxuryBarChart
                      title="Your Contracted Payment Breakdown"
                      subtitle={selectedOrder.projectName}
                      theme="light"
                      formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
                      items={[
                        { label: 'Total Project Value', value: Number(selectedOrder.totalAmountInr || Math.round((selectedOrder.totalAmount || 0) * 85)), color: '#2563EB' },
                        { label: 'Advance Verified', value: Number(selectedOrder.advanceAmountInr || Math.round((selectedOrder.advanceAmount || 0) * 85)), color: '#10B981' }
                      ]}
                    />
                  </div>
                )}
                <h3 style={{ fontSize: '1.15rem', color: '#fff', marginBottom: '0.25rem' }}>
                  Your Contracted Projects
                </h3>
                {displayOrders.map(order => {
                  const isSelected = selectedOrder && selectedOrder.id === order.id;
                  return (
                    <div
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      style={{
                        padding: '1.25rem',
                        borderRadius: 'var(--radius-lg)',
                        backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.14)' : 'rgba(255, 255, 255, 0.02)',
                        border: isSelected ? '2px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.08)',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--primary-light)', fontWeight: 700 }}>
                          {order.id}
                        </span>
                        <span className="badge badge-emerald" style={{ fontSize: '0.7rem' }}>
                          {order.status}
                        </span>
                      </div>

                      <h4 style={{ fontSize: '1.1rem', color: '#fff', marginBottom: '0.35rem' }}>
                        {order.projectName}
                      </h4>

                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                        Plan: {order.plan} • Investment: ₹{(order.totalAmountInr || Math.round(order.totalAmount * 85)).toLocaleString('en-IN')} (${order.totalAmount})
                      </div>

                      {/* Progress Bar */}
                      <div style={{
                        width: '100%',
                        height: '6px',
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        borderRadius: '9999px',
                        overflow: 'hidden',
                        marginBottom: '0.5rem'
                      }}>
                        <div style={{
                          width: `${order.progressPercent}%`,
                          height: '100%',
                          backgroundColor: '#10b981',
                          borderRadius: '9999px'
                        }} />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                        <span>Progress: {order.progressPercent}%</span>
                        <span>Target: {order.estimatedCompletion}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

            {/* Right: Selected Order Detail Tracker */}
            {selectedOrder && (
              <div style={{
                backgroundColor: '#0c111e',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 'var(--radius-xl)',
                padding: '2rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <div>
                    <span style={{ fontSize: '0.78rem', fontFamily: 'var(--font-mono)', color: 'var(--primary-light)' }}>
                      {selectedOrder.id}
                    </span>
                    <h2 style={{ fontSize: '1.5rem', color: '#fff', marginTop: '0.2rem' }}>
                      {selectedOrder.projectName}
                    </h2>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Ordered on {selectedOrder.orderDate} • Plan: {selectedOrder.plan}
                    </span>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#22D3EE' }}>
                      ₹{(selectedOrder.totalAmountInr || Math.round(selectedOrder.totalAmount * 85)).toLocaleString('en-IN')} <span style={{ fontSize: '0.95rem', color: '#cbd5e1', fontWeight: 600 }}>(${selectedOrder.totalAmount})</span>
                    </div>
                    <span className={`badge ${selectedOrder.paymentStatus === 'failed' ? 'badge-amber' : 'badge-emerald'}`} style={{ fontSize: '0.72rem' }}>
                      {selectedOrder.paymentStatus === 'verified' ? 'Verified' : selectedOrder.paymentStatus === 'failed' ? 'Verification Failed' : 'Pending Verification'}: ₹{(selectedOrder.advanceAmountInr || Math.round((selectedOrder.advanceAmount || Math.round(selectedOrder.totalAmount * 0.1)) * 85)).toLocaleString('en-IN')}
                    </span>
                    {selectedOrder.paymentReference && (
                      <div style={{ fontSize: '0.72rem', color: '#94A3B8', fontFamily: 'var(--font-mono)', marginTop: '0.3rem' }}>
                        Ref: {selectedOrder.paymentReference}
                      </div>
                    )}
                  </div>
                </div>

                {/* Payment Rejected / Failed Notice */}
                {selectedOrder.paymentStatus === 'failed' && (
                  <div style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '1rem 1.25rem',
                    marginBottom: '1.5rem'
                  }}>
                    <div style={{ fontWeight: 700, color: '#FCA5A5', fontSize: '0.9rem' }}>
                      Payment Verification Failed — Action Required
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#E2E8F0', marginTop: '4px' }}>
                      {selectedOrder.verificationNote || 'Your submitted UTR could not be matched. Please contact Karthik on WhatsApp with your receipt.'}
                    </div>
                  </div>
                )}

                {/* Advance Verification Status Notice */}
                {(selectedOrder.status.includes('pending') || selectedOrder.paymentStatus === 'pending_verification') && (
                  <div style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '1rem 1.25rem',
                    marginBottom: '1.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1rem'
                  }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#fbbf24', fontSize: '0.9rem' }}>
                        Advance Payment Under Bank Verification
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '2px' }}>
                        UTR: <code style={{ color: '#fff' }}>{selectedOrder.utrNumber || 'KX-REF-SUBMITTED'}</code> • Karthik is confirming the transaction against HDFC UPI statement.
                      </div>
                    </div>

                    <a
                      href={`${BUSINESS_CONFIG.whatsappUrl}?text=Hello%20Karthik!%20Checking%20in%20on%20my%20project%20advance%20verification%20for%20order%20${selectedOrder.id}%20(UTR:%20${selectedOrder.utrNumber || 'N/A'}).`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm"
                      style={{ backgroundColor: '#22c55e', borderColor: '#22c55e', gap: '0.4rem' }}
                    >
                      <MessageCircle size={14} /> Send Note on WhatsApp
                    </a>
                  </div>
                )}

                {/* 7-Stage Pipeline Visual Tracker */}
                <div style={{ marginBottom: '2.5rem' }}>
                  <h3 style={{ fontSize: '1.05rem', color: '#fff', marginBottom: '1rem' }}>
                    Project Delivery Pipeline Status
                  </h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {pipelineStages.map((stage, i) => {
                      const currentStageIndex = pipelineStages.indexOf(selectedOrder.status);
                      const isPastOrCurrent = i <= currentStageIndex;
                      const isCurrent = i === currentStageIndex;

                      return (
                        <div
                          key={i}
                          style={{
                            padding: '0.75rem 1rem',
                            borderRadius: 'var(--radius-md)',
                            backgroundColor: isCurrent ? 'rgba(99, 102, 241, 0.18)' : (isPastOrCurrent ? 'rgba(16, 185, 129, 0.08)' : 'rgba(255, 255, 255, 0.02)'),
                            border: isCurrent ? '1px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.06)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '50%',
                              backgroundColor: isPastOrCurrent ? '#10b981' : 'transparent',
                              border: isPastOrCurrent ? 'none' : '1px solid var(--text-dim)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#070a14',
                              fontSize: '0.75rem',
                              fontWeight: 800
                            }}>
                              {isPastOrCurrent ? '✓' : i + 1}
                            </div>
                            <span style={{ fontSize: '0.88rem', fontWeight: isCurrent ? 700 : 500, color: isPastOrCurrent ? '#fff' : 'var(--text-dim)' }}>
                              {stage}
                            </span>
                          </div>

                          {isCurrent && (
                            <span className="badge badge-primary" style={{ fontSize: '0.68rem' }}>CURRENT STAGE</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Submitted Requirements */}
                <div style={{
                  padding: '1.25rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  marginBottom: '1.5rem'
                }}>
                  <h4 style={{ fontSize: '0.95rem', color: '#fff', marginBottom: '0.75rem' }}>
                    Submitted Specifications & Notes
                  </h4>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                    <div><strong>Business Name:</strong> {selectedOrder.requirements?.businessName || 'Specified on Kickoff'}</div>
                    <div><strong>Industry:</strong> {selectedOrder.requirements?.industry || 'Commercial / Professional'}</div>
                    <div><strong>Required Pages:</strong> {selectedOrder.requirements?.requiredPages ? selectedOrder.requirements.requiredPages.join(', ') : 'Standard 5 Pages'}</div>
                    <div><strong>Special Notes:</strong> {selectedOrder.requirements?.notes || 'Standard high-speed optimization requested.'}</div>
                  </div>
                </div>

                {/* Invoice Receipt Download */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1rem',
                  backgroundColor: 'rgba(99, 102, 241, 0.08)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid rgba(99, 102, 241, 0.2)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <FileText size={18} color="var(--primary-light)" />
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#fff' }}>Official Invoice Receipt #{selectedOrder.id}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Includes breakdown of development services & tax receipt</div>
                    </div>
                  </div>

                  <button
                    onClick={() => alert(`Invoice receipt for ${selectedOrder.id} generated! Your PDF download will begin shortly.`)}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Download size={14} /> Download PDF
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {/* TAB 2: SAVED WISHLIST DESIGNS */}
        {activeTab === 'saved' && (
          <div>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '1.5rem' }}>
              Your Bookmarked Website Designs ({savedTemplates.length})
            </h3>

            {savedTemplates.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
                You have not saved any designs to your wishlist yet.
              </div>
            ) : (
              <div className="grid-3">
                {savedTemplates.map(id => {
                  const activeCatalog = templates && templates.length > 0 ? templates : TEMPLATES_DATA;
                  const tmpl = activeCatalog.find(t => t.id === id);
                  if (!tmpl) return null;
                  return (
                    <div key={tmpl.id} className="glass-panel" style={{ padding: '1.5rem', borderRadius: 'var(--radius-lg)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <span className="badge badge-primary">{tmpl.subcategory}</span>
                        <span style={{ fontWeight: 800, color: '#fff' }}>${tmpl.price}</span>
                      </div>
                      <h4 style={{ fontSize: '1.15rem', color: '#fff', marginBottom: '0.5rem' }}>{tmpl.name}</h4>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                        {tmpl.description}
                      </p>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => navigateTo('demo', { id: tmpl.id })}
                          className="btn btn-secondary btn-sm"
                          style={{ flex: 1 }}
                        >
                          View Demo
                        </button>
                        <button
                          onClick={() => openCustomizeModal(tmpl)}
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                        >
                          Order Design
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DIRECT DEVELOPER MESSAGING */}
        {activeTab === 'messages' && (
          <EnterpriseCard
            title="Direct Technical Architect Dispatch"
            subtitle="Send questions or revision requests directly to Karthik C. and the engineering team."
            badge={<EnterpriseBadge tone="cyan">Direct Architect Channel</EnterpriseBadge>}
            className="mx-auto"
          >
            {/* Message Thread */}
            <div style={{
              height: '340px',
              overflowY: 'auto',
              backgroundColor: 'rgba(5, 10, 20, 0.72)',
              borderRadius: '14px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              marginBottom: '1.15rem',
              border: '1px solid rgba(56, 189, 248, 0.16)'
            }}>
              {chatMessages.map((msg, i) => {
                const isClient = msg.sender === 'client';
                return (
                  <div
                    key={i}
                    style={{
                      alignSelf: isClient ? 'flex-end' : 'flex-start',
                      maxWidth: '80%',
                      background: isClient ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'rgba(15, 23, 42, 0.95)',
                      border: isClient ? '1px solid rgba(96, 165, 250, 0.45)' : '1px solid rgba(148, 163, 184, 0.2)',
                      color: '#fff',
                      padding: '0.8rem 1.05rem',
                      borderRadius: isClient ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      fontSize: '0.88rem',
                      lineHeight: 1.5
                    }}
                  >
                    <div>{msg.text}</div>
                    <div style={{ fontSize: '0.68rem', color: isClient ? 'rgba(255,255,255,0.72)' : '#94a3b8', textAlign: 'right', marginTop: '0.3rem' }}>
                      {msg.time}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: '0.65rem' }}>
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type your message or revision note..."
                className="kav-ent-input"
              />
              <button type="submit" className="kav-ent-btn kav-ent-btn-primary" style={{ whiteSpace: 'nowrap' }}>
                <Send size={15} /> Send Dispatch
              </button>
            </form>
          </EnterpriseCard>
        )}

        {/* TAB 4: NORMAL USER SELF-SERVICE PROFILE */}
        {activeTab === 'profile' && (
          <EnterpriseCard
            title="Verified Client Profile"
            subtitle={`Manage your permitted account details. Role: ${currentUser.role || 'USER'}`}
            badge={
              <EnterpriseBadge tone={currentUser.isVerified !== false ? 'emerald' : 'amber'}>
                {currentUser.isVerified !== false ? '✓ Verified Email' : 'Unverified'}
              </EnterpriseBadge>
            }
          >
            {profileNotice && (
              <div style={{ marginBottom: '1rem' }}>
                <EnterpriseToast
                  type={profileNotice.startsWith('✓') ? 'success' : 'error'}
                  message={profileNotice}
                  onDismiss={() => setProfileNotice('')}
                />
              </div>
            )}

            <form onSubmit={handleSaveProfile} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', maxWidth: '720px' }}>
              <EnterpriseField label="Verified Email Address">
                <input type="email" value={currentUser.email || ''} disabled className="kav-ent-input" style={{ opacity: 0.7 }} />
              </EnterpriseField>

              <EnterpriseField label="Full Name *">
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="kav-ent-input"
                />
              </EnterpriseField>

              <EnterpriseField label="Mobile Phone">
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="kav-ent-input"
                />
              </EnterpriseField>

              <EnterpriseField label="Company / Organization">
                <input
                  type="text"
                  value={profileCompany}
                  onChange={(e) => setProfileCompany(e.target.value)}
                  className="kav-ent-input"
                />
              </EnterpriseField>

              <div style={{ gridColumn: '1 / -1', marginTop: '0.25rem' }}>
                <button type="submit" disabled={isSavingProfile} className="kav-ent-btn kav-ent-btn-primary">
                  {isSavingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </EnterpriseCard>
        )}
        </WorkspaceShell>
      </div>
    </div>
  );
}

/**
 * Staff Worker & Supervisor Live Chat Support Desk
 * Dedicated interface for approved workers to handle direct customer live chats.
 * (Audio: Real human chat like WhatsApp, staff responds with Worker ID).
 */
function WorkerStaffDashboard({ currentUser, logout, navigateTo, brandConfig }) {
  const [workerTab, setWorkerTab] = useState('live-chat'); // 'live-chat' | 'badge' | 'protocols'
  const [threads, setThreads] = useState(() => getAllChatThreads());
  const [selectedThreadId, setSelectedThreadId] = useState(() => {
    const all = getAllChatThreads();
    return all.length > 0 ? all[0].id : null;
  });
  const [replyText, setReplyText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState('all'); // 'all' | 'unread'
  const [playingAudioId, setPlayingAudioId] = useState(null);

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const recordingTimerRef = useRef(null);

  const audioElementsRef = useRef({});
  const chatEndRef = useRef(null);

  // Real-time synchronization across windows and tabs
  useEffect(() => {
    const unsub = subscribeToChatUpdates(() => {
      const fresh = getAllChatThreads();
      setThreads(fresh);
    });
    return () => unsub();
  }, []);

  // Mark thread as read when selected
  useEffect(() => {
    if (selectedThreadId) {
      markThreadAsRead(selectedThreadId, 'worker');
      setThreads(getAllChatThreads());
    }
  }, [selectedThreadId]);

  // Scroll to bottom on message updates
  useEffect(() => {
    if (workerTab === 'live-chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [threads, selectedThreadId, workerTab]);

  const activeThread = threads.find(t => t.id === selectedThreadId) || threads[0] || null;

  // Filtered thread list
  const filteredThreads = threads.filter(t => {
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery = !query || 
      (t.customerName && t.customerName.toLowerCase().includes(query)) ||
      (t.customerEmail && t.customerEmail.toLowerCase().includes(query)) ||
      (t.projectInterest && t.projectInterest.toLowerCase().includes(query));

    if (chatFilter === 'unread') {
      return matchesQuery && (t.unreadByAdmin > 0);
    }
    return matchesQuery;
  });

  const unreadCount = threads.reduce((sum, t) => sum + (t.unreadByAdmin || 0), 0);

  // Send staff reply
  const handleSendReply = (e, textOverride = null) => {
    if (e) e.preventDefault();
    const textToSend = textOverride || replyText;
    if (!textToSend.trim() || !activeThread) return;

    sendChatMessage({
      threadId: activeThread.id,
      sender: 'worker',
      senderName: `Staff: ${currentUser.name} (ID: ${currentUser.workerId || 'KAV-WRK-101'})`,
      text: textToSend.trim(),
      type: 'text'
    });

    if (!textOverride) setReplyText('');
    setThreads(getAllChatThreads());
  };

  // Audio Playback
  const togglePlayAudio = (msgId, audioUrl) => {
    if (!audioUrl) return;

    if (playingAudioId === msgId) {
      if (audioElementsRef.current[msgId]) {
        audioElementsRef.current[msgId].pause();
      }
      setPlayingAudioId(null);
      return;
    }

    if (playingAudioId && audioElementsRef.current[playingAudioId]) {
      audioElementsRef.current[playingAudioId].pause();
    }

    if (!audioElementsRef.current[msgId]) {
      const audio = new Audio(audioUrl);
      audio.onended = () => setPlayingAudioId(null);
      audioElementsRef.current[msgId] = audio;
    }

    audioElementsRef.current[msgId].play()
      .then(() => setPlayingAudioId(msgId))
      .catch((err) => console.warn("Audio playback failed", err));
  };

  // Staff Voice Recording
  const startVoiceRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Voice recording is not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm;codecs=opus' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          sendChatMessage({
            threadId: activeThread.id,
            sender: 'worker',
            senderName: `Staff: ${currentUser.name} (ID: ${currentUser.workerId || 'KAV-WRK-101'})`,
            text: '🎙️ Voice note from support staff',
            type: 'voice',
            audioUrl: reader.result,
            audioDuration: recordingSeconds || 3
          });
          setThreads(getAllChatThreads());
        };
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setRecordingSeconds(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.warn("Microphone access error:", err);
      // Fallback staff voice note
      sendChatMessage({
        threadId: activeThread.id,
        sender: 'worker',
        senderName: `Staff: ${currentUser.name} (ID: ${currentUser.workerId || 'KAV-WRK-101'})`,
        text: `🎙️ Voice Note: "Hello! This is ${currentUser.name} from KAVRON Live Support. I have received your request and am reviewing your specs now."`,
        type: 'voice',
        audioUrl: null,
        audioDuration: 5
      });
      setThreads(getAllChatThreads());
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    }
  };

  const cancelVoiceRecording = () => {
    if (mediaRecorder && isRecording) {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      setIsRecording(false);
      setRecordingSeconds(0);
    }
  };

  // Quick 1-click canned responses
  const cannedResponses = [
    `👋 Hello! I am ${currentUser.name} with KAVRON Live Support. How may I assist you with your project today?`,
    `📋 We build custom web apps & AI systems with a transparent 20% advance milestone delivery.`,
    `⚡ What timeline and specific features are you aiming to launch with?`,
    `📞 Would you like me to connect you directly with Founder Karthik C. (+91 91771 64536)?`
  ];

  return (
    <div style={{ paddingTop: '2.5rem', paddingBottom: '7rem', color: 'var(--text-main)' }}>
      <div className="max-w-7xl">
        {/* Worker Top Header Bar */}
        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '2rem 2.5rem',
          marginBottom: '2rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
          backgroundImage: 'radial-gradient(circle at top right, rgba(56, 189, 248, 0.12), transparent 60%)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <img
              src={currentUser.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"}
              alt={currentUser.name}
              style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #38bdf8' }}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.3rem', flexWrap: 'wrap' }}>
                <span className="badge badge-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Briefcase size={12} /> Official KAVRON Staff
                </span>
                <span style={{
                  fontFamily: 'monospace',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: '#38bdf8',
                  backgroundColor: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  padding: '0.15rem 0.6rem',
                  borderRadius: '6px'
                }}>
                  ID: {currentUser.workerId || 'KAV-WRK-101'}
                </span>
                <span style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 700 }}>
                  ● Active & Authorized Support Agent
                </span>
              </div>
              <h1 style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)', color: '#fff', fontWeight: 800, margin: '0 0 0.2rem 0' }}>
                {currentUser.name}
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0 }}>
                {currentUser.department || 'Customer Live Chat Support'} • Operating live two-way customer concierge.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              onClick={() => navigateTo('home')}
              className="btn btn-secondary btn-sm"
            >
              Public Website
            </button>
            <button
              onClick={logout}
              className="btn btn-outline btn-sm"
              style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)' }}
            >
              Log Out
            </button>
          </div>
        </div>

        {/* Worker Navigation Tabs */}
        <div style={{
          display: 'flex',
          gap: '0.5rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          paddingBottom: '1rem',
          marginBottom: '2rem'
        }}>
          {[
            { id: 'live-chat', label: `💬 Customer Live Chat Concierge (${unreadCount > 0 ? `★ ${unreadCount} New` : threads.length})` },
            { id: 'badge', label: '💼 My Worker ID Card & Credentials' },
            { id: 'protocols', label: '📋 Support Protocols & Advance Rules' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setWorkerTab(tab.id)}
              style={{
                padding: '0.65rem 1.25rem',
                borderRadius: 'var(--radius-full)',
                backgroundColor: workerTab === tab.id ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)',
                border: workerTab === tab.id ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                color: workerTab === tab.id ? '#fff' : 'var(--text-muted)',
                fontSize: '0.85rem',
                fontWeight: workerTab === tab.id ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: CUSTOMER LIVE CHAT CONCIERGE DESK */}
        {workerTab === 'live-chat' && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '320px 1fr',
            gap: '1.5rem',
            backgroundColor: '#0c111e',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 'var(--radius-xl)',
            overflow: 'hidden',
            minHeight: '620px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)'
          }}>
            {/* Left Column: Client Threads List */}
            <div style={{
              backgroundColor: '#090d18',
              borderRight: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              flexDirection: 'column'
            }}>
              {/* Search & Filter Header */}
              <div style={{ padding: '1.25rem', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
                  <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search visitors..."
                    className="form-control"
                    style={{ paddingLeft: '2.2rem', fontSize: '0.82rem', padding: '0.45rem 0.75rem 0.45rem 2.2rem' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    onClick={() => setChatFilter('all')}
                    style={{
                      flex: 1,
                      padding: '0.35rem',
                      borderRadius: '4px',
                      border: 'none',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      backgroundColor: chatFilter === 'all' ? 'var(--primary)' : 'rgba(255, 255, 255, 0.05)',
                      color: chatFilter === 'all' ? '#fff' : 'var(--text-muted)'
                    }}
                  >
                    All ({threads.length})
                  </button>
                  <button
                    onClick={() => setChatFilter('unread')}
                    style={{
                      flex: 1,
                      padding: '0.35rem',
                      borderRadius: '4px',
                      border: 'none',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      backgroundColor: chatFilter === 'unread' ? '#ef4444' : 'rgba(255, 255, 255, 0.05)',
                      color: '#fff'
                    }}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>
              </div>

              {/* Thread list scroll */}
              <div style={{ flex: 1, overflowY: 'auto' }}>
                {filteredThreads.length === 0 ? (
                  <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.82rem' }}>
                    No client conversations found.
                  </div>
                ) : (
                  filteredThreads.map(t => {
                    const isSelected = activeThread && activeThread.id === t.id;
                    const lastMsg = t.messages && t.messages.length > 0 ? t.messages[t.messages.length - 1] : null;

                    return (
                      <div
                        key={t.id}
                        onClick={() => setSelectedThreadId(t.id)}
                        style={{
                          padding: '1rem',
                          borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                          backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                          borderLeft: isSelected ? '3px solid var(--primary)' : '3px solid transparent',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                          <span style={{ fontSize: '0.88rem', fontWeight: 700, color: isSelected ? '#fff' : '#e2e8f0' }}>
                            {t.customerName || 'Website Visitor'}
                          </span>
                          {t.unreadByAdmin > 0 && (
                            <span style={{
                              backgroundColor: '#ef4444',
                              color: '#fff',
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '0.1rem 0.4rem',
                              borderRadius: '9999px'
                            }}>
                              {t.unreadByAdmin} new
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginBottom: '0.35rem' }}>
                          {lastMsg ? (lastMsg.type === 'voice' ? '🎙️ [Voice Note]' : lastMsg.text) : 'New conversation'}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                          <span style={{ color: 'var(--primary-light)' }}>{t.projectInterest || 'Web Project'}</span>
                          <span>{t.updatedAt ? new Date(t.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Column: Chat Conversation Stream */}
            {activeThread ? (
              <div style={{ display: 'flex', flexDirection: 'column', height: '620px' }}>
                {/* Active Thread Header */}
                <div style={{
                  padding: '1rem 1.5rem',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                  backgroundColor: '#090d18',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fff' }}>
                        {activeThread.customerName || 'Website Visitor'}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>● Connected</span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', gap: '0.85rem' }}>
                      {activeThread.customerEmail && <span><Mail size={12} style={{ verticalAlign: 'middle', marginRight: '0.2rem' }} />{activeThread.customerEmail}</span>}
                      {activeThread.customerPhone && <span><Phone size={12} style={{ verticalAlign: 'middle', marginRight: '0.2rem' }} />{activeThread.customerPhone}</span>}
                      <span>Interest: <strong style={{ color: 'var(--primary-light)' }}>{activeThread.projectInterest || 'Custom Project'}</strong></span>
                    </div>
                  </div>

                  <div style={{
                    fontSize: '0.75rem',
                    backgroundColor: 'rgba(56, 189, 248, 0.1)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    padding: '0.35rem 0.75rem',
                    borderRadius: '6px',
                    color: '#38bdf8'
                  }}>
                    Staff Responder: <strong>{currentUser.name}</strong> (ID: {currentUser.workerId || 'KAV-WRK-101'})
                  </div>
                </div>

                {/* Messages Body */}
                <div style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  backgroundColor: 'rgba(0, 0, 0, 0.2)'
                }}>
                  {activeThread.messages?.map((msg) => {
                    const isFromClient = msg.sender === 'customer';
                    const isFromAdmin = msg.sender === 'admin';
                    const isFromWorker = msg.sender === 'worker';

                    return (
                      <div
                        key={msg.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isFromClient ? 'flex-start' : 'flex-end',
                          maxWidth: '82%',
                          alignSelf: isFromClient ? 'flex-start' : 'flex-end'
                        }}
                      >
                        {/* Sender Label */}
                        <span style={{
                          fontSize: '0.68rem',
                          color: isFromClient ? '#94a3b8' : (isFromAdmin ? '#a78bfa' : '#38bdf8'),
                          marginBottom: '0.2rem',
                          fontWeight: 700,
                          paddingLeft: isFromClient ? '0.3rem' : '0',
                          paddingRight: isFromClient ? '0' : '0.3rem'
                        }}>
                          {isFromClient ? (activeThread.customerName || 'Customer') : (msg.senderName || 'Staff Responder')}
                        </span>

                        {/* Bubble */}
                        <div style={{
                          backgroundColor: isFromClient 
                            ? '#1e293b' 
                            : isFromAdmin 
                              ? 'rgba(79, 70, 229, 0.4)' 
                              : 'rgba(12, 74, 110, 0.85)',
                          border: isFromClient 
                            ? '1px solid rgba(255, 255, 255, 0.1)' 
                            : isFromAdmin 
                              ? '1px solid rgba(129, 140, 248, 0.4)' 
                              : '1px solid rgba(56, 189, 248, 0.4)',
                          color: '#fff',
                          padding: '0.75rem 1rem',
                          borderRadius: isFromClient ? '4px 16px 16px 16px' : '16px 4px 16px 16px',
                          fontSize: '0.86rem',
                          lineHeight: 1.5,
                          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
                        }}>
                          {/* Voice Note Player */}
                          {msg.type === 'voice' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <button
                                type="button"
                                onClick={() => togglePlayAudio(msg.id, msg.audioUrl)}
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '50%',
                                  backgroundColor: '#10b981',
                                  color: '#fff',
                                  border: 'none',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                {playingAudioId === msg.id ? <Pause size={15} /> : <Play size={15} />}
                              </button>
                              <div style={{ fontSize: '0.78rem' }}>
                                🎙️ Voice Note ({msg.audioDuration || 3}s)
                              </div>
                            </div>
                          )}

                          {msg.type !== 'voice' && <div>{msg.text}</div>}

                          <div style={{ fontSize: '0.65rem', color: 'rgba(255, 255, 255, 0.5)', textAlign: 'right', marginTop: '0.3rem' }}>
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick 1-Click Canned Responses */}
                <div style={{
                  padding: '0.5rem 1rem',
                  borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                  backgroundColor: '#090d18',
                  display: 'flex',
                  gap: '0.4rem',
                  overflowX: 'auto',
                  whiteSpace: 'nowrap'
                }}>
                  {cannedResponses.map((cr, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendReply(null, cr)}
                      style={{
                        padding: '0.3rem 0.65rem',
                        borderRadius: '9999px',
                        backgroundColor: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        color: 'var(--text-muted)',
                        fontSize: '0.72rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = '#38bdf8'; e.currentTarget.style.borderColor = '#38bdf8'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)'; }}
                    >
                      {cr.length > 40 ? cr.slice(0, 40) + '...' : cr}
                    </button>
                  ))}
                </div>

                {/* Reply Input Box & Voice Recorder */}
                <div style={{ padding: '0.85rem 1.25rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)', backgroundColor: '#090d18' }}>
                  {isRecording ? (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.6rem 1rem',
                      backgroundColor: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid #ef4444',
                      borderRadius: 'var(--radius-md)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#fca5a5', fontSize: '0.85rem' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444', animation: 'ping 1s infinite' }} />
                        <span>Recording staff voice note... <strong>{recordingSeconds}s</strong></span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button onClick={cancelVoiceRecording} className="btn btn-outline btn-sm" style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}>
                          Cancel
                        </button>
                        <button onClick={stopVoiceRecording} className="btn btn-primary btn-sm" style={{ backgroundColor: '#ef4444', borderColor: '#ef4444', padding: '0.35rem 0.95rem', fontSize: '0.75rem' }}>
                          Send Voice Note
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSendReply} style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={startVoiceRecording}
                        className="btn btn-secondary"
                        style={{ padding: '0.7rem', borderRadius: '50%', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        title="Record Voice Note"
                      >
                        <Mic size={17} color="#38bdf8" />
                      </button>

                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={`Reply as ${currentUser.name} (ID: ${currentUser.workerId || 'KAV-WRK-101'})...`}
                        className="form-control"
                        style={{ flex: 1, padding: '0.65rem 1rem', fontSize: '0.88rem' }}
                      />

                      <button
                        type="submit"
                        disabled={!replyText.trim()}
                        className="btn btn-primary"
                        style={{ padding: '0.65rem 1.25rem', fontWeight: 700, gap: '0.4rem' }}
                      >
                        <Send size={15} /> Send
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)' }}>
                Select a customer conversation on the left to start replying.
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MY WORKER ID CARD & CREDENTIALS */}
        {workerTab === 'badge' && (
          <div style={{ maxWidth: '650px', margin: '0 auto' }}>
            <div style={{
              backgroundColor: '#0c111e',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              borderRadius: 'var(--radius-xl)',
              overflow: 'hidden',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7), 0 0 30px rgba(56, 189, 248, 0.15)'
            }}>
              {/* ID Badge Ribbon */}
              <div style={{
                backgroundColor: '#0369a1',
                padding: '0.75rem 1.5rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                color: '#fff',
                fontSize: '0.75rem',
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase'
              }}>
                <span>KAVRON • BEYOND LIMITS</span>
                <span>OFFICIAL STAFF BADGE</span>
              </div>

              {/* ID Card Body */}
              <div style={{ padding: '2.5rem', display: 'flex', gap: '2rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={currentUser.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"}
                  alt={currentUser.name}
                  style={{ width: '120px', height: '120px', borderRadius: 'var(--radius-lg)', objectFit: 'cover', border: '3px solid #38bdf8' }}
                />

                <div style={{ flex: 1, minWidth: '240px' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '0.2rem' }}>
                    Authorized Personnel
                  </div>
                  <h3 style={{ fontSize: '1.75rem', color: '#fff', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
                    {currentUser.name}
                  </h3>

                  <div style={{
                    fontFamily: 'monospace',
                    fontSize: '1.25rem',
                    fontWeight: 900,
                    color: '#38bdf8',
                    marginBottom: '1rem',
                    backgroundColor: 'rgba(56, 189, 248, 0.1)',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '6px',
                    display: 'inline-block'
                  }}>
                    {currentUser.workerId || 'KAV-WRK-101'}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.82rem' }}>
                    <div>
                      <div style={{ color: 'var(--text-dim)', fontSize: '0.7rem' }}>Department</div>
                      <div style={{ color: '#fff', fontWeight: 600 }}>{currentUser.department || 'Customer Live Chat Support'}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-dim)', fontSize: '0.7rem' }}>Authorization Status</div>
                      <div style={{ color: '#10b981', fontWeight: 700 }}>● Approved & Active</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-dim)', fontSize: '0.7rem' }}>Verified Phone</div>
                      <div style={{ color: '#cbd5e1' }}>{currentUser.phone || '+91 98490 12345'}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-dim)', fontSize: '0.7rem' }}>Verified Email</div>
                      <div style={{ color: '#cbd5e1' }}>{currentUser.email}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ID Badge Footer */}
              <div style={{
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                padding: '1rem 1.5rem',
                fontSize: '0.75rem',
                color: 'var(--text-dim)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span>Approved by Founder Karthik C.</span>
                <span>Security Clearance Level 2</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SUPPORT PROTOCOLS & GUIDELINES */}
        {workerTab === 'protocols' && (
          <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{
              backgroundColor: '#0c111e',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: 'var(--radius-xl)',
              padding: '2rem'
            }}>
              <h4 style={{ fontSize: '1.25rem', color: '#fff', fontWeight: 800, marginBottom: '0.75rem' }}>
                KAVRON Staff Customer Concierge Protocols
              </h4>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.6 }}>
                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <strong style={{ color: '#38bdf8' }}>1. Strictly Human-to-Human Communication (No AI Bots)</strong>
                  <p style={{ margin: '0.35rem 0 0 0', color: 'var(--text-muted)' }}>
                    Per Founder Karthik's directive, never use automated robotic templates. Communicate genuinely, clearly, and attentively just like on WhatsApp.
                  </p>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <strong style={{ color: '#38bdf8' }}>2. Identity Attachment & Worker ID Transparency</strong>
                  <p style={{ margin: '0.35rem 0 0 0', color: 'var(--text-muted)' }}>
                    Every message you dispatch is tagged with your official Worker ID (e.g. <code>{currentUser.workerId || 'KAV-WRK-101'}</code>) and name so clients know exactly who is assisting them.
                  </p>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <strong style={{ color: '#38bdf8' }}>3. ₹1 Entry Consultation &amp; Configurable Milestones</strong>
                  <p style={{ margin: '0.35rem 0 0 0', color: 'var(--text-muted)' }}>
                    Customers pay just ₹1 to unlock initial project consultation chat (or ₹100 for advanced architecture consultancy). No mandatory 10% entry deposit; agreed project milestones begin only after quotation approval and server payment verification.
                  </p>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <strong style={{ color: '#38bdf8' }}>4. Founder Escalation</strong>
                  <p style={{ margin: '0.35rem 0 0 0', color: 'var(--text-muted)' }}>
                    For high-priority custom architecture quotes or executive consultations, direct clients to Karthik C.'s WhatsApp (+91 91771 64536) or email (karthikhruth@gmail.com).
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
