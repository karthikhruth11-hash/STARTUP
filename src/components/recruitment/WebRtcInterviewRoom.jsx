import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Video,
  VideoOff,
  Volume2,
  Wifi
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

async function acquireResilientMedia({ audioDeviceId = '', videoDeviceId = '' } = {}) {
  const audioConstraint = {
    ...(audioDeviceId ? { deviceId: { exact: audioDeviceId } } : {}),
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  };
  const videoConstraint = {
    ...(videoDeviceId ? { deviceId: { exact: videoDeviceId } } : {}),
    width: { ideal: 1280, min: 320 },
    height: { ideal: 720, min: 240 },
    frameRate: { ideal: 30, max: 30 },
    facingMode: 'user'
  };

  if (!navigator.mediaDevices?.getUserMedia) {
    return { stream: null, hasAudio: false, hasVideo: false, warning: 'Browser mediaDevices API is not supported over insecure origins.' };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: audioConstraint });
    return { stream, hasAudio: stream.getAudioTracks().length > 0, hasVideo: stream.getVideoTracks().length > 0, warning: '' };
  } catch {
    try {
      const basic = await navigator.mediaDevices.getUserMedia({ video: true, audio: audioConstraint });
      return { stream: basic, hasAudio: basic.getAudioTracks().length > 0, hasVideo: basic.getVideoTracks().length > 0, warning: '' };
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ video: false, audio: audioConstraint });
        return {
          stream: audioOnly,
          hasAudio: audioOnly.getAudioTracks().length > 0,
          hasVideo: false,
          warning: 'Camera unavailable or busy in another app — connected cleanly with HD Microphone audio.'
        };
      } catch {
        return {
          stream: null,
          hasAudio: false,
          hasVideo: false,
          warning: 'Camera and microphone permissions are blocked in browser settings. You can still view/listen and switch devices below.'
        };
      }
    }
  }
}

