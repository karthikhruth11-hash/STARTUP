import crypto from 'node:crypto';
import { getDb } from './db.js';
import { ensureRecruitmentSchema } from './recruitmentMigrations.js';
import { ensureTrainingAcademySchema } from './trainingAcademyDb.js';

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

// Map of roomCode -> Set of active participant wrappers
const ROOM_PEERS = new Map();

function encodeWsTextFrame(str) {
  const payload = Buffer.from(String(str), 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function encodeWsPongFrame(payload) {
  const buf = payload || Buffer.alloc(0);
  const header = Buffer.from([0x8a, Math.min(125, buf.length)]);
  return Buffer.concat([header, buf.subarray(0, 125)]);
}

function sendWsJson(peer, msg) {
  if (!peer?.socket || peer.socket.destroyed) return;
  try {
    peer.socket.write(encodeWsTextFrame(JSON.stringify(msg)));
  } catch {
    // Ignore broken pipe
  }
}

function broadcastRoom(roomCode, msg, excludePeerId = null) {
  const peers = ROOM_PEERS.get(roomCode);
  if (!peers) return;
  for (const peer of peers) {
    if (excludePeerId && peer.peerId === excludePeerId) continue;
    sendWsJson(peer, msg);
  }
}

function sendToTargetPeer(roomCode, targetPeerId, msg) {
  const peers = ROOM_PEERS.get(roomCode);
  if (!peers) return;
  for (const peer of peers) {
    if (peer.peerId === targetPeerId) {
      sendWsJson(peer, msg);
      break;
    }
  }
}

function createFrameDecoder(onMessage, onPing, onClose) {
  let buffer = Buffer.alloc(0);
  return (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const b0 = buffer[0];
      const b1 = buffer[1];
      const opcode = b0 & 0x0f;
      const masked = Boolean(b1 & 0x80);
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        payloadLen = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + payloadLen) return;

      const maskKey = masked ? buffer.subarray(offset, offset + 4) : null;
      const rawPayload = buffer.subarray(offset + maskLen, offset + maskLen + payloadLen);
      buffer = buffer.subarray(offset + maskLen + payloadLen);

      let decoded = Buffer.from(rawPayload);
      if (masked && maskKey) {
        for (let i = 0; i < decoded.length; i++) {
          decoded[i] = decoded[i] ^ maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        onClose();
        return;
      }
      if (opcode === 0x9) {
        onPing(decoded);
        continue;
      }
      if (opcode === 0x1) {
        try {
          const parsed = JSON.parse(decoded.toString('utf8'));
          onMessage(parsed);
        } catch {
          // Ignore malformed JSON frames
        }
      }
    }
  };
}

/**
 * Attaches secure WebRTC WebSocket signaling to any Node HTTP server
 * (Vite dev server OR production server/index.js OR test server).
 */
export function attachRecruitmentWebRtcSignaling(httpServer, dbPath = null) {
  if (!httpServer || httpServer.__kavronRtcAttached) return;
  httpServer.__kavronRtcAttached = true;

  httpServer.on('upgrade', (req, socket) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const isInterviewWs = url.pathname === '/ws/recruitment-interview';
      const isClassroomWs = url.pathname === '/ws/training-classroom';
      if (!isInterviewWs && !isClassroomWs) return;

      const roomCode = String(url.searchParams.get('roomCode') || '').trim();
      const token = String(url.searchParams.get('token') || '').trim();
      const displayName = String(url.searchParams.get('name') || '').trim().slice(0, 60);
      if (!roomCode || !token) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      ensureRecruitmentSchema(dbPath);
      ensureTrainingAcademySchema(dbPath);
      const db = getDb(dbPath);

      let room = null;
      let role = null;
      let waitingRoomEnabled = false;

      if (isInterviewWs) {
        room = db.prepare(`SELECT * FROM interview_rooms WHERE room_code = ?`).get(roomCode);
        if (!room || room.status === 'ENDED') {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
        if (token === room.admin_join_token) role = 'ADMIN';
        else if (token === room.applicant_join_token) role = 'APPLICANT';
        waitingRoomEnabled = Boolean(room.waiting_room_enabled);
      } else {
        room = db.prepare(`SELECT * FROM training_classes WHERE room_code = ?`).get(roomCode);
        if (!room || room.status === 'ENDED') {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
        if (token === room.host_join_token) role = 'ADMIN';
        else if (token === room.student_join_token) role = 'TRAINEE';
        waitingRoomEnabled = false;
      }

      if (!role) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }

      const key = req.headers['sec-websocket-key'];
      if (!key) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      const accept = crypto.createHash('sha1').update(`${key}${WS_MAGIC_GUID}`).digest('base64');
      socket.write([
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n'
      ].join('\r\n'));

      const peerId = `${role}-${crypto.randomBytes(4).toString('hex')}`;
      const peer = {
        peerId,
        role,
        displayName: displayName || role,
        roomCode,
        socket,
        admitted: role === 'ADMIN' || !waitingRoomEnabled
      };

      if (!ROOM_PEERS.has(roomCode)) ROOM_PEERS.set(roomCode, new Set());
      const peers = ROOM_PEERS.get(roomCode);

      // In 1:1 interview rooms, replace stale socket of same role on reconnect;
      // In multi-participant training classrooms, allow multiple trainees concurrently!
      if (isInterviewWs) {
        for (const existing of peers) {
          if (existing.role === role) {
            try { existing.socket.destroy(); } catch { /* ignore */ }
            peers.delete(existing);
          }
        }
      }
      peers.add(peer);

      const snapshotPeers = Array.from(peers).map((p) => ({
        peerId: p.peerId,
        role: p.role,
        displayName: p.displayName,
        admitted: p.admitted
      }));
      sendWsJson(peer, {
        type: 'room-joined',
        roomCode,
        role,
        peerId,
        waitingRoomEnabled,
        peers: snapshotPeers
      });

      broadcastRoom(roomCode, {
        type: 'peer-joined',
        peerId,
        role,
        displayName: peer.displayName,
        admitted: peer.admitted,
        peers: snapshotPeers
      }, peerId);

      let cleanedUp = false;
      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        const set = ROOM_PEERS.get(roomCode);
        if (set) {
          set.delete(peer);
          if (set.size === 0) ROOM_PEERS.delete(roomCode);
        }
        broadcastRoom(roomCode, { type: 'peer-left', peerId, role }, peerId);
        try {
          socket.end(Buffer.from([0x88, 0x00]));
          socket.destroy();
        } catch {
          // ignore socket close errors
        }
      };

      const feed = createFrameDecoder(
        (msg) => {
          const type = String(msg?.type || '');
          if (['offer', 'answer', 'ice-candidate', 'media-state', 'chat-ping', 'class-chat', 'raise-hand', 'screen-share-state'].includes(type)) {
            const outbound = { ...msg, fromPeerId: peerId, fromRole: role, senderName: peer.displayName };
            if (msg.targetPeerId) {
              sendToTargetPeer(roomCode, msg.targetPeerId, outbound);
            } else {
              broadcastRoom(roomCode, outbound, peerId);
            }
          } else if (type === 'whiteboard-update' && role === 'ADMIN' && isClassroomWs) {
            const notes = String(msg.notes || '');
            try {
              db.prepare(`UPDATE training_classes SET whiteboard_notes = ? WHERE id = ?`).run(notes, room.id);
            } catch { /* ignore */ }
            broadcastRoom(roomCode, { type: 'whiteboard-update', notes, fromPeerId: peerId }, peerId);
          } else if (type === 'admit-applicant' && role === 'ADMIN' && isInterviewWs) {
            for (const p of peers) {
              if (p.role === 'APPLICANT') p.admitted = true;
            }
            const now = new Date().toISOString();
            db.prepare(`UPDATE interview_rooms SET status = 'LIVE', started_at = COALESCE(NULLIF(started_at, ''), ?) WHERE id = ?`).run(now, room.id);
            db.prepare(`UPDATE interview_schedules SET status = 'IN_PROGRESS', updated_at = ? WHERE id = ?`).run(now, room.schedule_id);
            broadcastRoom(roomCode, { type: 'participant-admitted', by: 'ADMIN', roomStatus: 'LIVE' });
          } else if (type === 'mute-participant' && role === 'ADMIN') {
            broadcastRoom(roomCode, { type: 'remote-mute-command', muted: Boolean(msg.muted) }, peerId);
          } else if (type === 'recording-consent' && isInterviewWs) {
            const col = role === 'ADMIN' ? 'recording_consent_admin' : 'recording_consent_applicant';
            db.prepare(`UPDATE interview_rooms SET ${col} = ? WHERE id = ?`).run(msg.consent ? 1 : 0, room.id);
            const updated = db.prepare(`SELECT recording_consent_admin, recording_consent_applicant FROM interview_rooms WHERE id = ?`).get(room.id);
            broadcastRoom(roomCode, {
              type: 'recording-consent-state',
              adminConsent: Boolean(updated?.recording_consent_admin),
              applicantConsent: Boolean(updated?.recording_consent_applicant)
            });
          } else if (type === 'end-interview' && role === 'ADMIN') {
            const now = new Date().toISOString();
            if (isInterviewWs) {
              db.prepare(`UPDATE interview_rooms SET status = 'ENDED', ended_at = ? WHERE id = ?`).run(now, room.id);
              db.prepare(`UPDATE interview_schedules SET status = 'COMPLETED', updated_at = ? WHERE id = ?`).run(now, room.schedule_id);
              db.prepare(`UPDATE employee_applications SET status = 'INTERVIEW_COMPLETED', updated_at = ? WHERE id = ? AND status = 'INTERVIEW_SCHEDULED'`).run(now, room.application_id);
            } else {
              db.prepare(`UPDATE training_classes SET status = 'ENDED', ended_at = ? WHERE id = ?`).run(now, room.id);
            }
            broadcastRoom(roomCode, { type: isInterviewWs ? 'interview-ended' : 'class-ended', by: 'ADMIN' });
          }
        },
        (pingPayload) => {
          try { socket.write(encodeWsPongFrame(pingPayload)); } catch { /* ignore */ }
        },
        cleanup
      );

      socket.on('data', feed);
      socket.on('close', cleanup);
      socket.on('error', cleanup);
    } catch {
      try { socket.destroy(); } catch { /* ignore */ }
    }
  });
}
