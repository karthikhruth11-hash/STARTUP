import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { 
  ShieldCheck, 
  DollarSign, 
  Layers, 
  Users, 
  FileText, 
  Settings, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  RefreshCw, 
  Sparkles,
  Lock,
  Eye,
  Sliders,
  Database,
  Search,
  MessageCircle,
  QrCode,
  Trash2,
  Edit2,
  TrendingUp,
  Activity,
  ArrowRight,
  Plus,
  ExternalLink,
  Link,
  Globe,
  X,
  RotateCcw,
  Phone,
  Smartphone,
  Check,
  LogIn,
  Filter,
  Shield,
  Key,
  User,
  Mail,
  Copy,
  Send,
  Mic,
  MicOff,
  Play,
  Pause,
  Volume2,
  Briefcase,
  UserCheck,
  UserX,
  Calendar,
  MapPin,
  Download,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Bot,
  Headphones
} from 'lucide-react';
import { TEMPLATES_DATA } from '../data/templatesData';
import { BRAND_PRESETS } from '../context/AppContext';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { apiRequest, getAuthToken } from '../utils/apiClient';
import WorkspaceShell from '../components/workspace/WorkspaceShell';
import { getAdminNavigationGroups } from '../config/workspaceNavigation';
import {
  LuxuryAreaLineChart,
  LuxuryBarChart,
  LuxuryDonutChart
} from '../components/charts/PremiumCharts';
import { 
  getAllChatThreads, 
  getChatThread, 
  sendChatMessage, 
  markThreadAsRead, 
  deleteChatThread, 
  subscribeToChatUpdates,
  playChatNotificationSound 
} from '../utils/liveChatService';
import AdminLifecycleHub from '../components/lifecycle/AdminLifecycleHub';
import AdminAiStudioHub from '../components/ai-studio/AdminAiStudioHub';
import AdminPlatformV2Panels from '../components/lifecycle/AdminPlatformV2Panels';
import AdminPaymentSecurityCenter from '../components/lifecycle/AdminPaymentSecurityCenter';
import EnterpriseAdminHub from '../components/enterprise/EnterpriseAdminHub';
import FounderCommandOs from '../components/os/FounderCommandOs';
import AdminOrgOpsOs from '../components/os/AdminOrgOpsOs';
import CompanyGrowthDashboard from '../components/os/CompanyGrowthDashboard';
import AdminRecruitmentCenter from '../components/recruitment/AdminRecruitmentCenter';
import AdminTrainingAcademy from '../components/training/AdminTrainingAcademy';
import AdminEmployeesEnterprisePanel from '../components/training/AdminEmployeesEnterprisePanel';
import AdminAutomationHub from '../components/os/AdminAutomationHub';
import AdminClientProjectsSyncPanel from '../components/lifecycle/AdminClientProjectsSyncPanel';

