import { useEffect, useState, useCallback, useRef } from 'react';
import { MemberChatMessage, UserProfile } from '../types';

const STORAGE_KEY_CHAT_CACHE = 'vases_member_chat_messages_v1';
const STORAGE_KEY_NOTIFIED_PREFIX = 'vases_chat_notified_ids_v1_';

export function buildConversationId(a: string, b: string): string {
  return [a, b].sort().join('__');
}

function loadCachedMessages(): MemberChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHAT_CACHE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedMessages(messages: MemberChatMessage[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_CHAT_CACHE, JSON.stringify(messages.slice(-300)));
  } catch {
    // Ignore storage quota errors
  }
}

function loadNotifiedIds(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_NOTIFIED_PREFIX}${userId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveNotifiedIds(userId: string, ids: Set<string>): void {
  try {
    const arr = Array.from(ids).slice(-250);
    localStorage.setItem(`${STORAGE_KEY_NOTIFIED_PREFIX}${userId}`, JSON.stringify(arr));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeMessagesIdempotently(
  existing: MemberChatMessage[],
  incoming: MemberChatMessage[]
): MemberChatMessage[] {
  const map = new Map<string, MemberChatMessage>();
  for (const m of existing) {
    if (m && m.id) map.set(m.id, m);
  }
  for (const m of incoming) {
    if (!m || !m.id) continue;
    const prev = map.get(m.id);
    map.set(m.id, prev ? { ...prev, ...m } : m);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export interface PushWhatsAppResult {
  success: boolean;
  deliveredDirectly?: boolean;
  provider?: 'whatsapp_cloud' | 'webhook' | 'server_outbox';
  phoneFormatted?: string;
  formattedText?: string;
  gatewayConfigured?: boolean;
  gatewayError?: string;
  message?: MemberChatMessage;
  error?: string;
}

class MemberChatClient {
  private ws: WebSocket | null = null;
  private activeUserId: string | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackPollTimer: ReturnType<typeof setInterval> | null = null;
  private messages: MemberChatMessage[] = loadCachedMessages();
  private onlineUserIds: string[] = [];
  private wsConnected = false;
  private pendingQueue: MemberChatMessage[] = [];
  private listeners = new Set<() => void>();
  private incomingListeners = new Set<(msg: MemberChatMessage) => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeIncoming(listener: (msg: MemberChatMessage) => void): () => void {
    this.incomingListeners.add(listener);
    return () => {
      this.incomingListeners.delete(listener);
    };
  }

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private notifyNewIncomingMessages(candidates: MemberChatMessage[]) {
    if (!this.activeUserId || candidates.length === 0) return;
    const uid = this.activeUserId;
    const notified = loadNotifiedIds(uid);
    let added = false;

    for (const msg of candidates) {
      if (
        msg &&
        msg.id &&
        msg.recipientId === uid &&
        msg.senderId !== uid &&
        !msg.readAt &&
        !notified.has(msg.id)
      ) {
        notified.add(msg.id);
        added = true;
        for (const cb of this.incomingListeners) {
          try {
            cb(msg);
          } catch {}
        }
      }
    }

    if (added) {
      saveNotifiedIds(uid, notified);
    }
  }

  getSnapshot() {
    return {
      messages: this.messages,
      onlineUserIds: this.onlineUserIds,
      wsConnected: this.wsConnected,
    };
  }

  connect(userId: string) {
    if (!userId) return;
    const isSameUser = this.activeUserId === userId;
    if (isSameUser && this.ws && this.ws.readyState <= WebSocket.OPEN) {
      return;
    }

    this.activeUserId = userId;
    // Check cached unread messages immediately for this user
    this.notifyNewIncomingMessages(this.messages);
    this.syncFromServer(userId);
    this.openSocket();
    this.ensureFallbackSync();
  }

  disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.fallbackPollTimer) {
      clearInterval(this.fallbackPollTimer);
      this.fallbackPollTimer = null;
    }
    this.activeUserId = null;
    this.wsConnected = false;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.emit();
  }

  private ensureFallbackSync() {
    if (this.fallbackPollTimer) return;
    // Only fetches over HTTP while WebSocket is disconnected
    this.fallbackPollTimer = setInterval(() => {
      if (this.activeUserId && !this.wsConnected) {
        this.syncFromServer(this.activeUserId);
      }
    }, 4500);
  }

  private openSocket() {
    if (typeof window === 'undefined' || !this.activeUserId) return;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/chat`;

    try {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => {
        this.wsConnected = true;
        if (this.activeUserId) {
          socket.send(JSON.stringify({ type: 'chat:join', userId: this.activeUserId }));
        }
        // Flush pending offline/disconnect queue
        while (this.pendingQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
          const queued = this.pendingQueue.shift()!;
          socket.send(JSON.stringify({ type: 'chat:send', payload: queued }));
        }
        this.emit();
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'chat:init') {
            if (Array.isArray(data.messages)) {
              this.messages = mergeMessagesIdempotently(this.messages, data.messages);
              saveCachedMessages(this.messages);
              this.notifyNewIncomingMessages(data.messages);
            }
            if (Array.isArray(data.onlineUserIds)) {
              this.onlineUserIds = data.onlineUserIds;
            }
            this.emit();
          } else if (data.type === 'chat:message' && data.message) {
            this.messages = mergeMessagesIdempotently(this.messages, [data.message]);
            saveCachedMessages(this.messages);
            this.notifyNewIncomingMessages([data.message]);
            this.emit();
          } else if (data.type === 'chat:whatsapp_pushed' && data.message) {
            this.messages = mergeMessagesIdempotently(this.messages, [data.message]);
            saveCachedMessages(this.messages);
            this.emit();
          } else if (data.type === 'chat:read' && data.conversationId && data.readAt) {
            this.messages = this.messages.map((m) =>
              m.conversationId === data.conversationId &&
              m.recipientId === data.readerId &&
              !m.readAt
                ? { ...m, readAt: data.readAt }
                : m
            );
            saveCachedMessages(this.messages);
            this.emit();
          } else if (data.type === 'chat:presence' && Array.isArray(data.onlineUserIds)) {
            this.onlineUserIds = data.onlineUserIds;
            this.emit();
          }
        } catch {
          // Ignore malformed WS packets
        }
      };

      socket.onclose = () => {
        this.wsConnected = false;
        this.emit();
        if (this.activeUserId) {
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            this.openSocket();
          }, 2500);
        }
      };

      socket.onerror = () => {
        this.wsConnected = false;
      };
    } catch {
      this.wsConnected = false;
    }
  }

  async syncFromServer(userId: string) {
    try {
      const resp = await fetch(`/api/chat/messages?userId=${encodeURIComponent(userId)}`);
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.messages)) {
        this.messages = mergeMessagesIdempotently(this.messages, data.messages);
        saveCachedMessages(this.messages);
        this.notifyNewIncomingMessages(data.messages);
      }
      if (Array.isArray(data.onlineUserIds)) {
        this.onlineUserIds = data.onlineUserIds;
      }
      this.emit();
    } catch {
      // Offline mode continues using cached messages
    }
  }

  async sendMessage(
    sender: UserProfile,
    recipient: UserProfile,
    content: string
  ): Promise<MemberChatMessage> {
    const cleanContent = content.trim();
    const message: MemberChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      conversationId: buildConversationId(sender.id, recipient.id),
      senderId: sender.id,
      senderName: `${sender.firstName} ${sender.lastName}`.trim(),
      senderPhoto: sender.photoUrl,
      senderPhone: sender.whatsappNumber || sender.phone,
      recipientId: recipient.id,
      recipientName: `${recipient.firstName} ${recipient.lastName}`.trim(),
      recipientPhoto: recipient.photoUrl,
      recipientPhone: recipient.whatsappNumber || recipient.phone,
      content: cleanContent,
      createdAt: new Date().toISOString(),
    };

    // Optimistic update immediately
    this.messages = mergeMessagesIdempotently(this.messages, [message]);
    saveCachedMessages(this.messages);
    this.emit();

    // Send over WebSocket + REST guarantee
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat:send', payload: message }));
    } else {
      this.pendingQueue.push(message);
    }

    try {
      const resp = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.message) {
          this.messages = mergeMessagesIdempotently(this.messages, [data.message]);
          saveCachedMessages(this.messages);
          this.emit();
          return data.message;
        }
      }
    } catch {
      // Queued for next reconnect
    }

    return message;
  }

  async markConversationRead(userId: string, peerId: string) {
    const convId = buildConversationId(userId, peerId);
    const hasUnread = this.messages.some(
      (m) => m.conversationId === convId && m.recipientId === userId && !m.readAt
    );
    if (!hasUnread) return;

    const now = new Date().toISOString();
    this.messages = this.messages.map((m) =>
      m.conversationId === convId && m.recipientId === userId && !m.readAt
        ? { ...m, readAt: now }
        : m
    );
    saveCachedMessages(this.messages);
    this.emit();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat:read', userId, peerId }));
    }

    try {
      await fetch('/api/chat/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, peerId }),
      });
    } catch {
      // Ignore network errors
    }
  }

  async pushToWhatsApp(
    message: MemberChatMessage,
    recipient: UserProfile
  ): Promise<PushWhatsAppResult> {
    try {
      const resp = await fetch('/api/chat/push-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: message.id,
          senderId: message.senderId,
          senderName: message.senderName,
          recipientId: recipient.id,
          recipientName: `${recipient.firstName} ${recipient.lastName}`.trim(),
          recipientPhone: message.recipientPhone || recipient.whatsappNumber || recipient.phone,
          content: message.content,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        return {
          success: false,
          error: data.error || "Impossible d'envoyer sur WhatsApp pour le moment.",
        };
      }
      if (data.message) {
        this.messages = mergeMessagesIdempotently(this.messages, [data.message]);
        saveCachedMessages(this.messages);
        this.emit();
      }
      return data as PushWhatsAppResult;
    } catch {
      return {
        success: false,
        error: 'Connexion serveur indisponible pour pousser le message vers WhatsApp.',
      };
    }
  }
}

export const memberChatClient = new MemberChatClient();

export function playSoftNotificationTone() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.14); // A5
    gain1.gain.setValueAtTime(0.08, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);
  } catch {
    // Ignore autoplay restriction errors
  }
}

export function useMemberChat(currentUser: UserProfile | null) {
  const [snapshot, setSnapshot] = useState(() => memberChatClient.getSnapshot());
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    const unsub = memberChatClient.subscribe(() => {
      setSnapshot(memberChatClient.getSnapshot());
    });
    return unsub;
  }, []);

  useEffect(() => {
    const nextId = currentUser?.id || null;
    if (nextId) {
      userIdRef.current = nextId;
      memberChatClient.connect(nextId);
    } else if (userIdRef.current) {
      userIdRef.current = null;
      memberChatClient.disconnect();
    }
  }, [currentUser?.id]);

  const sendMessage = useCallback(
    async (recipient: UserProfile, content: string) => {
      if (!currentUser) return null;
      return memberChatClient.sendMessage(currentUser, recipient, content);
    },
    [currentUser]
  );

  const markRead = useCallback(
    async (peerId: string) => {
      if (!currentUser) return;
      return memberChatClient.markConversationRead(currentUser.id, peerId);
    },
    [currentUser]
  );

  const pushToWhatsApp = useCallback(
    async (message: MemberChatMessage, recipient: UserProfile) => {
      return memberChatClient.pushToWhatsApp(message, recipient);
    },
    []
  );

  const unreadCount = currentUser
    ? snapshot.messages.filter((m) => m.recipientId === currentUser.id && !m.readAt).length
    : 0;

  return {
    messages: snapshot.messages,
    onlineUserIds: snapshot.onlineUserIds,
    wsConnected: snapshot.wsConnected,
    unreadCount,
    sendMessage,
    markRead,
    pushToWhatsApp,
  };
}
