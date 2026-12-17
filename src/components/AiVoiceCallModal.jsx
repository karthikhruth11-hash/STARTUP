import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, 
  PhoneOff, 
  PhoneIncoming,
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Globe, 
  Sparkles, 
  X, 
  Minimize2, 
  Maximize2, 
  CheckCircle2, 
  AlertCircle, 
  Send, 
  MessageSquare, 
  ShieldCheck, 
  Clock, 
  Bot,
  User,
  Headphones
} from 'lucide-react';
import { 
  SUPPORTED_LANGUAGES, 
  MULTILINGUAL_SCRIPTS, 
  processCustomerVoiceQuery, 
  telephonyAudio, 
  saveVoiceCallLog, 
  VoiceRecognitionClient, 
  speakMultilingualText, 
  stopSpeaking 
} from '../utils/aiVoiceAgentService';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { apiRequest } from '../utils/apiClient';

/**
 * ============================================================================
 * KAVRON • ULTRA-PREMIUM AI VOICE CALL MODAL & TELEPHONY SIMULATOR
 * ============================================================================
 * 
 * Supports:
 * - Outbound Automated First-Registration Onboarding Call
 * - Inbound Customer Call to Dedicated Helpline (+91 91771 64536)
 * - DTMF Keypad (1: Telugu, 2: Hindi, 3: English) with real dual-tones
 * - Live Waveform Visualizer
 * - Real-time Speech-to-Text & Text-to-Speech
 * - Full transcript recording into permanent Admin database
 */