export default function AdminDashboard() {
  const { 
    currentUser, 
    orders, 
    updateOrderStatus, 
    updateOrderPhone,
    updateClientPhone,
    approveOrderPayment,
    rejectOrderPayment,
    enquiries, 
    updateEnquiryStatus, 
    brandConfig, 
    toggleBrandPreset, 
    updateBrandCustom, 
    navigateTo, 
    login, 
    logout,
    registeredUsers,
    deleteRegisteredUser,
    refreshAdminUsers,
    approveWorker,
    rejectWorker,
    loginAuditTrail,
    sendOtpSms,
    validatePhoneNumber,
    validateEmail,
    getActiveOtpsList,
    getOtpDispatchHistory,
    fetchAdminOtpAudit,
    getGatewayConfig,
    saveGatewayConfig,
    testLiveGatewayConnection,
    pricingPlans,
    updatePricingPlan,
    createPricingPlan,
    services = [],
    updateServiceItem,
    addons = [],
    updateAddonItem,
    templateCustomPrices,
    updateTemplatePrice,
    visitorStats,
    templates,
    addNewTemplate,
    updateTemplate,
    deleteTemplate,
    resetTemplatesToDefault,
    voiceCallLogs = [],
    deleteVoiceCallLog,
    clearAllVoiceLogs,
    triggerOneTimeOnboardingCall,
    startInboundSupportCall,
    dispatchRealSimCardOutboundCall,
    getTelephonyGatewayConfig,
    saveTelephonyGatewayConfig
  } = useApp();

  // Active catalog list (from dynamic state or fallback)
  const catalogList = templates && templates.length > 0 ? templates : TEMPLATES_DATA;

  // Admin PIN / password state for unlocking if not already admin
  const [adminPin, setAdminPin] = useState('');
  const [pinError, setPinError] = useState('');

  // Active admin tab (defaulted to Live Demos & Link Manager)
  const [adminSection, setAdminSection] = useState('templates'); 

  // Branding edit form state
  const [customBrandName, setCustomBrandName] = useState(brandConfig.brandName);
  const [customTagline, setCustomTagline] = useState(brandConfig.tagline);
  const [customEmail, setCustomEmail] = useState(brandConfig.email);
  const [customPhone, setCustomPhone] = useState(brandConfig.phone);
  const [customLocation, setCustomLocation] = useState(brandConfig.location);
  const [customColor, setCustomColor] = useState(brandConfig.primaryColor);
  const [brandSavedNotice, setBrandSavedNotice] = useState(false);

  // Rate customizer state (Synced from authoritative SQLite database)
  const [planRates, setPlanRates] = useState({});
  const [serviceRates, setServiceRates] = useState({});
  const [addonRates, setAddonRates] = useState({});
  const [newPkgForm, setNewPkgForm] = useState({ name: '', badge: 'Custom Tier', tagline: '', priceInr: '', priceUsd: '', discountPercent: 0, timeline: '5 - 7 business days' });
  const [rateSavedNotice, setRateSavedNotice] = useState('');
  const [rateErrorNotice, setRateErrorNotice] = useState('');
  const [savingRateId, setSavingRateId] = useState(null);
  const [templateSearch, setTemplateSearch] = useState('');
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [tempTemplatePrice, setTempTemplatePrice] = useState('');

  useEffect(() => {
    const nextPlans = {};
    (pricingPlans || []).forEach(p => {
      nextPlans[p.id] = {
        name: p.name,
        badge: p.badge,
        tagline: p.tagline || '',
        price: p.price,
        priceInr: p.priceInr,
        discountPercent: p.discountPercent || 0,
        timeline: p.timeline || '',
        enabled: p.enabled !== false
      };
    });
    setPlanRates(nextPlans);
  }, [pricingPlans]);

  useEffect(() => {
    const nextSrv = {};
    (services || []).forEach(s => {
      nextSrv[s.slug] = {
        title: s.title,
        shortDescription: s.shortDescription || '',
        startingPriceInr: s.startingPriceInr || 4999,
        startingPriceUsd: s.startingPriceUsd || 59,
        timeline: s.timeline || '3 - 7 days',
        enabled: s.enabled !== false
      };
    });
    setServiceRates(nextSrv);
  }, [services]);

  useEffect(() => {
    const nextAddons = {};
    (addons || []).forEach(a => {
      nextAddons[a.id] = {
        name: a.name,
        priceInr: a.priceInr,
        priceUsd: a.priceUsd || a.price,
        enabled: a.enabled !== false
      };
    });
    setAddonRates(nextAddons);
  }, [addons]);

  // Member & Login Activity Dashboard States (Dedicated Admin view for registered & sign-in members)
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [clientFilterStatus, setClientFilterStatus] = useState('all'); // 'all' | 'verified' | 'hasOrders'
  const [clientSubTab, setClientSubTab] = useState('directory'); // 'directory' | 'audit' | 'live-otps' | 'security'
  const [selectedClientForView, setSelectedClientForView] = useState(null);

  // AI Voice Agent Calling Desk States (Dedicated Admin View for Audio 2 Transcripts & Call Logs)
  const [voiceSearchQuery, setVoiceSearchQuery] = useState('');
  const [voiceFilterType, setVoiceFilterType] = useState('all'); // 'all' | 'outbound_onboarding' | 'inbound_support'
  const [voiceFilterLang, setVoiceFilterLang] = useState('all'); // 'all' | 'te' | 'hi' | 'en'
  const [selectedVoiceCallForView, setSelectedVoiceCallForView] = useState(null);
  const [voiceDeskNotice, setVoiceDeskNotice] = useState('');

  // Real SIM Telephony Gateway Configuration States
  const [telephonyCfg, setTelephonyCfg] = useState(() => (typeof getTelephonyGatewayConfig === 'function' ? getTelephonyGatewayConfig() : { provider: 'retell', retellApiKey: '', retellAgentId: '', outboundCallerId: BUSINESS_CONFIG.phone }));
  const [testSimPhone, setTestSimPhone] = useState(BUSINESS_CONFIG.phone);
  const [isDialingSim, setIsDialingSim] = useState(false);
  const [telephonyNotice, setTelephonyNotice] = useState('');

  // Staff & Worker Approvals Desk States (Audio: Worker registration with OTP and admin acceptance)
  const [workerCustomIds, setWorkerCustomIds] = useState({});
  const [workerDepartmentEdits, setWorkerDepartmentEdits] = useState({});
  const [workerActionNotice, setWorkerActionNotice] = useState('');
  const [workerRefreshError, setWorkerRefreshError] = useState('');

  useEffect(() => {
    if (String(currentUser?.role || '').toUpperCase() !== 'ADMIN') return undefined;

    let active = true;
    let refreshInProgress = false;
    const refresh = async () => {
      if (refreshInProgress) return;
      refreshInProgress = true;
      try {
        await refreshAdminUsers();
        if (active) setWorkerRefreshError('');
      } catch (err) {
        if (active) setWorkerRefreshError(err.message || 'Unable to refresh registered users.');
      } finally {
        refreshInProgress = false;
      }
    };

    refresh();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [currentUser?.id, currentUser?.role, refreshAdminUsers]);

  const handleRefreshWorkerRegistrations = async () => {
    setWorkerRefreshError('');
    try {
      await refreshAdminUsers();
    } catch (err) {
      setWorkerRefreshError(err.message || 'Unable to refresh registered users.');
    }
  };

  // Live Active OTPs & Dispatch Tracker States (Real-time monitoring for Karthik)
  const [activeOtpsList, setActiveOtpsList] = useState(() => (typeof getActiveOtpsList === 'function' ? getActiveOtpsList() : []));
  const [otpDispatchLogs, setOtpDispatchLogs] = useState(() => (typeof getOtpDispatchHistory === 'function' ? getOtpDispatchHistory() : []));
  const [adminOtpEmail, setAdminOtpEmail] = useState('');
  const [adminOtpPhone, setAdminOtpPhone] = useState('');
  const [adminOtpName, setAdminOtpName] = useState('');
  const [adminDispatchNotice, setAdminDispatchNotice] = useState('');
  const [isAdminSendingOtp, setIsAdminSendingOtp] = useState(false);
  const [copiedOtpId, setCopiedOtpId] = useState(null);

  // Live Resend & Telecom Gateway Configuration States
  const [gatewayConfig, setGatewayConfig] = useState(() => (typeof getGatewayConfig === 'function' ? getGatewayConfig() : { resendApiKey: '', fast2SmsKey: '', twoFactorKey: '' }));
  const [gatewaySavedNotice, setGatewaySavedNotice] = useState('');
  const [testGatewayStatus, setTestGatewayStatus] = useState('');
  const [isTestingGateway, setIsTestingGateway] = useState(false);

  const handleSaveGateway = (e) => {
    if (e) e.preventDefault();
    if (typeof saveGatewayConfig === 'function') {
      saveGatewayConfig(gatewayConfig);
      setGatewaySavedNotice('✓ Live Gateway configuration saved! New OTP dispatches will connect directly to the Resend API.');
      setTimeout(() => setGatewaySavedNotice(''), 4000);
    }
  };

  const handleTestLiveGateway = async () => {
    setIsTestingGateway(true);
    setTestGatewayStatus('');
    try {
      const res = await testLiveGatewayConnection({
        email: BUSINESS_CONFIG.adminEmail,
        phone: BUSINESS_CONFIG.phone
      });
      setIsTestingGateway(false);
      if (res.success) {
        setTestGatewayStatus(`✓ Real-time test email successfully dispatched via Resend to ${BUSINESS_CONFIG.adminEmail}! Check your Gmail inbox now.`);
      } else {
        setTestGatewayStatus(`Notice: Resend email dispatch returned: ${res.emailResult?.resendError || 'Awaiting API Key'}. Please ensure your Resend API key is valid.`);
      }
    } catch (err) {
      setIsTestingGateway(false);
      setTestGatewayStatus(`Error testing gateway: ${err.message}`);
    }
  };

  const refreshLiveOtps = async () => {
    if (typeof fetchAdminOtpAudit === 'function') {
      const res = await fetchAdminOtpAudit();
      if (res?.success) {
        setActiveOtpsList(res.active || []);
        setOtpDispatchLogs(res.history || []);
        return;
      }
    }
    if (typeof getActiveOtpsList === 'function') {
      setActiveOtpsList(getActiveOtpsList());
    }
    if (typeof getOtpDispatchHistory === 'function') {
      setOtpDispatchLogs(getOtpDispatchHistory());
    }
  };

  // ============================================================
  // DIRECT IN-WEBSITE LIVE CHAT STATES & HANDLERS (ADMIN DESK)
  // ============================================================
  const [liveChatThreads, setLiveChatThreads] = useState(() => getAllChatThreads());
  const [selectedChatThreadId, setSelectedChatThreadId] = useState(() => {
    const all = getAllChatThreads();
    return all.length > 0 ? all[0].id : null;
  });
  const [adminChatReply, setAdminChatReply] = useState('');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState('all'); // 'all' | 'unread' | 'voice'
  const [playingAdminAudioId, setPlayingAdminAudioId] = useState(null);
  const adminAudioElementsRef = useRef({});
  const adminChatEndRef = useRef(null);

  // Admin voice note recording states
  const [adminIsRecordingVoice, setAdminIsRecordingVoice] = useState(false);
  const [adminRecordingSeconds, setAdminRecordingSeconds] = useState(0);
  const [adminMediaRecorder, setAdminMediaRecorder] = useState(null);
  const adminRecordingTimerRef = useRef(null);

  // Subscribe to real-time chat updates across tabs & windows
  useEffect(() => {
    const unsub = subscribeToChatUpdates(() => {
      const fresh = getAllChatThreads();
      setLiveChatThreads(fresh);
    });
    return () => unsub();
  }, []);

  // When selected thread changes or new messages arrive, mark read
  useEffect(() => {
    if (selectedChatThreadId && adminSection === 'live-chats') {
      markThreadAsRead(selectedChatThreadId, 'admin');
      setLiveChatThreads(getAllChatThreads());
    }
  }, [selectedChatThreadId, adminSection]);

  // Scroll to bottom of chat
  useEffect(() => {
    if (adminSection === 'live-chats' && adminChatEndRef.current) {
      adminChatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [liveChatThreads, selectedChatThreadId, adminSection]);

  // Handle Admin Send Message
  const handleAdminSendMessage = (e, textOverride = null) => {
    if (e) e.preventDefault();
    const textToSend = textOverride || adminChatReply;
    if (!textToSend.trim() || !selectedChatThreadId) return;

    sendChatMessage({
      threadId: selectedChatThreadId,
      sender: 'admin',
      senderName: `${BUSINESS_CONFIG.founderName} (Lead Architect)`,
      text: textToSend,
      type: 'text'
    });

    if (!textOverride) setAdminChatReply('');
    const fresh = getAllChatThreads();
    setLiveChatThreads(fresh);
  };

  // Handle Admin Voice Recording
  const startAdminVoiceRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Voice recording not supported in this browser.');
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
            threadId: selectedChatThreadId,
            sender: 'admin',
            senderName: `${BUSINESS_CONFIG.founderName} (Lead Architect)`,
            text: '🎙️ Voice note from Architect Karthik',
            type: 'voice',
            audioUrl: reader.result,
            audioDuration: adminRecordingSeconds || 3
          });
          setLiveChatThreads(getAllChatThreads());
        };
        stream.getTracks().forEach(track => track.stop());
      };
      recorder.start();
      setAdminMediaRecorder(recorder);
      setAdminIsRecordingVoice(true);
      setAdminRecordingSeconds(0);
      adminRecordingTimerRef.current = setInterval(() => {
        setAdminRecordingSeconds(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.warn('Microphone error:', err);
    }
  };

  const stopAdminVoiceRecording = () => {
    if (adminMediaRecorder && adminIsRecordingVoice) {
      adminMediaRecorder.stop();
      setAdminIsRecordingVoice(false);
      if (adminRecordingTimerRef.current) clearInterval(adminRecordingTimerRef.current);
    }
  };

  const cancelAdminVoiceRecording = () => {
    if (adminMediaRecorder && adminIsRecordingVoice) {
      if (adminRecordingTimerRef.current) clearInterval(adminRecordingTimerRef.current);
      setAdminIsRecordingVoice(false);
      setAdminRecordingSeconds(0);
    }
  };

  const togglePlayAdminAudio = (msgId, audioUrl) => {
    if (!audioUrl) return;
    if (playingAdminAudioId === msgId) {
      if (adminAudioElementsRef.current[msgId]) {
        adminAudioElementsRef.current[msgId].pause();
      }
      setPlayingAdminAudioId(null);
    } else {
      if (playingAdminAudioId && adminAudioElementsRef.current[playingAdminAudioId]) {
        adminAudioElementsRef.current[playingAdminAudioId].pause();
      }
      if (!adminAudioElementsRef.current[msgId]) {
        const audio = new Audio(audioUrl);
        audio.onended = () => setPlayingAdminAudioId(null);
        adminAudioElementsRef.current[msgId] = audio;
      }
      adminAudioElementsRef.current[msgId].play().then(() => {
        setPlayingAdminAudioId(msgId);
      }).catch(err => {
        console.warn('Audio play error', err);
        setPlayingAdminAudioId(null);
      });
    }
  };

  const handleDeleteChatThread = (threadIdToDelete) => {
    if (window.confirm('Are you sure you want to delete this chat thread?')) {
      deleteChatThread(threadIdToDelete);
      const remaining = getAllChatThreads();
      setLiveChatThreads(remaining);
      if (selectedChatThreadId === threadIdToDelete) {
        setSelectedChatThreadId(remaining.length > 0 ? remaining[0].id : null);
      }
    }
  };

  const liveChatUnreadCount = liveChatThreads.reduce((sum, t) => sum + (t.unreadByAdmin || 0), 0);
  const activeChatThread = liveChatThreads.find(t => t.id === selectedChatThreadId) || liveChatThreads[0] || null;

  // Client Phone / WhatsApp Editor State (Audio: Fix Admin WhatsApp redirect to user's real number)
  const [editingPhoneTarget, setEditingPhoneTarget] = useState(null); // { type: 'order'|'client', id, name, email, phone, projectName }
  const [phoneEditorInput, setPhoneEditorInput] = useState('');
  const [openWhatsAppAfterSave, setOpenWhatsAppAfterSave] = useState(false);

  // Helper to resolve client's real phone (prevents defaulting to Karthik's own phone)
  const getClientPhone = (order) => {
    let p = order.customerPhone;
    if (!p && order.customerEmail) {
      const u = registeredUsers?.find(user => user.email?.toLowerCase() === order.customerEmail.toLowerCase());
      if (u?.phone) p = u.phone;
    }
    if (!p) return null;
    const digits = p.replace(/[^0-9]/g, '');
    if (digits === '919177164536' || digits === '9177164536') {
      return null; // Founder's phone was mistakenly assigned, treat as not set
    }
    return p.trim() ? p.trim() : null;
  };

  const handleOpenOrderPhoneEditor = (order, openWhatsApp = false) => {
    const current = getClientPhone(order) || '';
    setEditingPhoneTarget({
      type: 'order',
      id: order.id,
      name: order.customerName,
      email: order.customerEmail,
      phone: current,
      projectName: order.projectName
    });
    setPhoneEditorInput(current);
    setOpenWhatsAppAfterSave(openWhatsApp);
  };

  const handleOpenClientPhoneEditor = (client, openWhatsApp = false) => {
    let current = client.phone || '';
    const digits = current.replace(/[^0-9]/g, '');
    if (digits === '919177164536' || digits === '9177164536') {
      current = '';
    }
    setEditingPhoneTarget({
      type: 'client',
      id: client.id,
      name: client.name,
      email: client.email,
      phone: current,
      projectName: 'Website Project'
    });
    setPhoneEditorInput(current);
    setOpenWhatsAppAfterSave(openWhatsApp);
  };

  const handleSavePhoneTarget = (e) => {
    e.preventDefault();
    if (!editingPhoneTarget) return;
    const clean = phoneEditorInput.trim();
    if (!clean) return;

    if (editingPhoneTarget.type === 'order') {
      updateOrderPhone(editingPhoneTarget.id, clean);
    } else if (editingPhoneTarget.type === 'client') {
      updateClientPhone(editingPhoneTarget.id, clean);
    }

    if (openWhatsAppAfterSave) {
      const digits = clean.replace(/[^0-9]/g, '');
      const msg = editingPhoneTarget.type === 'order'
        ? `Hello ${editingPhoneTarget.name}! Karthik here from KAVRON regarding your project ${editingPhoneTarget.id} (${editingPhoneTarget.projectName}).`
        : `Hello ${editingPhoneTarget.name}! This is Karthik from KAVRON. How can I help with your website project today?`;
      const url = `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    setEditingPhoneTarget(null);
    setPhoneEditorInput('');
  };

  // Live Demos & Link Manager state (Audio 1 & Audio 4)
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [editingDemoItem, setEditingDemoItem] = useState(null);
  const [demoSearch, setDemoSearch] = useState('');
  const [demoCategoryFilter, setDemoCategoryFilter] = useState('all');
  const [demoSuccessMsg, setDemoSuccessMsg] = useState('');
  const [demoForm, setDemoForm] = useState({
    name: '',
    externalUrl: '',
    category: 'business',
    subcategory: 'Fashion & Apparel Retail',
    price: 99,
    priceInr: 7999,
    deliveryDays: '3-5 business days',
    tagline: 'Live production website engineered by Karthik C.',
    description: 'Responsive, mobile-optimized application with client ordering and payment verification.',
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
    stack: 'React, Live Production, Client APIs, UPI QR'
  });

  const handleOpenAddDemo = () => {
    setEditingDemoItem(null);
    setDemoForm({
      name: '',
      externalUrl: '',
      category: 'business',
      subcategory: 'Fashion & Apparel Retail',
      price: 99,
      priceInr: 7999,
      deliveryDays: '3-5 business days',
      tagline: 'Live production website engineered by Karthik C.',
      description: 'Responsive, mobile-optimized application with client ordering and payment verification.',
      image: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80',
      stack: 'React, CSS3 Grid, Shopping Cart, WhatsApp API, UPI QR'
    });
    setIsDemoModalOpen(true);
  };

  const handleOpenEditDemo = (template) => {
    setEditingDemoItem(template);
    setDemoForm({
      name: template.name || '',
      externalUrl: template.externalUrl || '',
      category: template.category || 'business',
      subcategory: template.subcategory || '',
      price: templateCustomPrices[template.id] || template.price || 99,
      priceInr: template.priceInr || 7999,
      deliveryDays: template.deliveryDays || '3-5 business days',
      tagline: template.tagline || '',
      description: template.description || '',
      image: template.image || '',
      stack: Array.isArray(template.stack) ? template.stack.join(', ') : (template.stack || '')
    });
    setIsDemoModalOpen(true);
  };

  const handleSaveDemo = (e) => {
    e.preventDefault();
    if (!demoForm.name.trim()) return;

    const stackArr = typeof demoForm.stack === 'string'
      ? demoForm.stack.split(',').map(s => s.trim()).filter(Boolean)
      : demoForm.stack;

    if (editingDemoItem) {
      updateTemplate(editingDemoItem.id, {
        name: demoForm.name.trim(),
        externalUrl: demoForm.externalUrl.trim(),
        category: demoForm.category,
        subcategory: demoForm.subcategory.trim(),
        price: Number(demoForm.price) || 99,
        priceInr: Number(demoForm.priceInr) || 7999,
        deliveryDays: demoForm.deliveryDays.trim(),
        tagline: demoForm.tagline.trim(),
        description: demoForm.description.trim(),
        image: demoForm.image.trim(),
        stack: stackArr
      });
      setDemoSuccessMsg(`Live demo "${demoForm.name}" updated successfully!`);
    } else {
      addNewTemplate({
        name: demoForm.name.trim(),
        externalUrl: demoForm.externalUrl.trim(),
        category: demoForm.category,
        subcategory: demoForm.subcategory.trim(),
        price: Number(demoForm.price) || 99,
        priceInr: Number(demoForm.priceInr) || 7999,
        deliveryDays: demoForm.deliveryDays.trim(),
        tagline: demoForm.tagline.trim(),
        description: demoForm.description.trim(),
        image: demoForm.image.trim(),
        stack: stackArr
      });
      setDemoSuccessMsg(`Live demo "${demoForm.name}" published to platform!`);
    }

    setIsDemoModalOpen(false);
    setTimeout(() => setDemoSuccessMsg(''), 4500);
  };

  const handleDeleteDemo = (templateId, templateName) => {
    if (window.confirm(`Are you sure you want to remove the live demo "${templateName}" from the platform?`)) {
      deleteTemplate(templateId);
      setDemoSuccessMsg(`Demo "${templateName}" removed successfully.`);
      setTimeout(() => setDemoSuccessMsg(''), 4500);
    }
  };

  const handleResetDemos = () => {
    if (window.confirm('Reset catalog back to the official 24 live domain models (4 per category)? Any custom links you added will be cleared.')) {
      resetTemplatesToDefault();
      setDemoSuccessMsg('Catalog restored to official 24 live domain models.');
      setTimeout(() => setDemoSuccessMsg(''), 4500);
    }
  };

  // Exclusive RBAC Admin Guard (Never bypasses Gmail OTP or allows non-ADMIN access)
  if (!currentUser || String(currentUser.role || '').toUpperCase() !== 'ADMIN') {
    return (
      <div style={{ paddingTop: '6rem', paddingBottom: '8rem', color: '#fff' }}>
        <div className="max-w-6xl">
          <div style={{
            backgroundColor: '#111827',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            borderRadius: 'var(--radius-xl)',
            padding: '3.5rem 2rem',
            maxWidth: '480px',
            margin: '0 auto',
            textAlign: 'center',
            boxShadow: '0 25px 60px rgba(2, 6, 23, 0.85)'
          }}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              backgroundColor: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid #ef4444',
              color: '#f87171',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.5rem auto'
            }}>
              <Lock size={28} />
            </div>

            <h2 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>
              {currentUser ? 'Access Denied' : 'Administrator Sign-In Required'}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.75rem', lineHeight: 1.5 }}>
              {currentUser
                ? 'Your account holds USER permissions. Exclusively the authorized administrator account may access the Admin Dashboard.'
                : 'Please sign in with the authorized administrator email and complete Gmail OTP verification.'}
            </p>

            <button
              type="button"
              onClick={() => navigateTo(currentUser ? 'dashboard' : 'login')}
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.85rem', fontSize: '0.92rem', fontWeight: 700 }}
            >
              {currentUser ? 'Return to User Dashboard' : 'Go to Sign In (Gmail OTP)'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Calculate real metrics from state
  const totalRevenue = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalAdvanceCollected = orders.reduce((sum, o) => sum + (o.status.includes('started') || o.status.includes('Confirmed') ? (o.advanceAmount || Math.round(o.totalAmount * 0.3)) : 0), 0);
  const activeProjectsCount = orders.filter(o => o.status !== 'Delivered').length;
  const pendingPaymentsCount = orders.filter(o => o.status.includes('pending') || o.status.includes('Advance pending')).length;
  const newLeadsCount = enquiries.filter(e => e.status === 'New').length;
  const totalClientsCount = registeredUsers ? registeredUsers.length : 0;

  // Handle Save Brand Changes
  const handleSaveBrand = (e) => {
    e.preventDefault();
    updateBrandCustom({
      brandName: customBrandName,
      tagline: customTagline,
      email: customEmail,
      phone: customPhone,
      location: customLocation,
      primaryColor: customColor
    });
    setBrandSavedNotice(true);
    setTimeout(() => setBrandSavedNotice(false), 3000);
  };

  // Handle Save Rate Changes (Persisted to SQLite DB)
  const handleSavePlanRate = async (planId, overrideFields = null) => {
    setRateErrorNotice('');
    setRateSavedNotice('');
    const updated = overrideFields || planRates[planId];
    if (!updated) return;

    const parsedInr = Number(updated.priceInr);
    const parsedUsd = Number(updated.price);
    const parsedDiscount = Number(updated.discountPercent || 0);

    if (!Number.isFinite(parsedInr) || parsedInr <= 0) {
      setRateErrorNotice('Price (₹ INR) must be a valid positive amount.');
      return;
    }
    if (!Number.isFinite(parsedUsd) || parsedUsd <= 0) {
      setRateErrorNotice('Price ($ USD) must be a valid positive amount.');
      return;
    }

    setSavingRateId(planId);
    try {
      await updatePricingPlan(planId, {
        name: updated.name,
        badge: updated.badge,
        tagline: updated.tagline,
        price: Math.round(parsedUsd),
        priceUsd: Math.round(parsedUsd),
        priceInr: Math.round(parsedInr),
        discountPercent: parsedDiscount,
        timeline: updated.timeline,
        enabled: updated.enabled !== false
      });
      setRateSavedNotice(`✓ Saved "${updated.name}" at ₹${Math.round(parsedInr).toLocaleString('en-IN')} to SQLite database! Published live across all pages.`);
      setTimeout(() => setRateSavedNotice(''), 4500);
    } catch (err) {
      setRateErrorNotice(err.message || 'Failed to save package price to database.');
    } finally {
      setSavingRateId(null);
    }
  };

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    setRateErrorNotice('');
    setRateSavedNotice('');
    const parsedInr = Number(newPkgForm.priceInr);
    if (!newPkgForm.name.trim() || !Number.isFinite(parsedInr) || parsedInr <= 0) {
      setRateErrorNotice('Enter a valid package name and positive INR price.');
      return;
    }
    setSavingRateId('new-pkg');
    try {
      await createPricingPlan({
        name: newPkgForm.name.trim(),
        badge: newPkgForm.badge.trim() || 'Custom Tier',
        tagline: newPkgForm.tagline.trim() || 'Bespoke digital engineering package.',
        priceInr: Math.round(parsedInr),
        priceUsd: Math.round(Number(newPkgForm.priceUsd) || Math.max(1, Math.round(parsedInr / 85))),
        discountPercent: Number(newPkgForm.discountPercent || 0),
        timeline: newPkgForm.timeline.trim() || '5 - 7 business days'
      });
      setNewPkgForm({ name: '', badge: 'Custom Tier', tagline: '', priceInr: '', priceUsd: '', discountPercent: 0, timeline: '5 - 7 business days' });
      setRateSavedNotice('✓ New package created and published live!');
      setTimeout(() => setRateSavedNotice(''), 4500);
    } catch (err) {
      setRateErrorNotice(err.message || 'Failed to create package.');
    } finally {
      setSavingRateId(null);
    }
  };

  const handleSaveServiceRate = async (slug) => {
    setRateErrorNotice('');
    setRateSavedNotice('');
    const updated = serviceRates[slug];
    if (!updated) return;
    const parsedInr = Number(updated.startingPriceInr);
    const parsedUsd = Number(updated.startingPriceUsd);
    if (!Number.isFinite(parsedInr) || parsedInr <= 0) {
      setRateErrorNotice('Service starting price (₹ INR) must be positive.');
      return;
    }
    setSavingRateId(slug);
    try {
      await updateServiceItem(slug, {
        title: updated.title,
        shortDescription: updated.shortDescription,
        startingPriceInr: Math.round(parsedInr),
        startingPriceUsd: Math.round(parsedUsd),
        timeline: updated.timeline,
        enabled: updated.enabled !== false
      });
      setRateSavedNotice(`✓ Service "${updated.title}" saved at ₹${Math.round(parsedInr).toLocaleString('en-IN')}!`);
      setTimeout(() => setRateSavedNotice(''), 4500);
    } catch (err) {
      setRateErrorNotice(err.message || 'Failed to update service.');
    } finally {
      setSavingRateId(null);
    }
  };

  const handleSaveAddonRate = async (addonId) => {
    setRateErrorNotice('');
    setRateSavedNotice('');
    const updated = addonRates[addonId];
    if (!updated) return;
    const parsedInr = Number(updated.priceInr);
    const parsedUsd = Number(updated.priceUsd);
    if (!Number.isFinite(parsedInr) || parsedInr <= 0) {
      setRateErrorNotice('Add-on price (₹ INR) must be positive.');
      return;
    }
    setSavingRateId(addonId);
    try {
      await updateAddonItem(addonId, {
        name: updated.name,
        priceInr: Math.round(parsedInr),
        priceUsd: Math.round(parsedUsd),
        enabled: updated.enabled !== false
      });
      setRateSavedNotice(`✓ Add-on "${updated.name}" saved at ₹${Math.round(parsedInr).toLocaleString('en-IN')}!`);
      setTimeout(() => setRateSavedNotice(''), 4500);
    } catch (err) {
      setRateErrorNotice(err.message || 'Failed to update add-on.');
    } finally {
      setSavingRateId(null);
    }
  };

  const handleSaveTemplatePrice = async (templateId) => {
    if (tempTemplatePrice) {
      await updateTemplatePrice(templateId, tempTemplatePrice);
      setEditingTemplateId(null);
      setTempTemplatePrice('');
      setRateSavedNotice('✓ Template rate saved to database!');
      setTimeout(() => setRateSavedNotice(''), 3000);
    }
  };

  // Staff / Worker Approval Metrics (Audio: Worker registration with OTP and admin acceptance)
  const pendingWorkers = registeredUsers.filter(u => (u.role === 'worker' || u.staffWorker) && u.status === 'Pending Approval');
  const activeWorkers = registeredUsers.filter(u => (u.role === 'worker' || u.staffWorker) && u.status === 'Active');
  const allWorkers = registeredUsers.filter(u => u.role === 'worker' || u.staffWorker);

  // Handle Approve Worker
  const handleApproveWorker = async (worker) => {
    const assignedId = workerCustomIds[worker.id] || worker.workerId || `KAV-WRK-${Math.floor(100 + Math.random() * 900)}`;
    const assignedDept = workerDepartmentEdits[worker.id] || worker.department || 'Customer Live Chat Support';
    try {
      await approveWorker(worker.id, assignedId, assignedDept);
      setWorkerActionNotice(`✓ Approved ${worker.name}! Worker ID "${assignedId}" is now active in ${assignedDept}.`);
    } catch (err) {
      setWorkerActionNotice(`❌ Could not approve ${worker.name}: ${err.message || 'Backend update failed'}`);
    }
    setTimeout(() => setWorkerActionNotice(''), 7000);
  };

  // Handle Reject Worker
  const handleRejectWorker = async (worker) => {
    try {
      await rejectWorker(worker.id, 'Declined by Founder Karthik C.');
      setWorkerActionNotice(`Application for ${worker.name} (${worker.workerId || 'Worker'}) was declined.`);
    } catch (err) {
      setWorkerActionNotice(`❌ Could not decline ${worker.name}: ${err.message || 'Backend update failed'}`);
    }
    setTimeout(() => setWorkerActionNotice(''), 5000);
  };

  // =========================================================================
  // DEDICATED AI VOICE AGENT CALL LOGS & TRANSCRIPTS DESK (Audio 2 Directive)
  // =========================================================================
  const renderVoiceAgentDesk = () => {
    // Filtered logs
    const filteredLogs = voiceCallLogs.filter(log => {
      // Type filter
      if (voiceFilterType !== 'all' && log.type !== voiceFilterType) return false;
      // Language filter
      if (voiceFilterLang !== 'all' && log.language !== voiceFilterLang) return false;
      // Search query
      if (voiceSearchQuery.trim()) {
        const q = voiceSearchQuery.toLowerCase();
        const matchesName = (log.customerName || '').toLowerCase().includes(q);
        const matchesPhone = (log.customerPhone || '').toLowerCase().includes(q);
        const matchesTranscript = (log.transcript || []).some(t => (t.text || '').toLowerCase().includes(q));
        if (!matchesName && !matchesPhone && !matchesTranscript) return false;
      }
      return true;
    });

    const outboundCount = voiceCallLogs.filter(l => l.type === 'outbound_onboarding').length;
    const inboundCount = voiceCallLogs.filter(l => l.type === 'inbound_support').length;
    const teCount = voiceCallLogs.filter(l => l.language === 'te').length;
    const hiCount = voiceCallLogs.filter(l => l.language === 'hi').length;
    const enCount = voiceCallLogs.filter(l => l.language === 'en').length;
    const optOutCount = voiceCallLogs.filter(l => l.optedOut || l.status === 'opted_out').length;

    const handleExportTranscriptJson = (callRecord) => {
      if (!callRecord) return;
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(callRecord, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `kavron_call_transcript_${callRecord.id}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      setVoiceDeskNotice(`✓ Downloaded call transcript JSON for ${callRecord.customerName}`);
      setTimeout(() => setVoiceDeskNotice(''), 4000);
    };

    const handleSimulateOnboardingCall = () => {
      const eligibleUser = registeredUsers.find(u => u.role !== 'worker' && u.onboarding_call_status !== 'opted_out');
      const testUser = eligibleUser || {
        id: `usr_demo_${Date.now().toString().slice(-4)}`,
        name: "Srikanth Varma",
        phone: "+91 98490 55432",
        role: "customer"
      };

      if (typeof triggerOneTimeOnboardingCall === 'function') {
        const res = triggerOneTimeOnboardingCall(testUser);
        if (res.success) {
          setVoiceDeskNotice(`✓ Initiated First-Registration Automated Onboarding Call simulation for ${testUser.name}! Opening call screen...`);
        } else {
          setVoiceDeskNotice(`Notice: ${res.reason}`);
        }
        setTimeout(() => setVoiceDeskNotice(''), 5000);
      }
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {/* Top Header Banner */}
        <div style={{
          padding: '1.75rem',
          backgroundColor: '#0c111e',
          border: '1px solid rgba(59, 130, 246, 0.25)',
          borderRadius: 'var(--radius-xl)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1.25rem',
          boxShadow: '0 10px 30px rgba(0,0,0,0.45)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.35rem', color: '#fff', margin: 0, fontWeight: 800 }}>
                📞 AI Voice Agent Call Logs & Transcripts Desk
              </h3>
              <span className="badge badge-primary" style={{ fontSize: '0.75rem', backgroundColor: '#2563eb' }}>
                Audio 2 Dedicated Archive
              </span>
              <span className="badge badge-emerald" style={{ fontSize: '0.75rem' }}>
                ● Multilingual Engine Active
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, maxWidth: '800px', lineHeight: 1.5 }}>
              Centralized repository storing every voice call, customer question, speaker turn, and DTMF language selection (Telugu, Hindi, English).
              Enforces strict <strong>One-Time Automated Onboarding Call</strong> upon first customer registration, and archives all customer-initiated calls to the Dedicated Helpline (<strong>{BUSINESS_CONFIG.phone}</strong>).
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                if (typeof startInboundSupportCall === 'function') {
                  startInboundSupportCall();
                }
              }}
              className="btn btn-outline"
              style={{
                fontSize: '0.82rem',
                padding: '0.55rem 1rem',
                borderColor: '#38bdf8',
                color: '#38bdf8',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
              title="Test dialing the dedicated business support telephone number"
            >
              <PhoneCall size={14} />
              Test Inbound Call ({BUSINESS_CONFIG.phone})
            </button>

            <button
              onClick={handleSimulateOnboardingCall}
              className="btn btn-primary"
              style={{
                fontSize: '0.82rem',
                padding: '0.55rem 1.1rem',
                backgroundColor: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
              title="Simulate first successful registration outbound onboarding call"
            >
              <PhoneIncoming size={14} />
              Simulate First-Registration Call
            </button>
          </div>
        </div>

        {voiceDeskNotice && (
          <div style={{
            padding: '0.9rem 1.25rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#6ee7b7',
            fontSize: '0.85rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <CheckCircle2 size={16} />
            {voiceDeskNotice}
          </div>
        )}

        {/* Metrics Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem'
        }}>
          <div style={{
            padding: '1.25rem',
            backgroundColor: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '16px'
          }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Total Calls Logged
            </span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff', marginTop: '0.25rem' }}>
              {voiceCallLogs.length}
            </div>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
              Permanent voice records
            </span>
          </div>

          <div style={{
            padding: '1.25rem',
            backgroundColor: 'rgba(37, 99, 235, 0.06)',
            border: '1px solid rgba(37, 99, 235, 0.25)',
            borderRadius: '16px'
          }}>
            <span style={{ fontSize: '0.75rem', color: '#93c5fd', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              1st Registration Calls
            </span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#60a5fa', marginTop: '0.25rem' }}>
              {outboundCount}
            </div>
            <span style={{ fontSize: '0.72rem', color: '#93c5fd' }}>
              Strictly 1-time automated
            </span>
          </div>

          <div style={{
            padding: '1.25rem',
            backgroundColor: 'rgba(139, 92, 246, 0.06)',
            border: '1px solid rgba(139, 92, 246, 0.25)',
            borderRadius: '16px'
          }}>
            <span style={{ fontSize: '0.75rem', color: '#c4b5fd', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Inbound Support Calls
            </span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#a78bfa', marginTop: '0.25rem' }}>
              {inboundCount}
            </div>
            <span style={{ fontSize: '0.72rem', color: '#c4b5fd' }}>
              Dedicated helpline ({BUSINESS_CONFIG.phone})
            </span>
          </div>

          <div style={{
            padding: '1.25rem',
            backgroundColor: 'rgba(16, 185, 129, 0.06)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            borderRadius: '16px'
          }}>
            <span style={{ fontSize: '0.75rem', color: '#6ee7b7', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Languages Spoken
            </span>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#34d399', marginTop: '0.45rem', display: 'flex', gap: '0.5rem' }}>
              <span>తెలుగు: {teCount}</span>
              <span>हिन्दी: {hiCount}</span>
              <span>EN: {enCount}</span>
            </div>
            <span style={{ fontSize: '0.72rem', color: '#6ee7b7' }}>
              DTMF & voice matching
            </span>
          </div>

          <div style={{
            padding: '1.25rem',
            backgroundColor: 'rgba(245, 158, 11, 0.06)',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            borderRadius: '16px'
          }}>
            <span style={{ fontSize: '0.75rem', color: '#fcd34d', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Opt-Out Safeguards
            </span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fbbf24', marginTop: '0.25rem' }}>
              {optOutCount}
            </div>
            <span style={{ fontSize: '0.72rem', color: '#fcd34d' }}>
              Calls strictly blocked
            </span>
          </div>
        </div>

        {/* Real SIM Telephony Carrier Gateway Configuration Card */}
        <div style={{
          padding: '1.5rem',
          backgroundColor: '#0a0e1a',
          border: '1px solid rgba(59, 130, 246, 0.35)',
          borderRadius: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          boxShadow: '0 8px 30px rgba(0,0,0,0.5)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <Smartphone size={18} color="#38bdf8" />
                <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff', margin: 0 }}>
                  Real Mobile SIM-Card Calling Gateway (Cellular PSTN Carrier Trunk)
                </h4>
                <span className="badge badge-primary" style={{ fontSize: '0.72rem' }}>
                  Physical Phone Ringing
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0, maxWidth: '780px', lineHeight: 1.5 }}>
                Directly connects your website registration to real physical mobile numbers. When a customer registers, this carrier trunk immediately rings their physical smartphone SIM card (iPhone / Android) and speaks in ultra-realistic human voice (Telugu, Hindi, English).
              </p>
            </div>

            <button
              onClick={() => {
                if (typeof saveTelephonyGatewayConfig === 'function') {
                  saveTelephonyGatewayConfig(telephonyCfg);
                  setTelephonyNotice('✓ Telephony Gateway credentials saved! New registrations will dial customer SIM cards directly.');
                  setTimeout(() => setTelephonyNotice(''), 5000);
                }
              }}
              className="btn btn-primary"
              style={{
                fontSize: '0.82rem',
                padding: '0.55rem 1.15rem',
                backgroundColor: '#2563eb'
              }}
            >
              Save Gateway Credentials
            </button>
          </div>

          {telephonyNotice && (
            <div style={{
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#6ee7b7',
              fontSize: '0.82rem',
              fontWeight: 600
            }}>
              {telephonyNotice}
            </div>
          )}

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '1rem'
          }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Telephony & Voice AI Provider:
              </label>
              <select
                value={telephonyCfg.provider}
                onChange={(e) => setTelephonyCfg(prev => ({ ...prev, provider: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  outline: 'none'
                }}
              >
                <option value="retell">Retell AI (retellai.com) — Recommended: Ultra-Realistic Human Voices</option>
                <option value="vapi">Vapi.ai (vapi.ai) — Real-Time Conversational Phone Calling</option>
                <option value="bland">Bland AI (bland.ai) — Autonomous Phone Calling API</option>
                <option value="twilio">Twilio Voice / Exotel — Indian PSTN SIP Trunk</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Provider API Key:
              </label>
              <input
                type="password"
                placeholder={telephonyCfg.provider === 'retell' ? 'key_... (from retellai.com)' : 'API Key...'}
                value={telephonyCfg.retellApiKey || telephonyCfg.vapiApiKey || telephonyCfg.blandApiKey || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setTelephonyCfg(prev => ({
                    ...prev,
                    retellApiKey: val,
                    vapiApiKey: val,
                    blandApiKey: val
                  }));
                }}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Agent ID / Voice Assistant ID:
              </label>
              <input
                type="text"
                placeholder="agent_... (Configured with Telugu/Hindi/English prompt)"
                value={telephonyCfg.retellAgentId || telephonyCfg.vapiAssistantId || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setTelephonyCfg(prev => ({
                    ...prev,
                    retellAgentId: val,
                    vapiAssistantId: val
                  }));
                }}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Outbound Caller ID (Toll-Free or Business Number):
              </label>
              <input
                type="text"
                placeholder="+91 91771 64536"
                value={telephonyCfg.outboundCallerId}
                onChange={(e) => setTelephonyCfg(prev => ({ ...prev, outboundCallerId: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  outline: 'none'
                }}
              />
            </div>
          </div>

          {/* Test Calling Real Physical SIM card */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            paddingTop: '0.85rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '300px' }}>
              <span style={{ fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600 }}>
                Test Mobile SIM Calling:
              </span>
              <input
                type="text"
                placeholder="+91 91771 64536"
                value={testSimPhone}
                onChange={(e) => setTestSimPhone(e.target.value)}
                style={{
                  flex: 1,
                  maxWidth: '240px',
                  padding: '0.45rem 0.75rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '0.82rem',
                  outline: 'none'
                }}
              />
              <button
                disabled={isDialingSim}
                onClick={async () => {
                  setIsDialingSim(true);
                  setTelephonyNotice('');
                  try {
                    const res = await dispatchRealSimCardOutboundCall({
                      customerPhone: testSimPhone,
                      customerName: BUSINESS_CONFIG.founderName,
                      customerId: 'admin_test',
                      preferredLanguage: 'te'
                    });
                    setIsDialingSim(false);
                    if (res.success) {
                      setTelephonyNotice(`✓ ${res.message} Your physical phone will ring in a few seconds!`);
                    } else if (res.awaitingKey) {
                      setTelephonyNotice(`⚠️ Telephony Gateway is ready: Please enter your ${telephonyCfg.provider.toUpperCase()} API key above to connect to the cellular carrier network.`);
                    } else {
                      setTelephonyNotice(`Notice: ${res.error || 'Failed to place call'}`);
                    }
                  } catch (err) {
                    setIsDialingSim(false);
                    setTelephonyNotice(`Error: ${err.message}`);
                  }
                }}
                className="btn btn-outline"
                style={{
                  fontSize: '0.78rem',
                  padding: '0.45rem 0.85rem',
                  borderColor: '#38bdf8',
                  color: '#38bdf8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <Phone size={13} />
                {isDialingSim ? 'Dialing Cellular Network...' : 'Dial My Mobile SIM Card'}
              </button>
            </div>

            <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
              Carrier standard: E.164 GSM / PSTN Cellular Trunk • End-to-end voice encryption
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div style={{
          display: 'flex',
          gap: '1rem',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1rem 1.25rem',
          backgroundColor: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '16px'
        }}>
          <div style={{ display: 'flex', gap: '0.75rem', flex: 1, minWidth: '280px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Search by customer name, phone, or question transcript text..."
                value={voiceSearchQuery}
                onChange={(e) => setVoiceSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.55rem 1rem 0.55rem 2.4rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(0,0,0,0.4)',
                  border: '1px solid var(--border-subtle)',
                  color: '#fff',
                  fontSize: '0.85rem',
                  outline: 'none'
                }}
              />
            </div>

            <select
              value={voiceFilterType}
              onChange={(e) => setVoiceFilterType(e.target.value)}
              style={{
                padding: '0.55rem 0.85rem',
                borderRadius: '10px',
                backgroundColor: 'rgba(0,0,0,0.4)',
                border: '1px solid var(--border-subtle)',
                color: '#fff',
                fontSize: '0.82rem',
                outline: 'none'
              }}
            >
              <option value="all">All Call Types</option>
              <option value="outbound_onboarding">1st Registration Onboarding</option>
              <option value="inbound_support">Inbound Support Helpline</option>
            </select>

            <select
              value={voiceFilterLang}
              onChange={(e) => setVoiceFilterLang(e.target.value)}
              style={{
                padding: '0.55rem 0.85rem',
                borderRadius: '10px',
                backgroundColor: 'rgba(0,0,0,0.4)',
                border: '1px solid var(--border-subtle)',
                color: '#fff',
                fontSize: '0.82rem',
                outline: 'none'
              }}
            >
              <option value="all">All Languages</option>
              <option value="te">Telugu (తెలుగు)</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="en">English</option>
            </select>
          </div>

          {voiceCallLogs.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to clear all archived voice call logs and transcripts?')) {
                  if (typeof clearAllVoiceLogs === 'function') {
                    clearAllVoiceLogs();
                    setSelectedVoiceCallForView(null);
                    setVoiceDeskNotice('✓ All voice call logs and transcripts have been cleared.');
                    setTimeout(() => setVoiceDeskNotice(''), 3500);
                  }
                }
              }}
              style={{
                padding: '0.5rem 0.9rem',
                borderRadius: '8px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#ef4444',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <Trash2 size={13} />
              Clear All Logs
            </button>
          )}
        </div>

        {/* Master-Detail Split Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: selectedVoiceCallForView ? '1fr 1.35fr' : '1fr',
          gap: '1.5rem',
          alignItems: 'start'
        }}>
          
          {/* Left Side: Call Directory Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fff' }}>
                Recorded Call Sessions ({filteredLogs.length})
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                Click any session to view conversation dialogue
              </span>
            </div>

            {filteredLogs.length === 0 ? (
              <div style={{
                padding: '3.5rem 1.5rem',
                textAlign: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.015)',
                border: '1px dashed var(--border-subtle)',
                borderRadius: '16px'
              }}>
                <Phone size={36} color="var(--text-dim)" style={{ margin: '0 auto 0.75rem', opacity: 0.5 }} />
                <h4 style={{ fontSize: '1rem', color: '#fff', marginBottom: '0.35rem' }}>
                  No Call Logs Found
                </h4>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', maxWidth: '420px', margin: '0 auto 1.25rem' }}>
                  Voice calls are automatically recorded here whenever a new customer registers on the website for the first time, or dials the dedicated support hotline.
                </p>
                <button
                  onClick={handleSimulateOnboardingCall}
                  className="btn btn-outline"
                  style={{ fontSize: '0.82rem', padding: '0.5rem 1rem' }}
                >
                  Simulate First-Registration Call Now
                </button>
              </div>
            ) : (
              filteredLogs.map(log => {
                const isSelected = selectedVoiceCallForView?.id === log.id;
                const turnsCount = (log.transcript || []).length;
                const isOutbound = log.type === 'outbound_onboarding';
                const langLabel = log.language === 'te' ? 'తెలుగు (Telugu)' : log.language === 'hi' ? 'हिन्दी (Hindi)' : 'English';

                return (
                  <div
                    key={log.id}
                    onClick={() => setSelectedVoiceCallForView(log)}
                    style={{
                      padding: '1.15rem',
                      borderRadius: '16px',
                      backgroundColor: isSelected ? 'rgba(37, 99, 235, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                      border: isSelected ? '1px solid #3b82f6' : '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 4px 20px rgba(59, 130, 246, 0.2)' : 'none'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          backgroundColor: isOutbound ? 'rgba(37, 99, 235, 0.2)' : 'rgba(139, 92, 246, 0.2)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          {isOutbound ? <PhoneIncoming size={16} color="#60a5fa" /> : <PhoneCall size={16} color="#c4b5fd" />}
                        </div>
                        <div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#fff' }}>
                            {log.customerName}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                            {log.customerPhone}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px',
                          backgroundColor: log.status === 'completed' ? 'rgba(16, 185, 129, 0.15)' : log.status === 'opted_out' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          color: log.status === 'completed' ? '#34d399' : log.status === 'opted_out' ? '#fbbf24' : '#f87171'
                        }}>
                          {log.status === 'completed' ? '✓ Completed' : log.status === 'opted_out' ? '⚠ Opted Out' : log.status}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                          {log.initiatedAt ? new Date(log.initiatedAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                        <span style={{
                          fontSize: '0.7rem',
                          padding: '0.15rem 0.5rem',
                          borderRadius: '10px',
                          backgroundColor: 'rgba(255, 255, 255, 0.05)',
                          color: '#cbd5e1'
                        }}>
                          🗣 {langLabel}
                        </span>
                        <span style={{
                          fontSize: '0.7rem',
                          padding: '0.15rem 0.5rem',
                          borderRadius: '10px',
                          backgroundColor: 'rgba(59, 130, 246, 0.1)',
                          color: '#93c5fd'
                        }}>
                          ⏱ {Math.floor((log.durationSeconds || 0) / 60)}m {((log.durationSeconds || 0) % 60)}s
                        </span>
                        <span style={{
                          fontSize: '0.7rem',
                          padding: '0.15rem 0.5rem',
                          borderRadius: '10px',
                          backgroundColor: 'rgba(16, 185, 129, 0.1)',
                          color: '#6ee7b7'
                        }}>
                          💬 {turnsCount} turns
                        </span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete call record for ${log.customerName}?`)) {
                            if (typeof deleteVoiceCallLog === 'function') {
                              deleteVoiceCallLog(log.id);
                              if (selectedVoiceCallForView?.id === log.id) {
                                setSelectedVoiceCallForView(null);
                              }
                            }
                          }
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-dim)',
                          cursor: 'pointer',
                          padding: '4px'
                        }}
                        title="Delete Call Log"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Side: Detailed Conversational Transcript Inspector (Audio 2 explicit instruction) */}
          {selectedVoiceCallForView ? (
            <div style={{
              padding: '1.5rem',
              backgroundColor: '#070b14',
              border: '1px solid rgba(59, 130, 246, 0.35)',
              borderRadius: '20px',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 10px 40px rgba(0, 0, 0, 0.65)',
              position: 'sticky',
              top: '90px'
            }}>
              {/* Inspector Header */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                paddingBottom: '1rem',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                marginBottom: '1.25rem'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                    <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff', margin: 0 }}>
                      {selectedVoiceCallForView.customerName}
                    </h4>
                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '10px',
                      backgroundColor: selectedVoiceCallForView.type === 'outbound_onboarding' ? '#1e3a8a' : '#581c87',
                      color: '#fff'
                    }}>
                      {selectedVoiceCallForView.type === 'outbound_onboarding' ? 'First-Registration Onboarding' : 'Inbound Support'}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: 0 }}>
                    Phone: {selectedVoiceCallForView.customerPhone} • Session ID: {selectedVoiceCallForView.id}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <button
                    onClick={() => handleExportTranscriptJson(selectedVoiceCallForView)}
                    style={{
                      padding: '0.45rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid var(--border-subtle)',
                      color: '#cbd5e1',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                    title="Download transcript JSON file"
                  >
                    <Download size={13} />
                    Export JSON
                  </button>
                  <button
                    onClick={() => setSelectedVoiceCallForView(null)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      padding: '4px'
                    }}
                    title="Close Inspector"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Transcript Meta Strip */}
              <div style={{
                display: 'flex',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.75rem',
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                borderRadius: '12px',
                marginBottom: '1.25rem',
                fontSize: '0.75rem',
                color: '#cbd5e1'
              }}>
                <span>🌐 Language: <strong>{selectedVoiceCallForView.language === 'te' ? 'Telugu (తెలుగు)' : selectedVoiceCallForView.language === 'hi' ? 'Hindi (हिन्दी)' : 'English'}</strong></span>
                <span>⏱ Duration: <strong>{Math.floor((selectedVoiceCallForView.durationSeconds || 0) / 60)}m {((selectedVoiceCallForView.durationSeconds || 0) % 60)}s</strong></span>
                <span>🔒 Idempotency Status: <strong>{selectedVoiceCallForView.status}</strong></span>
                {selectedVoiceCallForView.optedOut && (
                  <span style={{ color: '#f59e0b', fontWeight: 700 }}>⚠️ Customer Opted-Out of automated calls</span>
                )}
              </div>

              {/* Conversation Turns Scroll Area (Audio 2 explicit instruction) */}
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                maxHeight: '480px',
                overflowY: 'auto',
                paddingRight: '0.5rem'
              }}>
                {(selectedVoiceCallForView.transcript || []).length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: '#64748b', textAlign: 'center', padding: '2rem 0' }}>
                    No conversation dialogue turns were recorded for this call.
                  </p>
                ) : (
                  (selectedVoiceCallForView.transcript || []).map((turn, idx) => {
                    const isAgent = turn.sender === 'agent';
                    return (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isAgent ? 'flex-start' : 'flex-end',
                          width: '100%'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}>
                          {isAgent ? <Bot size={13} color="#38bdf8" /> : <User size={13} color="#94a3b8" />}
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: isAgent ? '#38bdf8' : '#cbd5e1' }}>
                            {turn.speakerName}
                          </span>
                          <span style={{ fontSize: '0.65rem', color: '#64748b' }}>
                            {turn.timestamp}
                          </span>
                        </div>

                        <div style={{
                          maxWidth: '90%',
                          padding: '0.75rem 1rem',
                          borderRadius: isAgent ? '4px 16px 16px 16px' : '16px 4px 16px 16px',
                          backgroundColor: isAgent ? 'rgba(30, 41, 59, 0.9)' : '#1d4ed8',
                          border: isAgent ? '1px solid rgba(255, 255, 255, 0.08)' : 'none',
                          color: '#fff',
                          fontSize: '0.82rem',
                          lineHeight: 1.5,
                          boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                        }}>
                          {turn.text}
                        </div>

                        {turn.note && (
                          <span style={{ fontSize: '0.62rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                            🎯 Recognized Intent: {turn.note}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}

        </div>
      </div>
    );
  };

  // Dedicated Staff & Worker Approvals Desk View
  const renderWorkerApprovalsDesk = () => {

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {/* Header Strip */}
        <div style={{
          padding: '1.75rem',
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1.25rem',
          backgroundImage: 'radial-gradient(circle at top right, rgba(99, 102, 241, 0.12), transparent 70%)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
              <span className="badge badge-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Briefcase size={13} /> Staff & Supervisor Operations
              </span>
              <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600 }}>
                ● Real-Time Human Chat Desk
              </span>
            </div>
            <h3 style={{ fontSize: '1.5rem', color: '#fff', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
              💼 Staff & Worker Registration Approvals Desk
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0, maxWidth: '740px', lineHeight: 1.5 }}>
              Workers and supervisors register on the website using verified real-time Mobile & Email OTP. Review their applications, assign official <strong>Worker IDs (e.g. KAV-WRK-101)</strong>, and grant them permission to reply directly to client live chats.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleRefreshWorkerRegistrations}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <RefreshCw size={14} /> Refresh Registrations
            </button>
            <button
              onClick={() => navigateTo('register')}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Plus size={14} /> Open Staff Application Form
            </button>
          </div>
        </div>

        {/* Action Notice Alert */}
        {workerActionNotice && (
          <div style={{
            padding: '1rem 1.25rem',
            backgroundColor: 'rgba(16, 185, 129, 0.15)',
            border: '1px solid #10b981',
            borderRadius: 'var(--radius-md)',
            color: '#6ee7b7',
            fontSize: '0.9rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem'
          }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{workerActionNotice}</span>
          </div>
        )}
        {workerRefreshError && (
          <div role="alert" style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            borderRadius: 'var(--radius-md)',
            color: '#fca5a5',
            fontSize: '0.85rem'
          }}>
            Could not refresh registrations: {workerRefreshError}. Showing the last loaded list.
          </div>
        )}

        {/* KPI Metric Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1.25rem'
        }}>
          <div className="glass-panel" style={{ padding: '1.35rem', borderLeft: '3px solid #f59e0b' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
              Pending Worker Approvals
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#f59e0b', marginBottom: '0.2rem' }}>
              {pendingWorkers.length}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Clock size={13} /> Awaiting Founder Karthik's sign-off
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '1.35rem', borderLeft: '3px solid #10b981' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
              Active Authorized Staff
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', marginBottom: '0.2rem' }}>
              {activeWorkers.length}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <UserCheck size={13} /> Official Worker IDs assigned
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '1.35rem', borderLeft: '3px solid #6366f1' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
              Total Registered Staff
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#818cf8', marginBottom: '0.2rem' }}>
              {allWorkers.length}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#c7d2fe' }}>
              Support staff & supervisors
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '1.35rem', borderLeft: '3px solid #06b6d4' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
              Live Chat Support Desk
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#06b6d4', marginBottom: '0.2rem', marginTop: '0.4rem' }}>
              ● Human Real-Time
            </div>
            <div style={{ fontSize: '0.74rem', color: '#38bdf8' }}>
              Strictly no automated AI bot
            </div>
          </div>
        </div>

        {/* SECTION 1: PENDING WORKER APPLICATIONS */}
        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '2rem',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.4)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h4 style={{ fontSize: '1.25rem', color: '#fff', fontWeight: 800, margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={18} color="#f59e0b" /> Pending Worker Applications ({pendingWorkers.length})
              </h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0 }}>
                Applicants who registered with OTP and are awaiting your authorization to receive an official Worker ID.
              </p>
            </div>
          </div>

          {pendingWorkers.length === 0 ? (
            <div style={{
              padding: '3rem 2rem',
              textAlign: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              border: '1px dashed rgba(255, 255, 255, 0.1)',
              borderRadius: 'var(--radius-lg)'
            }}>
              <CheckCircle2 size={40} color="#10b981" style={{ margin: '0 auto 1rem auto' }} />
              <h5 style={{ color: '#fff', fontSize: '1.1rem', marginBottom: '0.35rem' }}>All Worker Applications Cleared</h5>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
                There are no pending staff applications waiting for review at this time.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {pendingWorkers.map(worker => {
                const currentAssignedId = workerCustomIds[worker.id] !== undefined ? workerCustomIds[worker.id] : (worker.workerId || '');
                const currentDept = workerDepartmentEdits[worker.id] !== undefined ? workerDepartmentEdits[worker.id] : (worker.department || 'Customer Live Chat Support');

                return (
                  <div
                    key={worker.id}
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(245, 158, 11, 0.45)',
                      borderRadius: 'var(--radius-lg)',
                      padding: '1.5rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.25rem',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)'
                    }}
                  >
                    {/* Header Strip */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <img
                          src={worker.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"}
                          alt={worker.name}
                          style={{ width: '52px', height: '52px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #f59e0b', flexShrink: 0 }}
                        />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>{worker.name}</span>
                            <span style={{
                              backgroundColor: 'rgba(245, 158, 11, 0.2)',
                              color: '#fbbf24',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.6rem',
                              borderRadius: '9999px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem'
                            }}>
                              <Clock size={12} /> 24h Review Window
                            </span>
                            <span style={{
                              backgroundColor: 'rgba(56, 189, 248, 0.12)',
                              color: '#38bdf8',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '6px',
                              fontFamily: 'monospace'
                            }}>
                              Ref: {worker.workerId || 'KAV-WRK-PENDING'}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                            <span><Mail size={13} style={{ verticalAlign: 'middle', marginRight: '0.25rem' }} />{worker.email}</span>
                            <span><Phone size={13} style={{ verticalAlign: 'middle', marginRight: '0.25rem' }} />{worker.phone}</span>
                            <span style={{ color: '#10b981', fontWeight: 700 }}>✓ Mobile OTP Verified</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                        <div>Applied for Staff Role:</div>
                        <div style={{ color: '#fff', fontWeight: 600 }}>
                          {worker.registeredAt ? new Date(worker.registeredAt).toLocaleString() : 'Recent Application'}
                        </div>
                      </div>
                    </div>

                    {/* COMPREHENSIVE APPLICANT CREDENTIALS & DETAILS GRID */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '0.85rem',
                      padding: '1rem',
                      backgroundColor: 'rgba(0, 0, 0, 0.4)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid rgba(255, 255, 255, 0.08)'
                    }}>
                      {/* Date of Birth */}
                      <div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Calendar size={12} color="#f59e0b" /> Date of Birth
                        </div>
                        <div style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 600 }}>
                          {worker.dob ? `${worker.dob}${(() => {
                            const b = new Date(worker.dob);
                            if (isNaN(b.getTime())) return '';
                            const age = new Date().getFullYear() - b.getFullYear();
                            return age >= 0 ? ` (${age} yrs old)` : '';
                          })()}` : 'Not Specified'}
                        </div>
                      </div>

                      {/* City & State Location */}
                      <div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <MapPin size={12} color="#38bdf8" /> City & State Location
                        </div>
                        <div style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 600 }}>
                          {worker.location || 'Location Not Provided'}
                        </div>
                      </div>

                      {/* WhatsApp Verification Phone */}
                      <div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <MessageCircle size={12} color="#22c55e" /> WhatsApp Contact
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 600 }}>
                            {worker.whatsapp || worker.phone}
                          </span>
                          {(() => {
                            const raw = worker.whatsapp || worker.phone || '';
                            const clean = raw.replace(/[^0-9]/g, '');
                            const waNum = clean.length === 10 ? `91${clean}` : clean;
                            if (!waNum) return null;
                            const waLink = `https://wa.me/${waNum}?text=${encodeURIComponent(`Hello ${worker.name}, this is Founder Karthik C. from KAVRON. I am reviewing your Staff/Worker registration application (Ref: ${worker.workerId || 'Applicant'}).`)}`;
                            return (
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-outline btn-sm"
                                style={{
                                  fontSize: '0.7rem',
                                  padding: '0.15rem 0.5rem',
                                  color: '#22c55e',
                                  borderColor: 'rgba(34, 197, 94, 0.4)',
                                  backgroundColor: 'rgba(34, 197, 94, 0.1)',
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem'
                                }}
                                title="Chat with applicant directly on WhatsApp to verify identity"
                              >
                                <MessageCircle size={11} /> WhatsApp
                              </a>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Experience Level */}
                      <div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.2rem' }}>
                          Experience Level
                        </div>
                        <div style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 600 }}>
                          {worker.experience || '1-3 Years Experience'}
                        </div>
                      </div>
                    </div>

                    {/* RESUME / CV DOCUMENT SECTION */}
                    <div style={{
                      padding: '1rem 1.15rem',
                      backgroundColor: 'rgba(99, 102, 241, 0.05)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid rgba(99, 102, 241, 0.25)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.85rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '8px',
                          backgroundColor: 'rgba(99, 102, 241, 0.15)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <FileText size={20} color="#818cf8" />
                        </div>
                        <div>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span>{worker.resumeName || 'Applicant_Resume_Document.pdf'}</span>
                            {worker.resumeData && (
                              <span style={{ fontSize: '0.68rem', backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#10b981', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: 700 }}>
                                Uploaded & Verified
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            Core Skills / Specialization: <strong style={{ color: '#cbd5e1' }}>{worker.specialization || 'Live Chat & Support Operations'}</strong>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {worker.resumeData ? (
                          <a
                            href={worker.resumeData}
                            download={worker.resumeName || `${worker.name.replace(/\s+/g, '_')}_Resume.pdf`}
                            className="btn btn-primary btn-sm"
                            style={{
                              fontSize: '0.78rem',
                              padding: '0.4rem 0.85rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              textDecoration: 'none',
                              backgroundColor: '#6366f1',
                              borderColor: '#6366f1'
                            }}
                          >
                            <Download size={13} /> Download & View Resume
                          </a>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', fontStyle: 'italic' }}>
                            Standard profile submitted
                          </span>
                        )}

                        {worker.resumeUrl && (
                          <a
                            href={worker.resumeUrl.startsWith('http') ? worker.resumeUrl : `https://${worker.resumeUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline btn-sm"
                            style={{ fontSize: '0.78rem', padding: '0.4rem 0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textDecoration: 'none' }}
                          >
                            <ExternalLink size={13} /> View Online Portfolio
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Department & Worker ID Assignment Controls */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: '1rem',
                      padding: '1.15rem',
                      backgroundColor: 'rgba(0, 0, 0, 0.35)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid rgba(255, 255, 255, 0.06)'
                    }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.35rem' }}>
                          Assign Official Worker ID *
                        </label>
                        <input
                          type="text"
                          value={currentAssignedId}
                          onChange={(e) => setWorkerCustomIds(prev => ({ ...prev, [worker.id]: e.target.value }))}
                          placeholder="e.g. KAV-WRK-102"
                          className="form-control"
                          style={{
                            fontFamily: 'monospace',
                            fontSize: '0.95rem',
                            fontWeight: 800,
                            color: '#38bdf8',
                            backgroundColor: 'rgba(56, 189, 248, 0.05)',
                            borderColor: 'rgba(56, 189, 248, 0.3)'
                          }}
                        />
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '0.2rem', display: 'block' }}>
                          Official Worker ID used for staff sign-in and displayed when responding to live client chats.
                        </span>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.35rem' }}>
                          Staff Department *
                        </label>
                        <select
                          value={currentDept}
                          onChange={(e) => setWorkerDepartmentEdits(prev => ({ ...prev, [worker.id]: e.target.value }))}
                          className="form-control"
                          style={{ backgroundColor: '#090d18', color: '#fff', fontSize: '0.88rem' }}
                        >
                          <option value="Customer Live Chat Support">Customer Live Chat Support</option>
                          <option value="Project Supervisor & Delivery">Project Supervisor & Delivery</option>
                          <option value="Frontend & Full-Stack Developer">Frontend & Full-Stack Developer</option>
                          <option value="UI/UX & Creative Designer">UI/UX & Creative Designer</option>
                          <option value="Technical Operations Desk">Technical Operations Desk</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '0.35rem' }}>
                          Founder 24h Review Note
                        </label>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.4, paddingTop: '0.3rem' }}>
                          Verify applicant eligibility and resume. Once approved, this staff member can immediately log in and participate in live customer chats.
                        </div>
                      </div>
                    </div>

                    {/* Decision Action Buttons */}
                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                      <button
                        onClick={() => handleRejectWorker(worker)}
                        className="btn btn-outline btn-sm"
                        style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)', padding: '0.55rem 1rem' }}
                      >
                        <UserX size={14} /> Decline Request
                      </button>
                      <button
                        onClick={() => handleApproveWorker(worker)}
                        className="btn btn-primary btn-sm"
                        style={{
                          backgroundColor: '#10b981',
                          borderColor: '#10b981',
                          fontWeight: 800,
                          padding: '0.55rem 1.35rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        <UserCheck size={15} /> Approve & Grant Live Chat Access
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* SECTION 2: ACTIVE AUTHORIZED STAFF DIRECTORY */}
        <div style={{
          backgroundColor: '#0c111e',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 'var(--radius-xl)',
          padding: '2rem',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.4)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h4 style={{ fontSize: '1.25rem', color: '#fff', fontWeight: 800, margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <UserCheck size={18} color="#10b981" /> Active Approved Staff & Supervisors ({activeWorkers.length})
              </h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0 }}>
                Authorized team members who have permission to log in and respond to client live chat messages.
              </p>
            </div>
          </div>

          {activeWorkers.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>
              No active staff currently authorized. Approve an application above to activate staff members.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', textAlign: 'left', color: 'var(--text-dim)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Worker ID</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Staff Member</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Department</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Contact Info</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Support Desk Status</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeWorkers.map(w => (
                    <tr key={w.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <td style={{ padding: '1rem' }}>
                        <span style={{
                          fontFamily: 'monospace',
                          fontSize: '0.88rem',
                          fontWeight: 800,
                          color: '#38bdf8',
                          backgroundColor: 'rgba(56, 189, 248, 0.1)',
                          border: '1px solid rgba(56, 189, 248, 0.25)',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px'
                        }}>
                          {w.workerId || 'KAV-WRK-001'}
                        </span>
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <img
                            src={w.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"}
                            alt={w.name}
                            style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, color: '#fff' }}>{w.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>ID: {w.id}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <span style={{
                          backgroundColor: 'rgba(99, 102, 241, 0.15)',
                          color: '#a5b4fc',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '9999px'
                        }}>
                          {w.department || 'Customer Live Chat Support'}
                        </span>
                      </td>
                      <td style={{ padding: '1rem', color: '#cbd5e1', fontSize: '0.82rem' }}>
                        <div>{w.email}</div>
                        <div style={{ color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem' }}>
                          <span>{w.phone}</span>
                          {w.location && <span style={{ color: '#38bdf8' }}>• {w.location}</span>}
                        </div>
                        {w.resumeData && (
                          <div style={{ marginTop: '0.35rem' }}>
                            <a
                              href={w.resumeData}
                              download={w.resumeName || `${w.name.replace(/\s+/g, '_')}_Resume.pdf`}
                              style={{ color: '#818cf8', fontSize: '0.74rem', textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                            >
                              <FileText size={11} /> View Resume
                            </a>
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          color: '#10b981',
                          fontSize: '0.78rem',
                          fontWeight: 700
                        }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                          Authorized & Active
                        </span>
                      </td>
                      <td style={{ padding: '1rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => {
                              login(w.workerId || w.email, 'passkey');
                              navigateTo('dashboard');
                            }}
                            className="btn btn-outline btn-sm"
                            style={{ fontSize: '0.74rem', padding: '0.3rem 0.6rem' }}
                            title="Sign into this worker's Live Chat Support Desk to test"
                          >
                            <LogIn size={12} /> Test Worker Desk
                          </button>
                          <button
                            onClick={() => handleRejectWorker(w)}
                            className="btn btn-outline btn-sm"
                            style={{ fontSize: '0.74rem', padding: '0.3rem 0.6rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                            title="Revoke active status"
                          >
                            Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SECTION 3: HUMAN-TO-HUMAN CHAT PROTOCOL EXPLANATION */}
        <div style={{
          padding: '1.5rem',
          backgroundColor: 'rgba(99, 102, 241, 0.05)',
          border: '1px solid rgba(99, 102, 241, 0.2)',
          borderRadius: 'var(--radius-lg)',
          display: 'flex',
          gap: '1rem',
          alignItems: 'flex-start'
        }}>
          <ShieldCheck size={24} color="#818cf8" style={{ flexShrink: 0, marginTop: '0.2rem' }} />
          <div>
            <h5 style={{ color: '#fff', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.35rem 0' }}>
              Real Human-to-Human Support Protocol (Strictly No AI Bots)
            </h5>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0, lineHeight: 1.5 }}>
              In accordance with Founder Karthik's requirements, all in-website conversations are strictly human-to-human. When clients send text or voice notes, they appear in both the Founder Admin Desk and in the Staff Support Desk. When an approved worker replies, their reply is broadcasted in real time with their official <strong>Worker ID</strong> and name attached.
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="kav-admin-luxury" style={{ paddingTop: '0.85rem', paddingBottom: '3.5rem', color: 'var(--text-main)', width: '100%' }}>
      <div style={{ width: '100%', maxWidth: '100%', padding: '0 clamp(0.65rem, 1.4vw, 1.35rem)', boxSizing: 'border-box' }}>
        {/* Luxury Compact Top Admin Command Bar */}
        <div style={{
          background: 'linear-gradient(135deg, #0E172E 0%, #080E1D 55%, #111D3A 100%)',
          border: '1px solid rgba(251, 191, 36, 0.28)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1), 0 12px 32px rgba(2,6,23,0.55)',
          borderRadius: '14px',
          padding: '0.8rem 1.25rem',
          marginBottom: '0.85rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
            <span className="badge badge-amber">
              <ShieldCheck size={13} /> Master Admin Hub (Karthik C.)
            </span>
            <h1 style={{ fontSize: '1.22rem', color: '#fff', fontWeight: 800, margin: 0 }}>
              KAVRON Executive Console
            </h1>
            <span style={{ fontSize: '0.78rem', color: '#94A3B8' }}>
              {currentUser.email} • UPI: <strong style={{ color: '#FDE68A' }}>{BUSINESS_CONFIG.upiId}</strong>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => navigateTo('home')}
              className="btn btn-secondary btn-sm"
            >
              Public Website
            </button>
            <button
              onClick={logout}
              className="btn btn-outline btn-sm"
              style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.55)' }}
            >
              Log Out
            </button>
          </div>
        </div>

        {/* Staff / Worker Approval Metrics & Categorized SaaS Workspace Shell */}
        {(() => {
          const pendingWorkers = registeredUsers.filter(u => (u.role === 'worker' || u.staffWorker) && u.status === 'Pending Approval');
          const allWorkers = registeredUsers.filter(u => u.role === 'worker' || u.staffWorker);
          const adminGroups = getAdminNavigationGroups({
            pendingPaymentsCount,
            ordersCount: orders.length,
            enquiriesCount: enquiries.length,
            liveChatUnreadCount,
            liveChatCount: liveChatThreads.length,
            voiceCallsCount: voiceCallLogs.length,
            pendingWorkersCount: pendingWorkers.length,
            allWorkersCount: allWorkers.length,
            catalogCount: catalogList.length,
            clientsCount: totalClientsCount
          });

          const quickSummary = (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 185px), 1fr))', gap: '0.55rem' }}>
              {[
                { id: 'company-growth', title: 'Growth, Shares & AI', value: `${orders.length} Orders • AI Health`, accent: '#10b981', bg: 'linear-gradient(135deg, rgba(16,185,129,0.16) 0%, rgba(11,18,32,0.92) 100%)' },
                { id: 'founder-os', title: 'Founder P&L & Co-Pilot', value: `${pendingPaymentsCount} Pending UPI`, accent: '#06b6d4', bg: 'linear-gradient(135deg, rgba(6,182,212,0.14) 0%, rgba(11,18,32,0.92) 100%)' },
                { id: 'enterprise-os', title: 'AI & Company OS', value: '13 Depts • 10 Agents', accent: '#a855f7', bg: 'linear-gradient(135deg, rgba(168,85,247,0.14) 0%, rgba(11,18,32,0.92) 100%)' },
                { id: 'live-chats', title: 'Projects & Chats', value: `${liveChatUnreadCount} Unread Chats`, accent: '#3b82f6', bg: 'linear-gradient(135deg, rgba(59,130,246,0.16) 0%, rgba(11,18,32,0.92) 100%)' },
                { id: 'workers', title: 'Staff & Clients', value: `${pendingWorkers.length} Pending • ${totalClientsCount} Users`, accent: '#f59e0b', bg: 'linear-gradient(135deg, rgba(245,158,11,0.14) 0%, rgba(11,18,32,0.92) 100%)' }
              ].map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setAdminSection(card.id)}
                  style={{
                    textAlign: 'left',
                    padding: '0.6rem 0.85rem',
                    borderRadius: '11px',
                    background: card.bg,
                    border: adminSection === card.id ? `1.5px solid ${card.accent}` : '1px solid rgba(148,163,184,0.2)',
                    boxShadow: adminSection === card.id ? `0 6px 20px ${card.accent}28` : 'none',
                    transition: 'all 0.16s ease'
                  }}
                >
                  <div style={{ fontSize: '0.67rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: card.accent }}>
                    {card.title}
                  </div>
                  <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#ffffff', marginTop: '0.15rem' }}>
                    {card.value}
                  </div>
                </button>
              ))}
            </div>
          );

          return (
            <WorkspaceShell
              groups={adminGroups}
              activeId={adminSection}
              onSelect={setAdminSection}
              quickSummary={quickSummary}
            >

        {adminSection === 'automation-hub' && <AdminAutomationHub />}
        {adminSection === 'founder-os' && <FounderCommandOs />}
        {adminSection === 'company-growth' && <CompanyGrowthDashboard onNavigateSection={setAdminSection} />}
        {adminSection === 'enterprise-os' && <AdminOrgOpsOs />}
        {adminSection === 'enterprise-suite' && <EnterpriseAdminHub />}
        {adminSection === 'payment-security' && <AdminPaymentSecurityCenter currentUser={currentUser} />}
        {adminSection === 'v2-controls' && <AdminPlatformV2Panels currentUser={currentUser} />}
        {adminSection === 'ai-studio' && <AdminAiStudioHub currentUser={currentUser} />}

        {/* ============================================================
            SECTION: ADVANCED LIFECYCLE, ENQUIRIES, EMPLOYEES, 30/70 PAYOUTS & ANALYTICS
           ============================================================ */}
        {adminSection.startsWith('lifecycle-') && (
          <AdminLifecycleHub
            currentUser={currentUser}
            initialTab={adminSection.replace('lifecycle-', '')}
          />
        )}

        {/* ============================================================
            SECTION: STAFF & WORKER APPROVALS DESK + FULL RECRUITMENT OS
           ============================================================ */}
        {adminSection === 'recruitment-system' && <AdminRecruitmentCenter />}

        {adminSection === 'client-projects-sync' && (
          <AdminClientProjectsSyncPanel
            activeEmployees={(registeredUsers || []).filter((u) => String(u.role || '').toUpperCase() === 'EMPLOYEE' && String(u.status || '').toUpperCase() === 'ACTIVE')}
          />
        )}

        {adminSection === 'training-academy' && <AdminTrainingAcademy />}

        {adminSection === 'workers' && (
          <>
            <AdminEmployeesEnterprisePanel />
            {renderWorkerApprovalsDesk()}
          </>
        )}

        {/* ============================================================
            SECTION: AI VOICE AGENT CALL LOGS & TRANSCRIPTS DESK (Audio 2)
           ============================================================ */}
        {adminSection === 'voice-agent' && renderVoiceAgentDesk()}

        {/* ============================================================
            SECTION 0: DIRECT IN-WEBSITE LIVE CHATS & CLIENT CONCIERGE (Audio Feature)
           ============================================================ */}
        {adminSection === 'live-chats' && (
          <div>
            {/* Header / Intro Strip */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '1.25rem',
              marginBottom: '1.75rem',
              padding: '1.5rem',
              backgroundColor: 'rgba(99, 102, 241, 0.06)',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              borderRadius: 'var(--radius-xl)'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
                  <h3 style={{ fontSize: '1.35rem', color: '#fff', margin: 0, fontWeight: 800 }}>
                    💬 Direct In-Website Live Customer Concierge
                  </h3>
                  <span className="badge badge-emerald" style={{ fontSize: '0.75rem' }}>
                    ● Real-Time Online
                  </span>
                  {liveChatUnreadCount > 0 && (
                    <span style={{
                      backgroundColor: '#ef4444',
                      color: '#fff',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '0.2rem 0.55rem',
                      borderRadius: '9999px'
                    }}>
                      {liveChatUnreadCount} New Unread Messages
                    </span>
                  )}
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, maxWidth: '750px', lineHeight: 1.5 }}>
                  Direct two-way live messenger with clients and online visitors who prefer chatting directly in the website rather than WhatsApp. 
                  Supports instant text messaging, audio/voice notes, real-time cross-tab delivery, and zero monthly subscriptions.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                  Total Conversations: <strong>{liveChatThreads.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const fresh = getAllChatThreads();
                    setLiveChatThreads(fresh);
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.78rem', gap: '0.35rem' }}
                >
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>
            </div>

            {/* Split Screen Chat Interface */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
              gap: '1.25rem',
              backgroundColor: '#0c111e',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: 'var(--radius-xl)',
              minHeight: '680px',
              overflow: 'hidden',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)'
            }}>
              {/* LEFT COLUMN: CONVERSATION LIST */}
              <div style={{
                borderRight: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: 'rgba(15, 23, 42, 0.6)'
              }}>
                {/* Search & Filters */}
                <div style={{ padding: '1rem', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <div style={{ position: 'relative', marginBottom: '0.65rem' }}>
                    <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                    <input
                      type="text"
                      placeholder="Search customer name, email, query..."
                      value={chatSearchQuery}
                      onChange={(e) => setChatSearchQuery(e.target.value)}
                      className="form-control"
                      style={{ paddingLeft: '2.2rem', fontSize: '0.8rem', padding: '0.45rem 0.6rem 0.45rem 2.2rem' }}
                    />
                  </div>

                  {/* Filter chips */}
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    {[
                      { id: 'all', label: `All (${liveChatThreads.length})` },
                      { id: 'unread', label: `Unread (${liveChatThreads.filter(t => (t.unreadByAdmin || 0) > 0).length})` },
                      { id: 'voice', label: `Voice Notes (${liveChatThreads.filter(t => t.messages?.some(m => m.type === 'voice')).length})` }
                    ].map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setChatFilter(f.id)}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: chatFilter === f.id ? 700 : 500,
                          backgroundColor: chatFilter === f.id ? 'var(--primary)' : 'rgba(255, 255, 255, 0.04)',
                          color: chatFilter === f.id ? '#fff' : 'var(--text-muted)',
                          border: chatFilter === f.id ? '1px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.08)',
                          borderRadius: '9999px',
                          padding: '0.2rem 0.6rem',
                          cursor: 'pointer'
                        }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Conversation List Items */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem' }}>
                  {(() => {
                    const filtered = liveChatThreads.filter(t => {
                      if (chatSearchQuery) {
                        const q = chatSearchQuery.toLowerCase();
                        const matchName = t.customerName?.toLowerCase().includes(q);
                        const matchEmail = t.customerEmail?.toLowerCase().includes(q);
                        const matchPhone = t.customerPhone?.includes(q);
                        const matchMsg = t.messages?.some(m => m.text?.toLowerCase().includes(q));
                        if (!matchName && !matchEmail && !matchPhone && !matchMsg) return false;
                      }
                      if (chatFilter === 'unread') return (t.unreadByAdmin || 0) > 0;
                      if (chatFilter === 'voice') return t.messages?.some(m => m.type === 'voice');
                      return true;
                    });

                    if (filtered.length === 0) {
                      return (
                        <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.85rem' }}>
                          No conversations match the filter.
                        </div>
                      );
                    }

                    return filtered.map((thread) => {
                      const isSelected = thread.id === selectedChatThreadId;
                      const lastMsg = thread.messages?.[thread.messages.length - 1];
                      const unread = thread.unreadByAdmin || 0;

                      return (
                        <div
                          key={thread.id}
                          onClick={() => setSelectedChatThreadId(thread.id)}
                          style={{
                            padding: '0.85rem',
                            borderRadius: 'var(--radius-lg)',
                            backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.18)' : 'rgba(255, 255, 255, 0.02)',
                            border: isSelected ? '1px solid #6366f1' : '1px solid rgba(255, 255, 255, 0.05)',
                            marginBottom: '0.45rem',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.3rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                backgroundColor: isSelected ? '#6366f1' : 'rgba(255, 255, 255, 0.08)',
                                color: '#fff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '0.8rem'
                              }}>
                                {(thread.customerName || 'W').charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff' }}>
                                  {thread.customerName || 'Website Visitor'}
                                </div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                                  {thread.customerEmail || thread.customerPhone || 'Online Session'}
                                </div>
                              </div>
                            </div>

                            <div style={{ textAlign: 'right' }}>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                                {lastMsg?.timestamp ? new Date(lastMsg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                              </span>
                              {unread > 0 && (
                                <div style={{
                                  marginTop: '0.2rem',
                                  backgroundColor: '#ef4444',
                                  color: '#fff',
                                  fontSize: '0.65rem',
                                  fontWeight: 800,
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '9999px',
                                  display: 'inline-block'
                                }}>
                                  {unread}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Last message snippet */}
                          <div style={{
                            fontSize: '0.78rem',
                            color: isSelected ? '#cbd5e1' : 'var(--text-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            marginTop: '0.2rem'
                          }}>
                            {lastMsg?.type === 'voice' && <span style={{ color: '#38bdf8' }}>🎙️ Voice Note</span>}
                            <span>{lastMsg?.text || 'Started conversation'}</span>
                          </div>

                          {/* Interest badge */}
                          {thread.projectInterest && (
                            <div style={{ marginTop: '0.4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{
                                fontSize: '0.68rem',
                                color: '#a78bfa',
                                backgroundColor: 'rgba(167, 139, 250, 0.1)',
                                padding: '0.1rem 0.4rem',
                                borderRadius: '4px'
                              }}>
                                {thread.projectInterest}
                              </span>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteChatThread(thread.id);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--text-dim)',
                                  cursor: 'pointer',
                                  padding: '0.2rem'
                                }}
                                title="Delete thread"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* RIGHT COLUMN: ACTIVE CONVERSATION & REPLY DESK */}
              <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#090d16' }}>
                {activeChatThread ? (
                  <>
                    {/* Active Conversation Top Bar */}
                    <div style={{
                      padding: '1rem 1.25rem',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      backgroundColor: 'rgba(15, 23, 42, 0.8)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '50%',
                          backgroundColor: '#6366f1',
                          color: '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '0.9rem'
                        }}>
                          {(activeChatThread.customerName || 'W').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '1rem', fontWeight: 800, color: '#fff' }}>
                              {activeChatThread.customerName || 'Website Visitor'}
                            </span>
                            <span style={{
                              fontSize: '0.7rem',
                              color: '#10b981',
                              backgroundColor: 'rgba(16, 185, 129, 0.15)',
                              padding: '0.1rem 0.45rem',
                              borderRadius: '4px'
                            }}>
                              Live In-Website Client
                            </span>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                            {activeChatThread.customerEmail && <span>Email: {activeChatThread.customerEmail} • </span>}
                            {activeChatThread.customerPhone && <span>Phone: {activeChatThread.customerPhone} • </span>}
                            <span>Project: {activeChatThread.projectInterest || 'Custom Website'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Fallback WhatsApp or External Actions */}
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        {activeChatThread.customerPhone && (
                          <a
                            href={`https://wa.me/${activeChatThread.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hi ${activeChatThread.customerName}! This is Karthik C. following up on your live chat inquiry.`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem', gap: '0.35rem', color: '#22c55e', borderColor: 'rgba(34, 197, 94, 0.4)' }}
                            title="Open WhatsApp chat with this customer"
                          >
                            <MessageCircle size={13} /> WhatsApp Client
                          </a>
                        )}

                        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                          ID: {activeChatThread.id.slice(-8)}
                        </span>
                      </div>
                    </div>

                    {/* Chat Messages Stream */}
                    <div style={{
                      flex: 1,
                      overflowY: 'auto',
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.85rem'
                    }}>
                      {activeChatThread.messages?.map((msg) => {
                        const isAdmin = msg.sender === 'admin';

                        return (
                          <div
                            key={msg.id}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: isAdmin ? 'flex-end' : 'flex-start',
                              maxWidth: '80%',
                              alignSelf: isAdmin ? 'flex-end' : 'flex-start'
                            }}
                          >
                            <span style={{
                              fontSize: '0.7rem',
                              color: isAdmin ? '#818cf8' : 'var(--text-dim)',
                              marginBottom: '0.2rem',
                              fontWeight: 600,
                              paddingLeft: isAdmin ? '0' : '0.3rem',
                              paddingRight: isAdmin ? '0.3rem' : '0'
                            }}>
                              {isAdmin ? 'You (Karthik C. • Lead Architect)' : activeChatThread.customerName}
                            </span>

                            <div style={{
                              backgroundColor: isAdmin ? 'rgba(99, 102, 241, 0.25)' : 'rgba(30, 41, 59, 0.95)',
                              border: isAdmin ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid rgba(255, 255, 255, 0.1)',
                              color: '#ffffff',
                              padding: '0.75rem 1rem',
                              borderRadius: isAdmin ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                              fontSize: '0.88rem',
                              lineHeight: 1.5,
                              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3)'
                            }}>
                              {/* Voice Note Audio Player */}
                              {msg.type === 'voice' && (
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.75rem',
                                  padding: '0.25rem 0'
                                }}>
                                  <button
                                    type="button"
                                    onClick={() => togglePlayAdminAudio(msg.id, msg.audioUrl)}
                                    style={{
                                      width: '34px',
                                      height: '34px',
                                      borderRadius: '50%',
                                      backgroundColor: '#10b981',
                                      border: 'none',
                                      color: '#000',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      flexShrink: 0
                                    }}
                                    title={playingAdminAudioId === msg.id ? 'Pause Voice Note' : 'Listen to Customer Voice Note'}
                                  >
                                    {playingAdminAudioId === msg.id ? <Pause size={16} fill="#000" /> : <Play size={16} fill="#000" />}
                                  </button>

                                  <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#38bdf8' }}>
                                      {isAdmin ? 'Your Voice Note' : 'Customer Voice Note'} ({msg.audioDuration ? `${msg.audioDuration}s` : '0:05'})
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '3px', height: '14px' }}>
                                      {[14, 22, 10, 26, 16, 24, 12, 18, 28, 14].map((h, idx) => (
                                        <span
                                          key={idx}
                                          style={{
                                            width: '3px',
                                            height: playingAdminAudioId === msg.id ? `${h}px` : '6px',
                                            backgroundColor: playingAdminAudioId === msg.id ? '#10b981' : 'rgba(255, 255, 255, 0.3)',
                                            borderRadius: '2px',
                                            transition: 'height 0.2s ease'
                                          }}
                                        />
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              )}

                              {msg.text && (
                                <div style={{ wordBreak: 'break-word' }}>
                                  {msg.text}
                                </div>
                              )}
                            </div>

                            <span style={{ fontSize: '0.65rem', color: 'var(--text-dim)', marginTop: '0.25rem' }}>
                              {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        );
                      })}
                      <div ref={adminChatEndRef} />
                    </div>

                    {/* Quick Architect Responses */}
                    <div style={{
                      padding: '0.65rem 1.25rem',
                      backgroundColor: 'rgba(15, 23, 42, 0.5)',
                      borderTop: '1px solid rgba(255, 255, 255, 0.06)'
                    }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginBottom: '0.35rem', fontWeight: 600 }}>
                        ⚡ 1-Click Lead Architect Replies:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                        {[
                          "Hello! I'm Karthik C. reviewing your requirements. We can kickoff immediately with a 10% advance deposit.",
                          "Yes! Every platform we architect includes 100% full source code ownership and zero monthly subscriptions.",
                          "Would you like to schedule a 10-minute live demonstration of the architecture?",
                          "I can tailor this exactly to your business. Would you like to share your color scheme or branding?"
                        ].map((txt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleAdminSendMessage(null, txt)}
                            style={{
                              fontSize: '0.72rem',
                              padding: '0.25rem 0.65rem',
                              backgroundColor: 'rgba(255, 255, 255, 0.04)',
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              borderRadius: '9999px',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
                              e.currentTarget.style.borderColor = '#10b981';
                              e.currentTarget.style.color = '#fff';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
                              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                              e.currentTarget.style.color = 'var(--text-muted)';
                            }}
                          >
                            {txt.length > 45 ? `${txt.slice(0, 45)}...` : txt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Admin Voice Recording Indicator */}
                    {adminIsRecordingVoice && (
                      <div style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.98)',
                        borderTop: '1px solid #ef4444',
                        padding: '0.75rem 1.25rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '50%',
                            backgroundColor: '#ef4444',
                            animation: 'pulse 1s infinite'
                          }} />
                          <span style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 700 }}>
                            Recording Architect Voice Note... 0:{adminRecordingSeconds < 10 ? `0${adminRecordingSeconds}` : adminRecordingSeconds}
                          </span>
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button
                            type="button"
                            onClick={cancelAdminVoiceRecording}
                            className="btn btn-outline btn-sm"
                            style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={stopAdminVoiceRecording}
                            className="btn btn-primary btn-sm"
                            style={{ backgroundColor: '#10b981', borderColor: '#10b981', fontSize: '0.75rem', padding: '0.3rem 0.85rem' }}
                          >
                            <Send size={13} /> Send Voice Note
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Admin Reply Input Box */}
                    {!adminIsRecordingVoice && (
                      <form
                        onSubmit={handleAdminSendMessage}
                        style={{
                          padding: '1rem 1.25rem',
                          backgroundColor: '#0f172a',
                          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.65rem'
                        }}
                      >
                        {/* Voice Note Button */}
                        <button
                          type="button"
                          onClick={startAdminVoiceRecording}
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            color: '#38bdf8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            flexShrink: 0
                          }}
                          title="Record and send voice note to customer"
                        >
                          <Mic size={18} />
                        </button>

                        <input
                          type="text"
                          value={adminChatReply}
                          onChange={(e) => setAdminChatReply(e.target.value)}
                          placeholder={`Reply directly to ${activeChatThread.customerName} in real-time...`}
                          style={{
                            flex: 1,
                            backgroundColor: 'rgba(0, 0, 0, 0.45)',
                            border: '1px solid rgba(255, 255, 255, 0.12)',
                            borderRadius: 'var(--radius-md)',
                            padding: '0.7rem 1rem',
                            fontSize: '0.88rem',
                            color: '#fff',
                            outline: 'none'
                          }}
                        />

                        <button
                          type="submit"
                          disabled={!adminChatReply.trim()}
                          className="btn btn-primary"
                          style={{
                            padding: '0.7rem 1.25rem',
                            fontWeight: 700,
                            gap: '0.45rem',
                            backgroundColor: adminChatReply.trim() ? '#10b981' : 'rgba(255, 255, 255, 0.08)',
                            borderColor: adminChatReply.trim() ? '#10b981' : 'transparent',
                            color: '#fff'
                          }}
                        >
                          <Send size={15} /> Send Reply
                        </button>
                      </form>
                    )}
                  </>
                ) : (
                  <div style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '3rem',
                    color: 'var(--text-dim)'
                  }}>
                    <MessageCircle size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
                    <h4 style={{ color: '#fff', marginBottom: '0.5rem' }}>Select a Customer Conversation</h4>
                    <p style={{ fontSize: '0.85rem', maxWidth: '400px', textAlign: 'center', margin: 0 }}>
                      Choose an active customer session from the left to start direct live messaging.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION 1: OVERVIEW METRICS & VISITOR ACTIVITY
           ============================================================ */}
        {adminSection === 'overview' && (
          <div>
            {/* KPI Cards Row */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1.25rem',
              marginBottom: '2.5rem'
            }}>
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem' }}>
                  Total Contracted Value
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#10b981', marginBottom: '0.2rem' }}>
                  ₹{Math.round(totalRevenue * 85).toLocaleString()} <span style={{ fontSize: '1.15rem', color: '#cbd5e1', fontWeight: 700 }}>(${totalRevenue.toLocaleString()})</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#10b981' }}>
                  Total booked customer projects (INR & USD)
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem' }}>
                  Verified Advance Received
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#06b6d4', marginBottom: '0.2rem' }}>
                  ₹{Math.round(totalAdvanceCollected * 85).toLocaleString()} <span style={{ fontSize: '1.15rem', color: '#cbd5e1', fontWeight: 700 }}>(${totalAdvanceCollected.toLocaleString()})</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#06b6d4' }}>
                  Confirmed via Google Pay / UPI & Cards
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem' }}>
                  Pending Bank Verification
                </div>
                <div style={{ fontSize: '2.2rem', fontWeight: 800, color: '#f59e0b', marginBottom: '0.2rem' }}>
                  {pendingPaymentsCount}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#f59e0b' }}>
                  Awaiting HDFC statement check
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem' }}>
                  Registered Members
                </div>
                <div style={{ fontSize: '2.2rem', fontWeight: 800, color: '#a78bfa', marginBottom: '0.2rem' }}>
                  {totalClientsCount}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#a78bfa' }}>
                  Verified client accounts in DB
                </div>
              </div>
            </div>

            {/* White Luxury Executive Graphs Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
              <LuxuryAreaLineChart
                title="Order Value & Advance Settlement Curve"
                subtitle="Live trajectory across your recent booked projects"
                badgeText={`${orders.length} Orders`}
                accentColor="#2563EB"
                secondaryColor="#10B981"
                theme="light"
                formatValue={(v) => `₹${Number(v || 0).toLocaleString('en-IN')}`}
                series={
                  orders.length > 0
                    ? orders.slice(0, 6).reverse().map((o, i) => ({
                        label: o.id ? `#${String(o.id).slice(-4)}` : `P${i + 1}`,
                        value: Math.round(Number(o.totalAmountInr || (o.totalAmount || 0) * 85))
                      }))
                    : [
                        { label: 'Q1', value: 0 },
                        { label: 'Q2', value: 0 },
                        { label: 'Now', value: Math.round(totalRevenue * 85) }
                      ]
                }
              />

              <LuxuryDonutChart
                title="Payment Settlement Status Breakdown"
                subtitle="Verified vs pending vs registered demand"
                centerLabel="Orders"
                centerValue={String(orders.length)}
                theme="light"
                segments={[
                  { label: 'Verified Payments', value: Math.max(0, orders.length - pendingPaymentsCount), color: '#10B981' },
                  { label: 'Pending UPI Checks', value: pendingPaymentsCount, color: '#F59E0B' },
                  { label: 'Open Enquiries', value: enquiries.length, color: '#3B82F6' }
                ]}
              />

              <LuxuryBarChart
                title="Visitor & Funnel Activity Comparison"
                subtitle="Real platform interactions tracked live"
                theme="light"
                items={[
                  { label: 'Website Visits', value: Number(visitorStats.totalVisits || 0), color: '#2563EB' },
                  { label: 'Demo Previews', value: Number(visitorStats.demoViews || 0), color: '#06B6D4' },
                  { label: 'Customizers', value: Number(visitorStats.customizerOpens || 0), color: '#8B5CF6' },
                  { label: 'WhatsApp Leads', value: Number(visitorStats.whatsappInquiries || 0), color: '#10B981' }
                ]}
              />
            </div>

            {/* Visitor & Access Analytics Strip (Audio 3) */}
            <div className="glass-panel" style={{ padding: '1.75rem', marginBottom: '2.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <Activity size={18} color="var(--primary-light)" />
                <h3 style={{ fontSize: '1.15rem', color: '#fff' }}>Website Access & Member Traffic Analytics</h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Total Website Visits</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#fff' }}>{visitorStats.totalVisits}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Page hits tracked</div>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Live Demo Interactive Views</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>{visitorStats.demoViews}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>28 archetypes previewed</div>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Customization Wizards Started</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#a78bfa' }}>{visitorStats.customizerOpens}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>5-step specs formulated</div>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>WhatsApp Direct Inquiries</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#25D366' }}>{visitorStats.whatsappInquiries}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Forwarded to +91 9177164536</div>
                </div>
              </div>
            </div>

            {/* Quick Actions Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
              <div className="glass-panel" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h3 style={{ fontSize: '1.2rem', color: '#fff' }}>Pending UPI Verifications</h3>
                  <button onClick={() => setAdminSection('payments')} style={{ color: 'var(--primary-light)', fontSize: '0.82rem', cursor: 'pointer' }}>
                    Open Desk →
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {orders.filter(o => o.status.includes('pending')).slice(0, 3).map(o => (
                    <div key={o.id} style={{ padding: '0.85rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.25rem' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary-light)' }}>{o.id}</span>
                        <span style={{ color: '#f59e0b', fontWeight: 600 }}>${o.advanceAmount || Math.round(o.totalAmount * 0.3)}</span>
                      </div>
                      <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.92rem' }}>{o.projectName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Client: {o.customerName} • UTR: {o.utrNumber || 'Awaiting'}</div>
                    </div>
                  ))}
                  {orders.filter(o => o.status.includes('pending')).length === 0 && (
                    <div style={{ color: 'var(--text-dim)', fontSize: '0.85rem', padding: '1rem', textAlign: 'center' }}>
                      ✓ No pending payments. All advance deposits are up to date!
                    </div>
                  )}
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h3 style={{ fontSize: '1.2rem', color: '#fff' }}>Recent Inbound Leads</h3>
                  <button onClick={() => setAdminSection('leads')} style={{ color: 'var(--primary-light)', fontSize: '0.82rem', cursor: 'pointer' }}>
                    View All →
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {enquiries.slice(0, 3).map(lead => (
                    <div key={lead.id} style={{ padding: '0.85rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.25rem' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#f59e0b' }}>{lead.id}</span>
                        <span className="badge badge-amber" style={{ fontSize: '0.65rem' }}>{lead.status}</span>
                      </div>
                      <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.92rem' }}>{lead.name} ({lead.company})</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Budget: {lead.budget} • Phone: {lead.phone}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION: ADVANCE PAYMENTS & BANK STATEMENT VERIFICATION
           ============================================================ */}
        {adminSection === 'payments' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.4rem', color: '#fff', fontWeight: 800 }}>
                  UPI Advance Payments & Bank Statement Verification Desk
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  Match client UTR numbers against your HDFC Bank account (<strong>{BUSINESS_CONFIG.upiId}</strong>). Work starts ONLY upon verification.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await apiRequest('/api/admin/os/ai-approval', { method: 'POST', body: JSON.stringify({ actionType: 'RUN_AI_AGENT' }) });
                      const s = res.summary || {};
                      window.alert(`Built-In AI Agent verified ${s.paymentsConfirmed || 0} clean payment(s) & escalated ${s.escalated || 0} item(s) for Human review.`);
                      window.location.reload();
                    } catch (err) {
                      window.alert(err.message);
                    }
                  }}
                  className="btn btn-primary btn-sm"
                  style={{ gap: '0.4rem' }}
                >
                  <Bot size={14} /> Run AI Payment Agent (Auto-Confirm Clean UTRs)
                </button>
                <button
                  type="button"
                  onClick={() => setAdminSection('founder-os')}
                  className="btn btn-secondary btn-sm"
                >
                  Configure AI + Human Rules →
                </button>
                <div style={{
                  backgroundColor: 'rgba(99, 102, 241, 0.1)',
                  border: '1px solid rgba(99, 102, 241, 0.25)',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  color: '#c7d2fe'
                }}>
                  Payee: <strong>{BUSINESS_CONFIG.upiPayeeName}</strong> ({BUSINESS_CONFIG.upiId})
                </div>
              </div>
            </div>

            {/* Verification Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {orders.map(order => {
                const isPending = order.status.includes('pending') || order.status.includes('Advance pending');
                const isApproved = order.status.includes('started') || order.status.includes('Confirmed');

                return (
                  <div
                    key={order.id}
                    className="glass-panel"
                    style={{
                      padding: '1.75rem',
                      borderRadius: 'var(--radius-xl)',
                      border: isPending ? '2px solid rgba(245, 158, 11, 0.5)' : (isApproved ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(255,255,255,0.08)'),
                      backgroundColor: isPending ? '#0d1322' : '#0a0d18'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: 'var(--primary-light)', fontWeight: 700 }}>
                            {order.id}
                          </span>
                          <span className={`badge ${isPending ? 'badge-amber' : (isApproved ? 'badge-emerald' : 'badge-primary')}`}>
                            {order.status}
                          </span>
                        </div>
                        <h4 style={{ fontSize: '1.3rem', color: '#fff', margin: '0.35rem 0 0.2rem 0' }}>
                          {order.projectName}
                        </h4>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.2rem' }}>
                          <span>Client: <strong style={{ color: '#fff' }}>{order.customerName}</strong> ({order.customerEmail})</span>
                          <span style={{ color: 'rgba(255,255,255,0.2)' }}>•</span>
                          <span style={{ color: getClientPhone(order) ? '#22c55e' : '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <Phone size={13} /> WhatsApp: <strong>{getClientPhone(order) || 'Not Provided'}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenOrderPhoneEditor(order)}
                            style={{
                              background: 'none',
                              border: '1px solid rgba(255,255,255,0.15)',
                              color: 'var(--text-dim)',
                              borderRadius: '4px',
                              padding: '0.15rem 0.5rem',
                              fontSize: '0.72rem',
                              cursor: 'pointer'
                            }}
                            title="Edit Client WhatsApp Number"
                          >
                            ✏️ Edit
                          </button>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10b981' }}>
                          ₹{Number(order.advanceAmountInr || Math.round((order.advanceAmount || order.totalAmount * 0.1) * 85)).toLocaleString('en-IN')}{' '}
                          <span style={{ fontSize: '0.95rem', color: '#94a3b8' }}>(${order.advanceAmount || Math.round(order.totalAmount * 0.1)})</span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                          Advance Deposit ({order.advanceRate || 10}%) • Total Contract: ₹{Number(order.totalAmountInr || Math.round(order.totalAmount * 85)).toLocaleString('en-IN')} (${order.totalAmount})
                        </div>
                      </div>
                    </div>

                    {/* UTR & Payment Proof Row */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                      gap: '1rem',
                      padding: '1rem',
                      backgroundColor: 'rgba(0, 0, 0, 0.35)',
                      borderRadius: 'var(--radius-md)',
                      marginBottom: '1.25rem',
                      border: '1px solid rgba(255, 255, 255, 0.05)'
                    }}>
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '0.2rem' }}>
                          UPI Transaction / UTR Reference
                        </div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1rem', color: '#fff', fontWeight: 700 }}>
                          {order.utrNumber ? order.utrNumber : <span style={{ color: '#ef4444' }}>Not yet provided by client</span>}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.2rem' }}>
                          Payer Name: {order.payerName || order.customerName}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '0.2rem' }}>
                          Payment Screenshot Proof
                        </div>
                        {order.paymentProofScreenshot ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <img
                              src={order.paymentProofScreenshot}
                              alt="Payment Proof"
                              style={{ width: '48px', height: '48px', borderRadius: '4px', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.2)' }}
                            />
                            <a
                              href={order.paymentProofScreenshot}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
                            >
                              <Eye size={13} /> View Full Screenshot
                            </a>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>UPI Receipt Record</span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1rem' }}>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                        Status Note: {order.verificationNote || 'Awaiting bank statement confirmation'}
                      </div>

                      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        {getClientPhone(order) ? (
                          <a
                            href={`https://wa.me/${getClientPhone(order).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${order.customerName}! This is Karthik from KAVRON regarding your project ${order.id}.`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ color: '#25D366', borderColor: 'rgba(37, 211, 102, 0.4)', gap: '0.4rem', fontWeight: 600 }}
                            title={`Chat with client on ${getClientPhone(order)}`}
                          >
                            <MessageCircle size={14} /> WhatsApp Client ({getClientPhone(order)})
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenOrderPhoneEditor(order, true)}
                            className="btn btn-secondary btn-sm"
                            style={{ color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.4)', gap: '0.4rem' }}
                            title="Add client's WhatsApp number to chat directly"
                          >
                            <MessageCircle size={14} /> + Add Client WhatsApp
                          </button>
                        )}

                        {isPending && (
                          <>
                            <button
                              onClick={() => rejectOrderPayment(order.id, "UTR could not be verified on HDFC statement. Please upload clear screenshot.")}
                              className="btn btn-outline btn-sm"
                              style={{ color: '#ef4444', borderColor: '#ef4444' }}
                            >
                              Reject (Resubmission)
                            </button>

                            <button
                              onClick={() => approveOrderPayment(order.id)}
                              className="btn btn-primary btn-sm"
                              style={{ backgroundColor: '#10b981', borderColor: '#10b981', fontWeight: 800, gap: '0.4rem' }}
                            >
                              <CheckCircle2 size={15} /> Approve Advance & Start Project
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION: MEMBER & LOGIN ACTIVITY DASHBOARD (User Audio Request)
           ============================================================ */}
        {adminSection === 'clients' && (
          <div>
            {/* Header with Title and Mode Switcher */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginBottom: '1.75rem',
              flexWrap: 'wrap',
              gap: '1.25rem',
              padding: '1.75rem',
              backgroundColor: '#0c111e',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: 'var(--radius-xl)',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                  <span className="badge badge-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <ShieldCheck size={13} /> Member Authentication Hub
                  </span>
                  <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600 }}>
                    ● Real-Time Database Sync Active
                  </span>
                </div>
                <h3 style={{ fontSize: '1.5rem', color: '#fff', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
                  ★ Member & Login Activity Dashboard
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0, maxWidth: '720px', lineHeight: 1.5 }}>
                  Every registered and logged-in user is stored here with verified mobile numbers, SMS OTP authentication status, login frequency, and complete security audit trail.
                </p>
              </div>

              {/* Sub-Tab Navigation */}
              <div style={{
                display: 'flex',
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                padding: '0.3rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                gap: '0.25rem'
              }}>
                <button
                  type="button"
                  onClick={() => setClientSubTab('directory')}
                  style={{
                    padding: '0.55rem 0.95rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: clientSubTab === 'directory' ? 700 : 500,
                    backgroundColor: clientSubTab === 'directory' ? 'var(--primary)' : 'transparent',
                    color: clientSubTab === 'directory' ? '#fff' : 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Users size={14} /> Registered Members ({registeredUsers.length})
                </button>

                <button
                  type="button"
                  onClick={() => setClientSubTab('workers')}
                  style={{
                    padding: '0.55rem 0.95rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: clientSubTab === 'workers' ? 700 : 500,
                    backgroundColor: clientSubTab === 'workers' ? 'var(--primary)' : 'transparent',
                    color: clientSubTab === 'workers' ? '#fff' : 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Briefcase size={14} /> Staff & Worker Approvals ({pendingWorkers.length > 0 ? `★ ${pendingWorkers.length} Pending` : allWorkers.length})
                </button>

                <button
                  type="button"
                  onClick={() => setClientSubTab('audit')}
                  style={{
                    padding: '0.55rem 0.95rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: clientSubTab === 'audit' ? 700 : 500,
                    backgroundColor: clientSubTab === 'audit' ? 'var(--primary)' : 'transparent',
                    color: clientSubTab === 'audit' ? '#fff' : 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <LogIn size={14} /> Live Login Audit ({loginAuditTrail?.length || 0})
                </button>

                <button
                  type="button"
                  onClick={() => { setClientSubTab('live-otps'); refreshLiveOtps(); }}
                  style={{
                    padding: '0.55rem 0.95rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: clientSubTab === 'live-otps' ? 700 : 500,
                    backgroundColor: clientSubTab === 'live-otps' ? 'var(--primary)' : 'transparent',
                    color: clientSubTab === 'live-otps' ? '#fff' : 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Sparkles size={14} color="#f59e0b" /> Real-Time OTPs ({activeOtpsList.length})
                </button>

                <button
                  type="button"
                  onClick={() => setClientSubTab('security')}
                  style={{
                    padding: '0.55rem 0.95rem',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    fontWeight: clientSubTab === 'security' ? 700 : 500,
                    backgroundColor: clientSubTab === 'security' ? 'var(--primary)' : 'transparent',
                    color: clientSubTab === 'security' ? '#fff' : 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Shield size={14} /> OTP Security Rules
                </button>
              </div>
            </div>

            {/* Metric KPI Cards Row */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1.25rem',
              marginBottom: '2rem'
            }}>
              <div className="glass-panel" style={{ padding: '1.35rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
                  Total Registered Members
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fff', marginBottom: '0.2rem' }}>
                  {registeredUsers.length}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <CheckCircle2 size={13} /> Active database accounts
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.35rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
                  Phone Verified Accounts
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', marginBottom: '0.2rem' }}>
                  {registeredUsers.filter(u => u.phoneVerified !== false && u.phone).length}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Smartphone size={13} /> 100% verified via SMS OTP
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.35rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
                  Total Platform Logins
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#38bdf8', marginBottom: '0.2rem' }}>
                  {registeredUsers.reduce((sum, u) => sum + (u.loginCount || 1), 0)}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#38bdf8' }}>
                  Cumulative user sessions tracked
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '1.35rem' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
                  Security & Audit Events
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#a78bfa', marginBottom: '0.2rem' }}>
                  {loginAuditTrail?.length || 0}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#a78bfa' }}>
                  Live authentication checks logged
                </div>
              </div>
            </div>

            {/* SUB-TAB: STAFF & WORKER APPROVALS */}
            {clientSubTab === 'workers' && renderWorkerApprovalsDesk()}

            {/* SUB-TAB 1: MEMBERS DIRECTORY */}
            {clientSubTab === 'directory' && (
              <div>
                {/* Search & Filter Controls */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1.25rem',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}>
                  <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
                    <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                    <input
                      type="text"
                      placeholder="Search member name, phone, or email..."
                      value={clientSearchQuery}
                      onChange={(e) => setClientSearchQuery(e.target.value)}
                      className="form-control"
                      style={{ paddingLeft: '2.5rem', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Filter:</span>
                    {[
                      { id: 'all', label: 'All Members' },
                      { id: 'verified', label: '✓ Verified Mobile Only' },
                      { id: 'hasOrders', label: 'With Active Orders' }
                    ].map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setClientFilterStatus(f.id)}
                        style={{
                          padding: '0.35rem 0.75rem',
                          borderRadius: '9999px',
                          border: clientFilterStatus === f.id ? '1px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.1)',
                          backgroundColor: clientFilterStatus === f.id ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                          color: clientFilterStatus === f.id ? 'var(--primary-light)' : 'var(--text-muted)',
                          fontSize: '0.75rem',
                          fontWeight: clientFilterStatus === f.id ? 700 : 500,
                          cursor: 'pointer'
                        }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Registered Members Table */}
                <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: 'var(--radius-xl)' }}>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', color: 'var(--text-dim)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                          <th style={{ padding: '0.85rem 1rem' }}>Member Identity</th>
                          <th style={{ padding: '0.85rem 1rem' }}>Verified Mobile Phone</th>
                          <th style={{ padding: '0.85rem 1rem' }}>Email Address</th>
                          <th style={{ padding: '0.85rem 1rem' }}>Registration Date</th>
                          <th style={{ padding: '0.85rem 1rem' }}>Last Login & Logins</th>
                          <th style={{ padding: '0.85rem 1rem' }}>Projects</th>
                          <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {registeredUsers
                          .filter(client => {
                            const query = clientSearchQuery.toLowerCase();
                            const matchQuery = 
                              (client.name || '').toLowerCase().includes(query) ||
                              (client.email || '').toLowerCase().includes(query) ||
                              (client.phone || '').replace(/[^0-9]/g, '').includes(query.replace(/[^0-9]/g, ''));
                            if (!matchQuery) return false;

                            if (clientFilterStatus === 'verified') {
                              return client.phoneVerified !== false && Boolean(client.phone);
                            }
                            if (clientFilterStatus === 'hasOrders') {
                              return (client.totalOrders || 0) > 0;
                            }
                            return true;
                          })
                          .map(client => {
                            const clientPhone = client.phone && !client.phone.includes('9177164536') ? client.phone : null;
                            const clientOrders = orders.filter(o => o.customerEmail?.toLowerCase() === client.email?.toLowerCase());

                            return (
                              <tr key={client.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                {/* Member Identity */}
                                <td style={{ padding: '1rem', fontWeight: 600, color: '#fff' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                    <div style={{
                                      width: '36px',
                                      height: '36px',
                                      borderRadius: '50%',
                                      backgroundColor: 'rgba(99, 102, 241, 0.25)',
                                      color: 'var(--primary-light)',
                                      border: '1px solid rgba(99, 102, 241, 0.4)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontWeight: 800,
                                      fontSize: '0.9rem'
                                    }}>
                                      {(client.name || 'C').charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <div style={{ fontSize: '0.92rem', color: '#fff' }}>{client.name}</div>
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                                        {client.company || 'Individual Client'} • {client.id}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                {/* Mobile Phone & Verification Badge */}
                                <td style={{ padding: '1rem' }}>
                                  {clientPhone ? (
                                    <div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#e2e8f0', fontWeight: 600 }}>
                                        <span>{clientPhone}</span>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenClientPhoneEditor(client)}
                                          style={{
                                            background: 'none',
                                            border: '1px solid rgba(255,255,255,0.15)',
                                            color: 'var(--text-dim)',
                                            borderRadius: '4px',
                                            padding: '0.1rem 0.35rem',
                                            fontSize: '0.68rem',
                                            cursor: 'pointer'
                                          }}
                                          title="Edit Phone"
                                        >
                                          ✏️
                                        </button>
                                      </div>
                                      <span style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.25rem',
                                        fontSize: '0.68rem',
                                        color: '#10b981',
                                        backgroundColor: 'rgba(16, 185, 129, 0.15)',
                                        padding: '0.1rem 0.45rem',
                                        borderRadius: '4px',
                                        marginTop: '0.25rem'
                                      }}>
                                        <Check size={11} /> Phone Verified (SMS OTP)
                                      </span>
                                    </div>
                                  ) : (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                      <span style={{ color: '#f59e0b', fontSize: '0.8rem' }}>Not added</span>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenClientPhoneEditor(client, true)}
                                        className="btn btn-secondary btn-sm"
                                        style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem', color: '#fbbf24' }}
                                      >
                                        + Add Phone
                                      </button>
                                    </div>
                                  )}
                                </td>

                                {/* Email */}
                                <td style={{ padding: '1rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
                                  {client.email}
                                </td>

                                {/* Registration Date */}
                                <td style={{ padding: '1rem', color: 'var(--text-dim)', fontSize: '0.82rem' }}>
                                  {client.registeredAt ? (
                                    <div>
                                      <div>{new Date(client.registeredAt).toLocaleDateString()}</div>
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                                        {new Date(client.registeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                      </div>
                                    </div>
                                  ) : 'Active'}
                                </td>

                                {/* Last Login & Count */}
                                <td style={{ padding: '1rem' }}>
                                  <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                                    {client.lastLoginAt ? new Date(client.lastLoginAt).toLocaleDateString() : 'Today'}
                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', display: 'block' }}>
                                      {client.lastLoginAt ? new Date(client.lastLoginAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                    </span>
                                  </div>
                                  <span style={{
                                    fontSize: '0.68rem',
                                    backgroundColor: 'rgba(56, 189, 248, 0.15)',
                                    color: '#38bdf8',
                                    padding: '0.1rem 0.45rem',
                                    borderRadius: '4px',
                                    fontWeight: 700,
                                    marginTop: '0.25rem',
                                    display: 'inline-block'
                                  }}>
                                    {client.loginCount || 1} {client.loginCount === 1 ? 'Login' : 'Logins'} • {client.lastAuthMethod || 'Mobile OTP'}
                                  </span>
                                </td>

                                {/* Projects */}
                                <td style={{ padding: '1rem' }}>
                                  <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                                    {clientOrders.length || client.totalOrders || 0} Projects
                                  </span>
                                </td>

                                {/* Actions */}
                                <td style={{ padding: '1rem', textAlign: 'right' }}>
                                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                                    {clientPhone ? (
                                      <a
                                        href={`https://wa.me/${clientPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${client.name}! This is Karthik C. from KAVRON following up on your digital workspace.`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-secondary btn-sm"
                                        style={{ color: '#25D366', borderColor: 'rgba(37, 211, 102, 0.4)', padding: '0.35rem 0.65rem', fontSize: '0.76rem', gap: '0.35rem' }}
                                        title={`Chat directly with client ${client.name} on ${clientPhone}`}
                                      >
                                        <MessageCircle size={13} /> WhatsApp
                                      </a>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenClientPhoneEditor(client, true)}
                                        className="btn btn-secondary btn-sm"
                                        style={{ color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.4)', padding: '0.35rem 0.65rem', fontSize: '0.76rem' }}
                                      >
                                        + Phone
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => setSelectedClientForView(client)}
                                      className="btn btn-secondary btn-sm"
                                      style={{ padding: '0.35rem 0.65rem', fontSize: '0.76rem' }}
                                      title="View Member Dossier"
                                    >
                                      <Eye size={13} />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => deleteRegisteredUser(client.id)}
                                      className="btn btn-outline btn-sm"
                                      style={{ color: '#ef4444', borderColor: '#ef4444', padding: '0.35rem 0.65rem', fontSize: '0.76rem' }}
                                      title="Deactivate Member"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: LIVE LOGIN & REGISTRATION AUDIT TRAIL */}
            {clientSubTab === 'audit' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <h4 style={{ fontSize: '1.15rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                      Real-Time Login & Registration Activity Stream
                    </h4>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                      Live audit logging of all member registrations, mobile OTP validations, and sign-ins across the platform.
                    </p>
                  </div>

                  <span style={{ fontSize: '0.75rem', color: '#38bdf8', backgroundColor: 'rgba(56, 189, 248, 0.1)', padding: '0.35rem 0.75rem', borderRadius: '9999px', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                    ● Real-Time Activity Feed
                  </span>
                </div>

                <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: 'var(--radius-xl)' }}>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', color: 'var(--text-dim)', fontSize: '0.76rem', textTransform: 'uppercase' }}>
                          <th style={{ padding: '0.75rem 1rem' }}>Timestamp</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Member Identity</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Mobile / Email</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Auth Method</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Session Origin</th>
                          <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loginAuditTrail && loginAuditTrail.length > 0 ? (
                          loginAuditTrail.map((log) => {
                            const isSuccess = log.status === 'Success';
                            const cleanPhone = (log.userPhone || '').replace(/[^0-9]/g, '');

                            return (
                              <tr key={log.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                                  <div>{new Date(log.timestamp).toLocaleDateString()}</div>
                                  <div style={{ color: '#fff' }}>{new Date(log.timestamp).toLocaleTimeString()}</div>
                                </td>

                                <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#fff' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <div style={{
                                      width: '28px',
                                      height: '28px',
                                      borderRadius: '50%',
                                      backgroundColor: isSuccess ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                                      color: isSuccess ? '#10b981' : '#ef4444',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: '0.75rem',
                                      fontWeight: 800
                                    }}>
                                      {isSuccess ? <Check size={14} /> : <AlertCircle size={14} />}
                                    </div>
                                    <span>{log.userName}</span>
                                  </div>
                                </td>

                                <td style={{ padding: '0.85rem 1rem', color: '#cbd5e1', fontSize: '0.82rem' }}>
                                  <div>{log.userPhone || 'No Phone'}</div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                                    {log.userEmail || ''}
                                  </div>
                                </td>

                                <td style={{ padding: '0.85rem 1rem' }}>
                                  <span style={{
                                    fontSize: '0.74rem',
                                    color: '#38bdf8',
                                    backgroundColor: 'rgba(56, 189, 248, 0.12)',
                                    padding: '0.15rem 0.5rem',
                                    borderRadius: '4px',
                                    fontWeight: 600
                                  }}>
                                    {log.authMethod}
                                  </span>
                                </td>

                                <td style={{ padding: '0.85rem 1rem' }}>
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    padding: '0.15rem 0.5rem',
                                    borderRadius: '4px',
                                    backgroundColor: isSuccess ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                    color: isSuccess ? '#10b981' : '#f87171'
                                  }}>
                                    {isSuccess ? '✓ Success' : `✗ Failed: ${log.notes || 'Auth Error'}`}
                                  </span>
                                </td>

                                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-dim)', fontSize: '0.78rem', fontFamily: 'var(--font-mono)' }}>
                                  {log.ipAddress || '127.0.0.1 (Local)'}
                                </td>

                                <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                                  {cleanPhone && cleanPhone !== '919177164536' ? (
                                    <a
                                      href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hello ${log.userName}! This is Karthik from KAVRON.`)}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="btn btn-secondary btn-sm"
                                      style={{ color: '#25D366', borderColor: 'rgba(37, 211, 102, 0.3)', padding: '0.25rem 0.5rem', fontSize: '0.72rem' }}
                                    >
                                      WhatsApp
                                    </a>
                                  ) : (
                                    <span style={{ color: 'var(--text-dim)', fontSize: '0.72rem' }}>—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>
                              No login audit events recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 3: REAL-TIME ACTIVE OTPS & DISPATCH MONITOR */}
            {clientSubTab === 'live-otps' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                {/* Gateway Status Header */}
                <div className="glass-panel" style={{
                  padding: '1.25rem 1.75rem',
                  borderRadius: 'var(--radius-xl)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  backgroundColor: 'rgba(245, 158, 11, 0.05)'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <Sparkles size={17} color="#f59e0b" />
                      <h4 style={{ fontSize: '1.1rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                        Real-Time Dual-Channel OTP Dispatch Monitor
                      </h4>
                    </div>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                      Live delivery to real Email and Mobile SMS. Admin notification copy automatically routed to <strong style={{ color: '#fff' }}>{BUSINESS_CONFIG.adminEmail}</strong>.
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={refreshLiveOtps}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: '0.35rem', fontSize: '0.78rem' }}
                    >
                      <RefreshCw size={13} /> Refresh Active List
                    </button>
                    <span style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#10b981',
                      backgroundColor: 'rgba(16, 185, 129, 0.15)',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '9999px',
                      border: '1px solid rgba(16, 185, 129, 0.3)'
                    }}>
                      ● Gateways Live & Active
                    </span>
                  </div>
                </div>

                {/* Resend & SMS Live Gateway Configuration Desk */}
                <div className="glass-panel" style={{
                  padding: '1.75rem',
                  borderRadius: 'var(--radius-xl)',
                  border: gatewayConfig.resendApiKey ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(245, 158, 11, 0.4)',
                  backgroundColor: 'rgba(17, 24, 39, 0.7)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        backgroundColor: gatewayConfig.resendApiKey ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                        color: gatewayConfig.resendApiKey ? '#10b981' : '#f59e0b',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <Mail size={18} />
                      </div>
                      <div>
                        <h4 style={{ fontSize: '1.1rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                          ⚡ Resend & Telecom Live Gateway Setup
                        </h4>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                          Connects real email delivery to user Gmail inboxes & Indian mobile SMS routes.
                        </p>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '0.3rem 0.75rem',
                      borderRadius: '9999px',
                      backgroundColor: gatewayConfig.resendApiKey ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                      color: gatewayConfig.resendApiKey ? '#10b981' : '#fbbf24',
                      border: gatewayConfig.resendApiKey ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}>
                      {gatewayConfig.resendApiKey ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                      {gatewayConfig.resendApiKey ? 'Resend API Active (Real Gmail Delivery)' : 'Resend Key Needed for Live Delivery'}
                    </span>
                  </div>

                  <form onSubmit={handleSaveGateway}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between' }}>
                          <span>1. Direct Gmail SMTP (From {BUSINESS_CONFIG.adminEmail})</span>
                          <span style={{ color: '#10b981', fontSize: '0.74rem', fontWeight: 600 }}>Direct & No Activation Form</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                          <Key size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                          <input
                            type="password"
                            value={gatewayConfig.gmailAppPassword || ''}
                            onChange={(e) => setGatewayConfig(prev => ({ ...prev, gmailAppPassword: e.target.value }))}
                            placeholder="16-character Google App Password (abcd efgh ijkl mnop)"
                            className="form-control"
                            style={{ paddingLeft: '2.5rem', fontSize: '0.85rem', fontFamily: 'var(--font-mono)' }}
                          />
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '0.3rem', display: 'block' }}>
                          Directly dispatches real OTPs from <strong>{BUSINESS_CONFIG.adminEmail}</strong> without any activation forms. (Get in myaccount.google.com/apppasswords).
                        </span>
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between' }}>
                          <span>2. Resend API Key (Cloud Gateway Alternative)</span>
                          <a
                            href="https://resend.com"
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'var(--primary-light)', fontSize: '0.74rem', textDecoration: 'underline' }}
                          >
                            Get Free Key at resend.com ↗
                          </a>
                        </label>
                        <div style={{ position: 'relative' }}>
                          <Key size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                          <input
                            type="password"
                            value={gatewayConfig.resendApiKey || ''}
                            onChange={(e) => setGatewayConfig(prev => ({ ...prev, resendApiKey: e.target.value }))}
                            placeholder="re_123456789_abcdef..."
                            className="form-control"
                            style={{ paddingLeft: '2.5rem', fontSize: '0.85rem', fontFamily: 'var(--font-mono)' }}
                          />
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '0.3rem', display: 'block' }}>
                          Sign in with Google at <strong>resend.com</strong> &rarr; API Keys &rarr; Create API Key. (Free 3,000 emails/mo).
                        </span>
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between' }}>
                          <span>2. Fast2SMS / 2Factor Key (for Mobile SMS)</span>
                          <span style={{ color: 'var(--text-dim)', fontSize: '0.74rem' }}>Optional</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                          <Smartphone size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                          <input
                            type="password"
                            value={gatewayConfig.fast2SmsKey || ''}
                            onChange={(e) => setGatewayConfig(prev => ({ ...prev, fast2SmsKey: e.target.value }))}
                            placeholder="Fast2SMS or 2Factor Dev API Key"
                            className="form-control"
                            style={{ paddingLeft: '2.5rem', fontSize: '0.85rem', fontFamily: 'var(--font-mono)' }}
                          />
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '0.3rem', display: 'block' }}>
                          Enables live cellular SMS dispatch to Indian +91 numbers (Airtel, Jio, Vi).
                        </span>
                      </div>
                    </div>

                    {gatewaySavedNotice && (
                      <div style={{
                        padding: '0.75rem 1rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.15)',
                        border: '1px solid #10b981',
                        borderRadius: '6px',
                        color: '#6ee7b7',
                        fontSize: '0.82rem',
                        marginBottom: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}>
                        <CheckCircle2 size={16} /> {gatewaySavedNotice}
                      </div>
                    )}

                    {testGatewayStatus && (
                      <div style={{
                        padding: '0.75rem 1rem',
                        backgroundColor: testGatewayStatus.startsWith('✓') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        border: testGatewayStatus.startsWith('✓') ? '1px solid #10b981' : '1px solid #f59e0b',
                        borderRadius: '6px',
                        color: testGatewayStatus.startsWith('✓') ? '#6ee7b7' : '#fbbf24',
                        fontSize: '0.82rem',
                        marginBottom: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}>
                        {testGatewayStatus.startsWith('✓') ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                        <span>{testGatewayStatus}</span>
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        style={{ padding: '0.65rem 1.25rem', fontWeight: 700 }}
                      >
                        <Check size={14} /> Save Gateway Keys
                      </button>

                      <button
                        type="button"
                        disabled={isTestingGateway}
                        onClick={handleTestLiveGateway}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '0.65rem 1.25rem', gap: '0.4rem', fontWeight: 600 }}
                      >
                        {isTestingGateway ? (
                          <span>Testing Live Delivery...</span>
                        ) : (
                          <>
                            <Send size={14} /> Send Real Test Email to {BUSINESS_CONFIG.adminEmail}
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Grid: Active OTPs List + Manual Dual Dispatcher */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
                  
                  {/* Active Live OTPs Card */}
                  <div className="glass-panel" style={{ padding: '1.75rem', borderRadius: 'var(--radius-xl)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Lock size={18} color="#38bdf8" />
                        <h4 style={{ fontSize: '1.05rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                          Currently Active OTPs ({activeOtpsList.length})
                        </h4>
                      </div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                        Expires 5 mins from dispatch
                      </span>
                    </div>

                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                      When a client requests authentication, a cryptographically secure 6-digit OTP is hashed on the backend and delivered straight to their inbox. Plaintext codes are never stored or exposed in the UI or logs.
                    </p>

                    {activeOtpsList.length === 0 ? (
                      <div style={{
                        padding: '2.5rem 1.5rem',
                        textAlign: 'center',
                        backgroundColor: 'rgba(255, 255, 255, 0.02)',
                        borderRadius: 'var(--radius-lg)',
                        border: '1px dashed rgba(255, 255, 255, 0.1)'
                      }}>
                        <CheckCircle2 size={32} color="#10b981" style={{ margin: '0 auto 0.75rem auto' }} />
                        <div style={{ color: '#fff', fontSize: '0.9rem', fontWeight: 600 }}>No Active OTP Pending</div>
                        <div style={{ color: 'var(--text-dim)', fontSize: '0.78rem', marginTop: '0.25rem', maxWidth: '300px', margin: '0.25rem auto 0 auto' }}>
                          All previously issued challenges have been verified, invalidated, or expired.
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                        {activeOtpsList.map((otpItem) => {
                          const minutesRemaining = Math.max(0, Math.ceil((otpItem.expiresAt - Date.now()) / 60000));

                          return (
                            <div
                              key={otpItem.id}
                              style={{
                                padding: '1rem',
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                border: '1px solid rgba(56, 189, 248, 0.25)'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                                <div>
                                  <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.92rem' }}>
                                    {otpItem.userName || 'Client'}
                                  </div>
                                  <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                                    {otpItem.email || 'Redacted'}
                                  </div>
                                </div>
                                <span style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  color: '#38bdf8',
                                  backgroundColor: 'rgba(56, 189, 248, 0.15)',
                                  padding: '0.15rem 0.5rem',
                                  borderRadius: '4px'
                                }}>
                                  {minutesRemaining}m remaining
                                </span>
                              </div>

                              {/* Security-Redacted Challenge Status (Never exposes OTP secrets) */}
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                backgroundColor: 'rgba(0, 0, 0, 0.35)',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '6px',
                                border: '1px solid rgba(255, 255, 255, 0.08)',
                                margin: '0.65rem 0'
                              }}>
                                <div>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>HMAC-SHA256 Protected Challenge</div>
                                  <div style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '0.2rem', color: '#22D3EE', fontFamily: 'var(--font-mono)' }}>
                                    &bull;&bull;&bull;&bull;&bull;&bull;
                                  </div>
                                </div>

                                <div style={{ fontSize: '0.74rem', color: '#94a3b8', textAlign: 'right' }}>
                                  <div>Attempts: <strong style={{ color: '#fff' }}>{otpItem.attempts || 0}/{otpItem.maxAttempts || 5}</strong></div>
                                  <div>Via: <strong style={{ color: '#10b981' }}>{otpItem.deliveryProvider || 'server'}</strong></div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                                <span>Purpose: <strong>{otpItem.purpose}</strong></span>
                                <span>Sent: {new Date(otpItem.sentAt).toLocaleTimeString()}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Manual Dual-Channel Dispatcher Tool Card */}
                  <div className="glass-panel" style={{ padding: '1.75rem', borderRadius: 'var(--radius-xl)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                      <Send size={18} color="#10b981" />
                      <h4 style={{ fontSize: '1.05rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                        Manual Real-Time OTP Dispatcher
                      </h4>
                    </div>

                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                      Manually generate and dispatch an authentic 6-digit OTP to any client. Sends directly to their email and phone, plus a notification copy to <strong style={{ color: '#fff' }}>{BUSINESS_CONFIG.adminEmail}</strong>:
                    </p>

                    <form onSubmit={async (e) => {
                      e.preventDefault();
                      setAdminDispatchNotice('');

                      if (!adminOtpEmail && !adminOtpPhone) {
                        setAdminDispatchNotice('❌ Please provide at least an email or mobile phone.');
                        return;
                      }

                      setIsAdminSendingOtp(true);
                      try {
                        const res = await sendOtpSms({
                          phone: adminOtpPhone.trim(),
                          email: adminOtpEmail.trim(),
                          purpose: 'Admin Portal Verification',
                          userName: adminOtpName.trim() || 'Client'
                        });

                        setIsAdminSendingOtp(false);
                        if (res.success) {
                          setAdminDispatchNotice(res.message || `✓ OTP successfully dispatched to ${res.channels}!`);
                          setAdminOtpPhone('');
                          setAdminOtpEmail('');
                          setAdminOtpName('');
                          refreshLiveOtps();
                        } else {
                          setAdminDispatchNotice(`❌ Dispatch failed: ${res.error}`);
                        }
                      } catch (err) {
                        setIsAdminSendingOtp(false);
                        setAdminDispatchNotice('❌ Network error communicating with dispatch gateway.');
                      }
                    }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>Client Full Name</label>
                        <input
                          type="text"
                          value={adminOtpName}
                          onChange={(e) => setAdminOtpName(e.target.value)}
                          placeholder="e.g. Ramesh Kumar"
                          className="form-control"
                          style={{ fontSize: '0.88rem' }}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>Recipient Email Address *</label>
                        <div style={{ position: 'relative' }}>
                          <Mail size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                          <input
                            type="email"
                            value={adminOtpEmail}
                            onChange={(e) => setAdminOtpEmail(e.target.value)}
                            placeholder="client@company.com"
                            className="form-control"
                            style={{ paddingLeft: '2.5rem', fontSize: '0.88rem' }}
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>Recipient Mobile Number *</label>
                        <div style={{ position: 'relative' }}>
                          <Phone size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                          <input
                            type="text"
                            value={adminOtpPhone}
                            onChange={(e) => setAdminOtpPhone(e.target.value)}
                            placeholder="+91 98490 12345"
                            className="form-control"
                            style={{ paddingLeft: '2.5rem', fontSize: '0.88rem' }}
                          />
                        </div>
                      </div>

                      {adminDispatchNotice && (
                        <div style={{
                          padding: '0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          marginBottom: '1rem',
                          backgroundColor: adminDispatchNotice.startsWith('✓') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          color: adminDispatchNotice.startsWith('✓') ? '#6ee7b7' : '#fca5a5',
                          border: adminDispatchNotice.startsWith('✓') ? '1px solid #10b981' : '1px solid #ef4444'
                        }}>
                          {adminDispatchNotice}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isAdminSendingOtp}
                        className="btn btn-primary"
                        style={{ width: '100%', padding: '0.75rem', fontWeight: 700, gap: '0.4rem' }}
                      >
                        {isAdminSendingOtp ? (
                          <span>Dispatching Real-Time Code...</span>
                        ) : (
                          <>
                            <Send size={15} /> Dispatch Dual-Channel Real-Time OTP
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                </div>

                {/* Dispatch Audit History Feed */}
                <div className="glass-panel" style={{ padding: '1.75rem', borderRadius: 'var(--radius-xl)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Activity size={18} color="var(--primary-light)" />
                      <h4 style={{ fontSize: '1.05rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                        Real-Time OTP Dispatch Audit Feed (Last 50 Events)
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
                      Cryptographic dispatch log
                    </span>
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', color: 'var(--text-dim)', fontSize: '0.74rem', textTransform: 'uppercase' }}>
                          <th style={{ padding: '0.75rem 1rem' }}>Dispatched At</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Client Name</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Recipient Email</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Recipient Phone</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Purpose</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Admin Notification Copy</th>
                          <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {otpDispatchLogs && otpDispatchLogs.length > 0 ? (
                          otpDispatchLogs.map((log) => (
                            <tr key={log.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                              <td style={{ padding: '0.75rem 1rem', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                                {new Date(log.sentAt).toLocaleTimeString()} ({new Date(log.sentAt).toLocaleDateString()})
                              </td>
                              <td style={{ padding: '0.75rem 1rem', fontWeight: 600, color: '#fff' }}>
                                {log.userName || 'Client'}
                              </td>
                              <td style={{ padding: '0.75rem 1rem', color: '#cbd5e1', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                                {log.email || '—'}
                              </td>
                              <td style={{ padding: '0.75rem 1rem', color: '#cbd5e1', fontSize: '0.8rem' }}>
                                {log.phone || '—'}
                              </td>
                              <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)' }}>
                                {log.purpose}
                              </td>
                              <td style={{ padding: '0.75rem 1rem' }}>
                                <span style={{
                                  fontSize: '0.7rem',
                                  color: '#10b981',
                                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                  padding: '0.15rem 0.5rem',
                                  borderRadius: '4px'
                                }}>
                                  ✓ Sent to {BUSINESS_CONFIG.adminEmail}
                                </span>
                              </td>
                              <td style={{ padding: '0.75rem 1rem' }}>
                                <span style={{
                                  fontSize: '0.7rem',
                                  color: '#38bdf8',
                                  backgroundColor: 'rgba(56, 189, 248, 0.12)',
                                  padding: '0.15rem 0.5rem',
                                  borderRadius: '4px'
                                }}>
                                  {log.status || 'Delivered'}
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>
                              No dispatch events recorded in this session yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 4: OTP SECURITY POLICIES & COMPLIANCE */}
            {clientSubTab === 'security' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                {/* Security Rules Card */}
                <div className="glass-panel" style={{ padding: '1.75rem', borderRadius: 'var(--radius-xl)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                    <ShieldCheck size={20} color="#10b981" />
                    <h4 style={{ fontSize: '1.15rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                      Enforced Mobile & OTP Security Rules
                    </h4>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    These policies are actively running in the core authentication engine to block spam, fake numbers, and unauthorized registrations:
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.85rem' }}>
                    <div style={{ padding: '0.75rem 1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <strong style={{ color: '#10b981' }}>1. Strict Anti-Duplicate Prevention:</strong>
                      <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        No two accounts can register with the same mobile phone or email. System warns client and redirects them to sign in.
                      </p>
                    </div>

                    <div style={{ padding: '0.75rem 1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <strong style={{ color: '#10b981' }}>2. Anti-Junk & Fake Pattern Filter:</strong>
                      <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        Rejects repeated numbers (0000000000, 9999999999, etc.) and sequential numbers (1234567890, 9876543210). Only genuine numbers starting with 6, 7, 8, or 9 accepted for India.
                      </p>
                    </div>

                    <div style={{ padding: '0.75rem 1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <strong style={{ color: '#10b981' }}>3. Cryptographic 6-Digit OTP Protocol:</strong>
                      <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        Generated dynamically with a 10-minute expiry window, 3-attempt limit, and 60-second cooldown timer.
                      </p>
                    </div>

                    <div style={{ padding: '0.75rem 1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                      <strong style={{ color: '#10b981' }}>4. Founder Number Collision Protection:</strong>
                      <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        Founder's mobile number (+91 9177164536) cannot be registered by clients, ensuring client records and WhatsApp redirects are 100% separate.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Real-time Private Delivery Architecture Card */}
                <div className="glass-panel" style={{ padding: '1.75rem', borderRadius: 'var(--radius-xl)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                    <Smartphone size={20} color="#38bdf8" />
                    <h4 style={{ fontSize: '1.15rem', color: '#fff', margin: 0, fontWeight: 700 }}>
                      Zero-Exposure Real-Time Delivery Standard
                    </h4>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    Security architecture for authentic client verification:
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{
                      padding: '1rem',
                      backgroundColor: 'rgba(16, 185, 129, 0.08)',
                      borderRadius: '8px',
                      border: '1px solid rgba(16, 185, 129, 0.2)',
                      fontSize: '0.82rem',
                      color: '#cbd5e1',
                      lineHeight: 1.5
                    }}>
                      <strong style={{ color: '#10b981' }}>✓ Strictly Off-Screen Verification:</strong>
                      <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)' }}>
                        In genuine production applications, the secret OTP is never exposed on the web browser screen, toasts, or auto-fill popups. The user must open their verified email inbox or phone SMS to retrieve the code.
                      </div>
                    </div>

                    <div style={{
                      padding: '1rem',
                      backgroundColor: 'rgba(56, 189, 248, 0.08)',
                      borderRadius: '8px',
                      border: '1px solid rgba(56, 189, 248, 0.2)',
                      fontSize: '0.82rem',
                      color: '#cbd5e1',
                      lineHeight: 1.5
                    }}>
                      <strong style={{ color: '#38bdf8' }}>✓ Real-Time Administrator Notification Copy:</strong>
                      <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)' }}>
                        Every OTP dispatched by any client sends a real-time notification copy to <strong style={{ color: '#fff' }}>{BUSINESS_CONFIG.adminEmail}</strong>. Founder has complete real-time oversight of every verification request.
                      </div>
                    </div>

                    <div style={{
                      padding: '1rem',
                      backgroundColor: 'rgba(245, 158, 11, 0.08)',
                      borderRadius: '8px',
                      border: '1px solid rgba(245, 158, 11, 0.2)',
                      fontSize: '0.82rem',
                      color: '#cbd5e1',
                      lineHeight: 1.5
                    }}>
                      <strong style={{ color: '#f59e0b' }}>✓ Administrator Desk Support:</strong>
                      <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)' }}>
                        In the event a client experiences SMS carrier delays in rural areas, you can open the <strong>Real-Time OTPs</strong> desk tab and click the 1-click WhatsApp button to deliver the code directly to their chat.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            MODAL: CLIENT FULL DOSSIER / PROFILE VIEW
           ============================================================ */}
        {selectedClientForView && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(3, 7, 18, 0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem'
          }}>
            <div className="glass-panel" style={{
              maxWidth: '520px',
              width: '100%',
              padding: '2rem',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              backgroundColor: '#0c111e',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(99, 102, 241, 0.3)',
                    color: 'var(--primary-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '1rem'
                  }}>
                    {selectedClientForView.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.25rem', color: '#fff', margin: 0 }}>
                      {selectedClientForView.name}
                    </h3>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      ID: {selectedClientForView.id}
                    </span>
                  </div>
                </div>

                <button 
                  type="button"
                  onClick={() => setSelectedClientForView(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', fontSize: '1.25rem' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: '6px' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Verified Mobile Phone</span>
                  <div style={{ fontSize: '1rem', color: '#fff', fontWeight: 700, marginTop: '0.2rem' }}>
                    {selectedClientForView.phone || 'Not added'}
                  </div>
                </div>

                <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: '6px' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Email Address</span>
                  <div style={{ fontSize: '0.95rem', color: '#cbd5e1', fontFamily: 'var(--font-mono)', marginTop: '0.2rem' }}>
                    {selectedClientForView.email}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: '6px' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Total Logins</span>
                    <div style={{ fontSize: '1.1rem', color: '#38bdf8', fontWeight: 700, marginTop: '0.2rem' }}>
                      {selectedClientForView.loginCount || 1} Sessions
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: '6px' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Auth Method</span>
                    <div style={{ fontSize: '0.9rem', color: '#10b981', fontWeight: 600, marginTop: '0.2rem' }}>
                      {selectedClientForView.lastAuthMethod || 'Mobile OTP'}
                    </div>
                  </div>
                </div>

                <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: '6px' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>Registration & Last Active</span>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    Registered: {selectedClientForView.registeredAt ? new Date(selectedClientForView.registeredAt).toLocaleString() : 'Active'}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#fff', marginTop: '0.15rem' }}>
                    Last Login: {selectedClientForView.lastLoginAt ? new Date(selectedClientForView.lastLoginAt).toLocaleString() : 'Today'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                {selectedClientForView.phone && (
                  <a
                    href={`https://wa.me/${selectedClientForView.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${selectedClientForView.name}! Karthik here from KAVRON.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm"
                    style={{ backgroundColor: '#25D366', borderColor: '#25D366', fontWeight: 700, gap: '0.4rem' }}
                  >
                    <MessageCircle size={14} /> Open WhatsApp Chat
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedClientForView(null)}
                  className="btn btn-secondary btn-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION: DYNAMIC PRICING & RATE MANAGER (SQLITE AUTHORITATIVE)
           ============================================================ */}
        {adminSection === 'rates' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.45rem', color: '#fff', fontWeight: 800 }}>
                  Authoritative Dynamic Pricing & Package Manager
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  Every amount saved here persists directly in SQLite and publishes identically across the homepage, pricing page, services, and server-verified checkout.
                </p>
              </div>

              {rateSavedNotice && (
                <div style={{
                  padding: '0.65rem 1.25rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid #10b981',
                  borderRadius: 'var(--radius-md)',
                  color: '#6ee7b7',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <CheckCircle2 size={16} /> <span>{rateSavedNotice}</span>
                </div>
              )}

              {rateErrorNotice && (
                <div style={{
                  padding: '0.65rem 1.25rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid #ef4444',
                  borderRadius: 'var(--radius-md)',
                  color: '#fca5a5',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <AlertCircle size={16} /> <span>{rateErrorNotice}</span>
                </div>
              )}
            </div>

            {/* Core Pricing Plans Editor */}
            <h4 style={{ fontSize: '1.12rem', color: '#fff', marginBottom: '1rem' }}>Core Development Packages</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem', marginBottom: '2.5rem' }}>
              {pricingPlans.map(plan => {
                const currentRates = planRates[plan.id] || {
                  name: plan.name,
                  badge: plan.badge,
                  tagline: plan.tagline || '',
                  price: plan.price,
                  priceInr: plan.priceInr,
                  discountPercent: plan.discountPercent || 0,
                  timeline: plan.timeline,
                  enabled: plan.enabled !== false
                };
                const isEnabled = currentRates.enabled !== false;

                return (
                  <div key={plan.id} className="glass-panel" style={{
                    padding: '1.5rem',
                    borderRadius: 'var(--radius-lg)',
                    opacity: isEnabled ? 1 : 0.72,
                    border: isEnabled ? '1px solid rgba(37, 99, 235, 0.35)' : '1px solid rgba(148, 163, 184, 0.2)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', gap: '0.5rem' }}>
                      <span className="badge badge-primary">{currentRates.badge || plan.badge}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextState = { ...currentRates, enabled: !isEnabled };
                          setPlanRates(prev => ({ ...prev, [plan.id]: nextState }));
                          handleSavePlanRate(plan.id, nextState);
                        }}
                        style={{
                          padding: '0.25rem 0.7rem',
                          borderRadius: '9999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: isEnabled ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                          color: isEnabled ? '#34D399' : '#FCA5A5',
                          border: `1px solid ${isEnabled ? '#10B981' : '#EF4444'}`
                        }}
                      >
                        {isEnabled ? '● Enabled (Public)' : '○ Disabled'}
                      </button>
                    </div>

                    <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Package Name</label>
                      <input
                        type="text"
                        value={currentRates.name}
                        onChange={(e) => setPlanRates(prev => ({
                          ...prev,
                          [plan.id]: { ...currentRates, name: e.target.value }
                        }))}
                        className="form-control"
                        style={{ padding: '0.55rem 0.85rem', fontWeight: 700 }}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Description</label>
                      <textarea
                        rows="2"
                        value={currentRates.tagline}
                        onChange={(e) => setPlanRates(prev => ({
                          ...prev,
                          [plan.id]: { ...currentRates, tagline: e.target.value }
                        }))}
                        className="form-control"
                        style={{ padding: '0.55rem 0.85rem', fontSize: '0.82rem' }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.8fr', gap: '0.6rem', marginBottom: '0.85rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ color: '#34D399', fontSize: '0.76rem' }}>Exact Price (₹ INR)</label>
                        <input
                          type="number"
                          min="1"
                          value={currentRates.priceInr}
                          onChange={(e) => setPlanRates(prev => ({
                            ...prev,
                            [plan.id]: { ...currentRates, priceInr: e.target.value }
                          }))}
                          className="form-control"
                          style={{ color: '#34D399', fontWeight: 800, padding: '0.55rem 0.7rem' }}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ color: '#22D3EE', fontSize: '0.76rem' }}>Price ($ USD)</label>
                        <input
                          type="number"
                          min="1"
                          value={currentRates.price}
                          onChange={(e) => setPlanRates(prev => ({
                            ...prev,
                            [plan.id]: { ...currentRates, price: e.target.value }
                          }))}
                          className="form-control"
                          style={{ color: '#22D3EE', fontWeight: 800, padding: '0.55rem 0.7rem' }}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ color: '#FBBF24', fontSize: '0.76rem' }}>Discount %</label>
                        <input
                          type="number"
                          min="0"
                          max="90"
                          value={currentRates.discountPercent || 0}
                          onChange={(e) => setPlanRates(prev => ({
                            ...prev,
                            [plan.id]: { ...currentRates, discountPercent: e.target.value }
                          }))}
                          className="form-control"
                          style={{ color: '#FBBF24', fontWeight: 700, padding: '0.55rem 0.7rem' }}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Delivery Timeline</label>
                      <input
                        type="text"
                        value={currentRates.timeline}
                        onChange={(e) => setPlanRates(prev => ({
                          ...prev,
                          [plan.id]: { ...currentRates, timeline: e.target.value }
                        }))}
                        className="form-control"
                        style={{ padding: '0.55rem 0.85rem' }}
                      />
                    </div>

                    <button
                      type="button"
                      disabled={savingRateId === plan.id}
                      onClick={() => handleSavePlanRate(plan.id)}
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      <CheckCircle2 size={14} /> {savingRateId === plan.id ? 'Saving to DB...' : `Save ${currentRates.name} (₹${Number(currentRates.priceInr || 0).toLocaleString('en-IN')})`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Add New Package Form */}
            <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: 'var(--radius-lg)', marginBottom: '3rem' }}>
              <h4 style={{ fontSize: '1.05rem', color: '#fff', marginBottom: '0.85rem' }}>+ Add New Pricing Package</h4>
              <form onSubmit={handleCreatePackage} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Package Name *</label>
                  <input type="text" required value={newPkgForm.name} onChange={e => setNewPkgForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Growth Pro" className="form-control" style={{ padding: '0.55rem 0.75rem' }} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Price (₹ INR) *</label>
                  <input type="number" required min="1" value={newPkgForm.priceInr} onChange={e => setNewPkgForm(p => ({ ...p, priceInr: e.target.value }))} placeholder="12999" className="form-control" style={{ padding: '0.55rem 0.75rem' }} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Price ($ USD)</label>
                  <input type="number" min="1" value={newPkgForm.priceUsd} onChange={e => setNewPkgForm(p => ({ ...p, priceUsd: e.target.value }))} placeholder="149" className="form-control" style={{ padding: '0.55rem 0.75rem' }} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Timeline</label>
                  <input type="text" value={newPkgForm.timeline} onChange={e => setNewPkgForm(p => ({ ...p, timeline: e.target.value }))} placeholder="5 - 7 days" className="form-control" style={{ padding: '0.55rem 0.75rem' }} />
                </div>
                <button type="submit" disabled={savingRateId === 'new-pkg'} className="btn btn-primary btn-sm" style={{ height: '40px' }}>
                  <Plus size={14} /> Add Package
                </button>
              </form>
            </div>

            {/* Service Starting Prices Editor */}
            <h4 style={{ fontSize: '1.12rem', color: '#fff', marginBottom: '1rem' }}>Company Services Pricing & Visibility</h4>
            <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: 'var(--radius-xl)', marginBottom: '3rem' }}>
              <div style={{ overflowX: 'auto', maxHeight: '420px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.16)', color: 'var(--text-dim)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.7rem' }}>Service Name</th>
                      <th style={{ padding: '0.7rem' }}>Starting ₹ INR</th>
                      <th style={{ padding: '0.7rem' }}>Starting $ USD</th>
                      <th style={{ padding: '0.7rem' }}>Timeline</th>
                      <th style={{ padding: '0.7rem' }}>Status</th>
                      <th style={{ padding: '0.7rem' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map(srv => {
                      const sRate = serviceRates[srv.slug] || {
                        title: srv.title,
                        shortDescription: srv.shortDescription,
                        startingPriceInr: srv.startingPriceInr,
                        startingPriceUsd: srv.startingPriceUsd,
                        timeline: srv.timeline,
                        enabled: srv.enabled !== false
                      };
                      return (
                        <tr key={srv.slug} style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.08)' }}>
                          <td style={{ padding: '0.65rem 0.7rem' }}>
                            <input
                              type="text"
                              value={sRate.title}
                              onChange={e => setServiceRates(prev => ({ ...prev, [srv.slug]: { ...sRate, title: e.target.value } }))}
                              className="form-control"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.82rem', fontWeight: 600 }}
                            />
                          </td>
                          <td style={{ padding: '0.65rem 0.7rem', width: '130px' }}>
                            <input
                              type="number"
                              min="1"
                              value={sRate.startingPriceInr}
                              onChange={e => setServiceRates(prev => ({ ...prev, [srv.slug]: { ...sRate, startingPriceInr: e.target.value } }))}
                              className="form-control"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.84rem', color: '#34D399', fontWeight: 700 }}
                            />
                          </td>
                          <td style={{ padding: '0.65rem 0.7rem', width: '110px' }}>
                            <input
                              type="number"
                              min="1"
                              value={sRate.startingPriceUsd}
                              onChange={e => setServiceRates(prev => ({ ...prev, [srv.slug]: { ...sRate, startingPriceUsd: e.target.value } }))}
                              className="form-control"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.84rem', color: '#22D3EE', fontWeight: 700 }}
                            />
                          </td>
                          <td style={{ padding: '0.65rem 0.7rem', width: '140px' }}>
                            <input
                              type="text"
                              value={sRate.timeline}
                              onChange={e => setServiceRates(prev => ({ ...prev, [srv.slug]: { ...sRate, timeline: e.target.value } }))}
                              className="form-control"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.82rem' }}
                            />
                          </td>
                          <td style={{ padding: '0.65rem 0.7rem' }}>
                            <button
                              type="button"
                              onClick={() => setServiceRates(prev => ({ ...prev, [srv.slug]: { ...sRate, enabled: !sRate.enabled } }))}
                              style={{
                                padding: '0.25rem 0.6rem',
                                borderRadius: '9999px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                backgroundColor: sRate.enabled ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                                color: sRate.enabled ? '#34D399' : '#FCA5A5'
                              }}
                            >
                              {sRate.enabled ? 'Enabled' : 'Disabled'}
                            </button>
                          </td>
                          <td style={{ padding: '0.65rem 0.7rem' }}>
                            <button
                              type="button"
                              disabled={savingRateId === srv.slug}
                              onClick={() => handleSaveServiceRate(srv.slug)}
                              className="btn btn-primary btn-sm"
                              style={{ padding: '0.32rem 0.75rem', fontSize: '0.76rem' }}
                            >
                              {savingRateId === srv.slug ? 'Saving...' : 'Save'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Optional Add-ons Editor */}
            <h4 style={{ fontSize: '1.12rem', color: '#fff', marginBottom: '1rem' }}>Optional Add-on Pricing</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
              {addons.map(a => {
                const aRate = addonRates[a.id] || { name: a.name, priceInr: a.priceInr, priceUsd: a.priceUsd || a.price, enabled: a.enabled !== false };
                return (
                  <div key={a.id} className="glass-panel" style={{ padding: '1.15rem' }}>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem', marginBottom: '0.65rem' }}>{aRate.name}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '0.75rem' }}>
                      <input
                        type="number"
                        min="1"
                        value={aRate.priceInr}
                        onChange={e => setAddonRates(prev => ({ ...prev, [a.id]: { ...aRate, priceInr: e.target.value } }))}
                        className="form-control"
                        style={{ padding: '0.45rem 0.6rem', color: '#34D399', fontWeight: 700 }}
                      />
                      <input
                        type="number"
                        min="1"
                        value={aRate.priceUsd}
                        onChange={e => setAddonRates(prev => ({ ...prev, [a.id]: { ...aRate, priceUsd: e.target.value } }))}
                        className="form-control"
                        style={{ padding: '0.45rem 0.6rem', color: '#22D3EE', fontWeight: 700 }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveAddonRate(a.id)}
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%' }}
                    >
                      Save Add-on (₹{Number(aRate.priceInr).toLocaleString('en-IN')})
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Template-Specific Rates Editor */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h4 style={{ fontSize: '1.1rem', color: '#fff', margin: 0 }}>Live Demo Template Pricing</h4>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', margin: 0 }}>Override the base price for specific website architectures.</p>
              </div>

              <div style={{ position: 'relative', width: '280px' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                <input
                  type="text"
                  placeholder="Search template name..."
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.25rem', paddingRight: '0.75rem', fontSize: '0.82rem' }}
                />
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: 'var(--radius-xl)' }}>
              <div style={{ overflowX: 'auto', maxHeight: '420px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', color: 'var(--text-dim)', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Template Title</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Category</th>
                      <th style={{ padding: '0.75rem 1rem' }}>INR Price</th>
                      <th style={{ padding: '0.75rem 1rem' }}>USD Price</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catalogList.filter(t => t.name.toLowerCase().includes(templateSearch.toLowerCase())).map(t => {
                      const effPrice = templateCustomPrices[t.id] || t.price;
                      const isEditing = editingTemplateId === t.id;

                      return (
                        <tr key={t.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                          <td style={{ padding: '0.75rem 1rem', color: '#fff', fontWeight: 600 }}>
                            {t.name}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                            {t.category}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: '#34D399', fontWeight: 700 }}>
                            ₹{Number(t.priceInr || effPrice * 85).toLocaleString('en-IN')}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: '#22D3EE', fontWeight: 700 }}>
                            {isEditing ? (
                              <input
                                type="number"
                                value={tempTemplatePrice}
                                onChange={(e) => setTempTemplatePrice(e.target.value)}
                                style={{ width: '90px', padding: '0.25rem 0.5rem', backgroundColor: '#0B1220', color: '#fff', border: '1px solid #2563EB', borderRadius: '4px' }}
                                autoFocus
                              />
                            ) : (
                              `$${effPrice}`
                            )}
                          </td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            {isEditing ? (
                              <div style={{ display: 'flex', gap: '0.4rem' }}>
                                <button
                                  onClick={() => handleSaveTemplatePrice(t.id)}
                                  className="btn btn-primary btn-sm"
                                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingTemplateId(null)}
                                  className="btn btn-secondary btn-sm"
                                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  setEditingTemplateId(t.id);
                                  setTempTemplatePrice(effPrice);
                                }}
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '0.3rem 0.65rem', fontSize: '0.75rem', gap: '0.3rem' }}
                              >
                                <Edit2 size={12} /> Edit Rate
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION 2: PROJECT ORDERS & PIPELINE MANAGEMENT
           ============================================================ */}
        {adminSection === 'orders' && (
          <div>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '1.25rem' }}>
              Client Orders & Pipeline Control
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {orders.map(order => (
                <div
                  key={order.id}
                  className="glass-panel"
                  style={{ padding: '1.75rem', borderRadius: 'var(--radius-lg)' }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: 'var(--primary-light)', fontWeight: 700 }}>
                          {order.id}
                        </span>
                        <h4 style={{ fontSize: '1.2rem', color: '#fff' }}>
                          {order.projectName}
                        </h4>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.2rem' }}>
                        <span>Customer: <strong style={{ color: '#fff' }}>{order.customerName}</strong> ({order.customerEmail})</span>
                        <span style={{ color: 'rgba(255,255,255,0.2)' }}>•</span>
                        <span>Ordered: {order.orderDate}</span>
                        <span style={{ color: 'rgba(255,255,255,0.2)' }}>•</span>
                        <span style={{ color: getClientPhone(order) ? '#22c55e' : '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Phone size={13} /> WhatsApp: <strong>{getClientPhone(order) || 'Not Provided'}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenOrderPhoneEditor(order)}
                          style={{
                            background: 'none',
                            border: '1px solid rgba(255,255,255,0.15)',
                            color: 'var(--text-dim)',
                            borderRadius: '4px',
                            padding: '0.15rem 0.5rem',
                            fontSize: '0.72rem',
                            cursor: 'pointer'
                          }}
                          title="Edit Client WhatsApp Number"
                        >
                          ✏️ Edit
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10b981' }}>
                          ₹{Number(order.totalAmountInr || Math.round(order.totalAmount * 85)).toLocaleString('en-IN')}{' '}
                          <span style={{ fontSize: '0.85rem', color: '#94A3B8', fontWeight: 600 }}>(${order.totalAmount})</span>
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Plan: {order.plan}</span>
                      </div>
                    </div>
                  </div>

                  {/* Order Requirements Preview */}
                  <div style={{
                    padding: '0.85rem 1rem',
                    backgroundColor: 'rgba(0, 0, 0, 0.3)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.82rem',
                    color: 'var(--text-muted)',
                    marginBottom: '1.25rem'
                  }}>
                    <strong>Client Specs:</strong> Business Name: {order.requirements?.businessName || 'N/A'} | Industry: {order.requirements?.industry || 'N/A'} | Notes: {order.requirements?.notes || 'None'}
                  </div>

                  {/* Progress Slider */}
                  <div style={{ marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: '0.35rem' }}>
                      <span>Milestone Progress: <strong>{order.status}</strong></span>
                      <span>{order.progressPercent}%</span>
                    </div>
                    <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(255, 255, 255, 0.08)', borderRadius: '9999px', overflow: 'hidden' }}>
                      <div style={{ width: `${order.progressPercent}%`, height: '100%', backgroundColor: 'var(--primary)', borderRadius: '9999px', transition: 'width 0.3s ease' }} />
                    </div>
                  </div>

                  {/* Actions & Status Adjuster */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between', paddingTop: '1rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        onClick={() => updateOrderStatus(order.id, "Frontend & Full-Stack Development", 50)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem' }}
                      >
                        Set In Development (50%)
                      </button>
                      <button
                        onClick={() => updateOrderStatus(order.id, "Staging Review Ready", 85)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem' }}
                      >
                        Set Review Ready (85%)
                      </button>
                      <button
                        onClick={() => updateOrderStatus(order.id, "Delivered", 100)}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '0.75rem', backgroundColor: '#10b981', borderColor: '#10b981' }}
                      >
                        Mark Delivered (100%)
                      </button>
                    </div>

                    {getClientPhone(order) ? (
                      <a
                        href={`https://wa.me/${getClientPhone(order).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${order.customerName}! Karthik here from KAVRON with an engineering milestone update on ${order.projectName}.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#25D366', borderColor: 'rgba(37, 211, 102, 0.4)', gap: '0.4rem', fontWeight: 600 }}
                        title={`Chat directly with client ${order.customerName} on ${getClientPhone(order)}`}
                      >
                        <MessageCircle size={14} /> WhatsApp Client ({getClientPhone(order)})
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenOrderPhoneEditor(order, true)}
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.4)', gap: '0.4rem' }}
                        title="Add client's WhatsApp number to chat directly"
                      >
                        <MessageCircle size={14} /> + Add Client WhatsApp
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION 3: CLIENT LEADS & ENQUIRIES
           ============================================================ */}
        {adminSection === 'leads' && (
          <div>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '1.25rem' }}>
              Client Enquiries & WhatsApp Leads ({enquiries.length})
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {enquiries.map(lead => (
                <div key={lead.id} className="glass-panel" style={{ padding: '1.75rem', borderRadius: 'var(--radius-lg)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: '#f59e0b', fontWeight: 700 }}>
                          {lead.id}
                        </span>
                        <h4 style={{ fontSize: '1.25rem', color: '#fff' }}>{lead.name}</h4>
                        <span className="badge badge-amber">{lead.status}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                        Company: <strong>{lead.company}</strong> • Email: {lead.email} • Phone: {lead.phone}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Desired Budget:</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#10b981' }}>{lead.budget}</div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                    "{lead.description}"
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '1rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        onClick={() => updateEnquiryStatus(lead.id, 'Contacted')}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem' }}
                      >
                        Mark Contacted
                      </button>
                      <button
                        onClick={() => updateEnquiryStatus(lead.id, 'In Negotiation')}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem' }}
                      >
                        In Negotiation
                      </button>
                      <button
                        onClick={() => updateEnquiryStatus(lead.id, 'Converted to Order')}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '0.75rem', backgroundColor: '#10b981', borderColor: '#10b981' }}
                      >
                        Convert to Project
                      </button>
                    </div>

                    <a
                      href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${lead.name}! This is Karthik C. from KAVRON following up on your project inquiry for ${lead.company}.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                      style={{ color: '#25D366', borderColor: 'rgba(37, 211, 102, 0.4)', gap: '0.4rem' }}
                    >
                      <MessageCircle size={14} /> Chat on WhatsApp
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION 4: LIVE DEMOS & URL LINK MANAGER (Audio 1 & Audio 4)
           ============================================================ */}
        {adminSection === 'templates' && (
          <div>
            {/* Success notification banner */}
            {demoSuccessMsg && (
              <div style={{
                padding: '0.85rem 1.25rem',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                borderRadius: 'var(--radius-md)',
                color: '#10b981',
                fontSize: '0.88rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                marginBottom: '1.5rem'
              }}>
                <CheckCircle2 size={18} />
                <span>{demoSuccessMsg}</span>
              </div>
            )}

            {/* Header with Add Demo Button */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '1.25rem',
              marginBottom: '1.75rem',
              padding: '1.5rem',
              backgroundColor: 'rgba(99, 102, 241, 0.05)',
              border: '1px solid rgba(99, 102, 241, 0.2)',
              borderRadius: 'var(--radius-xl)'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                  <h3 style={{ fontSize: '1.35rem', color: '#fff', margin: 0, fontWeight: 800 }}>
                    ★ Live Demos & URL Link Manager
                  </h3>
                  <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                    {catalogList.length} Active Demos
                  </span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, maxWidth: '650px', lineHeight: 1.5 }}>
                  Add your completed client projects by pasting their live website links (Vercel, Netlify, custom domain). 
                  They will be loaded inside the live demo viewer, appear in the marketplace, and allow clients to test and book with a 10% advance deposit.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  onClick={handleOpenAddDemo}
                  className="btn btn-primary"
                  style={{
                    padding: '0.65rem 1.25rem',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    gap: '0.45rem',
                    backgroundColor: '#10b981',
                    borderColor: '#10b981',
                    boxShadow: '0 0 20px rgba(16, 185, 129, 0.35)'
                  }}
                >
                  <Plus size={16} /> ＋ Add Live Demo (Paste Link)
                </button>
                <button
                  onClick={handleResetDemos}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.78rem', gap: '0.35rem', color: 'var(--text-muted)' }}
                  title="Reset catalog back to factory 12 flagships"
                >
                  <RotateCcw size={13} /> Reset Demos
                </button>
              </div>
            </div>

            {/* Direct Link Paster Card (Audio: 'Search in Google, take some websites in Google, show me that website, paste links there') */}
            <div style={{
              backgroundColor: '#0c111e',
              border: '2px solid rgba(16, 185, 129, 0.4)',
              borderRadius: 'var(--radius-xl)',
              padding: '1.5rem',
              marginBottom: '2rem',
              boxShadow: '0 12px 35px rgba(0, 0, 0, 0.6), 0 0 25px rgba(16, 185, 129, 0.15)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{
                      backgroundColor: '#10b981',
                      color: '#070a14',
                      padding: '0.2rem 0.55rem',
                      borderRadius: '4px',
                      fontWeight: 800,
                      fontSize: '0.72rem',
                      textTransform: 'uppercase'
                    }}>
                      Live URL Paster
                    </span>
                    <h4 style={{ fontSize: '1.15rem', color: '#fff', margin: 0, fontWeight: 800 }}>
                      Paste Any Working Website Link from Google or Internet
                    </h4>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.3rem 0 0 0' }}>
                    Type a website name and paste its live URL below. It will immediately be added to the live demo viewer and marketplace.
                  </p>
                </div>

                <div style={{ fontSize: '0.75rem', color: '#6ee7b7', backgroundColor: 'rgba(16, 185, 129, 0.12)', padding: '0.35rem 0.75rem', borderRadius: '9999px', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                  ✓ Instant Live Demo Integration
                </div>
              </div>

              <form onSubmit={handleSaveDemo}>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '1rem',
                  marginBottom: '0.5rem'
                }}>
                  {/* Website Name */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Website Title / Brand Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Lumina Gourmet Cafe, Apex Real Estate..."
                      value={demoForm.name}
                      onChange={(e) => setDemoForm(prev => ({ ...prev, name: e.target.value }))}
                      className="form-control"
                      style={{ fontSize: '0.85rem' }}
                    />
                  </div>

                  {/* Website URL */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#38bdf8', fontWeight: 700, marginBottom: '0.35rem' }}>
                      ★ Live Website URL (Paste Link from Google) *
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Globe size={15} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: '#38bdf8' }} />
                      <input
                        type="url"
                        required
                        placeholder="https://example.com or any real website URL"
                        value={demoForm.externalUrl}
                        onChange={(e) => setDemoForm(prev => ({ ...prev, externalUrl: e.target.value }))}
                        className="form-control"
                        style={{ paddingLeft: '2.3rem', fontSize: '0.85rem', borderColor: 'rgba(56, 189, 248, 0.45)', color: '#38bdf8' }}
                      />
                    </div>
                  </div>

                  {/* Category */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Industry Category *
                    </label>
                    <select
                      value={demoForm.category}
                      onChange={(e) => setDemoForm(prev => ({ ...prev, category: e.target.value }))}
                      className="form-control"
                      style={{ fontSize: '0.85rem' }}
                    >
                      <option value="ai-chatbots">🤖 AI & Chatbots</option>
                      <option value="business-textile">🛍️ Business, Textile & Stores</option>
                      <option value="web-applications">⚡ Web Applications & SaaS</option>
                      <option value="mobile-apps">📱 Mobile Applications (Flutter/Android)</option>
                      <option value="creative-portfolios">📸 Photography & Portfolios</option>
                      <option value="cybersecurity">🛡️ Security, Firewalls & WAF</option>
                    </select>
                  </div>

                  {/* Price */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Project Price ($ USD) *
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        type="number"
                        min="1"
                        required
                        placeholder="119"
                        value={demoForm.price}
                        onChange={(e) => setDemoForm(prev => ({
                          ...prev,
                          price: e.target.value,
                          priceInr: Math.round(Number(e.target.value) * 83)
                        }))}
                        className="form-control"
                        style={{ fontSize: '0.85rem' }}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        style={{
                          backgroundColor: '#10b981',
                          borderColor: '#10b981',
                          fontWeight: 800,
                          fontSize: '0.85rem',
                          padding: '0.55rem 1.25rem',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                          boxShadow: '0 0 15px rgba(16, 185, 129, 0.4)'
                        }}
                      >
                        <Plus size={16} /> Publish Live Demo
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            {/* Filter and Search Bar */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
              marginBottom: '1.5rem'
            }}>
              {/* Category Pills */}
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: `All Demos (${catalogList.length})` },
                  { id: 'ai-chatbots', label: `AI & Chatbots (${catalogList.filter(t => t.category === 'ai-chatbots').length})` },
                  { id: 'business-textile', label: `Business & Textile (${catalogList.filter(t => t.category === 'business-textile').length})` },
                  { id: 'web-applications', label: `Web Apps & SaaS (${catalogList.filter(t => t.category === 'web-applications').length})` },
                  { id: 'mobile-apps', label: `Mobile Apps (${catalogList.filter(t => t.category === 'mobile-apps').length})` },
                  { id: 'creative-portfolios', label: `Portfolios (${catalogList.filter(t => t.category === 'creative-portfolios').length})` },
                  { id: 'cybersecurity', label: `Cybersecurity (${catalogList.filter(t => t.category === 'cybersecurity').length})` },
                  { id: 'external', label: `Live Hosted URLs (${catalogList.filter(t => Boolean(t.externalUrl)).length})` }
                ].map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setDemoCategoryFilter(cat.id)}
                    style={{
                      padding: '0.4rem 0.85rem',
                      borderRadius: 'var(--radius-full)',
                      backgroundColor: demoCategoryFilter === cat.id ? 'var(--primary)' : 'rgba(255, 255, 255, 0.04)',
                      border: demoCategoryFilter === cat.id ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                      color: demoCategoryFilter === cat.id ? '#fff' : 'var(--text-muted)',
                      fontSize: '0.78rem',
                      fontWeight: demoCategoryFilter === cat.id ? 700 : 500,
                      cursor: 'pointer'
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Search input */}
              <div style={{ position: 'relative', width: '280px' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                <input
                  type="text"
                  placeholder="Filter demos by name or tech..."
                  value={demoSearch}
                  onChange={(e) => setDemoSearch(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.25rem', paddingRight: '0.75rem', fontSize: '0.82rem' }}
                />
              </div>
            </div>

            {/* Demos Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
              {catalogList
                .filter(template => {
                  if (demoCategoryFilter === 'external') {
                    if (!template.externalUrl) return false;
                  } else if (demoCategoryFilter !== 'all' && template.category !== demoCategoryFilter) {
                    return false;
                  }
                  if (!demoSearch) return true;
                  const q = demoSearch.toLowerCase();
                  return (
                    template.name.toLowerCase().includes(q) ||
                    (template.subcategory && template.subcategory.toLowerCase().includes(q)) ||
                    (template.description && template.description.toLowerCase().includes(q)) ||
                    (template.externalUrl && template.externalUrl.toLowerCase().includes(q))
                  );
                })
                .map(template => {
                  const effPrice = templateCustomPrices[template.id] || template.price;
                  const effPriceInr = template.priceInr || Math.round(effPrice * 83);
                  const adv10 = Math.round(effPrice * 0.1);
                  const adv10Inr = Math.round(effPriceInr * 0.1);

                  return (
                    <div
                      key={template.id}
                      className="glass-panel"
                      style={{
                        padding: '1.25rem',
                        borderRadius: 'var(--radius-lg)',
                        display: 'flex',
                        flexDirection: 'column',
                        border: template.externalUrl ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid var(--border-subtle)',
                        position: 'relative'
                      }}
                    >
                      {/* Thumbnail with overlay badges */}
                      <div style={{ position: 'relative', marginBottom: '0.85rem' }}>
                        <img
                          src={template.image}
                          alt={template.name}
                          style={{
                            width: '100%',
                            height: '160px',
                            objectFit: 'cover',
                            borderRadius: 'var(--radius-md)'
                          }}
                        />
                        <div style={{
                          position: 'absolute',
                          top: '0.5rem',
                          left: '0.5rem',
                          display: 'flex',
                          gap: '0.35rem',
                          flexWrap: 'wrap'
                        }}>
                          <span className="badge badge-primary" style={{ fontSize: '0.68rem', textTransform: 'capitalize' }}>
                            {template.category}
                          </span>
                          {template.isCustomAdded && (
                            <span className="badge" style={{ fontSize: '0.68rem', backgroundColor: '#8b5cf6', color: '#fff' }}>
                              User Added
                            </span>
                          )}
                        </div>

                        <div style={{
                          position: 'absolute',
                          top: '0.5rem',
                          right: '0.5rem',
                          backgroundColor: 'rgba(0, 0, 0, 0.75)',
                          backdropFilter: 'blur(4px)',
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.85rem',
                          fontWeight: 800,
                          color: '#10b981',
                          border: '1px solid rgba(16, 185, 129, 0.4)'
                        }}>
                          ${effPrice} <span style={{ fontSize: '0.68rem', color: '#cbd5e1' }}>(₹{effPriceInr.toLocaleString()})</span>
                        </div>
                      </div>

                      {/* URL Type Tag */}
                      <div style={{ marginBottom: '0.5rem' }}>
                        {template.externalUrl ? (
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.73rem',
                            color: '#38bdf8',
                            backgroundColor: 'rgba(56, 189, 248, 0.1)',
                            padding: '0.25rem 0.6rem',
                            borderRadius: 'var(--radius-sm)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            <Link size={12} style={{ flexShrink: 0 }} />
                            <a
                              href={template.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: '#38bdf8', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis' }}
                              title={template.externalUrl}
                            >
                              {template.externalUrl}
                            </a>
                          </div>
                        ) : (
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.73rem',
                            color: '#10b981',
                            backgroundColor: 'rgba(16, 185, 129, 0.08)',
                            padding: '0.25rem 0.6rem',
                            borderRadius: 'var(--radius-sm)'
                          }}>
                            <span>⚡ Built-in Interactive Demo</span>
                          </div>
                        )}
                      </div>

                      {/* Title & Subcategory */}
                      <h4 style={{ fontSize: '1.02rem', color: '#fff', margin: '0 0 0.25rem 0', fontWeight: 700 }}>
                        {template.name}
                      </h4>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginBottom: '0.65rem' }}>
                        {template.subcategory} • Delivery: {template.deliveryDays}
                      </div>

                      {/* Description */}
                      <p style={{
                        fontSize: '0.76rem',
                        color: 'var(--text-muted)',
                        marginBottom: '0.85rem',
                        lineHeight: 1.45,
                        flex: 1
                      }}>
                        {template.description}
                      </p>

                      {/* Advance Rate Notice */}
                      <div style={{
                        padding: '0.45rem 0.75rem',
                        backgroundColor: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.06)',
                        borderRadius: 'var(--radius-sm)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.74rem',
                        marginBottom: '0.85rem'
                      }}>
                        <span style={{ color: 'var(--text-dim)' }}>10% Advance Deposit:</span>
                        <strong style={{ color: '#10b981' }}>${Math.round(template.price * 0.1)} (₹{Math.round((template.priceInr || template.price * 83) * 0.1).toLocaleString()})</strong>
                      </div>

                      {/* Actions */}
                      <div style={{ display: 'grid', gridTemplateColumns: template.externalUrl ? '1fr 1fr' : '1fr 1fr', gap: '0.4rem', marginTop: 'auto' }}>
                        <button
                          onClick={() => navigateTo('live-demo', { id: template.id })}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.75rem', justifyContent: 'center', gap: '0.3rem' }}
                        >
                          <Eye size={12} /> Test Demo
                        </button>

                        <button
                          onClick={() => handleOpenEditDemo(template)}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.75rem', justifyContent: 'center', gap: '0.3rem', color: '#fbbf24', borderColor: 'rgba(251, 191, 36, 0.3)' }}
                        >
                          <Edit2 size={12} /> Edit Rate
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem' }}>
                        {template.externalUrl && (
                          <a
                            href={template.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ flex: 1, fontSize: '0.72rem', justifyContent: 'center', gap: '0.25rem', color: '#38bdf8' }}
                          >
                            <ExternalLink size={11} /> Open Site ↗
                          </a>
                        )}

                        <button
                          onClick={() => handleDeleteDemo(template.id, template.name)}
                          className="btn btn-secondary btn-sm"
                          style={{
                            flex: template.externalUrl ? 'none' : 1,
                            padding: '0.35rem 0.65rem',
                            fontSize: '0.72rem',
                            color: '#ef4444',
                            borderColor: 'rgba(239, 68, 68, 0.25)',
                            justifyContent: 'center',
                            gap: '0.25rem'
                          }}
                          title="Remove this demo from catalog"
                        >
                          <Trash2 size={12} /> Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ============================================================
            ADD / EDIT LIVE DEMO MODAL (Audio 1 & Audio 4)
           ============================================================ */}
        {isDemoModalOpen && (
          <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            overflowY: 'auto'
          }}>
            <div style={{
              backgroundColor: '#0c111e',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              borderRadius: 'var(--radius-xl)',
              maxWidth: '680px',
              width: '100%',
              padding: '2rem',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 40px rgba(99, 102, 241, 0.2)',
              position: 'relative',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}>
              {/* Close Button */}
              <button
                onClick={() => setIsDemoModalOpen(false)}
                style={{
                  position: 'absolute',
                  top: '1.25rem',
                  right: '1.25rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-muted)',
                  cursor: 'pointer'
                }}
              >
                <X size={16} />
              </button>

              {/* Modal Header */}
              <div style={{ marginBottom: '1.5rem' }}>
                <span className="badge badge-primary" style={{ fontSize: '0.72rem', marginBottom: '0.5rem' }}>
                  ADMIN DEMO INTEGRATION
                </span>
                <h3 style={{ fontSize: '1.35rem', color: '#fff', margin: '0 0 0.35rem 0', fontWeight: 800 }}>
                  {editingDemoItem ? `Edit Live Demo: ${editingDemoItem.name}` : '＋ Add New Live Demo (Paste Link)'}
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                  Paste the external URL of your completed project. It will be loaded inside the interactive live demo device mockup.
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSaveDemo}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Demo Name */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Website / Demo Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Almost Friends Studio, Velvet Apparel Store, Lumina Restaurant..."
                      value={demoForm.name}
                      onChange={(e) => setDemoForm(prev => ({ ...prev, name: e.target.value }))}
                      className="form-control"
                      style={{ fontSize: '0.88rem' }}
                    />
                  </div>

                  {/* External URL Link */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#38bdf8', fontWeight: 700, marginBottom: '0.35rem' }}>
                      ★ Live Demo Website URL / Link (Paste Here) *
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Globe size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#38bdf8' }} />
                      <input
                        type="url"
                        placeholder="https://your-demo-name.vercel.app or https://almostfriendsstudio.com"
                        value={demoForm.externalUrl}
                        onChange={(e) => setDemoForm(prev => ({ ...prev, externalUrl: e.target.value }))}
                        className="form-control"
                        style={{ paddingLeft: '2.5rem', fontSize: '0.88rem', borderColor: 'rgba(56, 189, 248, 0.5)' }}
                      />
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '0.3rem', display: 'block' }}>
                      💡 Paste any live link (Vercel, Netlify, Render, AWS, or custom domain). Visitors can interact directly within the device frame or click to open full screen!
                    </span>
                  </div>

                  {/* Category & Subcategory */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Category *
                      </label>
                      <select
                        value={demoForm.category}
                        onChange={(e) => setDemoForm(prev => ({ ...prev, category: e.target.value }))}
                        className="form-control"
                        style={{ fontSize: '0.88rem' }}
                      >
                        <option value="ai-chatbots">🤖 AI & Chatbots Integration</option>
                        <option value="business-textile">🛍️ Business, Textile & Stores</option>
                        <option value="web-applications">⚡ Web Applications & SaaS</option>
                        <option value="mobile-apps">📱 Mobile Applications (Flutter/Android)</option>
                        <option value="creative-portfolios">📸 Photography & Portfolios</option>
                        <option value="cybersecurity">🛡️ Security, Firewalls & WAF</option>
                        <option value="business">Business & Stores</option>
                        <option value="technology">Technology & AI</option>
                        <option value="portfolio">Portfolio & Creators</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Subcategory / Niche *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Textile Boutique, AI Chatbot, Restaurant Menu..."
                        value={demoForm.subcategory}
                        onChange={(e) => setDemoForm(prev => ({ ...prev, subcategory: e.target.value }))}
                        className="form-control"
                        style={{ fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                  {/* Pricing Fields */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: '#10b981', fontWeight: 700, marginBottom: '0.35rem' }}>
                        Price in USD ($) *
                      </label>
                      <input
                        type="number"
                        required
                        min="10"
                        value={demoForm.price}
                        onChange={(e) => setDemoForm(prev => ({ ...prev, price: e.target.value }))}
                        className="form-control"
                        style={{ fontSize: '0.88rem', fontWeight: 700, color: '#10b981' }}
                      />
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                        Adv (10%): ${Math.round((Number(demoForm.price) || 0) * 0.1)}
                      </span>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: '#06b6d4', fontWeight: 700, marginBottom: '0.35rem' }}>
                        Price in INR (₹) *
                      </label>
                      <input
                        type="number"
                        required
                        min="500"
                        value={demoForm.priceInr}
                        onChange={(e) => setDemoForm(prev => ({ ...prev, priceInr: e.target.value }))}
                        className="form-control"
                        style={{ fontSize: '0.88rem', fontWeight: 700, color: '#06b6d4' }}
                      />
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                        Adv (10%): ₹{Math.round((Number(demoForm.priceInr) || 0) * 0.1).toLocaleString()}
                      </span>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                        Delivery Time *
                      </label>
                      <input
                        type="text"
                        placeholder="3-5 business days"
                        value={demoForm.deliveryDays}
                        onChange={(e) => setDemoForm(prev => ({ ...prev, deliveryDays: e.target.value }))}
                        className="form-control"
                        style={{ fontSize: '0.88rem' }}
                      />
                    </div>
                  </div>

                  {/* Cover Image URL with quick preset buttons */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Cover Image Preview URL
                    </label>
                    <input
                      type="url"
                      placeholder="https://images.unsplash.com/..."
                      value={demoForm.image}
                      onChange={(e) => setDemoForm(prev => ({ ...prev, image: e.target.value }))}
                      className="form-control"
                      style={{ fontSize: '0.82rem', marginBottom: '0.4rem' }}
                    />
                    {/* Preset pickers */}
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>Quick presets:</span>
                      {[
                        { label: 'Fashion', url: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80' },
                        { label: 'Restaurant', url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80' },
                        { label: 'Real Estate', url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80' },
                        { label: 'Clinic', url: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=800&q=80' },
                        { label: 'Gym', url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80' },
                        { label: 'AI/Tech', url: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80' },
                        { label: 'Media/Studio', url: 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=800&q=80' },
                        { label: 'Portfolio', url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80' }
                      ].map(preset => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setDemoForm(prev => ({ ...prev, image: preset.url }))}
                          style={{
                            padding: '0.15rem 0.45rem',
                            fontSize: '0.68rem',
                            borderRadius: '4px',
                            backgroundColor: demoForm.image === preset.url ? 'var(--primary)' : 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid var(--border-subtle)',
                            color: '#cbd5e1',
                            cursor: 'pointer'
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Project Description *
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Brief overview of the project, key client features, integrations..."
                      value={demoForm.description}
                      onChange={(e) => setDemoForm(prev => ({ ...prev, description: e.target.value }))}
                      className="form-control"
                      style={{ fontSize: '0.82rem', resize: 'vertical' }}
                    />
                  </div>

                  {/* Tech Stack */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Tech Stack (comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="React, CSS3 Grid, Shopping Cart, WhatsApp API, UPI QR"
                      value={demoForm.stack}
                      onChange={(e) => setDemoForm(prev => ({ ...prev, stack: e.target.value }))}
                      className="form-control"
                      style={{ fontSize: '0.82rem' }}
                    />
                  </div>
                </div>

                {/* Modal Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.75rem', paddingTop: '1rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <button
                    type="button"
                    onClick={() => setIsDemoModalOpen(false)}
                    className="btn btn-secondary"
                    style={{ fontSize: '0.85rem' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      backgroundColor: '#10b981',
                      borderColor: '#10b981'
                    }}
                  >
                    <CheckCircle2 size={16} /> {editingDemoItem ? 'Save Changes' : 'Publish Live Demo'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================
            SECTION 5: BRAND & IDENTITY SETTINGS
           ============================================================ */}
        {adminSection === 'branding' && (
          <div style={{
            backgroundColor: '#0c111e',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem'
          }}>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>
              Brand Identity & Master Contact Configuration
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '2rem' }}>
              Updates the global header, footer, payment receipts, and contact forms across the entire platform.
            </p>

            {brandSavedNotice && (
              <div style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                border: '1px solid #10b981',
                borderRadius: 'var(--radius-sm)',
                color: '#6ee7b7',
                fontSize: '0.85rem',
                marginBottom: '1.5rem'
              }}>
                ✓ Brand settings updated and cached successfully!
              </div>
            )}

            <form onSubmit={handleSaveBrand}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Company Brand Name</label>
                  <input
                    type="text"
                    value={customBrandName}
                    onChange={(e) => setCustomBrandName(e.target.value)}
                    className="form-control"
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Founder & Architect</label>
                  <input
                    type="text"
                    disabled
                    value={`${BUSINESS_CONFIG.founderName} (${BUSINESS_CONFIG.founderTitle})`}
                    className="form-control"
                    style={{ opacity: 0.7 }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Company Tagline</label>
                <input
                  type="text"
                  value={customTagline}
                  onChange={(e) => setCustomTagline(e.target.value)}
                  className="form-control"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Official Business Email</label>
                  <input
                    type="email"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    className="form-control"
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Public Business Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">UPI Merchant ID (HDFC Bank)</label>
                <input
                  type="text"
                  disabled
                  value={`${BUSINESS_CONFIG.upiId} (${BUSINESS_CONFIG.upiPayeeName})`}
                  className="form-control"
                  style={{ opacity: 0.8 }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Primary Brand Accent Color</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <input
                    type="color"
                    value={customColor}
                    onChange={(e) => setCustomColor(e.target.value)}
                    style={{ width: '40px', height: '40px', borderRadius: '8px', border: 'none', cursor: 'pointer', background: 'transparent' }}
                  />
                  <input
                    type="text"
                    value={customColor}
                    onChange={(e) => setCustomColor(e.target.value)}
                    className="form-control"
                    style={{ width: '140px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: '0.85rem 2rem' }}
                >
                  <Sparkles size={16} /> Save & Apply Branding Changes
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================
            SECTION 6: AUDIT & SECURITY LOGS
           ============================================================ */}
        {adminSection === 'audit' && (
          <div style={{
            backgroundColor: '#0c111e',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem'
          }}>
            <h3 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: '0.5rem' }}>
              System Activity & Security Audit Trail
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '1.5rem' }}>
              Enforced server-side events, session logins, and status transitions.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
              {(auditLogs || []).length === 0 ? (
                <div style={{ padding: '1rem', borderRadius: 'var(--radius-sm)', backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)', color: 'var(--text-muted)' }}>
                  No audit events recorded yet. Live server authentication, approval, and order events will appear here automatically.
                </div>
              ) : (
                auditLogs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    style={{
                      padding: '0.75rem 1rem',
                      backgroundColor: 'rgba(255, 255, 255, 0.02)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid rgba(255, 255, 255, 0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      <span style={{ color: '#38bdf8', fontWeight: 700 }}>[{log.action}]</span>
                      <span style={{ color: '#fff' }}>{log.actor_email}: {log.details}</span>
                    </div>
                    <span style={{ color: 'var(--text-dim)' }}>{log.timestamp}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
            </WorkspaceShell>
          );
        })()}

        {/* ============================================================
            MODAL: ADD / EDIT CLIENT WHATSAPP NUMBER
           ============================================================ */}
        {editingPhoneTarget && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(3, 7, 18, 0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem'
          }}>
            <div className="glass-panel" style={{
              maxWidth: '480px',
              width: '100%',
              padding: '2rem',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              backgroundColor: '#0c111e',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h3 style={{ fontSize: '1.2rem', color: '#fff', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <MessageCircle size={20} color="#25D366" />
                  Client WhatsApp Number
                </h3>
                <button 
                  type="button"
                  onClick={() => setEditingPhoneTarget(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', fontSize: '1.2rem' }}
                >
                  ✕
                </button>
              </div>

              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                Enter the direct WhatsApp number for client <strong style={{ color: '#fff' }}>{editingPhoneTarget.name}</strong> ({editingPhoneTarget.email}). When saved, you will chat directly with this client on WhatsApp without being redirected to your own founder number!
              </p>

              <form onSubmit={handleSavePhoneTarget}>
                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label">Client WhatsApp Number *</label>
                  <input
                    type="tel"
                    autoFocus
                    required
                    value={phoneEditorInput}
                    onChange={(e) => setPhoneEditorInput(e.target.value)}
                    placeholder="+91 98490 12345 or +1 415 555 2671"
                    className="form-control"
                    style={{ fontSize: '1rem', padding: '0.75rem 1rem' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '0.35rem', display: 'block' }}>
                    Include country code (e.g. +91 for India, +1 for USA)
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => setEditingPhoneTarget(null)}
                    className="btn btn-secondary btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    style={{ backgroundColor: '#22c55e', borderColor: '#22c55e', fontWeight: 700 }}
                  >
                    {openWhatsAppAfterSave ? 'Save & Open WhatsApp Chat' : 'Save WhatsApp Number'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
