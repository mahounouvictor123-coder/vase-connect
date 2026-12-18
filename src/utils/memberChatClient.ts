import { useEffect, useState, useCallback, useRef } from 'react';
import { MemberChatMessage, MemberChatReplyRef, UserProfile } from '../types';

const LEGACY_SHARED_CHAT_CACHE_KEY = 'vases_member_chat_messages_v1';
const STORAGE_KEY_CHAT_CACHE_PREFIX = 'vases_member_chat_messages_v2_';
const STORAGE_KEY_NOTIFIED_PREFIX = 'vases_chat_notified_ids_v1_';

export function buildConversationId(a: string, b: string): string {
  return [a, b].sort().join('__');
}

function isParticipantMessage(m: MemberChatMessage | null | undefined, userId: string | null): boolean {
  if (!m || !userId) return false;
  return m.senderId === userId || m.recipientId === userId;
}

function purgeLegacySharedCache(): void {
  try {
    localStorage.removeItem(LEGACY_SHARED_CHAT_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function loadCachedMessages(userId: string): MemberChatMessage[] {
  if (!userId) return [];
  purgeLegacySharedCache();
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_CHAT_CACHE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((m) => isParticipantMessage(m, userId));
  } catch {
    return [];
  }
}

function saveCachedMessages(userId: string | null, messages: MemberChatMessage[]): void {
  if (!userId) return;
  try {
    const ownMessages = messages.filter((m) => isParticipantMessage(m, userId));
    localStorage.setItem(
      `${STORAGE_KEY_CHAT_CACHE_PREFIX}${userId}`,
      JSON.stringify(ownMessages.slice(-300))
    );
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
  incoming: MemberChatMessage[],
  activeUserId: string | null
): MemberChatMessage[] {
  if (!activeUserId) return [];
  const map = new Map<string, MemberChatMessage>();
  for (const m of existing) {
    if (m && m.id && isParticipantMessage(m, activeUserId)) {
      map.set(m.id, m);
    }
  }
  for (const m of incoming) {
    if (!m || !m.id || !isParticipantMessage(m, activeUserId)) continue;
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
  private activeUserProfile: UserProfile | null = null;
  private chatToken: string | null = null;
  private chatTokenUserId: string | null = null;
  private tokenPromise: Promise<string | null> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackPollTimer: ReturnType<typeof setInterval> | null = null;
  private messages: MemberChatMessage[] = [];
  private onlineUserIds: string[] = [];
  private typingByPeer: Record<string, number> = {};
  private typingExpiryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private lastTypingSentAtByPeer = new Map<string, number>();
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

  private setPeerTyping(peerId: string, isTyping: boolean) {
    const existingTimer = this.typingExpiryTimers.get(peerId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.typingExpiryTimers.delete(peerId);
    }

    if (isTyping) {
      this.typingByPeer = { ...this.typingByPeer, [peerId]: Date.now() };
      const timer = setTimeout(() => {
        this.typingExpiryTimers.delete(peerId);
        if (this.typingByPeer[peerId]) {
          const next = { ...this.typingByPeer };
          delete next[peerId];
          this.typingByPeer = next;
          this.emit();
        }
      }, 3600);
      this.typingExpiryTimers.set(peerId, timer);
    } else if (this.typingByPeer[peerId]) {
      const next = { ...this.typingByPeer };
      delete next[peerId];
      this.typingByPeer = next;
    }
    this.emit();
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
      typingByPeer: this.typingByPeer,
      wsConnected: this.wsConnected,
    };
  }

  private async ensureChatToken(userId: string, forceRefresh = false): Promise<string | null> {
    if (!userId) return null;
    if (!forceRefresh && this.chatToken && this.chatTokenUserId === userId) {
      return this.chatToken;
    }
    if (!forceRefresh && this.tokenPromise && this.chatTokenUserId === userId) {
      return this.tokenPromise;
    }

    this.chatTokenUserId = userId;
    const requestPromise = (async () => {
      try {
        let resp = await fetch('/api/chat/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId }),
        });

        // If restored profile hasn't been synced to server store yet, sync once then retry session
        if (resp.status === 404 && this.activeUserProfile && this.activeUserProfile.id === userId) {
          await fetch('/api/members', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.activeUserProfile),
          }).catch(() => {});
          resp = await fetch('/api/chat/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId }),
          });
        }

        if (!resp.ok) return null;
        const data = await resp.json();
        if (this.activeUserId === userId && typeof data.token === 'string' && data.token) {
          this.chatToken = data.token;
          this.chatTokenUserId = userId;
          return data.token as string;
        }
        return null;
      } catch {
        return null;
      } finally {
        if (this.tokenPromise === requestPromise) {
          this.tokenPromise = null;
        }
      }
    })();

    this.tokenPromise = requestPromise;
    return requestPromise;
  }

  private async fetchChatAuthorized(
    userId: string,
    url: string,
    init: RequestInit = {}
  ): Promise<Response | null> {
    let token = await this.ensureChatToken(userId);
    if (!token) return null;

    const buildHeaders = (bearer: string) => ({
      ...(init.headers || {}),
      Authorization: `Bearer ${bearer}`,
    });

    let resp = await fetch(url, { ...init, headers: buildHeaders(token) });
    if (resp.status === 401) {
      token = await this.ensureChatToken(userId, true);
      if (!token) return resp;
      resp = await fetch(url, { ...init, headers: buildHeaders(token) });
    }
    return resp;
  }

  connect(userId: string, userProfile?: UserProfile | null) {
    if (!userId) return;
    if (userProfile && userProfile.id === userId) {
      this.activeUserProfile = userProfile;
    }

    const isSameUser = this.activeUserId === userId;
    if (isSameUser && this.ws && this.ws.readyState <= WebSocket.OPEN) {
      return;
    }

    if (!isSameUser) {
      for (const timer of this.typingExpiryTimers.values()) {
        clearTimeout(timer);
      }
      this.typingExpiryTimers.clear();
      this.typingByPeer = {};
      this.pendingQueue = [];
      this.onlineUserIds = [];
      this.chatToken = null;
      this.chatTokenUserId = null;
      this.tokenPromise = null;
      if (this.ws) {
        try {
          this.ws.close();
        } catch {}
        this.ws = null;
      }
    }

    this.activeUserId = userId;
    this.messages = loadCachedMessages(userId);
    this.emit();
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
    for (const timer of this.typingExpiryTimers.values()) {
      clearTimeout(timer);
    }
    this.typingExpiryTimers.clear();
    this.typingByPeer = {};
    this.messages = [];
    this.pendingQueue = [];
    this.onlineUserIds = [];
    this.activeUserId = null;
    this.activeUserProfile = null;
    this.chatToken = null;
    this.chatTokenUserId = null;
    this.tokenPromise = null;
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
    this.fallbackPollTimer = setInterval(() => {
      if (this.activeUserId && !this.wsConnected) {
        this.syncFromServer(this.activeUserId);
      }
    }, 4500);
  }

  private async openSocket() {
    if (typeof window === 'undefined' || !this.activeUserId) return;
    const targetUserId = this.activeUserId;
    const token = await this.ensureChatToken(targetUserId);
    if (!token || this.activeUserId !== targetUserId) {
      if (this.activeUserId === targetUserId) {
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
          this.openSocket();
        }, 2500);
      }
      return;
    }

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
        if (this.activeUserId !== targetUserId) {
          try {
            socket.close();
          } catch {}
          return;
        }
        this.wsConnected = true;
        socket.send(JSON.stringify({ type: 'chat:join', userId: targetUserId, token }));
        while (this.pendingQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
          const queued = this.pendingQueue.shift()!;
          if (queued.senderId === targetUserId) {
            socket.send(JSON.stringify({ type: 'chat:send', payload: queued }));
          }
        }
        this.emit();
      };

      socket.onmessage = (event) => {
        if (this.activeUserId !== targetUserId) return;
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'chat:error' && data.code === 'UNAUTHORIZED') {
            this.chatToken = null;
            this.wsConnected = false;
            return;
          }
          if (data.type === 'chat:init') {
            if (Array.isArray(data.messages)) {
              this.messages = mergeMessagesIdempotently(
                this.messages,
                data.messages,
                targetUserId
              );
              saveCachedMessages(targetUserId, this.messages);
              this.notifyNewIncomingMessages(
                data.messages.filter((m: MemberChatMessage) => isParticipantMessage(m, targetUserId))
              );
            }
            if (Array.isArray(data.onlineUserIds)) {
              this.onlineUserIds = data.onlineUserIds;
            }
            this.emit();
          } else if (data.type === 'chat:message' && data.message) {
            if (!isParticipantMessage(data.message, targetUserId)) return;
            if (data.message.senderId && this.typingByPeer[data.message.senderId]) {
              this.setPeerTyping(data.message.senderId, false);
            }
            this.messages = mergeMessagesIdempotently(
              this.messages,
              [data.message],
              targetUserId
            );
            saveCachedMessages(targetUserId, this.messages);
            this.notifyNewIncomingMessages([data.message]);
            this.emit();
          } else if (
            (data.type === 'chat:reaction' || data.type === 'chat:whatsapp_pushed') &&
            data.message
          ) {
            if (!isParticipantMessage(data.message, targetUserId)) return;
            this.messages = mergeMessagesIdempotently(
              this.messages,
              [data.message],
              targetUserId
            );
            saveCachedMessages(targetUserId, this.messages);
            this.emit();
          } else if (data.type === 'chat:typing' && data.senderId) {
            this.setPeerTyping(String(data.senderId), Boolean(data.isTyping));
          } else if (data.type === 'chat:read' && data.conversationId && data.readAt) {
            this.messages = this.messages.map((m) =>
              m.conversationId === data.conversationId &&
              m.recipientId === data.readerId &&
              !m.readAt
                ? { ...m, readAt: data.readAt }
                : m
            );
            saveCachedMessages(targetUserId, this.messages);
            this.emit();
          } else if (data.type === 'chat:presence' && Array.isArray(data.onlineUserIds)) {
            this.onlineUserIds = data.onlineUserIds;
            this.emit();
          }
        } catch {
          // Ignore malformed WS packets
        }
      };

      socket.onclose = (closeEvent) => {
        this.wsConnected = false;
        if (closeEvent.code === 4001) {
          this.chatToken = null;
        }
        this.emit();
        if (this.activeUserId === targetUserId) {
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            this.openSocket();
          }, 2000);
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
      const resp = await this.fetchChatAuthorized(
        userId,
        `/api/chat/messages?userId=${encodeURIComponent(userId)}`
      );
      if (!resp || !resp.ok || this.activeUserId !== userId) return;
      const data = await resp.json();
      if (Array.isArray(data.messages)) {
        this.messages = mergeMessagesIdempotently(this.messages, data.messages, userId);
        saveCachedMessages(userId, this.messages);
        this.notifyNewIncomingMessages(
          data.messages.filter((m: MemberChatMessage) => isParticipantMessage(m, userId))
        );
      }
      if (Array.isArray(data.onlineUserIds)) {
        this.onlineUserIds = data.onlineUserIds;
      }
      this.emit();
    } catch {
      // Offline mode continues using cached messages
    }
  }

  sendTyping(peerId: string, isTyping: boolean) {
    if (!this.activeUserId || !peerId || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    const now = Date.now();
    const lastSent = this.lastTypingSentAtByPeer.get(peerId) || 0;
    if (isTyping && now - lastSent < 1400) {
      return;
    }
    this.lastTypingSentAtByPeer.set(peerId, isTyping ? now : 0);
    try {
      this.ws.send(
        JSON.stringify({
          type: 'chat:typing',
          senderId: this.activeUserId,
          recipientId: peerId,
          isTyping,
        })
      );
    } catch {}
  }

  async sendMessage(
    sender: UserProfile,
    recipient: UserProfile,
    content: string,
    options?: {
      imageUrl?: string;
      replyTo?: MemberChatReplyRef;
    }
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
      imageUrl: options?.imageUrl,
      replyTo: options?.replyTo,
      createdAt: new Date().toISOString(),
    };

    // Optimistic update immediately
    this.messages = mergeMessagesIdempotently(this.messages, [message], sender.id);
    saveCachedMessages(sender.id, this.messages);
    this.emit();
    this.sendTyping(recipient.id, false);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat:send', payload: message }));
    } else {
      this.pendingQueue.push(message);
    }

    this.fetchChatAuthorized(sender.id, '/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    })
      .then(async (resp) => {
        if (!resp || !resp.ok || this.activeUserId !== sender.id) return;
        const data = await resp.json();
        if (data.message) {
          this.messages = mergeMessagesIdempotently(this.messages, [data.message], sender.id);
          saveCachedMessages(sender.id, this.messages);
          this.emit();
        }
      })
      .catch(() => {});

    return message;
  }

  async toggleReaction(messageId: string, user: UserProfile, emoji: string) {
    const userName = `${user.firstName} ${user.lastName}`.trim();

    // Optimistic reaction update
    this.messages = this.messages.map((msg) => {
      if (msg.id !== messageId || !isParticipantMessage(msg, user.id)) return msg;
      const nextReactions: Record<string, Array<{ userId: string; userName: string }>> = {};
      if (msg.reactions) {
        for (const [k, list] of Object.entries(msg.reactions)) {
          nextReactions[k] = [...list];
        }
      }
      const alreadySame = (nextReactions[emoji] || []).some((r) => r.userId === user.id);
      for (const [k, list] of Object.entries(nextReactions)) {
        const filtered = list.filter((r) => r.userId !== user.id);
        if (filtered.length > 0) {
          nextReactions[k] = filtered;
        } else {
          delete nextReactions[k];
        }
      }
      if (!alreadySame) {
        nextReactions[emoji] = [...(nextReactions[emoji] || []), { userId: user.id, userName }];
      }
      return {
        ...msg,
        reactions: Object.keys(nextReactions).length > 0 ? nextReactions : undefined,
      };
    });
    saveCachedMessages(user.id, this.messages);
    this.emit();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'chat:react',
          messageId,
          userId: user.id,
          userName,
          emoji,
        })
      );
    } else {
      this.fetchChatAuthorized(user.id, '/api/chat/react', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId, userId: user.id, userName, emoji }),
      }).catch(() => {});
    }
  }

  async uploadChatImage(file: File, userId?: string | null): Promise<string | null> {
    const uid = userId || this.activeUserId;
    if (!uid) return null;
    try {
      const resp = await this.fetchChatAuthorized(uid, '/api/chat/upload', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'image/jpeg',
          'x-file-name': encodeURIComponent(file.name || 'photo.jpg'),
          'x-mime-type': file.type || 'image/jpeg',
        },
        body: file,
      });
      if (!resp || !resp.ok) return null;
      const data = await resp.json();
      return typeof data.imageUrl === 'string' ? data.imageUrl : null;
    } catch {
      return null;
    }
  }

  async markConversationRead(userId: string, peerId: string) {
    const convId = buildConversationId(userId, peerId);
    const hasUnread = this.messages.some(
      (m) => m.conversationId === convId && m.senderId === peerId && m.recipientId === userId && !m.readAt
    );
    if (!hasUnread) return;

    const now = new Date().toISOString();
    this.messages = this.messages.map((m) =>
      m.conversationId === convId && m.senderId === peerId && m.recipientId === userId && !m.readAt
        ? { ...m, readAt: now }
        : m
    );
    saveCachedMessages(userId, this.messages);
    this.emit();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat:read', userId, peerId }));
    }

    try {
      await this.fetchChatAuthorized(userId, '/api/chat/read', {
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
    const actorId = this.activeUserId || message.senderId;
    if (!actorId) {
      return {
        success: false,
        error: 'Session de messagerie requise pour pousser le message.',
      };
    }
    try {
      const resp = await this.fetchChatAuthorized(actorId, '/api/chat/push-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId: message.id,
          senderId: message.senderId,
          senderName: message.senderName,
          recipientId: recipient.id,
          recipientName: `${recipient.firstName} ${recipient.lastName}`.trim(),
          recipientPhone: message.recipientPhone || recipient.whatsappNumber || recipient.phone,
          content: message.content || (message.imageUrl ? '[Photo]' : ''),
        }),
      });
      if (!resp) {
        return {
          success: false,
          error: 'Session de messagerie indisponible.',
        };
      }
      const data = await resp.json();
      if (!resp.ok) {
        return {
          success: false,
          error: data.error || "Impossible d'envoyer sur WhatsApp pour le moment.",
        };
      }
      if (data.message && this.activeUserId === actorId) {
        this.messages = mergeMessagesIdempotently(this.messages, [data.message], actorId);
        saveCachedMessages(actorId, this.messages);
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
    osc1.frequency.setValueAtTime(587.33, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.14);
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
    if (nextId && currentUser) {
      userIdRef.current = nextId;
      memberChatClient.connect(nextId, currentUser);
    } else if (userIdRef.current) {
      userIdRef.current = null;
      memberChatClient.disconnect();
    }
  }, [currentUser?.id]);

  const sendMessage = useCallback(
    async (
      recipient: UserProfile,
      content: string,
      options?: { imageUrl?: string; replyTo?: MemberChatReplyRef }
    ) => {
      if (!currentUser) return null;
      return memberChatClient.sendMessage(currentUser, recipient, content, options);
    },
    [currentUser]
  );

  const sendTyping = useCallback((peerId: string, isTyping: boolean) => {
    memberChatClient.sendTyping(peerId, isTyping);
  }, []);

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (!currentUser) return;
      return memberChatClient.toggleReaction(messageId, currentUser, emoji);
    },
    [currentUser]
  );

  const uploadChatImage = useCallback(
    async (file: File) => {
      if (!currentUser) return null;
      return memberChatClient.uploadChatImage(file, currentUser.id);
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

  const ownMessages = currentUser
    ? snapshot.messages.filter((m) => isParticipantMessage(m, currentUser.id))
    : [];

  const unreadCount = currentUser
    ? ownMessages.filter((m) => m.recipientId === currentUser.id && !m.readAt).length
    : 0;

  return {
    messages: ownMessages,
    onlineUserIds: snapshot.onlineUserIds,
    typingByPeer: snapshot.typingByPeer,
    wsConnected: snapshot.wsConnected,
    unreadCount,
    sendMessage,
    sendTyping,
    toggleReaction,
    uploadChatImage,
    markRead,
    pushToWhatsApp,
  };
}
