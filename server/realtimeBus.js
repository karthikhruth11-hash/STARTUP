/**
 * Real-time SSE (Server-Sent Events) bus scoped strictly per authenticated recipient email.
 * Zero cross-tenant leakage: events are delivered only to explicit recipient emails.
 */
const subscribersByEmail = new Map();

export function subscribeRealtimeClient(email, res) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !res) return () => {};

  if (!subscribersByEmail.has(cleanEmail)) {
    subscribersByEmail.set(cleanEmail, new Set());
  }
  const set = subscribersByEmail.get(cleanEmail);
  const client = { res, connectedAt: Date.now() };
  set.add(client);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
      set.delete(client);
    }
  }, 20_000);

  return () => {
    clearInterval(heartbeat);
    set.delete(client);
    if (set.size === 0) subscribersByEmail.delete(cleanEmail);
  };
}

export function emitRealtimeEventToEmails(recipientEmails, eventName, payload) {
  const uniqueEmails = Array.from(
    new Set((recipientEmails || []).map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))
  );
  if (uniqueEmails.length === 0) return 0;

  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  let delivered = 0;

  for (const email of uniqueEmails) {
    const clients = subscribersByEmail.get(email);
    if (!clients) continue;
    for (const client of clients) {
      try {
        client.res.write(frame);
        delivered++;
      } catch {
        clients.delete(client);
      }
    }
  }
  return delivered;
}

export function getRealtimeSubscriberCount() {
  let count = 0;
  for (const set of subscribersByEmail.values()) {
    count += set.size;
  }
  return count;
}
