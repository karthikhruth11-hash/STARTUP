// KAVRON • BEYOND LIMITS — Real-Time In-Website Live Chat Service
// Enables direct, two-way communication between Website Visitors / Customers and Admin (Founder Karthik C.)
// Supports real-time cross-tab sync via BroadcastChannel & LocalStorage, text messages, voice notes, and audio chimes.

import { BUSINESS_CONFIG } from '../config/businessConfig';

const STORAGE_KEY = 'kavron_live_website_chats_v1';
const GUEST_ID_KEY = 'kavron_guest_chat_thread_id';
const CHANNEL_NAME = 'kavron_live_chat_channel';

// Dedicated BroadcastChannel for instant cross-tab / cross-window messaging
let broadcastChannel = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  } catch (e) {
    console.warn('BroadcastChannel not supported in this environment', e);
  }
}

// Gentle audio synthesizer for notifications via Web Audio API (Zero external assets needed)
export function playChatNotificationSound(type = 'incoming') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, ctx.currentTime);

    if (type === 'incoming') {
      // Pleasant two-tone chime for incoming message (880Hz -> 1320Hz)
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } else {
      // Subtle click/chime for sent message (520Hz -> 680Hz)
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(680, ctx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    }
  } catch (e) {
    // Ignore audio autoplay policy restrictions
  }
}

// Get or create persistent Guest Thread ID for visitor
export function getGuestThreadId() {
  if (typeof window === 'undefined') return 'guest_session_1';
  let guestId = localStorage.getItem(GUEST_ID_KEY);
  if (!guestId) {
    guestId = `chat_guest_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    localStorage.setItem(GUEST_ID_KEY, guestId);
  }
  return guestId;
}

// Load all threads from localStorage
export function getAllChatThreads() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Initialize with default guest thread welcoming message
      const defaultThreadId = getGuestThreadId();
      const initialStore = {
        [defaultThreadId]: createInitialThread(defaultThreadId, 'Website Visitor', '', '')
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialStore));
      return Object.values(initialStore);
    }
    const store = JSON.parse(raw);
    return Object.values(store).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  } catch (err) {
    console.error('Error reading live chat store', err);
    return [];
  }
}

// Retrieve single thread
export function getChatThread(threadId) {
  if (!threadId || typeof window === 'undefined') return null;
  const threads = getAllChatThreads();
  const thread = threads.find(t => t.id === threadId);
  if (!thread) {
    const newThread = createInitialThread(threadId, 'Website Visitor', '', '');
    saveThread(newThread);
    return newThread;
  }
  return thread;
}

// Create new thread structure with Karthik's verified welcome message
function createInitialThread(threadId, customerName = 'Website Visitor', customerEmail = '', customerPhone = '') {
  const now = new Date().toISOString();
  return {
    id: threadId,
    customerName: customerName || 'Website Visitor',
    customerEmail: customerEmail || '',
    customerPhone: customerPhone || '',
    projectInterest: 'Bespoke Web / AI Project',
    createdAt: now,
    updatedAt: now,
    unreadByAdmin: 0,
    unreadByCustomer: 1,
    status: 'active', // 'active' | 'resolved'
    messages: [
      {
        id: `msg_welcome_${Date.now()}`,
        sender: 'admin',
        senderName: `${BUSINESS_CONFIG.founderName} (Founder & Lead Architect)`,
        type: 'text',
        text: `Welcome to ${BUSINESS_CONFIG.brandName}. I am ${BUSINESS_CONFIG.founderName}, Founder & Lead Architect. Here is how we engineer and deliver your platform:`,
        steps: [
          {
            step: 1,
            title: 'Websites, Apps & Full Source Code',
            summary: 'Corporate websites, SaaS web apps, mobile apps, and AI platforms built with 100% client code ownership.'
          },
          {
            step: 2,
            title: '24/7 AI Concierge & Automation',
            summary: 'Autonomous ML lead scoring, instant customer explanations, voice notes, and automated workflow triggers.'
          },
          {
            step: 3,
            title: 'Live Tracking & Instant Quotes',
            summary: 'Tap any quick topic below or describe your requirements for a tailored architecture plan and timeline.'
          }
        ],
        timestamp: now,
        status: 'delivered'
      }
    ]
  };
}

// Save single thread to localStorage and broadcast update
export function saveThread(thread) {
  if (typeof window === 'undefined' || !thread) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const store = raw ? JSON.parse(raw) : {};
    store[thread.id] = thread;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));

    // Broadcast change to other windows / tabs
    if (broadcastChannel) {
      broadcastChannel.postMessage({ type: 'CHAT_UPDATED', threadId: thread.id });
    }
  } catch (err) {
    console.error('Failed to save chat thread', err);
  }
}

// Send a message from either Customer or Admin
export function sendChatMessage({
  threadId,
  sender = 'customer', // 'customer' | 'admin'
  senderName = '',
  text = '',
  type = 'text', // 'text' | 'voice' | 'quick-reply'
  audioUrl = null,
  audioDuration = 0,
  steps = null,
  actions = null,
  customerInfo = null
}) {
  if (!threadId) return null;

  let thread = getChatThread(threadId);
  if (!thread) {
    thread = createInitialThread(
      threadId,
      customerInfo?.name || 'Website Visitor',
      customerInfo?.email || '',
      customerInfo?.phone || ''
    );
  }

  // Update customer info if passed
  if (customerInfo) {
    if (customerInfo.name && thread.customerName === 'Website Visitor') thread.customerName = customerInfo.name;
    if (customerInfo.email) thread.customerEmail = customerInfo.email;
    if (customerInfo.phone) thread.customerPhone = customerInfo.phone;
    if (customerInfo.projectInterest) thread.projectInterest = customerInfo.projectInterest;
  }

  const now = new Date().toISOString();
  const newMsg = {
    id: `msg_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    sender,
    senderName: senderName || (sender === 'admin' ? `${BUSINESS_CONFIG.founderName} (Lead Architect)` : thread.customerName),
    type,
    text: text.trim(),
    audioUrl,
    audioDuration,
    steps: Array.isArray(steps) && steps.length > 0 ? steps : null,
    actions: Array.isArray(actions) && actions.length > 0 ? actions : null,
    timestamp: now,
    status: 'delivered'
  };

  thread.messages.push(newMsg);
  thread.updatedAt = now;

  if (sender === 'customer') {
    thread.unreadByAdmin = (thread.unreadByAdmin || 0) + 1;
    playChatNotificationSound('outgoing');
  } else {
    thread.unreadByCustomer = (thread.unreadByCustomer || 0) + 1;
    playChatNotificationSound('incoming');
  }

  saveThread(thread);

  return newMsg;
}