export default function AiVoiceCallModal({
  callSession,
  onClose,
  onCallCompleted,
  currentUser
}) {
  if (!callSession) return null;

  const {
    id: callId = `call_${Date.now()}`,
    type = 'outbound_onboarding', // 'outbound_onboarding' | 'inbound_support'
    customerName = currentUser?.name || 'Valued Customer',
    customerPhone = currentUser?.phone || BUSINESS_CONFIG.phone,
    customerId = currentUser?.id || 'guest',
    initiatedAt = new Date().toISOString()
  } = callSession;

  // Call Lifecycle States:
  // 'incoming' (for outbound auto-call ringing user's phone) | 'dialing' | 'connected' | 'ended'
  const [callState, setCallState] = useState(type === 'outbound_onboarding' ? 'incoming' : 'dialing');
  const [selectedLanguage, setSelectedLanguage] = useState(null); // 'te' | 'hi' | 'en'
  const [isDtmfMenuOpen, setIsDtmfMenuOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeSpeechText, setActiveSpeechText] = useState('');
  const [manualQueryInput, setManualQueryInput] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [transcripts, setTranscripts] = useState([]);
  const [optedOut, setOptedOut] = useState(false);

  // References
  const timerRef = useRef(null);
  const recognitionRef = useRef(null);
  const transcriptsEndRef = useRef(null);
  const callRecordRef = useRef({
    id: callId,
    type,
    customerName,
    customerPhone,
    customerId,
    initiatedAt,
    completedAt: null,
    durationSeconds: 0,
    language: 'en',
    status: 'initiated',
    optedOut: false,
    dtmfPressed: [],
    transcript: []
  });

  // Scroll transcripts to bottom
  useEffect(() => {
    if (transcriptsEndRef.current) {
      transcriptsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcripts]);

  // Sync ref with state
  useEffect(() => {
    callRecordRef.current.durationSeconds = durationSeconds;
    callRecordRef.current.transcript = transcripts;
    callRecordRef.current.language = selectedLanguage || 'en';
    callRecordRef.current.optedOut = optedOut;
  }, [durationSeconds, transcripts, selectedLanguage, optedOut]);

  // Initial Ringing Audio Simulation
  useEffect(() => {
    if (callState === 'incoming' || callState === 'dialing') {
      telephonyAudio.playRingbackTone(2.8);
      const ringInterval = setInterval(() => {
        telephonyAudio.playRingbackTone(2.8);
      }, 3500);

      // Auto-connect inbound call after 2 rings for smooth experience
      let autoConnectTimer = null;
      if (type === 'inbound_support') {
        autoConnectTimer = setTimeout(() => {
          handleAnswerCall();
        }, 2200);
      }

      return () => {
        clearInterval(ringInterval);
        if (autoConnectTimer) clearTimeout(autoConnectTimer);
      };
    }
  }, [callState, type]);

  // Call duration timer
  useEffect(() => {
    if (callState === 'connected') {
      timerRef.current = setInterval(() => {
        setDurationSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState]);

  // Initialize Speech Recognition once connected
  useEffect(() => {
    if (callState === 'connected') {
      const locale = selectedLanguage ? SUPPORTED_LANGUAGES[
        selectedLanguage === 'te' ? 1 : selectedLanguage === 'hi' ? 2 : 3
      ].locale : 'en-US';

      recognitionRef.current = new VoiceRecognitionClient(
        (recognizedText) => {
          if (!isMuted && !isAiSpeaking && recognizedText.trim()) {
            handleCustomerSpokenInput(recognizedText);
          }
        },
        (error) => {
          console.warn('Voice STT warning:', error);
        }
      );

      if (recognitionRef.current.isSupported()) {
        recognitionRef.current.start(locale);
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [callState]);

  // Update STT language when customer changes language
  useEffect(() => {
    if (recognitionRef.current && selectedLanguage) {
      const locale = selectedLanguage === 'te' ? 'te-IN' : selectedLanguage === 'hi' ? 'hi-IN' : 'en-US';
      recognitionRef.current.setLanguage(locale);
    }
  }, [selectedLanguage]);

  // Clean up speech synthesis on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Answer call
  const handleAnswerCall = () => {
    telephonyAudio.playConnectedChime();
    setCallState('connected');
    callRecordRef.current.status = 'connected';
    saveVoiceCallLog(callRecordRef.current);

    // Initial DTMF Voice Prompt
    setTimeout(() => {
      promptDtmfLanguageSelection();
    }, 600);
  };

  // Reject / Decline call
  const handleDeclineCall = () => {
    telephonyAudio.playDisconnectChime();
    setCallState('ended');
    callRecordRef.current.status = 'rejected';
    callRecordRef.current.completedAt = new Date().toISOString();
    saveVoiceCallLog(callRecordRef.current);

    if (onCallCompleted) {
      onCallCompleted({ ...callRecordRef.current, status: 'rejected' });
    }
    setTimeout(() => {
      if (onClose) onClose();
    }, 1200);
  };

  // Play DTMF Prompt
  const promptDtmfLanguageSelection = () => {
    setIsDtmfMenuOpen(true);
    const initialPrompt = MULTILINGUAL_SCRIPTS.dtmfMenu.en;
    speakAgentText(initialPrompt, 'en', 'Language Selection Prompt (DTMF 1: Telugu, 2: Hindi, 3: English)');
  };

  // Agent speaks a text utterance
  const speakAgentText = (text, langCode = 'en', metadataNote = '') => {
    setIsAiSpeaking(true);
    setActiveSpeechText(text);

    // Append to transcript
    const newEntry = {
      sender: 'agent',
      speakerName: 'KAVRON AI Voice Agent',
      text,
      language: langCode,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      note: metadataNote
    };
    setTranscripts(prev => [...prev, newEntry]);

    // Speak aloud using Web Speech API
    speakMultilingualText(text, langCode, () => {
      setIsAiSpeaking(false);
      setActiveSpeechText('');
    });
  };

  // Handle DTMF Selection (1: Telugu, 2: Hindi, 3: English)
  const handleDtmfInput = (digit) => {
    telephonyAudio.playDtmfTone(digit);
    callRecordRef.current.dtmfPressed.push({ digit, timestamp: new Date().toISOString() });

    let langKey = 'en';
    if (digit === '1') langKey = 'te';
    else if (digit === '2') langKey = 'hi';
    else if (digit === '3') langKey = 'en';

    setSelectedLanguage(langKey);
    setIsDtmfMenuOpen(false);

    // Record user DTMF action in transcript
    const langObj = Object.values(SUPPORTED_LANGUAGES).find(l => l.code === langKey);
    setTranscripts(prev => [
      ...prev,
      {
        sender: 'customer',
        speakerName: customerName,
        text: `[DTMF Key ${digit} Pressed: Selected ${langObj?.name} (${langObj?.nativeName})]`,
        language: langKey,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      }
    ]);

    // Speak personalized welcome greeting in selected language
    setTimeout(() => {
      const greeting = MULTILINGUAL_SCRIPTS.welcomeGreeting[langKey](customerName);
      const intro = MULTILINGUAL_SCRIPTS.businessIntro[langKey];
      const combined = `${greeting} ${intro}`;
      speakAgentText(combined, langKey, `Personalized Onboarding Introduction in ${langObj?.name}`);
    }, 400);
  };

  // Handle Customer Spoken or Typed Input (Live Human-Like Ollama Support + Local Fallbacks)
  const handleCustomerSpokenInput = async (userInput) => {
    if (!userInput || !userInput.trim()) return;
    const cleanText = userInput.trim();

    // Check if user spoke a DTMF number or language name while in menu
    if (!selectedLanguage) {
      if (cleanText.includes('1') || cleanText.toLowerCase().includes('telugu') || cleanText.includes('తెలుగు')) {
        handleDtmfInput('1');
        return;
      }
      if (cleanText.includes('2') || cleanText.toLowerCase().includes('hindi') || cleanText.includes('हिन्दी')) {
        handleDtmfInput('2');
        return;
      }
      if (cleanText.includes('3') || cleanText.toLowerCase().includes('english')) {
        handleDtmfInput('3');
        return;
      }
    }

    const currentLang = selectedLanguage || 'en';

    // Append customer speech to transcript
    setTranscripts(prev => [
      ...prev,
      {
        sender: 'customer',
        speakerName: customerName,
        text: cleanText,
        language: currentLang,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      }
    ]);

    // Handle explicit telephony actions (opt-out / end-call) immediately
    const localResult = processCustomerVoiceQuery(cleanText, currentLang, customerName);

    if (localResult.action === 'opt_out') {
      setOptedOut(true);
      callRecordRef.current.optedOut = true;
      callRecordRef.current.status = 'opted_out';
      speakAgentText(localResult.response, currentLang, 'Opt-Out Acknowledged');
      setTimeout(() => {
        handleEndCall('opted_out');
      }, 5500);
      return;
    }

    if (localResult.action === 'end_call') {
      speakAgentText(localResult.response, currentLang, 'Closing Goodbye');
      setTimeout(() => {
        handleEndCall('completed');
      }, 4000);
      return;
    }

    // Query live Ollama Human Customer Support AI with 14s timeout & local fallback
    const controller = new AbortController();
    const voiceTimer = setTimeout(() => controller.abort(), 14000);
    try {
      const history = transcripts
        .slice(-6)
        .filter((t) => t && typeof t.text === 'string' && t.text.trim())
        .map((t) => ({
          role: t.sender === 'customer' ? 'user' : 'assistant',
          content: t.text
        }));

      const res = await apiRequest('/api/public/ai-concierge', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          message: cleanText,
          history,
          channel: 'customer_support',
          language: currentLang,
          threadId: callRecordRef.current?.id || 'voice_support_call',
          customerName
        })
      });

      if (res?.responded && res?.reply) {
        const intentLabel = res?.llmEngine?.provider === 'ollama'
          ? `Ollama Human Support (${res.detectedIntent || 'Live'})`
          : (res.detectedIntent || localResult.intent);
        speakAgentText(res.reply, currentLang, intentLabel);
        return;
      }
    } catch {
      // Fall back cleanly to multilingual voice script if backend unavailable or timed out
    } finally {
      clearTimeout(voiceTimer);
    }

    speakAgentText(localResult.response, currentLang, localResult.intent);
  };

  // Submit manual typed input
  const handleSendManualQuery = (e) => {
    if (e) e.preventDefault();
    if (!manualQueryInput.trim()) return;
    const text = manualQueryInput.trim();
    setManualQueryInput('');
    handleCustomerSpokenInput(text);
  };

  // End Call
  const handleEndCall = (finalStatus = 'completed') => {
    stopSpeaking();
    telephonyAudio.playDisconnectChime();
    setCallState('ended');

    if (timerRef.current) clearInterval(timerRef.current);
    if (recognitionRef.current) recognitionRef.current.stop();

    const finalizedRecord = {
      ...callRecordRef.current,
      completedAt: new Date().toISOString(),
      durationSeconds,
      status: optedOut ? 'opted_out' : finalStatus,
      language: selectedLanguage || 'en',
      transcript: transcripts
    };

    saveVoiceCallLog(finalizedRecord);

    if (onCallCompleted) {
      onCallCompleted(finalizedRecord);
    }
  };

  // Format call duration
  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  // =========================================================================
  // MINIMIZED FLOATING PILL (Allows user to keep browsing while on call)
  // =========================================================================
  if (isMinimized) {
    return (
      <div 
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 9999,
          backgroundColor: '#0a0d14',
          border: '1px solid rgba(59, 130, 246, 0.4)',
          borderRadius: '50px',
          padding: '0.65rem 1.25rem',
          boxShadow: '0 12px 35px rgba(0, 0, 0, 0.6), 0 0 20px rgba(59, 130, 246, 0.25)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          cursor: 'pointer',
          backdropFilter: 'blur(16px)'
        }}
        onClick={() => setIsMinimized(false)}
      >
        <div style={{
          width: '10px',
          height: '10px',
          borderRadius: '50%',
          backgroundColor: isAiSpeaking ? '#10b981' : '#3b82f6',
          boxShadow: `0 0 10px ${isAiSpeaking ? '#10b981' : '#3b82f6'}`,
          animation: 'pulse 1.5s infinite'
        }} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fff' }}>
            {type === 'outbound_onboarding' ? 'AI Onboarding Call' : 'Support Helpline'}
          </span>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
            {formatTime(durationSeconds)} • {selectedLanguage ? SUPPORTED_LANGUAGES[selectedLanguage === 'te' ? 1 : selectedLanguage === 'hi' ? 2 : 3]?.nativeName : 'Menu'}
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsMinimized(false);
          }}
          style={{
            background: 'none',
            border: 'none',
            color: '#cbd5e1',
            padding: '4px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center'
          }}
          title="Maximize Call Window"
        >
          <Maximize2 size={16} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleEndCall('completed');
          }}
          style={{
            background: '#ef4444',
            border: 'none',
            color: '#fff',
            borderRadius: '50%',
            width: '28px',
            height: '28px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          title="End Call"
        >
          <PhoneOff size={14} />
        </button>
      </div>
    );
  }

  // =========================================================================
  // MASTER FULL-SCREEN / MODAL TELEPHONY VIEW
  // =========================================================================
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(3, 7, 18, 0.88)',
      backdropFilter: 'blur(12px)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
      animation: 'fadeIn 0.25s ease-out'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '460px',
        backgroundColor: '#070b14',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '28px',
        overflow: 'hidden',
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.75), 0 0 40px rgba(59, 130, 246, 0.15)',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative'
      }}>
        
        {/* Top Window Bar */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.9rem 1.25rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
          backgroundColor: 'rgba(255, 255, 255, 0.02)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: callState === 'connected' ? '#10b981' : '#f59e0b',
              boxShadow: `0 0 8px ${callState === 'connected' ? '#10b981' : '#f59e0b'}`
            }} />
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8', letterSpacing: '0.5px' }}>
              {type === 'outbound_onboarding' ? 'AUTOMATED FIRST-REGISTRATION CALL' : 'DEDICATED BUSINESS HELPLINE'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {callState === 'connected' && (
              <button
                onClick={() => setIsMinimized(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Minimize Call to Floating Pill"
              >
                <Minimize2 size={16} />
              </button>
            )}
            <button
              onClick={() => {
                if (callState === 'connected') {
                  handleEndCall('abandoned');
                } else {
                  handleDeclineCall();
                }
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center'
              }}
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* =================================================================
            VIEW 1: INCOMING CALL SCREEN (Automated First Onboarding Call)
           ================================================================= */}
        {callState === 'incoming' && (
          <div style={{
            padding: '2.5rem 1.5rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}>
            <div style={{
              width: '90px',
              height: '90px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1.5rem',
              boxShadow: '0 0 35px rgba(59, 130, 246, 0.45)',
              animation: 'bounce 1.5s infinite'
            }}>
              <PhoneIncoming size={42} color="#fff" />
            </div>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.3rem 0.75rem',
              borderRadius: '20px',
              backgroundColor: 'rgba(59, 130, 246, 0.12)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              marginBottom: '0.75rem'
            }}>
              <ShieldCheck size={14} color="#60a5fa" />
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#93c5fd' }}>
                Verified Official KAVRON Telephony
              </span>
            </div>

            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', marginBottom: '0.25rem' }}>
              KAVRON AI Voice Agent
            </h2>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.2rem' }}>
              Automated First-Registration Onboarding Call
            </p>
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1.5rem' }}>
              Calling: {customerName} ({customerPhone})
            </p>

            <div style={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              borderRadius: '14px',
              padding: '0.9rem',
              width: '100%',
              marginBottom: '2rem',
              textAlign: 'left'
            }}>
              <p style={{ fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.5, margin: 0 }}>
                💡 <strong>Why are you receiving this call?</strong> You just completed your first successful registration! Our multilingual AI agent calls once to explain our bespoke services, pricing, and answer any questions in Telugu, Hindi, or English.
              </p>
            </div>

            {/* Answer / Decline Action Buttons */}
            <div style={{ display: 'flex', gap: '2.5rem', alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                <button
                  onClick={handleDeclineCall}
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    backgroundColor: '#ef4444',
                    border: 'none',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 8px 25px rgba(239, 68, 68, 0.4)',
                    transition: 'transform 0.15s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
                  onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  title="Decline Call"
                >
                  <PhoneOff size={26} />
                </button>
                <span style={{ fontSize: '0.75rem', color: '#ef4444', fontWeight: 600 }}>Decline</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                <button
                  onClick={handleAnswerCall}
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '50%',
                    backgroundColor: '#10b981',
                    border: 'none',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 8px 25px rgba(16, 185, 129, 0.45)',
                    transition: 'transform 0.15s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
                  onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  title="Answer Onboarding Call"
                >
                  <Phone size={28} />
                </button>
                <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>Answer</span>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            VIEW 2: DIALING SCREEN (For Inbound Call to +91 91771 64536)
           ================================================================= */}
        {callState === 'dialing' && (
          <div style={{
            padding: '2.5rem 1.5rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}>
            <div style={{
              width: '84px',
              height: '84px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1.25rem',
              boxShadow: '0 0 30px rgba(139, 92, 246, 0.4)',
              animation: 'pulse 1.8s infinite'
            }}>
              <Phone size={36} color="#fff" />
            </div>

            <span style={{ fontSize: '0.75rem', color: '#a78bfa', fontWeight: 600, letterSpacing: '0.5px' }}>
              CONNECTING TO SECURE TELEPHONY...
            </span>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff', margin: '0.35rem 0 0.2rem' }}>
              KAVRON Business Support
            </h2>
            <p style={{ fontSize: '0.9rem', color: '#38bdf8', fontWeight: 700, marginBottom: '1.5rem' }}>
              {BUSINESS_CONFIG.phone}
            </p>

            <p style={{ fontSize: '0.78rem', color: '#94a3b8', maxWidth: '320px', marginBottom: '2rem' }}>
              Routing your call to our automated multilingual AI assistant. Telugu, Hindi, and English support available.
            </p>

            <button
              onClick={() => handleEndCall('cancelled')}
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                backgroundColor: '#ef4444',
                border: 'none',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 6px 20px rgba(239, 68, 68, 0.4)'
              }}
            >
              <PhoneOff size={24} />
            </button>
            <span style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.5rem', fontWeight: 600 }}>Cancel</span>
          </div>
        )}

        {/* =================================================================
            VIEW 3: CONNECTED CALL SCREEN (Interactive Conversation)
           ================================================================= */}
        {callState === 'connected' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '560px' }}>
            
            {/* Call Header / Caller Bar */}
            <div style={{
              padding: '1rem 1.25rem',
              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 15px rgba(37, 99, 235, 0.35)'
                }}>
                  <Bot size={22} color="#fff" />
                </div>
                <div>
                  <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#fff', margin: 0 }}>
                    KAVRON AI Voice Agent
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem' }}>
                    <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>
                      ● Connected ({formatTime(durationSeconds)})
                    </span>
                    {selectedLanguage && (
                      <span style={{
                        fontSize: '0.68rem',
                        padding: '0.1rem 0.45rem',
                        borderRadius: '10px',
                        backgroundColor: 'rgba(59, 130, 246, 0.2)',
                        color: '#93c5fd',
                        fontWeight: 600
                      }}>
                        {SUPPORTED_LANGUAGES[selectedLanguage === 'te' ? 1 : selectedLanguage === 'hi' ? 2 : 3]?.nativeName}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Language Switcher Dropdown */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {['te', 'hi', 'en'].map(code => (
                  <button
                    key={code}
                    onClick={() => {
                      const num = code === 'te' ? '1' : code === 'hi' ? '2' : '3';
                      handleDtmfInput(num);
                    }}
                    style={{
                      padding: '0.25rem 0.5rem',
                      borderRadius: '8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: selectedLanguage === code ? '1px solid #3b82f6' : '1px solid rgba(255, 255, 255, 0.1)',
                      backgroundColor: selectedLanguage === code ? '#1e3a8a' : 'rgba(255, 255, 255, 0.04)',
                      color: selectedLanguage === code ? '#fff' : '#94a3b8'
                    }}
                  >
                    {code === 'te' ? 'తెలుగు' : code === 'hi' ? 'हिन्दी' : 'EN'}
                  </button>
                ))}
              </div>
            </div>

            {/* DTMF Menu Banner if Language Not Selected Yet */}
            {isDtmfMenuOpen && !selectedLanguage && (
              <div style={{
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
                borderBottom: '1px solid rgba(59, 130, 246, 0.2)',
                padding: '0.75rem 1rem',
                textAlign: 'center'
              }}>
                <span style={{ fontSize: '0.78rem', color: '#93c5fd', fontWeight: 600, display: 'block', marginBottom: '0.4rem' }}>
                  📞 Press or Click your Preferred Language:
                </span>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
                  <button
                    onClick={() => handleDtmfInput('1')}
                    style={{
                      padding: '0.4rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#2563eb',
                      border: 'none',
                      color: '#fff',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    1. తెలుగు (Telugu)
                  </button>
                  <button
                    onClick={() => handleDtmfInput('2')}
                    style={{
                      padding: '0.4rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#7c3aed',
                      border: 'none',
                      color: '#fff',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    2. हिन्दी (Hindi)
                  </button>
                  <button
                    onClick={() => handleDtmfInput('3')}
                    style={{
                      padding: '0.4rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#059669',
                      border: 'none',
                      color: '#fff',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    3. English
                  </button>
                </div>
              </div>
            )}

            {/* Audio Waveform & Status Visualizer */}
            <div style={{
              padding: '0.75rem 1rem',
              backgroundColor: 'rgba(0, 0, 0, 0.3)',
              borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                {isAiSpeaking ? (
                  <Volume2 size={16} color="#10b981" />
                ) : (
                  <Mic size={16} color="#3b82f6" />
                )}
                <span style={{ fontSize: '0.75rem', color: isAiSpeaking ? '#10b981' : '#38bdf8', fontWeight: 600 }}>
                  {isAiSpeaking ? 'AI Speaking...' : (isMuted ? 'Muted' : 'Listening for your voice...')}
                </span>
              </div>

              {/* Dynamic Waveform Simulation */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '3px', height: '18px' }}>
                {[0.4, 0.8, 1.2, 0.6, 0.9, 0.5, 0.85, 0.3].map((heightScale, idx) => (
                  <div
                    key={idx}
                    style={{
                      width: '3px',
                      height: isAiSpeaking ? `${Math.min(18, 4 + heightScale * 12)}px` : '4px',
                      backgroundColor: isAiSpeaking ? '#10b981' : '#3b82f6',
                      borderRadius: '2px',
                      transition: 'height 0.15s ease'
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Transcript Log Body */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem'
            }}>
              {transcripts.length === 0 ? (
                <div style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748b',
                  textAlign: 'center',
                  padding: '1rem'
                }}>
                  <Headphones size={32} style={{ opacity: 0.5, marginBottom: '0.5rem' }} />
                  <p style={{ fontSize: '0.82rem', margin: 0 }}>
                    Connecting audio stream...
                  </p>
                </div>
              ) : (
                transcripts.map((entry, idx) => {
                  const isAgent = entry.sender === 'agent';
                  return (
                    <div
                      key={idx}
                      style={{
                        alignSelf: isAgent ? 'flex-start' : 'flex-end',
                        maxWidth: '85%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isAgent ? 'flex-start' : 'flex-end'
                      }}
                    >
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        marginBottom: '0.2rem'
                      }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 600, color: isAgent ? '#38bdf8' : '#cbd5e1' }}>
                          {entry.speakerName}
                        </span>
                        <span style={{ fontSize: '0.62rem', color: '#64748b' }}>
                          {entry.timestamp}
                        </span>
                      </div>

                      <div style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: isAgent ? '4px 16px 16px 16px' : '16px 4px 16px 16px',
                        backgroundColor: isAgent ? 'rgba(30, 41, 59, 0.85)' : '#2563eb',
                        border: isAgent ? '1px solid rgba(255, 255, 255, 0.08)' : 'none',
                        color: '#fff',
                        fontSize: '0.8rem',
                        lineHeight: 1.45,
                        boxShadow: '0 2px 8px rgba(0,0,0,0.25)'
                      }}>
                        {entry.text}
                      </div>

                      {entry.note && (
                        <span style={{ fontSize: '0.6rem', color: '#64748b', marginTop: '0.15rem' }}>
                          ℹ️ {entry.note}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={transcriptsEndRef} />
            </div>

            {/* Quick Inquiry Chips */}
            <div style={{
              padding: '0.4rem 0.75rem',
              backgroundColor: 'rgba(255, 255, 255, 0.015)',
              borderTop: '1px solid rgba(255, 255, 255, 0.05)',
              display: 'flex',
              gap: '0.4rem',
              overflowX: 'auto',
              whiteSpace: 'nowrap'
            }}>
              {[
                { label: 'Website Pricing', query: 'What is the price of a website?' },
                { label: 'Mobile Apps', query: 'Tell me about mobile app development' },
                { label: 'SAGW AI', query: 'What is SAGW AI?' },
                { label: 'Founder Karthik', query: 'Who is founder Karthik?' },
                { label: 'Advance Policy', query: 'What is the advance payment policy?' },
                { label: 'Opt-Out', query: 'Please stop future automated calls' }
              ].map((chip, idx) => (
                <button
                  key={idx}
                  onClick={() => handleCustomerSpokenInput(chip.query)}
                  style={{
                    padding: '0.25rem 0.55rem',
                    borderRadius: '12px',
                    fontSize: '0.68rem',
                    backgroundColor: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Manual Typed Query Bar (Fallback for no-mic testing) */}
            <form
              onSubmit={handleSendManualQuery}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.75rem',
                borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                backgroundColor: 'rgba(255, 255, 255, 0.02)'
              }}
            >
              <input
                type="text"
                value={manualQueryInput}
                onChange={(e) => setManualQueryInput(e.target.value)}
                placeholder="Ask by typing or speak into your microphone..."
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(0, 0, 0, 0.35)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '16px',
                  padding: '0.45rem 0.75rem',
                  color: '#fff',
                  fontSize: '0.78rem',
                  outline: 'none'
                }}
              />
              <button
                type="submit"
                disabled={!manualQueryInput.trim()}
                style={{
                  backgroundColor: manualQueryInput.trim() ? '#3b82f6' : 'rgba(255, 255, 255, 0.05)',
                  border: 'none',
                  borderRadius: '14px',
                  color: '#fff',
                  padding: '0.45rem 0.75rem',
                  cursor: manualQueryInput.trim() ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <Send size={14} />
              </button>
            </form>

            {/* Bottom Telephony Control Bar */}
            <div style={{
              padding: '0.9rem 1.5rem',
              backgroundColor: '#05070d',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-around'
            }}>
              {/* Mic Mute / Unmute */}
              <button
                onClick={() => setIsMuted(!isMuted)}
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '50%',
                  backgroundColor: isMuted ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255, 255, 255, 0.06)',
                  border: isMuted ? '1px solid #ef4444' : '1px solid rgba(255, 255, 255, 0.12)',
                  color: isMuted ? '#ef4444' : '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
              >
                {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>

              {/* End Call Button */}
              <button
                onClick={() => handleEndCall('completed')}
                style={{
                  width: '58px',
                  height: '58px',
                  borderRadius: '50%',
                  backgroundColor: '#ef4444',
                  border: 'none',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 6px 20px rgba(239, 68, 68, 0.45)',
                  transition: 'transform 0.15s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.06)'}
                onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                title="End Call"
              >
                <PhoneOff size={24} />
              </button>

              {/* Stop Speaking / Interruption button */}
              <button
                onClick={() => {
                  stopSpeaking();
                  setIsAiSpeaking(false);
                }}
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#cbd5e1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title="Interrupt / Stop Agent Speaking"
              >
                <VolumeX size={20} />
              </button>
            </div>
          </div>
        )}

        {/* =================================================================
            VIEW 4: CALL ENDED SUMMARY SCREEN
           ================================================================= */}
        {callState === 'ended' && (
          <div style={{
            padding: '2.5rem 1.5rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}>
            <div style={{
              width: '68px',
              height: '68px',
              borderRadius: '50%',
              backgroundColor: optedOut ? '#f59e0b' : '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1rem',
              boxShadow: `0 0 25px ${optedOut ? 'rgba(245, 158, 11, 0.4)' : 'rgba(16, 185, 129, 0.4)'}`
            }}>
              <CheckCircle2 size={36} color="#fff" />
            </div>

            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff', marginBottom: '0.25rem' }}>
              {optedOut ? 'Call Ended • Opted Out' : 'Call Completed Successfully'}
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '1.25rem' }}>
              Duration: {formatTime(durationSeconds)} • Language: {selectedLanguage ? SUPPORTED_LANGUAGES[selectedLanguage === 'te' ? 1 : selectedLanguage === 'hi' ? 2 : 3]?.name : 'English'}
            </p>

            <div style={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '14px',
              padding: '1rem',
              width: '100%',
              marginBottom: '1.5rem',
              textAlign: 'left'
            }}>
              <p style={{ fontSize: '0.78rem', color: '#cbd5e1', margin: '0 0 0.4rem 0' }}>
                ✓ <strong>Admin Transcript Archived:</strong> All conversation turns and customer inquiries have been saved to the Admin Voice Logs Desk.
              </p>
              {type === 'outbound_onboarding' && (
                <p style={{ fontSize: '0.78rem', color: '#10b981', margin: 0 }}>
                  🔒 <strong>One-Time Guarantee:</strong> Your onboarding call status is permanently updated. Logging in or refreshing will never trigger this call again.
                </p>
              )}
            </div>

            <button
              onClick={() => {
                if (onClose) onClose();
              }}
              style={{
                padding: '0.65rem 1.8rem',
                borderRadius: '12px',
                backgroundColor: '#2563eb',
                border: 'none',
                color: '#fff',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Close Window
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
