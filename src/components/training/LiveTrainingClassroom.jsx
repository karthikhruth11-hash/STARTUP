import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  Send,
  Users,
  Video,
  VideoOff,
  Volume2,
  Wifi
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

function RemoteTile({ peer }) {
  const videoRef = useRef(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (el && peer.stream) {
      el.srcObject = peer.stream;
      el.muted = false;
      el.volume = 1.0;
      el.play?.().then(() => setAudioBlocked(false)).catch(() => setAudioBlocked(true));
    }
  }, [peer.stream]);

  return (
    <div className="relative aspect-video bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex items-center justify-center">
      {peer.stream ? (
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      ) : (
        <div className="text-center p-4">
          <Video className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <div className="text-xs font-bold text-slate-300">{peer.name || 'Connecting...'}</div>
        </div>
      )}
      {audioBlocked && (
        <button
          type="button"
          onClick={() => {
            if (videoRef.current) {
              videoRef.current.muted = false;
              videoRef.current.volume = 1.0;
              videoRef.current.play?.().then(() => setAudioBlocked(false)).catch(() => {});
            }
          }}
          className="absolute top-2 right-2 px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1"
        >
          <Volume2 className="w-3 h-3" /> Unmute Audio
        </button>
      )}
      {peer.handRaised && (
        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[11px] font-extrabold flex items-center gap-1">
          <Hand className="w-3 h-3" /> Hand Raised
        </div>
      )}
      <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-slate-950/85 text-[11px] font-semibold text-white flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full ${peer.role === 'ADMIN' ? 'bg-amber-400' : 'bg-emerald-400'}`} />
        <span>{peer.name} ({peer.role === 'ADMIN' ? 'Instructor' : 'Trainee'})</span>
        {peer.mic === false && <MicOff className="w-3 h-3 text-rose-400" />}
        {peer.cam === false && <VideoOff className="w-3 h-3 text-amber-400" />}
      </div>
    </div>
  );
}

async function acquireClassroomMedia() {
  const audioCfg = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (!navigator.mediaDevices?.getUserMedia) {
    return { stream: null, mic: false, cam: false, warning: 'Browser camera/mic API unavailable.' };
  }
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: audioCfg,
      video: { width: { ideal: 1280, min: 320 }, height: { ideal: 720, min: 240 }, frameRate: { ideal: 24, max: 30 } }
    });
    return { stream: s, mic: s.getAudioTracks().length > 0, cam: s.getVideoTracks().length > 0, warning: '' };
  } catch {
    try {
      const a = await navigator.mediaDevices.getUserMedia({ audio: audioCfg, video: false });
      return { stream: a, mic: a.getAudioTracks().length > 0, cam: false, warning: 'Camera unavailable — joined classroom with crystal-clear audio mic.' };
    } catch {
      return { stream: null, mic: false, cam: false, warning: 'Camera and mic are disabled in browser settings. Watch & chat in real time.' };
    }
  }
}

export default function LiveTrainingClassroom({ classId, onClose, onClassEnded }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mediaWarning, setMediaWarning] = useState('');
  const [joinInfo, setJoinInfo] = useState(null);
  const [transport, setTransport] = useState('CONNECTING');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [peersList, setPeersList] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [whiteboardNotes, setWhiteboardNotes] = useState('');
  const [classEnded, setClassEnded] = useState(false);

  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peerConnsRef = useRef(new Map());
  const pendingIceMapRef = useRef(new Map());
  const peersMetaRef = useRef(new Map());
  const wsRef = useRef(null);
  const joinInfoRef = useRef(null);
  const myPeerIdRef = useRef(`cls-${Math.random().toString(36).slice(2, 10)}`);
  const useHttpRelayRef = useRef(false);
  const pollTimerRef = useRef(null);
  const lastSignalIdRef = useRef(0);
  const audioCtxRef = useRef(null);
  const micTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const syncPeersState = useCallback(() => {
    if (!mountedRef.current) return;
    setPeersList(Array.from(peersMetaRef.current.values()));
  }, []);

  const sendSignal = useCallback((payload, targetPeerId = '') => {
    const packet = targetPeerId ? { ...payload, targetPeerId } : payload;
    if (!useHttpRelayRef.current && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(packet));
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
          targetPeerId,
          signalType: payload.type,
          payload: { ...payload, senderName: info.displayName }
        })
      }).catch(() => {});
    }
  }, []);

  const getOrCreatePeerConn = useCallback((remotePeerId, remoteMeta = {}) => {
    if (!remotePeerId || remotePeerId === myPeerIdRef.current) return null;
    const prevMeta = peersMetaRef.current.get(remotePeerId) || {};
    peersMetaRef.current.set(remotePeerId, {
      peerId: remotePeerId,
      role: remoteMeta.role || prevMeta.role || 'TRAINEE',
      name: remoteMeta.name || prevMeta.name || 'Participant',
      mic: prevMeta.mic ?? true,
      cam: prevMeta.cam ?? true,
      handRaised: prevMeta.handRaised ?? false,
      stream: prevMeta.stream || null
    });
    syncPeersState();

    const existing = peerConnsRef.current.get(remotePeerId);
    if (existing) return existing;

    const info = joinInfoRef.current;
    const iceServers = info?.iceConfig?.iceServers || [{ urls: 'stun:stun.l.google.com:19302' }];
    const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 4 });
    peerConnsRef.current.set(remotePeerId, pc);

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.ontrack = (event) => {
      const existingMeta = peersMetaRef.current.get(remotePeerId) || { peerId: remotePeerId };
      let stream = event.streams?.[0] || existingMeta.stream;
      if (!stream) {
        stream = new MediaStream();
      }
      if (!stream.getTracks().includes(event.track)) {
        try { stream.addTrack(event.track); } catch { /* ignore */ }
      }
      peersMetaRef.current.set(remotePeerId, { ...existingMeta, stream });
      syncPeersState();
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: 'ice-candidate', candidate: event.candidate }, remotePeerId);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed' && pc.restartIce) {
        try { pc.restartIce(); } catch { /* ignore */ }
      }
    };

    return pc;
  }, [sendSignal, syncPeersState]);

  const sendOfferToPeer = useCallback(async (remotePeerId, remoteMeta = {}) => {
    const pc = getOrCreatePeerConn(remotePeerId, remoteMeta);
    if (!pc) return;
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      sendSignal({ type: 'offer', sdp: offer }, remotePeerId);
    } catch { /* ignore offer glare */ }
  }, [getOrCreatePeerConn, sendSignal]);

  useEffect(() => {
    mountedRef.current = true;
    let activeWs = null;

    const handleSignal = async (msg) => {
      if (!mountedRef.current || !msg) return;
      const fromId = msg.fromPeerId || msg.peerId;

      if (msg.type === 'room-joined') {
        if (msg.peerId) myPeerIdRef.current = msg.peerId;
        for (const p of (msg.peers || [])) {
          if (p.peerId && p.peerId !== myPeerIdRef.current) {
            await sendOfferToPeer(p.peerId, { role: p.role, name: p.displayName });
          }
        }
      } else if (msg.type === 'peer-joined') {
        if (fromId && fromId !== myPeerIdRef.current) {
          getOrCreatePeerConn(fromId, { role: msg.fromRole || msg.role, name: msg.senderName || msg.displayName });
          if (joinInfoRef.current?.role === 'ADMIN' || myPeerIdRef.current > fromId) {
            await sendOfferToPeer(fromId, { role: msg.fromRole || msg.role, name: msg.senderName || msg.displayName });
          }
        }
      } else if (msg.type === 'offer' && msg.sdp && fromId) {
        const pc = getOrCreatePeerConn(fromId, { role: msg.fromRole, name: msg.senderName });
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        const q = pendingIceMapRef.current.get(fromId) || [];
        while (q.length > 0) {
          try { await pc.addIceCandidate(new RTCIceCandidate(q.shift())); } catch { /* ignore */ }
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: 'answer', sdp: answer }, fromId);
      } else if (msg.type === 'answer' && msg.sdp && fromId) {
        const pc = peerConnsRef.current.get(fromId);
        if (pc && pc.signalingState !== 'stable') {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const q = pendingIceMapRef.current.get(fromId) || [];
          while (q.length > 0) {
            try { await pc.addIceCandidate(new RTCIceCandidate(q.shift())); } catch { /* ignore */ }
          }
        }
      } else if (msg.type === 'ice-candidate' && msg.candidate && fromId) {
        const pc = getOrCreatePeerConn(fromId, { role: msg.fromRole, name: msg.senderName });
        if (!pc) return;
        if (!pc.remoteDescription) {
          const list = pendingIceMapRef.current.get(fromId) || [];
          list.push(msg.candidate);
          pendingIceMapRef.current.set(fromId, list);
        } else {
          try { await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)); } catch { /* ignore */ }
        }
      } else if (msg.type === 'media-state' && fromId) {
        const cur = peersMetaRef.current.get(fromId);
        if (cur) {
          peersMetaRef.current.set(fromId, { ...cur, mic: msg.mic !== false, cam: msg.cam !== false });
          syncPeersState();
        }
      } else if (msg.type === 'raise-hand' && fromId) {
        const cur = peersMetaRef.current.get(fromId);
        if (cur) {
          peersMetaRef.current.set(fromId, { ...cur, handRaised: Boolean(msg.raised) });
          syncPeersState();
        }
      } else if (msg.type === 'class-chat' && msg.text) {
        setChatMessages((prev) => [...prev.slice(-60), {
          sender: msg.senderName || 'Participant',
          role: msg.fromRole || 'TRAINEE',
          text: msg.text,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }]);
      } else if (msg.type === 'whiteboard-update') {
        setWhiteboardNotes(String(msg.notes || ''));
      } else if (msg.type === 'remote-mute-command' && joinInfoRef.current?.role !== 'ADMIN') {
        localStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = !msg.muted; });
        setMicOn(!msg.muted);
        sendSignal({ type: 'media-state', mic: !msg.muted, cam: camOn });
      } else if (msg.type === 'peer-left' && fromId) {
        try { peerConnsRef.current.get(fromId)?.close(); } catch { /* ignore */ }
        peerConnsRef.current.delete(fromId);
        peersMetaRef.current.delete(fromId);
        syncPeersState();
      } else if (msg.type === 'class-ended') {
        setClassEnded(true);
        if (onClassEnded) onClassEnded();
      }
    };

    const activateHttpRelay = (info) => {
      if (useHttpRelayRef.current || !mountedRef.current) return;
      useHttpRelayRef.current = true;
      setTransport('HTTPS_RELAY');
      sendSignal({ type: 'peer-joined', role: info.role, displayName: info.displayName });

      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      pollTimerRef.current = setInterval(async () => {
        if (!mountedRef.current) return;
        try {
          const r = await apiRequest(`/api/rtc/signal?roomCode=${encodeURIComponent(info.roomCode)}&token=${encodeURIComponent(info.joinToken)}&sinceId=${lastSignalIdRef.current}&peerId=${encodeURIComponent(myPeerIdRef.current)}`);
          if (r?.lastId) lastSignalIdRef.current = r.lastId;
          for (const sig of (r?.signals || [])) {
            await handleSignal(sig);
          }
        } catch { /* ignore transient poll failure */ }
      }, 950);
    };

    async function boot() {
      setLoading(true);
      setError('');
      try {
        const info = await apiRequest(`/api/training/classes/${encodeURIComponent(classId)}/join`);
        if (!mountedRef.current) return;
        joinInfoRef.current = info;
        setJoinInfo(info);
        setWhiteboardNotes(info.whiteboardNotes || '');

        const media = await acquireClassroomMedia();
        if (!mountedRef.current) return;
        localStreamRef.current = media.stream;
        setMicOn(media.mic);
        setCamOn(media.cam);
        if (media.warning) setMediaWarning(media.warning);
        if (localVideoRef.current && media.stream) {
          localVideoRef.current.srcObject = media.stream;
          localVideoRef.current.muted = true;
          localVideoRef.current.play?.().catch(() => {});
        }

        // Real-time audio level meter
        if (media.stream && media.stream.getAudioTracks().length > 0) {
          try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
              const ctx = new Ctx();
              audioCtxRef.current = ctx;
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 128;
              ctx.createMediaStreamSource(media.stream).connect(analyser);
              const buf = new Uint8Array(analyser.frequencyBinCount);
              micTimerRef.current = setInterval(() => {
                if (!mountedRef.current) return;
                analyser.getByteFrequencyData(buf);
                const avg = buf.reduce((a, b) => a + b, 0) / (buf.length || 1);
                setMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
              }, 150);
            }
          } catch { /* ignore */ }
        }

        const isCrossOriginHosted = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.VITE_API_BASE_URL);
        if (isCrossOriginHosted) {
          activateHttpRelay(info);
        } else {
          const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          const wsUrl = `${proto}//${window.location.host}/ws/training-classroom?roomCode=${encodeURIComponent(info.roomCode)}&token=${encodeURIComponent(info.joinToken)}&name=${encodeURIComponent(info.displayName)}`;
          activeWs = new WebSocket(wsUrl);
          wsRef.current = activeWs;

          const fallbackTimer = setTimeout(() => {
            if (mountedRef.current && (!activeWs || activeWs.readyState !== WebSocket.OPEN)) {
              activateHttpRelay(info);
            }
          }, 3000);

          activeWs.onopen = () => {
            clearTimeout(fallbackTimer);
            if (mountedRef.current) setTransport('WS_LIVE');
          };
          activeWs.onclose = () => {
            clearTimeout(fallbackTimer);
            if (mountedRef.current && !classEnded) activateHttpRelay(info);
          };
          activeWs.onerror = () => {
            clearTimeout(fallbackTimer);
            if (mountedRef.current) activateHttpRelay(info);
          };
          activeWs.onmessage = async (evt) => {
            try { await handleSignal(JSON.parse(evt.data)); } catch { /* ignore */ }
          };
        }
      } catch (err) {
        if (mountedRef.current) setError(err.message || 'Unable to enter classroom.');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    }

    boot();

    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (micTimerRef.current) clearInterval(micTimerRef.current);
      try { audioCtxRef.current?.close(); } catch { /* ignore */ }
      try { activeWs?.close(); } catch { /* ignore */ }
      for (const pc of peerConnsRef.current.values()) {
        try { pc.close(); } catch { /* ignore */ }
      }
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [classId, getOrCreatePeerConn, sendOfferToPeer, sendSignal, syncPeersState, onClassEnded, classEnded, camOn]);

  const toggleMic = () => {
    const next = !micOn;
    localStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = next; });
    setMicOn(next);
    sendSignal({ type: 'media-state', mic: next, cam: camOn });
  };

  const toggleCam = () => {
    const next = !camOn;
    localStreamRef.current?.getVideoTracks().forEach((t) => { t.enabled = next; });
    setCamOn(next);
    sendSignal({ type: 'media-state', mic: micOn, cam: next });
  };

  const toggleScreenShare = async () => {
    if (!screenSharing) {
      try {
        const scr = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        screenStreamRef.current = scr;
        const track = scr.getVideoTracks()[0];
        for (const pc of peerConnsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender && track) await sender.replaceTrack(track);
        }
        if (localVideoRef.current) localVideoRef.current.srcObject = scr;
        setScreenSharing(true);
        track.onended = () => toggleScreenShare();
      } catch {
        setMediaWarning('Screen sharing was cancelled or blocked.');
      }
    } else {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      for (const pc of peerConnsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && camTrack) await sender.replaceTrack(camTrack);
      }
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      setScreenSharing(false);
    }
  };

  const handleSendChat = (e) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    setChatMessages((prev) => [...prev.slice(-60), {
      sender: joinInfo?.displayName || 'You',
      role: joinInfo?.role || 'TRAINEE',
      text: txt,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);
    sendSignal({ type: 'class-chat', text: txt });
    setChatInput('');
  };

  const handleUpdateWhiteboard = (notes) => {
    setWhiteboardNotes(notes);
    sendSignal({ type: 'whiteboard-update', notes });
  };

  const handleEndClass = async () => {
    sendSignal({ type: 'end-interview' });
    if (joinInfo?.role === 'ADMIN') {
      await apiRequest(`/api/admin/training/classes/${encodeURIComponent(classId)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'ENDED', whiteboardNotes })
      }).catch(() => {});
    }
    setClassEnded(true);
    if (onClassEnded) onClassEnded();
  };

  if (loading) {
    return (
      <div className="bg-white border border-amber-200 rounded-2xl p-8 text-center">
        <RefreshCw className="w-6 h-6 animate-spin text-amber-600 mx-auto mb-3" />
        <p className="text-sm font-bold text-slate-900">Opening KARVAN Live Zoom-Style Classroom...</p>
      </div>
    );
  }

  return (
    <div className="kav-ent-compat bg-slate-950 text-white rounded-2xl border border-amber-400/40 overflow-hidden shadow-2xl">
      {/* Top Bar */}
      <div className="px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-extrabold text-white flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-emerald-600 text-[10px] uppercase tracking-wider">LIVE CLASS</span>
            <span>{joinInfo?.title || 'KARVAN Training Session'}</span>
            <span className="px-2 py-0.5 rounded bg-amber-900/60 border border-amber-400/40 text-amber-200 text-[11px] font-mono">
              {joinInfo?.roomCode}
            </span>
          </div>
          <div className="text-xs text-slate-400 flex flex-wrap items-center gap-3 mt-0.5">
            <span className="inline-flex items-center gap-1"><Wifi className="w-3.5 h-3.5 text-emerald-400" /> {transport}</span>
            <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-amber-300" /> {peersList.length + 1} Active in Class</span>
            <span>Track: <strong className="text-amber-300">{joinInfo?.trackLevel}</strong></span>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              Voice:
              <span className="inline-block w-14 h-2 bg-slate-800 rounded overflow-hidden">
                <span className="block h-full bg-emerald-400 transition-all" style={{ width: `${micLevel}%` }} />
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {joinInfo?.role === 'ADMIN' && (
            <>
              <button
                type="button"
                onClick={() => sendSignal({ type: 'mute-participant', muted: true })}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold"
              >
                Mute All Trainees
              </button>
              <button
                type="button"
                onClick={handleEndClass}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold flex items-center gap-1.5"
              >
                <PhoneOff className="w-3.5 h-3.5" /> End Class
              </button>
            </>
          )}
          {onClose && (
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold">
              Leave Room
            </button>
          )}
        </div>
      </div>

      {error && <div className="px-5 py-2.5 bg-rose-950/70 text-rose-200 text-xs flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</div>}
      {mediaWarning && <div className="px-5 py-2 bg-amber-950/60 text-amber-200 text-xs flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {mediaWarning}</div>}
      {classEnded && <div className="px-5 py-2.5 bg-emerald-950 text-emerald-200 text-xs font-bold">Live training class ended by instructor.</div>}

      {/* Main Split: Video Stage + Live Lesson Board & Classroom Chat */}
      <div className="p-4 grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Left 2 Columns: Multi-Participant Face-to-Face Video Grid */}
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative aspect-video bg-slate-900 rounded-xl border border-amber-400/40 overflow-hidden">
            <video ref={localVideoRef} autoPlay muted playsInline className={`w-full h-full object-cover ${screenSharing ? '' : 'scale-x-[-1]'}`} />
            <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-slate-950/85 text-[11px] font-semibold">
              You — {joinInfo?.displayName} {screenSharing ? '(Screen Sharing)' : ''}
            </div>
          </div>

          {peersList.length === 0 ? (
            <div className="aspect-video bg-slate-900 rounded-xl border border-slate-800 flex flex-col items-center justify-center p-6 text-center">
              <Video className="w-9 h-9 text-amber-400 mb-2" />
              <div className="text-sm font-bold">Waiting for {joinInfo?.role === 'ADMIN' ? 'Employees' : 'Instructor / Classmates'} to Join</div>
              <p className="text-xs text-slate-400 mt-1">Share room code <span className="font-mono text-amber-300">{joinInfo?.roomCode}</span> or wait for enrolled trainees to click Join Live Classroom.</p>
            </div>
          ) : (
            peersList.map((peer) => <RemoteTile key={peer.peerId} peer={peer} />)
          )}
        </div>

        {/* Right Column: BYJU'S Lesson Whiteboard + Live Classroom Chat */}
        <div className="flex flex-col gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
            <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5 mb-1.5">
              <BookOpen className="w-3.5 h-3.5" /> Live Lesson Board / Concept Notes
            </div>
            {joinInfo?.role === 'ADMIN' ? (
              <textarea
                rows={4}
                value={whiteboardNotes}
                onChange={(e) => handleUpdateWhiteboard(e.target.value)}
                placeholder="Type live code snippets, concepts, or formulas here — all employees see updates instantaneously..."
                className="w-full p-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
              />
            ) : (
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap min-h-[84px]">
                {whiteboardNotes || 'Instructor live lesson notes will appear here during class.'}
              </div>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col flex-1 min-h-[220px]">
            <div className="text-xs font-extrabold text-slate-200 flex items-center gap-1.5 mb-2">
              <MessageSquare className="w-3.5 h-3.5 text-amber-400" /> Classroom Q&amp;A Chat
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 max-h-48 pr-1 mb-2">
              {chatMessages.length === 0 ? (
                <div className="text-[11px] text-slate-500">Ask questions or share code links with the class here.</div>
              ) : (
                chatMessages.map((m, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                    <div className="flex justify-between text-[10px] text-amber-300 font-bold">
                      <span>{m.sender}</span>
                      <span className="text-slate-500">{m.time}</span>
                    </div>
                    <div className="text-slate-100 mt-0.5">{m.text}</div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChat} className="flex gap-1.5">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a question in class..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Bottom Zoom Controls Bar */}
      <div className="px-5 py-3.5 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={toggleMic} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${micOn ? 'bg-slate-800 text-white' : 'bg-rose-600 text-white'}`}>
          {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          {micOn ? 'Mic On' : 'Muted'}
        </button>

        <button type="button" onClick={toggleCam} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${camOn ? 'bg-slate-800 text-white' : 'bg-rose-600 text-white'}`}>
          {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          {camOn ? 'Camera On' : 'Camera Off'}
        </button>

        <button type="button" onClick={toggleScreenShare} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${screenSharing ? 'bg-amber-600 text-white' : 'bg-slate-800 text-white'}`}>
          <MonitorUp className="w-4 h-4" />
          {screenSharing ? 'Stop Share' : 'Share Screen'}
        </button>

        {joinInfo?.role !== 'ADMIN' && (
          <button
            type="button"
            onClick={() => {
              const next = !handRaised;
              setHandRaised(next);
              sendSignal({ type: 'raise-hand', raised: next });
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${handRaised ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-white'}`}
          >
            <Hand className="w-4 h-4" />
            {handRaised ? 'Lower Hand' : 'Raise Hand'}
          </button>
        )}

        <button
          type="button"
          onClick={async () => {
            for (const [pid, meta] of peersMetaRef.current.entries()) {
              await sendOfferToPeer(pid, meta);
            }
          }}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> Refresh Video Sync
        </button>
      </div>
    </div>
  );
}