// Mark thread as read
export function markThreadAsRead(threadId, reader = 'customer') {
  if (!threadId) return;
  const thread = getChatThread(threadId);
  if (!thread) return;

  if (reader === 'admin') {
    thread.unreadByAdmin = 0;
  } else {
    thread.unreadByCustomer = 0;
  }
  saveThread(thread);
}

// Subscribe to real-time chat changes
export function subscribeToChatUpdates(callback) {
  if (typeof window === 'undefined') return () => {};

  const handleBroadcast = (event) => {
    if (event?.data?.type === 'CHAT_UPDATED') {
      callback(event.data.threadId);
    }
  };

  const handleStorage = (event) => {
    if (event.key === STORAGE_KEY) {
      callback(null);
    }
  };

  if (broadcastChannel) {
    broadcastChannel.addEventListener('message', handleBroadcast);
  }
  window.addEventListener('storage', handleStorage);

  return () => {
    if (broadcastChannel) {
      broadcastChannel.removeEventListener('message', handleBroadcast);
    }
    window.removeEventListener('storage', handleStorage);
  };
}

// Delete thread
export function deleteChatThread(threadId) {
  if (typeof window === 'undefined' || !threadId) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const store = JSON.parse(raw);
    delete store[threadId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    if (broadcastChannel) {
      broadcastChannel.postMessage({ type: 'CHAT_UPDATED', threadId });
    }
  } catch (e) {
    console.error('Error deleting chat thread', e);
  }
}