export default function WebRtcInterviewRoom({ scheduleId, onClose, onInterviewEnded }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joinInfo, setJoinInfo] = useState(null);
  const [transportMode, setTransportMode] = useState('CONNECTING'); // WS | HTTPS_RELAY
  const [iceState, setIceState] = useState('new');
  const [admitted, setAdmitted] = useState(false);
  const [roomEnded, setRoomEnded] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [remoteMediaState, setRemoteMediaState] = useState({ mic: true, cam: true });
  const [recordingConsent, setRecordingConsent] = useState({ adminConsent: false, applicantConsent: false });
  const [myConsent, setMyConsent] = useState(false);
  const [mediaWarning, setMediaWarning] = useState('');
  const [devices, setDevices] = useState({ mics: [], cams: [] });
  const [selectedMicId, setSelectedMicId] = useState('');
  const [selectedCamId, setSelectedCamId] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const pcRef = useRef(null);
  const wsRef = useRef(null);
  const joinInfoRef = useRef(null);
  const myPeerIdRef = useRef(`peer-${Math.random().toString(36).slice(2, 10)}`);
  const pendingIceRef = useRef([]);
  const httpPollTimerRef = useRef(null);
  const lastSignalIdRef = useRef(0);
  const useHttpFallbackRef = useRef(false);
  const audioCtxRef = useRef(null);
  const micMeterTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const attachLocalPreview = useCallback((stream) => {
    if (localVideoRef.current && stream) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.muted = true;
      localVideoRef.current.play?.().catch(() => {});
    }
  }, []);

  const startMicLevelMonitor = useCallback((stream) => {
    if (micMeterTimerRef.current) clearInterval(micMeterTimerRef.current);
    try { audioCtxRef.current?.close(); } catch { /* ignore */ }
    if (!stream || stream.getAudioTracks().length === 0) {
      setMicLevel(0);
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      micMeterTimerRef.current = setInterval(() => {
        if (!mountedRef.current) return;
        analyser.getByteFrequencyData(buf);
        const avg = buf.reduce((a, b) => a + b, 0) / (buf.length || 1);
        setMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
      }, 140);
    } catch {
      // Ignore AudioContext blocks before gesture
    }
  }, []);

  const sendSignal = useCallback((payload) => {
    if (!useHttpFallbackRef.current && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return;
    }
    const info = joinInfoRef.current;
    if (info?.roomCode && info?.joinToken) {
      apiRequest('/api/rtc/signal', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: info.roomCode,
          token: info.joinToken,
          senderPeerId: myPeerIdRef.current,
          signalType: payload.type,
          payload: { ...payload, senderName: info.role }
        })
      }).catch(() => {});
    }
  }, []);

  const flushPendingIce = useCallback(async (pc) => {
    if (!pc || !pc.remoteDescription) return;
    while (pendingIceRef.current.length > 0) {
      const candidate = pendingIceRef.current.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidates
      }
    }
  }, []);

  const createPeerConnection = useCallback((iceServersInput, role, isAdmitted) => {
    if (pcRef.current) {
      try { pcRef.current.close(); } catch { /* ignore */ }
    }
    pendingIceRef.current = [];
    const list = Array.isArray(iceServersInput) ? iceServersInput : (iceServersInput?.iceServers || []);
    const pc = new RTCPeerConnection({ iceServers: list, iceCandidatePoolSize: 4 });
    pcRef.current = pc;

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.ontrack = (event) => {
      let targetStream = event.streams?.[0];
      if (!targetStream) {
        if (!remoteStreamRef.current) remoteStreamRef.current = new MediaStream();
        remoteStreamRef.current.addTrack(event.track);
        targetStream = remoteStreamRef.current;
      }
      if (remoteVideoRef.current && targetStream) {
        remoteVideoRef.current.srcObject = targetStream;
        remoteVideoRef.current.muted = false;
        remoteVideoRef.current.volume = 1.0;
        remoteVideoRef.current.play?.()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
        setRemoteConnected(true);
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: 'ice-candidate', candidate: event.candidate });
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!mountedRef.current) return;
      const st = pc.iceConnectionState;
      setIceState(st);
      if (st === 'connected' || st === 'completed') setRemoteConnected(true);
      if (st === 'disconnected' || st === 'closed') setRemoteConnected(false);
      if (st === 'failed' && isAdmitted) {
        try {
          if (pc.restartIce) pc.restartIce();
          if (role === 'ADMIN') initiateOffer(pc);
        } catch { /* ignore */ }
      }
    };

    return pc;
  }, [sendSignal]);

  const initiateOffer = useCallback(async (pc) => {
    if (!pc) return;
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      sendSignal({ type: 'offer', sdp: offer });
    } catch (err) {
      setError(`WebRTC offer setup failed: ${err.message}`);
    }
  }, [sendSignal]);

  const refreshDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const all = await navigator.mediaDevices.enumerateDevices();
      if (!mountedRef.current) return;
      setDevices({
        mics: all.filter((d) => d.kind === 'audioinput'),
        cams: all.filter((d) => d.kind === 'videoinput')
      });
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let activeWs = null;

    async function handleSignalMessage(msg, info) {
      if (!mountedRef.current || !msg) return;
      let pc = pcRef.current;

      if (msg.type === 'room-joined') {
        if (msg.peerId) myPeerIdRef.current = msg.peerId;
        if (info.role === 'ADMIN' && msg.peers?.some((p) => p.role === 'APPLICANT' && p.admitted)) {
          await initiateOffer(pc);
        }
      } else if (msg.type === 'peer-joined') {
        if (info.role === 'ADMIN' && (msg.admitted || msg.fromRole === 'APPLICANT')) {
          await initiateOffer(pc);
        }
      } else if (msg.type === 'participant-admitted') {
        setAdmitted(true);
        if (info.role === 'ADMIN') {
          await initiateOffer(pc);
        }
      } else if (msg.type === 'offer' && msg.sdp) {
        if (!pc || pc.signalingState !== 'stable') {
          pc = createPeerConnection(info.iceConfig, info.role, true);
        }
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        await flushPendingIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: 'answer', sdp: answer });
      } else if (msg.type === 'answer' && msg.sdp && pc) {
        if (pc.signalingState !== 'stable') {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await flushPendingIce(pc);
        }
      } else if (msg.type === 'ice-candidate' && msg.candidate && pc) {
        if (!pc.remoteDescription) {
          pendingIceRef.current.push(msg.candidate);
        } else {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch { /* ignore */ }
        }
      } else if (msg.type === 'media-state') {
        setRemoteMediaState({ mic: msg.mic !== false, cam: msg.cam !== false });
      } else if (msg.type === 'remote-mute-command' && info.role === 'APPLICANT') {
        if (localStreamRef.current) {
          localStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = !msg.muted; });
          setMicEnabled(!msg.muted);
          sendSignal({ type: 'media-state', mic: !msg.muted, cam: camEnabled });
        }
      } else if (msg.type === 'recording-consent-state') {
        setRecordingConsent({
          adminConsent: Boolean(msg.adminConsent),
          applicantConsent: Boolean(msg.applicantConsent)
        });
      } else if (msg.type === 'peer-left') {
        setRemoteConnected(false);
      } else if (msg.type === 'interview-ended') {
        setRoomEnded(true);
        setRemoteConnected(false);
        if (onInterviewEnded) onInterviewEnded();
      }
    }

    function activateHttpsRelay(info) {
      if (useHttpFallbackRef.current || !mountedRef.current) return;
      useHttpFallbackRef.current = true;
      setTransportMode('HTTPS_RELAY');
      setError('');

      // Announce join on HTTPS queue
      sendSignal({ type: 'peer-joined', admitted: info.role === 'ADMIN' || !info.waitingRoomEnabled });

      if (httpPollTimerRef.current) clearInterval(httpPollTimerRef.current);
      httpPollTimerRef.current = setInterval(async () => {
        if (!mountedRef.current) return;
        try {
          const r = await apiRequest(`/api/rtc/signal?roomCode=${encodeURIComponent(info.roomCode)}&token=${encodeURIComponent(info.joinToken)}&sinceId=${lastSignalIdRef.current}&peerId=${encodeURIComponent(myPeerIdRef.current)}`);
          if (r?.lastId) lastSignalIdRef.current = r.lastId;
          for (const sig of (r?.signals || [])) {
            await handleSignalMessage(sig, info);
          }
        } catch {
          // Non-fatal transient poll error
        }
      }, 950);
    }

    async function bootstrapRoom() {
      setLoading(true);
      setError('');
      try {
        const info = await apiRequest(`/api/recruitment/interviews/${encodeURIComponent(scheduleId)}/join-token`);
        if (!mountedRef.current) return;
        joinInfoRef.current = info;
        setJoinInfo(info);
        setAdmitted(info.role === 'ADMIN' || info.roomStatus === 'LIVE' || !info.waitingRoomEnabled);

        const media = await acquireResilientMedia();
        if (!mountedRef.current) return;
        localStreamRef.current = media.stream;
        setMicEnabled(media.hasAudio);
        setCamEnabled(media.hasVideo);
        if (media.warning) setMediaWarning(media.warning);
        attachLocalPreview(media.stream);
        startMicLevelMonitor(media.stream);
        refreshDevices();

        createPeerConnection(info.iceConfig, info.role, info.role === 'ADMIN');

        // Use native WebSocket locally, auto-switching to HTTPS Relay if WebSocket fails (e.g. Vercel Serverless)
        const isCrossOriginHosted = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.VITE_API_BASE_URL);
        if (isCrossOriginHosted) {
          activateHttpsRelay(info);
        } else {
          const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          const wsUrl = `${protocol}//${window.location.host}/ws/recruitment-interview?roomCode=${encodeURIComponent(info.roomCode)}&token=${encodeURIComponent(info.joinToken)}`;
          activeWs = new WebSocket(wsUrl);
          wsRef.current = activeWs;

          const fallbackTimer = setTimeout(() => {
            if (mountedRef.current && (!activeWs || activeWs.readyState !== WebSocket.OPEN)) {
              activateHttpsRelay(info);
            }
          }, 3000);

          activeWs.onopen = () => {
            clearTimeout(fallbackTimer);
            if (mountedRef.current) setTransportMode('WS_CONNECTED');
          };
          activeWs.onclose = () => {
            clearTimeout(fallbackTimer);
            if (mountedRef.current && !roomEnded) activateHttpsRelay(info);
          };
          activeWs.onerror = () => {
            clearTimeout(fallbackTimer);
            if (mountedRef.current) activateHttpsRelay(info);
          };
          activeWs.onmessage = async (evt) => {
            try {
              const msg = JSON.parse(evt.data);
              await handleSignalMessage(msg, info);
            } catch { /* ignore */ }
          };
        }
      } catch (err) {
        if (mountedRef.current) setError(err.message || 'Unable to enter interview room.');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    }

    bootstrapRoom();

    return () => {
      mountedRef.current = false;
      if (httpPollTimerRef.current) clearInterval(httpPollTimerRef.current);
      if (micMeterTimerRef.current) clearInterval(micMeterTimerRef.current);
      try { audioCtxRef.current?.close(); } catch { /* ignore */ }
      try { activeWs?.close(); } catch { /* ignore */ }
      try { pcRef.current?.close(); } catch { /* ignore */ }
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [scheduleId, createPeerConnection, flushPendingIce, initiateOffer, sendSignal, attachLocalPreview, startMicLevelMonitor, refreshDevices, onInterviewEnded, roomEnded, camEnabled]);

  const toggleMic = () => {
    const next = !micEnabled;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = next; });
    }
    setMicEnabled(next);
    sendSignal({ type: 'media-state', mic: next, cam: camEnabled });
  };

  const toggleCam = () => {
    const next = !camEnabled;
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => { t.enabled = next; });
    }
    setCamEnabled(next);
    sendSignal({ type: 'media-state', mic: micEnabled, cam: next });
  };

  const handleToggleScreenShare = async () => {
    if (!screenSharing) {
      try {
        const scr = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        screenStreamRef.current = scr;
        const scrTrack = scr.getVideoTracks()[0];
        const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && scrTrack) await sender.replaceTrack(scrTrack);
        attachLocalPreview(scr);
        setScreenSharing(true);
        scrTrack.onended = () => handleToggleScreenShare();
      } catch {
        setMediaWarning('Screen sharing was cancelled or blocked.');
      }
    } else {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) await sender.replaceTrack(camTrack);
      attachLocalPreview(localStreamRef.current);
      setScreenSharing(false);
    }
  };

  const handleSwitchDevice = async (micId, camId) => {
    setSelectedMicId(micId);
    setSelectedCamId(camId);
    const fresh = await acquireResilientMedia({ audioDeviceId: micId, videoDeviceId: camId });
    if (!fresh.stream) {
      setMediaWarning(fresh.warning);
      return;
    }
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = fresh.stream;
    setMicEnabled(fresh.hasAudio);
    setCamEnabled(fresh.hasVideo);
    setMediaWarning(fresh.warning);
    attachLocalPreview(fresh.stream);
    startMicLevelMonitor(fresh.stream);

    if (pcRef.current) {
      const aTrack = fresh.stream.getAudioTracks()[0];
      const vTrack = fresh.stream.getVideoTracks()[0];
      for (const sender of pcRef.current.getSenders()) {
        if (sender.track?.kind === 'audio' && aTrack) await sender.replaceTrack(aTrack);
        if (sender.track?.kind === 'video' && vTrack) await sender.replaceTrack(vTrack);
      }
    }
  };

  const handleToggleConsent = () => {
    const next = !myConsent;
    setMyConsent(next);
    sendSignal({ type: 'recording-consent', consent: next });
  };

  const handleAdmitApplicant = () => {
    setAdmitted(true);
    sendSignal({ type: 'admit-applicant' });
  };

  const handleRemoteMute = (mute) => {
    sendSignal({ type: 'mute-participant', muted: mute });
  };

  const handleReconnect = async () => {
    if (!joinInfo) return;
    await handleSwitchDevice(selectedMicId, selectedCamId);
    const pc = createPeerConnection(joinInfo.iceConfig, joinInfo.role, admitted);
    if (joinInfo.role === 'ADMIN') initiateOffer(pc);
  };

  const handleEndInterview = () => {
    sendSignal({ type: 'end-interview' });
    setRoomEnded(true);
    if (onInterviewEnded) onInterviewEnded();
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        <RefreshCw className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-800">Initializing HD WebRTC interview room...</p>
      </div>
    );
  }

  return (
    <div className="kav-ent-compat bg-slate-950 text-white rounded-2xl border border-amber-400/35 overflow-hidden shadow-2xl">
      {/* Header Status Bar */}
      <div className="px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              KARVAN Live Interview Room (HD Audio/Video)
              <span className="px-2 py-0.5 text-[11px] rounded bg-amber-900/50 border border-amber-400/40 text-amber-200 font-mono">
                {joinInfo?.roomCode}
              </span>
            </div>
            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-3 mt-0.5">
              <span className="inline-flex items-center gap-1"><Wifi className="w-3.5 h-3.5 text-emerald-400" /> {transportMode}</span>
              <span>ICE: {iceState}</span>
              <span>Role: {joinInfo?.role}</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                Mic Level:
                <span className="inline-block w-14 h-2 bg-slate-800 rounded overflow-hidden">
                  <span className="block h-full bg-emerald-400 transition-all" style={{ width: `${micLevel}%` }} />
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {joinInfo?.role === 'ADMIN' && (
            <>
              <button type="button" onClick={handleAdmitApplicant} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" /> Admit &amp; Connect
              </button>
              <button type="button" onClick={() => handleRemoteMute(true)} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold">
                Mute Candidate
              </button>
              <button type="button" onClick={handleEndInterview} className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold flex items-center gap-1.5">
                <PhoneOff className="w-3.5 h-3.5" /> End Interview
              </button>
            </>
          )}
          {onClose && (
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200">
              Exit
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="px-5 py-3 bg-rose-950/70 border-b border-rose-800 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {mediaWarning && (
        <div className="px-5 py-2.5 bg-amber-950/60 border-b border-amber-800/80 text-amber-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {mediaWarning}
        </div>
      )}
      {audioBlocked && (
        <div className="px-5 py-2.5 bg-blue-950 border-b border-blue-700 text-blue-100 text-xs flex items-center justify-between gap-2">
          <span>Browser muted remote voice for autoplay protection. Click to hear the other person clearly:</span>
          <button
            type="button"
            onClick={() => {
              if (remoteVideoRef.current) {
                remoteVideoRef.current.muted = false;
                remoteVideoRef.current.volume = 1.0;
                remoteVideoRef.current.play?.().then(() => setAudioBlocked(false)).catch(() => {});
              }
            }}
            className="px-3 py-1 rounded bg-blue-600 text-white font-bold inline-flex items-center gap-1"
          >
            <Volume2 className="w-3.5 h-3.5" /> Enable Speaker Audio
          </button>
        </div>
      )}
      {roomEnded && (
        <div className="px-5 py-3 bg-emerald-950/70 border-b border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> Interview session completed. You can now run AI Skills &amp; Language Assessment.
        </div>
      )}

      {/* Dual Recording Consent */}
      <div className="px-5 py-2.5 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <ShieldCheck className="w-4 h-4 text-amber-300" />
          <span>
            Optional Recording Consent — Admin: <strong>{recordingConsent.adminConsent ? 'Yes' : 'No'}</strong> | Candidate: <strong>{recordingConsent.applicantConsent ? 'Yes' : 'No'}</strong>
          </span>
        </div>
        <button type="button" onClick={handleToggleConsent} className={`px-3 py-1 rounded-lg font-semibold ${myConsent ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'}`}>
          {myConsent ? 'Consent Granted' : 'Grant Recording Consent'}
        </button>
      </div>

      {/* Video Grid */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="relative aspect-video bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex items-center justify-center">
          <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
          {!remoteConnected && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900/95">
              <Video className="w-10 h-10 text-slate-500 mb-3" />
              <div className="text-sm font-semibold text-white">
                {joinInfo?.role === 'APPLICANT' && !admitted
                  ? 'Waiting Room Active — Awaiting Founder Admission'
                  : 'Waiting for Peer Video & Voice Stream...'}
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Auto echo-cancellation, noise suppression &amp; HTTPS relay backup are active.
              </p>
            </div>
          )}
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/85 text-xs font-medium text-slate-200 flex items-center gap-2">
            <span>{joinInfo?.role === 'ADMIN' ? 'Candidate Feed' : 'Founder Karthik C.'}</span>
            {!remoteMediaState.mic && <MicOff className="w-3.5 h-3.5 text-rose-400" />}
            {!remoteMediaState.cam && <VideoOff className="w-3.5 h-3.5 text-amber-400" />}
          </div>
        </div>

        <div className="relative aspect-video bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex items-center justify-center">
          <video ref={localVideoRef} autoPlay muted playsInline className={`w-full h-full object-cover ${screenSharing ? '' : 'scale-x-[-1]'}`} />
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/85 text-xs font-medium text-slate-200">
            You ({joinInfo?.role}) — {!micEnabled ? 'Muted' : 'Mic On'} | {screenSharing ? 'Screen Sharing' : (camEnabled ? 'HD Cam On' : 'Cam Off')}
          </div>
        </div>
      </div>

      {/* Audio/Video Controls + Device Switcher */}
      <div className="px-5 py-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={toggleMic} className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${micEnabled ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'}`}>
          {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          {micEnabled ? 'Mute Mic' : 'Unmute Mic'}
        </button>

        <button type="button" onClick={toggleCam} className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${camEnabled ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'}`}>
          {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          {camEnabled ? 'Camera Off' : 'Camera On'}
        </button>

        <button type="button" onClick={handleToggleScreenShare} className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${screenSharing ? 'bg-amber-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'}`}>
          <MonitorUp className="w-4 h-4" />
          {screenSharing ? 'Stop Screen Share' : 'Share Screen'}
        </button>

        <button type="button" onClick={handleReconnect} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> Fix / Reconnect Media
        </button>

        {devices.mics.length > 0 && (
          <select
            value={selectedMicId}
            onChange={(e) => handleSwitchDevice(e.target.value, selectedCamId)}
            className="px-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 max-w-[180px]"
            title="Select Microphone"
          >
            <option value="">Default Microphone</option>
            {devices.mics.map((m, idx) => (
              <option key={m.deviceId} value={m.deviceId}>{m.label || `Mic ${idx + 1}`}</option>
            ))}
          </select>
        )}

        {devices.cams.length > 0 && (
          <select
            value={selectedCamId}
            onChange={(e) => handleSwitchDevice(selectedMicId, e.target.value)}
            className="px-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 max-w-[180px]"
            title="Select Camera"
          >
            <option value="">Default Camera</option>
            {devices.cams.map((c, idx) => (
              <option key={c.deviceId} value={c.deviceId}>{c.label || `Camera ${idx + 1}`}</option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}
