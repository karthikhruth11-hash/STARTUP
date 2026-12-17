import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Video,
  VideoOff,
  Wifi
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';

export default function WebRtcInterviewRoom({ scheduleId, onClose, onInterviewEnded }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joinInfo, setJoinInfo] = useState(null);
  const [wsState, setWsState] = useState('CONNECTING');
  const [iceState, setIceState] = useState('new');
  const [admitted, setAdmitted] = useState(false);
  const [roomEnded, setRoomEnded] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [remoteMediaState, setRemoteMediaState] = useState({ mic: true, cam: true });
  const [recordingConsent, setRecordingConsent] = useState({ adminConsent: false, applicantConsent: false });
  const [myConsent, setMyConsent] = useState(false);
  const [mediaWarning, setMediaWarning] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const wsRef = useRef(null);
  const mountedRef = useRef(true);

  const sendSignal = useCallback((payload) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const createPeerConnection = useCallback((iceServersInput, role, isAdmitted) => {
    if (pcRef.current) {
      try { pcRef.current.close(); } catch { /* ignore */ }
    }
    const list = Array.isArray(iceServersInput) ? iceServersInput : (iceServersInput?.iceServers || []);
    const pc = new RTCPeerConnection({ iceServers: list });
    pcRef.current = pc;

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.ontrack = (event) => {
      const [stream] = event.streams || [];
      if (stream && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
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
      if (st === 'failed' && role === 'ADMIN' && isAdmitted) {
        pc.restartIce?.();
      }
    };

    return pc;
  }, [sendSignal]);

  const initiateOffer = useCallback(async (pc) => {
    if (!pc) return;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal({ type: 'offer', sdp: offer });
    } catch (err) {
      setError(`WebRTC offer setup failed: ${err.message}`);
    }
  }, [sendSignal]);

  useEffect(() => {
    mountedRef.current = true;
    let activeWs = null;

    async function bootstrapRoom() {
      setLoading(true);
      setError('');
      try {
        const info = await apiRequest(`/api/recruitment/interviews/${encodeURIComponent(scheduleId)}/join-token`);
        if (!mountedRef.current) return;
        setJoinInfo(info);
        setAdmitted(info.role === 'ADMIN' || info.roomStatus === 'LIVE' || !info.waitingRoomEnabled);

        // Request local camera + mic cleanly with graceful fallback
        if (navigator.mediaDevices?.getUserMedia) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            localStreamRef.current = stream;
            if (localVideoRef.current) localVideoRef.current.srcObject = stream;
          } catch {
            try {
              const audioOnly = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
              localStreamRef.current = audioOnly;
              setCamEnabled(false);
              setMediaWarning('Camera unavailable or blocked — connected with Audio Microphone only.');
            } catch {
              setMicEnabled(false);
              setCamEnabled(false);
              setMediaWarning('Camera and microphone permissions are blocked in browser settings. You can still stay connected to view/listen.');
            }
          }
        }

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/recruitment-interview?roomCode=${encodeURIComponent(info.roomCode)}&token=${encodeURIComponent(info.joinToken)}`;
        activeWs = new WebSocket(wsUrl);
        wsRef.current = activeWs;

        let pc = createPeerConnection(info.iceConfig, info.role, info.role === 'ADMIN');

        activeWs.onopen = () => {
          if (mountedRef.current) setWsState('CONNECTED');
        };

        activeWs.onclose = () => {
          if (mountedRef.current) setWsState('DISCONNECTED');
        };

        activeWs.onerror = () => {
          if (mountedRef.current) setError('Real-time signaling WebSocket connection interrupted.');
        };

        activeWs.onmessage = async (evt) => {
          if (!mountedRef.current) return;
          let msg;
          try { msg = JSON.parse(evt.data); } catch { return; }

          if (msg.type === 'room-joined') {
            if (info.role === 'ADMIN' && msg.peers?.some((p) => p.role === 'APPLICANT' && p.admitted)) {
              await initiateOffer(pc);
            }
          } else if (msg.type === 'peer-joined') {
            if (info.role === 'ADMIN' && msg.admitted) {
              await initiateOffer(pc);
            }
          } else if (msg.type === 'participant-admitted') {
            setAdmitted(true);
            if (info.role === 'ADMIN') {
              await initiateOffer(pc);
            }
          } else if (msg.type === 'offer' && msg.sdp) {
            if (pc.signalingState !== 'stable') {
              pc = createPeerConnection(info.iceConfig, info.role, true);
            }
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal({ type: 'answer', sdp: answer });
          } else if (msg.type === 'answer' && msg.sdp) {
            if (pc.signalingState !== 'stable') {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            }
          } else if (msg.type === 'ice-candidate' && msg.candidate) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } catch {
              // Ignore trickle race before remote description arrives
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
        };
      } catch (err) {
        if (mountedRef.current) setError(err.message || 'Unable to enter interview room.');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    }

    bootstrapRoom();

    return () => {
      mountedRef.current = false;
      try { activeWs?.close(); } catch { /* ignore */ }
      try { pcRef.current?.close(); } catch { /* ignore */ }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [scheduleId, createPeerConnection, initiateOffer, sendSignal, onInterviewEnded]);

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

  const handleReconnect = () => {
    if (!joinInfo) return;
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
        <p className="text-sm font-semibold text-slate-800">Initializing encrypted WebRTC interview room...</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
      {/* Header Status Bar */}
      <div className="px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              KARVAN Live Technical & HR Interview Room
              <span className="px-2 py-0.5 text-[11px] rounded bg-blue-900/60 border border-blue-500/40 text-blue-200 font-mono">
                {joinInfo?.roomCode}
              </span>
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-3 mt-0.5">
              <span className="inline-flex items-center gap-1"><Wifi className="w-3.5 h-3.5 text-emerald-400" /> Signaling: {wsState}</span>
              <span>ICE Peer: {iceState}</span>
              <span>Role: {joinInfo?.role}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {joinInfo?.role === 'ADMIN' && (
            <>
              <button
                type="button"
                onClick={handleAdmitApplicant}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold flex items-center gap-1.5"
              >
                <UserCheck className="w-3.5 h-3.5" /> Admit Candidate & Connect
              </button>
              <button
                type="button"
                onClick={() => handleRemoteMute(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold"
              >
                Mute Candidate
              </button>
              <button
                type="button"
                onClick={handleEndInterview}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold flex items-center gap-1.5"
              >
                <PhoneOff className="w-3.5 h-3.5" /> End Interview
              </button>
            </>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
            >
              Exit View
            </button>
          )}
        </div>
      </div>

      {/* Notifications & Consent */}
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
      {roomEnded && (
        <div className="px-5 py-3 bg-emerald-950/70 border-b border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> This live interview session has officially concluded. Admin evaluation will now proceed.
        </div>
      )}

      {/* Dual Recording Consent Banner */}
      <div className="px-5 py-2.5 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <ShieldCheck className="w-4 h-4 text-blue-400" />
          <span>
            Optional Interview Note/Recording Consent — Admin: <strong>{recordingConsent.adminConsent ? 'Consented' : 'No'}</strong> | Candidate:{' '}
            <strong>{recordingConsent.applicantConsent ? 'Consented' : 'No'}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={handleToggleConsent}
          className={`px-3 py-1 rounded-lg font-semibold transition ${myConsent ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
        >
          {myConsent ? 'Recording Consent: Granted' : 'Grant Recording Consent (Optional)'}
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
                  ? 'Waiting Room Active — Awaiting KARVAN Administrator Admission'
                  : 'Waiting for Peer Video / Audio Stream...'}
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                {joinInfo?.role === 'ADMIN'
                  ? 'Click "Admit Candidate & Connect" once the candidate appears in the room.'
                  : 'Ensure your camera & mic permissions are allowed. You will connect live as soon as the Administrator admits you.'}
              </p>
            </div>
          )}
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/80 text-xs font-medium text-slate-200 flex items-center gap-2">
            <span>{joinInfo?.role === 'ADMIN' ? 'Candidate Feed' : 'KARVAN Interviewer'}</span>
            {!remoteMediaState.mic && <MicOff className="w-3.5 h-3.5 text-rose-400" />}
            {!remoteMediaState.cam && <VideoOff className="w-3.5 h-3.5 text-amber-400" />}
          </div>
        </div>

        <div className="relative aspect-video bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex items-center justify-center">
          <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/80 text-xs font-medium text-slate-200">
            You ({joinInfo?.role}) — {!micEnabled ? 'Muted' : 'Mic On'} | {!camEnabled ? 'Camera Off' : 'Cam On'}
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="px-5 py-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={toggleMic}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${micEnabled ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'}`}
        >
          {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          {micEnabled ? 'Mute Mic' : 'Unmute Mic'}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${camEnabled ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'}`}
        >
          {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          {camEnabled ? 'Turn Off Camera' : 'Turn On Camera'}
        </button>

        <button
          type="button"
          onClick={handleReconnect}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> Reconnect Media
        </button>
      </div>
    </div>
  );
}
