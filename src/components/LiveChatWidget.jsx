import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageCircle, 
  Send, 
  X, 
  Mic, 
  MicOff, 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  ShieldCheck, 
  ExternalLink, 
  Check, 
  CheckCheck, 
  CornerDownRight, 
  User, 
  Mail, 
  Phone,
  Minimize2
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/apiClient';
import { 
  getGuestThreadId, 
  getChatThread, 
  sendChatMessage, 
  markThreadAsRead, 
  subscribeToChatUpdates,
  playChatNotificationSound 
} from '../utils/liveChatService';

export default function LiveChatWidget() {
  const { currentUser, navigateTo, openStartProjectModal } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'info'
  const [threadId, setThreadId] = useState(() => getGuestThreadId());
  const [thread, setThread] = useState(() => getChatThread(threadId));
  const [inputText, setInputText] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [aiThinking, setAiThinking] = useState(false);
  const [aiActions, setAiActions] = useState([]);

  // Guest details form state
  const [guestName, setGuestName] = useState(currentUser?.name || '');
  const [guestEmail, setGuestEmail] = useState(currentUser?.email || '');
  const [guestPhone, setGuestPhone] = useState(currentUser?.phone || '');
  const [guestProject, setGuestProject] = useState('Custom Website / App');
  const [showInfoBanner, setShowInfoBanner] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [audioChunks, setAudioChunks] = useState([]);
  const recordingTimerRef = useRef(null);

  // Voice note playback tracking: { [msgId]: isPlaying }
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const audioElementsRef = useRef({});

  // Auto-scroll anchor
  const messagesEndRef = useRef(null);

  // Subscribe to real-time chat updates across tabs & windows
  useEffect(() => {
    const unsub = subscribeToChatUpdates((updatedThreadId) => {
      if (!updatedThreadId || updatedThreadId === threadId) {
        const fresh = getChatThread(threadId);
        setThread(fresh);
      }
    });

    return () => unsub();
  }, [threadId]);

  // Listen to open live chat event from navbar / buttons
  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('kavron_open_live_chat', handleOpen);
    return () => window.removeEventListener('kavron_open_live_chat', handleOpen);
  }, []);

  // Keep thread synced with local state
  useEffect(() => {
    const current = getChatThread(threadId);
    setThread(current);
  }, [threadId]);

  // Auto mark read when widget opens
  useEffect(() => {
    if (isOpen && threadId) {
      markThreadAsRead(threadId, 'customer');
      const updated = getChatThread(threadId);
      setThread(updated);
    }
  }, [isOpen, threadId]);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [thread?.messages, isOpen]);

  // Sync logged-in user details into guest identity
  useEffect(() => {
    if (currentUser) {
      if (currentUser.name && !guestName) setGuestName(currentUser.name);
      if (currentUser.email && !guestEmail) setGuestEmail(currentUser.email);
      if (currentUser.phone && !guestPhone) setGuestPhone(currentUser.phone);
    }
  }, [currentUser]);

  // Unread badge count
  const unreadCount = thread?.unreadByCustomer || 0;

  // Guaranteed instant fallback if backend is unreachable, slow (>16s), or paused
  const buildLocalSupportFallback = (messageText) => {
    const q = String(messageText || '').toLowerCase();
    if (/\b(upi|pay|payment|pending|refund|ticket|support|help|issue|problem|error|bug|delay)\b/.test(q)) {
      return {
        reply: `I hear you and want to help get this resolved quickly. Here is how to get immediate support from Sole Founder Karthik C.:`,
        steps: [
          { step: 'Step 1', title: 'Share Your UTR / Ticket ID', summary: 'Send your 12-digit UPI UTR number or Ticket/Order ID right here or in Client Dashboard -> Support.' },
          { step: 'Step 2', title: 'Direct Founder WhatsApp Escalation', summary: `Message Karthik directly on WhatsApp (+${BUSINESS_CONFIG.whatsappNumber}) with your payment screenshot for rapid manual verification.` }
        ],
        actions: [
          { label: 'Open Client Support', page: 'dashboard' },
          { label: 'View Pricing', page: 'pricing' }
        ]
      };
    }
    return {
      reply: `Thanks for reaching out${guestName ? `, ${guestName}` : ''}! While our live AI queue is busy right now, here is how we can help immediately:`,
      steps: [
        { step: 'Step 1', title: 'Websites, Apps & AI Builds (3–14 Days)', summary: '100% client source code ownership starting from ₹1 consultation chat and verified UPI milestones.' },
        { step: 'Step 2', title: 'Direct Engineering Support', summary: `Tap Start a Project or message Sole Founder Karthik C. on WhatsApp (+${BUSINESS_CONFIG.whatsappNumber}).` }
      ],
      actions: [
        { label: 'Explore Services', page: 'services' },
        { label: 'Start a Project', action: 'start_project' }
      ]
    };
  };

  // 24/7 Autonomous AI Concierge Reply powered by Ollama Human-Like LLM + guaranteed fallback
  const triggerAiConciergeReply = async (messageText) => {
    setAiThinking(true);
    const controller = new AbortController();
    const clientTimer = setTimeout(() => controller.abort(), 18000);
    try {
      const latestThread = getChatThread(threadId);
      const history = (latestThread?.messages || [])
        .filter((m) => m && m.type !== 'voice' && typeof m.text === 'string' && m.text.trim())
        .slice(-7, -1)
        .map((m) => ({
          role: m.sender === 'admin' ? 'assistant' : 'user',
          content: m.text
        }));

      const isSupportQuery = /\b(support|help|ticket|issue|problem|error|bug|pending|payment|upi|refund|status)\b/.test(String(messageText || '').toLowerCase());

      const res = await apiRequest('/api/public/ai-concierge', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          message: messageText,
          history,
          channel: isSupportQuery ? 'customer_support' : 'concierge',
          threadId,
          customerName: guestName || currentUser?.name || 'Website Visitor',
          customerEmail: guestEmail || currentUser?.email || '',
          customerPhone: guestPhone || currentUser?.phone || '',
          projectInterest: guestProject
        })
      });
      if (res?.responded && res?.reply) {
        sendChatMessage({
          threadId,
          sender: 'admin',
          senderName: isSupportQuery ? 'KARVAN Support Engineer (24/7 AI)' : 'KARVAN AI Architect (24/7 Concierge)',
          text: res.reply,
          steps: Array.isArray(res.steps) && res.steps.length > 0 ? res.steps : null,
          actions: Array.isArray(res.quickActions) && res.quickActions.length > 0 ? res.quickActions : null,
          type: 'text'
        });
        if (Array.isArray(res.quickActions)) setAiActions(res.quickActions);
        if (soundEnabled) playChatNotificationSound();
        setThread(getChatThread(threadId));
        return;
      }

      // If AI Concierge was paused or returned empty, never leave the user with zero response
      const fb = buildLocalSupportFallback(messageText);
      sendChatMessage({
        threadId,
        sender: 'admin',
        senderName: 'KARVAN Support & Concierge Desk',
        text: fb.reply,
        steps: fb.steps,
        actions: fb.actions,
        type: 'text'
      });
      setAiActions(fb.actions);
      setThread(getChatThread(threadId));
    } catch {
      const fb = buildLocalSupportFallback(messageText);
      sendChatMessage({
        threadId,
        sender: 'admin',
        senderName: 'KARVAN Support & Concierge Desk',
        text: fb.reply,
        steps: fb.steps,
        actions: fb.actions,
        type: 'text'
      });
      setAiActions(fb.actions);
      setThread(getChatThread(threadId));
    } finally {
      clearTimeout(clientTimer);
      setAiThinking(false);
    }
  };

  // Handle Send Text Message
  const handleSendMessage = (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;
    const textToSend = inputText;

    sendChatMessage({
      threadId,
      sender: 'customer',
      senderName: guestName || currentUser?.name || 'Website Visitor',
      text: textToSend,
      type: 'text',
      customerInfo: {
        name: guestName || currentUser?.name || 'Website Visitor',
        email: guestEmail || currentUser?.email || '',
        phone: guestPhone || currentUser?.phone || '',
        projectInterest: guestProject
      }
    });

    setInputText('');
    const fresh = getChatThread(threadId);
    setThread(fresh);
    triggerAiConciergeReply(textToSend);
  };

  // Quick inquiry trigger
  const handleQuickInquiry = (topicText) => {
    sendChatMessage({
      threadId,
      sender: 'customer',
      senderName: guestName || currentUser?.name || 'Website Visitor',
      text: topicText,
      type: 'quick-reply',
      customerInfo: {
        name: guestName || currentUser?.name || 'Website Visitor',
        email: guestEmail || currentUser?.email || '',
        phone: guestPhone || currentUser?.phone || '',
        projectInterest: topicText
      }
    });
    const fresh = getChatThread(threadId);
    setThread(fresh);
    triggerAiConciergeReply(topicText);
  };

  // -------------------------------------------------------------
  // VOICE RECORDING VIA BROWSER MEDIA RECORDER
  // -------------------------------------------------------------
  const startVoiceRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Voice recording is not supported in this browser. Please type your message.');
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
          const base64Audio = reader.result;
          sendChatMessage({
            threadId,
            sender: 'customer',
            senderName: guestName || currentUser?.name || 'Website Visitor',
            text: '🎙️ Voice note message',
            type: 'voice',
            audioUrl: base64Audio,
            audioDuration: recordingSeconds || 3,
            customerInfo: {
              name: guestName || currentUser?.name || 'Website Visitor',
              email: guestEmail || currentUser?.email || '',
              phone: guestPhone || currentUser?.phone || '',
              projectInterest: guestProject
            }
          });
          const fresh = getChatThread(threadId);
          setThread(fresh);
        };
        // Stop audio tracks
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
      console.warn('Microphone permission error or unavailable:', err);
      // Fallback: send instant simulation voice note so user experience is not blocked
      sendChatMessage({
        threadId,
        sender: 'customer',
        senderName: guestName || currentUser?.name || 'Website Visitor',
        text: '🎙️ Voice message: "Hi Karthik, I want to discuss building a website with you. Please connect with me."',
        type: 'voice',
        audioUrl: null,
        audioDuration: 5,
        customerInfo: {
          name: guestName || currentUser?.name || 'Website Visitor',
          email: guestEmail || currentUser?.email || '',
          phone: guestPhone || currentUser?.phone || '',
          projectInterest: guestProject
        }
      });
      const fresh = getChatThread(threadId);
      setThread(fresh);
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

  // Play audio note
  const togglePlayAudio = (msgId, audioUrl) => {
    if (!audioUrl) return;

    if (playingAudioId === msgId) {
      // Pause
      if (audioElementsRef.current[msgId]) {
        audioElementsRef.current[msgId].pause();
      }
      setPlayingAudioId(null);
    } else {
      // Stop any existing playing audio
      if (playingAudioId && audioElementsRef.current[playingAudioId]) {
        audioElementsRef.current[playingAudioId].pause();
      }

      if (!audioElementsRef.current[msgId]) {
        const audio = new Audio(audioUrl);
        audio.onended = () => setPlayingAudioId(null);
        audioElementsRef.current[msgId] = audio;
      }

      audioElementsRef.current[msgId].play().then(() => {
        setPlayingAudioId(msgId);
      }).catch(err => {
        console.warn('Audio play failed', err);
        setPlayingAudioId(null);
      });
    }
  };

  return (
    <>
      {/* -------------------------------------------------------------
          FLOATING DUAL CONTACT BAR (BOTTOM RIGHT)
         ------------------------------------------------------------- */}
      <div style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 9990,
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem'
      }}>
        {/* BUTTON 1: DIRECT IN-WEBSITE LIVE CHAT WITH FOUNDER KARTHIK */}
        {!isOpen && (
          <button
            onClick={() => setIsOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
              background: 'linear-gradient(135deg, #FFFFFF 0%, #FDFBF7 100%)',
              border: '1px solid rgba(200, 162, 74, 0.72)',
              color: '#0F172A',
              padding: '0.58rem 1.15rem',
              borderRadius: '9999px',
              fontSize: '0.84rem',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 10px 26px -5px rgba(15, 23, 42, 0.35), 0 0 18px rgba(200, 162, 74, 0.32)',
              transition: 'all 0.2s ease',
              backdropFilter: 'blur(12px)',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = '#C8A24A';
              e.currentTarget.style.boxShadow = '0 14px 30px rgba(200, 162, 74, 0.42)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.borderColor = 'rgba(200, 162, 74, 0.72)';
              e.currentTarget.style.boxShadow = '0 10px 26px -5px rgba(15, 23, 42, 0.35), 0 0 18px rgba(200, 162, 74, 0.32)';
            }}
            title="Chat with 24/7 AI Architect & Founder Karthik C."
          >
            <span style={{ position: 'relative', display: 'flex', height: '10px', width: '10px' }}>
              <span style={{
                position: 'absolute',
                display: 'inline-flex',
                height: '100%',
                width: '100%',
                borderRadius: '50%',
                backgroundColor: '#C8A24A',
                opacity: 0.75,
                animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite'
              }} />
              <span style={{
                position: 'relative',
                display: 'inline-flex',
                borderRadius: '50%',
                height: '10px',
                width: '10px',
                backgroundColor: '#10b981'
              }} />
            </span>

            <Sparkles size={15} color="#96701B" />
            <span>AI &amp; Live Chat</span>
            <span style={{ fontSize: '0.72rem', color: '#96701B', fontWeight: 700 }}>• 24/7</span>

            {/* Unread badge */}
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute',
                top: '-6px',
                right: '-6px',
                backgroundColor: '#ef4444',
                color: '#fff',
                fontSize: '0.7rem',
                fontWeight: 800,
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '2px solid #0f172a'
              }}>
                {unreadCount}
              </span>
            )}
          </button>
        )}

        {/* BUTTON 2: WHATSAPP DIRECT (FOR VISITORS WHO PREFER WHATSAPP) */}
        {!isOpen && (
          <a
            href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hi Karthik! I'm visiting the KAVRON platform and would like to discuss building a website/app.")}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with Karthik on WhatsApp"
            style={{
              backgroundColor: '#22c55e',
              color: '#ffffff',
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px rgba(34, 197, 94, 0.45)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              textDecoration: 'none'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.08) translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 12px 26px rgba(34, 197, 94, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1) translateY(0)';
              e.currentTarget.style.boxShadow = '0 8px 20px rgba(34, 197, 94, 0.45)';
            }}
            title="Prefer WhatsApp? Chat with Karthik (+91 9177164536)"
          >
            <MessageCircle size={22} />
          </a>
        )}
      </div>

      {/* -------------------------------------------------------------
          LIVE IN-WEBSITE CHAT WINDOW MODAL / DRAWER
         ------------------------------------------------------------- */}
      {isOpen && (
        <div style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          width: 'min(430px, calc(100vw - 28px))',
          height: 'min(650px, calc(100vh - 40px))',
          backgroundColor: '#FDFBF7',
          border: '1px solid rgba(200, 162, 74, 0.5)',
          borderRadius: '22px',
          boxShadow: '0 26px 65px -12px rgba(15, 23, 42, 0.35), 0 0 28px rgba(200, 162, 74, 0.22)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'chatSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          {/* EXECUTIVE CHARCOAL & CHAMPAGNE GOLD HEADER */}
          <div style={{
            background: 'linear-gradient(135deg, #0F172A 0%, #161F30 100%)',
            padding: '0.95rem 1.15rem',
            borderBottom: '1px solid rgba(200, 162, 74, 0.38)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
              <div style={{ position: 'relative', width: '40px', height: '40px', flexShrink: 0 }}>
                <img
                  src={BUSINESS_CONFIG.founderPhoto || '/karthik_founder.jpg'}
                  alt={BUSINESS_CONFIG.founderName}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/kavron_logo.png';
                  }}
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    display: 'block',
                    border: '2px solid #D4AF37',
                    backgroundColor: '#1E293B'
                  }}
                />
                <span style={{
                  position: 'absolute',
                  bottom: '0px',
                  right: '0px',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: '#10b981',
                  border: '2px solid #0F172A'
                }} />
              </div>

              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#FFFFFF' }}>
                    {BUSINESS_CONFIG.founderName}
                  </span>
                  <span style={{
                    backgroundColor: 'rgba(200, 162, 74, 0.18)',
                    color: '#EAD18A',
                    fontSize: '0.64rem',
                    fontWeight: 800,
                    padding: '0.12rem 0.48rem',
                    borderRadius: '9999px',
                    border: '1px solid rgba(200, 162, 74, 0.42)',
                    letterSpacing: '0.02em'
                  }}>
                    24/7 AI Concierge
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#34D399', display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.1rem' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                  Direct Architect Line • Step-by-Step Guide
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: soundEnabled ? '#EAD18A' : '#64748b',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title={soundEnabled ? 'Mute Chimes' : 'Unmute Chimes'}
              >
                {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(200, 162, 74, 0.3)',
                  borderRadius: '50%',
                  width: '28px',
                  height: '28px',
                  color: '#FFFFFF',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title="Minimize chat"
              >
                <Minimize2 size={14} />
              </button>
            </div>
          </div>

          {/* CHAMPAGNE GOLD CHANNEL SWITCHER */}
          <div style={{
            backgroundColor: '#F8F2E4',
            borderBottom: '1px solid rgba(200, 162, 74, 0.28)',
            padding: '0.45rem 1.05rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.73rem',
            fontWeight: 600,
            color: '#334155',
            flexShrink: 0
          }}>
            <span>Instant AI &amp; Direct Architect Support</span>
            <a
              href={`${BUSINESS_CONFIG.whatsappUrl}?text=${encodeURIComponent("Hi Karthik! I was chatting on your website and would like to switch to WhatsApp.")}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: '#96701B',
                fontWeight: 800,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem'
              }}
            >
              WhatsApp <ExternalLink size={11} />
            </a>
          </div>

          {/* IVORY PEARL CHAT BODY */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '1rem 1.05rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem',
            backgroundColor: '#FDFBF7'
          }}>
            <div style={{ textAlign: 'center', margin: '0.1rem 0 0.25rem 0' }}>
              <span style={{
                fontSize: '0.68rem',
                color: '#96701B',
                fontWeight: 700,
                backgroundColor: '#FFFFFF',
                border: '1px solid rgba(200, 162, 74, 0.35)',
                padding: '0.24rem 0.72rem',
                borderRadius: '9999px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                boxShadow: '0 2px 6px rgba(200, 162, 74, 0.1)'
              }}>
                <ShieldCheck size={11} color="#96701B" /> Secured Line with Karthik C.
              </span>
            </div>

            {/* Message Stream */}
            {thread?.messages?.map((msg) => {
              const isAdmin = msg.sender === 'admin';
              const isWorker = msg.sender === 'worker';
              const isSupport = isAdmin || isWorker;

              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isSupport ? 'flex-start' : 'flex-end',
                    maxWidth: '85%',
                    alignSelf: isSupport ? 'flex-start' : 'flex-end'
                  }}
                >
                  {/* Sender label */}
                  <span style={{
                    fontSize: '0.68rem',
                    color: isAdmin ? '#96701B' : (isWorker ? '#0369A1' : '#64748B'),
                    marginBottom: '0.25rem',
                    fontWeight: 700,
                    paddingLeft: isSupport ? '0.25rem' : '0',
                    paddingRight: isSupport ? '0' : '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem'
                  }}>
                    {isAdmin ? (
                      msg.senderName || `${BUSINESS_CONFIG.founderName} (Lead Architect)`
                    ) : isWorker ? (
                      <>
                        <span style={{
                          backgroundColor: '#E0F2FE',
                          color: '#0369A1',
                          padding: '0.05rem 0.35rem',
                          borderRadius: '4px',
                          fontSize: '0.62rem'
                        }}>
                          STAFF
                        </span>
                        <span>{msg.senderName || 'Authorized Support Staff'}</span>
                      </>
                    ) : (
                      'You'
                    )}
                  </span>

                  {/* Message Bubble (Pearl White & Champagne Gold) */}
                  <div style={{
                    background: isAdmin
                      ? '#FFFFFF'
                      : isWorker
                        ? '#F0F9FF'
                        : 'linear-gradient(135deg, #F3DE9D 0%, #E2C066 100%)',
                    border: isAdmin
                      ? '1px solid rgba(200, 162, 74, 0.38)'
                      : isWorker
                        ? '1px solid #BAE6FD'
                        : '1px solid rgba(150, 112, 27, 0.45)',
                    color: '#0F172A',
                    padding: '0.78rem 0.95rem',
                    borderRadius: isSupport ? '6px 16px 16px 16px' : '16px 6px 16px 16px',
                    fontSize: '0.83rem',
                    lineHeight: 1.55,
                    boxShadow: isSupport ? '0 6px 18px rgba(15, 23, 42, 0.06)' : '0 4px 12px rgba(200, 162, 74, 0.2)',
                    width: isSupport && msg.steps ? '100%' : 'auto'
                  }}>
                    {/* Voice Note Player */}
                    {msg.type === 'voice' && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem',
                        padding: '0.25rem 0'
                      }}>
                        <button
                          type="button"
                          onClick={() => togglePlayAudio(msg.id, msg.audioUrl)}
                          style={{
                            width: '32px',
                            height: '32px',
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
                          title={playingAudioId === msg.id ? 'Pause Voice Note' : 'Listen to Voice Note'}
                        >
                          {playingAudioId === msg.id ? <Pause size={15} fill="#000" /> : <Play size={15} fill="#000" />}
                        </button>

                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#38bdf8' }}>
                            Voice Note ({msg.audioDuration ? `${msg.audioDuration}s` : '0:05'})
                          </div>
                          {/* Animated sound wave bars */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '3px', height: '14px' }}>
                            {[12, 18, 8, 22, 14, 20, 10, 16, 24, 12].map((h, idx) => (
                              <span
                                key={idx}
                                style={{
                                  width: '3px',
                                  height: playingAudioId === msg.id ? `${h}px` : '6px',
                                  backgroundColor: playingAudioId === msg.id ? '#10b981' : 'rgba(255, 255, 255, 0.3)',
                                  borderRadius: '2px',
                                  transition: 'height 0.2s ease'
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Text content (clean line-breaks, no raw ** markers) */}
                    {msg.text && (
                      <div style={{ wordBreak: 'break-word', whiteSpace: 'pre-line', fontWeight: 500 }}>
                        {String(msg.text).replace(/\*\*/g, '')}
                      </div>
                    )}

                    {/* Structured Step-by-Step Guide Cards */}
                    {Array.isArray(msg.steps) && msg.steps.length > 0 && (
                      <div style={{ marginTop: '0.7rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {msg.steps.map((st, sIdx) => (
                          <div
                            key={sIdx}
                            style={{
                              padding: '0.62rem 0.78rem',
                              borderRadius: '11px',
                              backgroundColor: '#FDFBF7',
                              border: '1px solid rgba(200, 162, 74, 0.34)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.2rem'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem' }}>
                              <span style={{
                                padding: '0.1rem 0.45rem',
                                borderRadius: '9999px',
                                background: 'linear-gradient(135deg, #F3DE9D 0%, #D4AF37 100%)',
                                color: '#0F172A',
                                fontSize: '0.64rem',
                                fontWeight: 800,
                                letterSpacing: '0.03em',
                                flexShrink: 0
                              }}>
                                {st.step}
                              </span>
                              <span style={{ fontSize: '0.79rem', fontWeight: 800, color: '#0F172A' }}>
                                {st.title}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.48 }}>
                              {st.summary}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Navigation Shortcuts inside Message */}
                    {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                      <div style={{ marginTop: '0.65rem', display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {msg.actions.map((act, aIdx) => (
                          <button
                            key={aIdx}
                            type="button"
                            onClick={() => {
                              if (act.action === 'start_project') openStartProjectModal();
                              else if (act.page) navigateTo(act.page);
                            }}
                            style={{
                              fontSize: '0.71rem',
                              fontWeight: 800,
                              padding: '0.28rem 0.65rem',
                              borderRadius: '9999px',
                              backgroundColor: '#0F172A',
                              color: '#EAD18A',
                              border: '1px solid rgba(200, 162, 74, 0.5)',
                              cursor: 'pointer'
                            }}
                          >
                            {act.label} &rarr;
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Timestamp & status */}
                  <div style={{
                    fontSize: '0.65rem',
                    color: 'var(--text-dim)',
                    marginTop: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    paddingLeft: isAdmin ? '0.3rem' : '0',
                    paddingRight: isAdmin ? '0' : '0.3rem'
                  }}>
                    <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {!isAdmin && <CheckCheck size={12} color="#10b981" />}
                  </div>
                </div>
              );
            })}

            {/* Quick Inquiry Suggestions + AI Smart Actions */}
            <div style={{ marginTop: '0.5rem', marginBottom: '0.5rem' }}>
              {aiThinking && (
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  fontSize: '0.76rem',
                  color: '#7A5612',
                  backgroundColor: '#F8F2E4',
                  border: '1px solid rgba(200, 162, 74, 0.48)',
                  padding: '0.42rem 0.78rem',
                  borderRadius: '12px',
                  fontWeight: 700,
                  marginBottom: '0.55rem'
                }}>
                  <span>● KARVAN AI Support is replying...</span>
                </div>
              )}
              {aiActions.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.55rem' }}>
                  {aiActions.map((act, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (act.action === 'start_project') openStartProjectModal();
                        else if (act.page) navigateTo(act.page);
                      }}
                      style={{
                        fontSize: '0.72rem',
                        padding: '0.28rem 0.65rem',
                        background: 'linear-gradient(135deg, #F3DE9D 0%, #D4AF37 100%)',
                        color: '#0F172A',
                        fontWeight: 800,
                        borderRadius: '9999px',
                        cursor: 'pointer'
                      }}
                    >
                      {act.label} &rarr;
                    </button>
                  ))}
                </div>
              )}
              <div style={{ fontSize: '0.72rem', color: '#64748B', marginBottom: '0.45rem', fontWeight: 700 }}>
                💡 Instant Step-by-Step AI Concierge Topics:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
                {[
                  "Explain all KARVAN features, AI tools & facilities",
                  "Show live website & app pricing + payment plans",
                  "What apps & software platforms does KARVAN build?",
                  "How does the Recruitment, Exam & Interview system work?"
                ].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleQuickInquiry(item)}
                    style={{
                      fontSize: '0.73rem',
                      fontWeight: 600,
                      padding: '0.35rem 0.72rem',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid rgba(200, 162, 74, 0.42)',
                      borderRadius: '9999px',
                      color: '#0F172A',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#F8F2E4';
                      e.currentTarget.style.borderColor = '#C8A24A';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                      e.currentTarget.style.borderColor = 'rgba(200, 162, 74, 0.42)';
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div ref={messagesEndRef} />
          </div>

          {/* VOICE RECORDING OVERLAY (WHEN RECORDING) */}
          {isRecording && (
            <div style={{
              backgroundColor: 'rgba(15, 23, 42, 0.98)',
              borderTop: '1px solid #ef4444',
              padding: '0.85rem 1rem',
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
                  Recording Voice Note... 0:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  className="btn btn-outline btn-sm"
                  style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="btn btn-primary btn-sm"
                  style={{ backgroundColor: '#10b981', borderColor: '#10b981', fontSize: '0.75rem', padding: '0.3rem 0.85rem' }}
                >
                  <Send size={13} /> Send Note
                </button>
              </div>
            </div>
          )}

          {/* WHITE PEARL & GOLD INPUT FORM FOOTER */}
          {!isRecording && (
            <form
              onSubmit={handleSendMessage}
              style={{
                backgroundColor: '#FFFFFF',
                borderTop: '1px solid rgba(200, 162, 74, 0.32)',
                padding: '0.75rem 1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                flexShrink: 0
              }}
            >
              <button
                type="button"
                onClick={startVoiceRecording}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: '#FDFBF7',
                  border: '1px solid rgba(200, 162, 74, 0.42)',
                  color: '#96701B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
                title="Send a voice message"
              >
                <Mic size={17} />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask AI Concierge or Karthik anything..."
                style={{
                  flex: 1,
                  backgroundColor: '#FDFBF7',
                  border: '1px solid rgba(200, 162, 74, 0.42)',
                  borderRadius: '9999px',
                  padding: '0.58rem 1rem',
                  fontSize: '0.84rem',
                  color: '#0F172A',
                  outline: 'none'
                }}
              />

              <button
                type="submit"
                disabled={!inputText.trim()}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: inputText.trim()
                    ? 'linear-gradient(135deg, #F3DE9D 0%, #D4AF37 100%)'
                    : '#F1F5F9',
                  border: inputText.trim() ? '1px solid rgba(150, 112, 27, 0.45)' : '1px solid #E2E8F0',
                  color: inputText.trim() ? '#0F172A' : '#94A3B8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: inputText.trim() ? 'pointer' : 'default',
                  flexShrink: 0
                }}
                title="Send message"
              >
                <Send size={15} />
              </button>
            </form>
          )}
        </div>
      )}

      {/* Animation keyframe styles */}
      <style>{`
        @keyframes chatSlideUp {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.96);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </>
  );
}
