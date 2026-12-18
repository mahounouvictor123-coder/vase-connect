import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Send,
  MessageCircle,
  Search,
  Lock,
  Sparkles,
  ArrowLeft,
  User,
  Smile,
  Reply,
  Image as ImageIcon,
  X,
  Info,
  Check,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { MemberChatMessage, MemberChatReaction, MemberChatReplyRef, UserProfile } from '../../types';
import {
  buildConversationId,
  PushWhatsAppResult,
  useMemberChat,
} from '../../utils/memberChatClient';

const QUICK_REACTIONS = ['🙏', '❤️', '👍', '🔥', '🙌', '😂'];
const COMPOSER_EMOJIS = ['🙏', '❤️', '👍', '😊', '🔥', '🙌', '🎉', '👏', '🕊️', '📖', '✨', '🤝'];

function formatTimeSeparator(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const timeStr = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMsgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfMsgDay) / (1000 * 60 * 60 * 24));

  if (dayDiff === 0) return `Aujourd'hui · ${timeStr}`;
  if (dayDiff === 1) return `Hier · ${timeStr}`;
  return `${date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
  })} · ${timeStr}`;
}

interface MemberChatPanelProps {
  currentUser: UserProfile | null;
  targetMember?: UserProfile | null;
  members?: UserProfile[];
  onOpenAuth?: () => void;
  onConversationRead?: (peerId: string) => void;
  onBackToList?: () => void;
  onToggleInfo?: () => void;
  showInfoOpen?: boolean;
  compact?: boolean;
  fullHeight?: boolean;
}

export const MemberChatPanel: React.FC<MemberChatPanelProps> = ({
  currentUser,
  targetMember = null,
  members = [],
  onOpenAuth,
  onConversationRead,
  onBackToList,
  onToggleInfo,
  showInfoOpen = false,
  compact = false,
  fullHeight = false,
}) => {
  const {
    messages,
    onlineUserIds,
    typingByPeer,
    wsConnected,
    sendMessage,
    sendTyping,
    toggleReaction,
    uploadChatImage,
    markRead,
    pushToWhatsApp,
  } = useMemberChat(currentUser);

  const [selectedPeer, setSelectedPeer] = useState<UserProfile | null>(targetMember);
  const [peerSearch, setPeerSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [replyingTo, setReplyingTo] = useState<MemberChatReplyRef | null>(null);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [alsoPushWa, setAlsoPushWa] = useState(false);
  const [showEmojiTray, setShowEmojiTray] = useState(false);
  const [activeReactionMenuMsgId, setActiveReactionMenuMsgId] = useState<string | null>(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [pushingMsgId, setPushingMsgId] = useState<string | null>(null);
  const [pushFeedbackByMsg, setPushFeedbackByMsg] = useState<Record<string, PushWhatsAppResult>>({});
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isNearBottomRef = useRef(true);
  const prevMsgCountRef = useRef(0);

  useEffect(() => {
    if (targetMember) {
      setSelectedPeer(targetMember);
    }
  }, [targetMember]);

  const activePeer = targetMember || selectedPeer;

  // Reset composer transient state when switching conversations
  useEffect(() => {
    setReplyingTo(null);
    setPendingImageUrl(null);
    setShowEmojiTray(false);
    setActiveReactionMenuMsgId(null);
    setAlsoPushWa(false);
    isNearBottomRef.current = true;
    prevMsgCountRef.current = 0;
  }, [activePeer?.id]);

  const conversationMessages = useMemo(() => {
    if (!currentUser || !activePeer) return [];
    const convId = buildConversationId(currentUser.id, activePeer.id);
    return messages.filter(
      (m) =>
        m.conversationId === convId &&
        ((m.senderId === currentUser.id && m.recipientId === activePeer.id) ||
          (m.senderId === activePeer.id && m.recipientId === currentUser.id))
    );
  }, [messages, currentUser, activePeer]);

  const isPeerTyping = Boolean(activePeer && typingByPeer[activePeer.id]);

  useEffect(() => {
    if (currentUser && activePeer) {
      markRead(activePeer.id);
      onConversationRead?.(activePeer.id);
    }
  }, [currentUser?.id, activePeer?.id, conversationMessages.length, markRead, onConversationRead]);

  // Smooth auto-scroll on open, new message if near bottom, or typing start
  useEffect(() => {
    const count = conversationMessages.length;
    const isInitialLoad = prevMsgCountRef.current === 0 && count > 0;
    const hasNew = count > prevMsgCountRef.current;
    prevMsgCountRef.current = count;

    if (isInitialLoad) {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      });
      setShowScrollToBottom(false);
      return;
    }

    if (hasNew || isPeerTyping) {
      const lastMsg = conversationMessages[count - 1];
      const sentByMe = lastMsg && currentUser && lastMsg.senderId === currentUser.id;
      if (isNearBottomRef.current || sentByMe) {
        requestAnimationFrame(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        });
        setShowScrollToBottom(false);
      } else if (hasNew) {
        setShowScrollToBottom(true);
      }
    }
  }, [conversationMessages.length, isPeerTyping, activePeer?.id, currentUser?.id]);

  // Auto-resize composer textarea smoothly
  const adjustTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, []);

  useEffect(() => {
    adjustTextareaHeight();
  }, [draft, adjustTextareaHeight]);

  // Last outgoing message read by peer (for Messenger mini-avatar receipt)
  const lastReadSentMsgId = useMemo(() => {
    if (!currentUser) return null;
    for (let i = conversationMessages.length - 1; i >= 0; i--) {
      const m = conversationMessages[i];
      if (m.senderId === currentUser.id && m.readAt) return m.id;
    }
    return null;
  }, [conversationMessages, currentUser]);

  const lastSentMsgId = useMemo(() => {
    if (!currentUser) return null;
    for (let i = conversationMessages.length - 1; i >= 0; i--) {
      if (conversationMessages[i].senderId === currentUser.id) return conversationMessages[i].id;
    }
    return null;
  }, [conversationMessages, currentUser]);

  // Contacts list for Inbox mode (ProfileView)
  const peersWithSummary = useMemo(() => {
    if (!currentUser) return [];
    const otherMembers = members.filter((m) => m.id !== currentUser.id);
    const q = peerSearch.trim().toLowerCase();

    return otherMembers
      .map((member) => {
        const convId = buildConversationId(currentUser.id, member.id);
        const convMsgs = messages.filter(
          (m) =>
            m.conversationId === convId &&
            ((m.senderId === currentUser.id && m.recipientId === member.id) ||
              (m.senderId === member.id && m.recipientId === currentUser.id))
        );
        const lastMsg = convMsgs[convMsgs.length - 1];
        const unreadCount = convMsgs.filter(
          (m) => m.senderId === member.id && m.recipientId === currentUser.id && !m.readAt
        ).length;
        return {
          member,
          lastMsg,
          unreadCount,
          isOnline: onlineUserIds.includes(member.id),
          isTyping: Boolean(typingByPeer[member.id]),
        };
      })
      .filter(({ member }) => {
        if (!q) return true;
        return (
          `${member.firstName} ${member.lastName}`.toLowerCase().includes(q) ||
          member.profession.toLowerCase().includes(q) ||
          (member.departmentName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
        const tA = a.lastMsg ? new Date(a.lastMsg.createdAt).getTime() : 0;
        const tB = b.lastMsg ? new Date(b.lastMsg.createdAt).getTime() : 0;
        if (tB !== tA) return tB - tA;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.member.firstName.localeCompare(b.member.firstName);
      });
  }, [currentUser, members, messages, onlineUserIds, typingByPeer, peerSearch]);

  if (!currentUser) {
    return (
      <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-[#0A3D36]/10 text-[#0A3D36] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-[#0A3D36]">
            Connectez-vous pour discuter
          </h4>
          <p className="text-xs text-slate-600 max-w-sm mx-auto">
            Échangez instantanément avec les frères et sœurs en temps réel, avec réactions et notifications Push.
          </p>
        </div>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2.5 rounded-full bg-[#0A3D36] hover:bg-[#135E54] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            Se connecter / Créer mon profil
          </button>
        )}
      </div>
    );
  }

  const handleScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 100;
    isNearBottomRef.current = near;
    if (near && showScrollToBottom) {
      setShowScrollToBottom(false);
    }
  };

  const scrollToMessage = (messageId: string) => {
    const targetEl = document.getElementById(`chat-msg-${messageId}`);
    if (!targetEl) return;
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(messageId);
    setTimeout(() => setHighlightedMsgId(null), 1600);
  };

  const handlePushWhatsApp = async (msg: MemberChatMessage, peer: UserProfile) => {
    if (pushingMsgId === msg.id) return;
    setPushingMsgId(msg.id);
    try {
      const res = await pushToWhatsApp(msg, peer);
      setPushFeedbackByMsg((prev) => ({ ...prev, [msg.id]: res }));
    } finally {
      setPushingMsgId(null);
    }
  };

  const handleSend = (overrideText?: string, forceWa?: boolean) => {
    if (!activePeer) return;
    const textToSend = (overrideText ?? draft).trim();
    const imgToSend = overrideText ? undefined : pendingImageUrl || undefined;
    if (!textToSend && !imgToSend) return;

    const replySnapshot = overrideText ? undefined : replyingTo || undefined;
    const shouldPushWa = forceWa ?? alsoPushWa;

    if (!overrideText) {
      setDraft('');
      setPendingImageUrl(null);
      setReplyingTo(null);
      setShowEmojiTray(false);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    isNearBottomRef.current = true;
    sendMessage(activePeer, textToSend, {
      imageUrl: imgToSend,
      replyTo: replySnapshot,
    }).then((sent) => {
      if (sent && shouldPushWa) {
        handlePushWhatsApp(sent, activePeer);
      }
    });

    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setIsUploadingImage(true);
    try {
      const url = await uploadChatImage(file);
      if (url) {
        setPendingImageUrl(url);
      }
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          handleImageFile(file);
          return;
        }
      }
    }
  };

  const renderConversationView = (peer: UserProfile) => {
    const isPeerOnline = onlineUserIds.includes(peer.id);
    const peerPhone = peer.whatsappNumber || peer.phone;
    const isSameUser = currentUser.id === peer.id;

    if (isSameUser) {
      return (
        <div className="p-6 rounded-2xl bg-amber-50/70 border border-amber-200 text-center space-y-2 text-xs text-slate-700">
          <User className="w-6 h-6 text-[#C59A27] mx-auto" />
          <p className="font-bold text-[#0A3D36]">Ceci est votre propre profil.</p>
          <p>Sélectionnez un autre membre pour démarrer une conversation en direct.</p>
        </div>
      );
    }

    const containerHeightClass = fullHeight
      ? 'h-full'
      : compact
      ? 'h-[430px]'
      : 'h-[520px]';

    return (
      <div
        className={`flex flex-col bg-white overflow-hidden relative ${
          fullHeight ? 'h-full' : `rounded-2xl border border-slate-200 shadow-xs ${containerHeightClass}`
        }`}
        onClick={() => {
          if (activeReactionMenuMsgId) setActiveReactionMenuMsgId(null);
        }}
      >
        {/* Messenger Top Bar */}
        <div className="px-3.5 sm:px-4 py-2.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            {(onBackToList || !targetMember) && (
              <button
                type="button"
                onClick={() => {
                  if (onBackToList) onBackToList();
                  else setSelectedPeer(null);
                }}
                className="p-2 -ml-1 rounded-full hover:bg-slate-100 text-[#0A3D36] cursor-pointer lg:hidden transition-colors"
                aria-label="Retour aux discussions"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}

            <div className="relative shrink-0">
              <img
                src={peer.photoUrl}
                alt={`${peer.firstName} ${peer.lastName}`}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-slate-200"
              />
              <span
                className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                  isPeerOnline ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              />
            </div>

            <div className="min-w-0">
              <h4 className="text-sm font-bold text-slate-900 truncate leading-tight">
                {peer.firstName} {peer.lastName}
              </h4>
              <p className="text-[11px] truncate leading-tight mt-0.5">
                {isPeerTyping ? (
                  <span className="text-emerald-600 font-semibold">En train d’écrire...</span>
                ) : isPeerOnline ? (
                  <span className="text-emerald-700 font-medium">En ligne maintenant</span>
                ) : (
                  <span className="text-slate-500">
                    {peer.departmentName || peer.profession}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!wsConnected && (
              <span className="text-[10px] font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-full">
                Synchro...
              </span>
            )}
            {onToggleInfo && (
              <button
                type="button"
                onClick={onToggleInfo}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  showInfoOpen
                    ? 'bg-[#0A3D36] text-white'
                    : 'text-[#0A3D36] hover:bg-slate-100'
                }`}
                title="Informations sur la discussion"
                aria-label="Informations sur le membre"
              >
                <Info className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Messages Stream */}
        <div
          ref={messagesScrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 bg-white space-y-0.5 scroll-smooth"
        >
          {conversationMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8 space-y-2.5">
              <img
                src={peer.photoUrl}
                alt={`${peer.firstName} ${peer.lastName}`}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border-2 border-[#C59A27]/60 shadow-xs"
              />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {peer.firstName} {peer.lastName}
                </p>
                <p className="text-xs text-slate-500">
                  {peer.profession} · {peer.departmentName}
                </p>
              </div>
              <p className="text-xs text-slate-500 max-w-xs">
                Dites bonjour à {peer.firstName} ! Vos messages arrivent en direct et déclenchent une alerte Push sur son appareil.
              </p>
              <button
                type="button"
                onClick={() => handleSend(`Bonjour ${peer.firstName} ! Que Dieu vous bénisse 🙏`)}
                className="mt-1 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0A3D36] transition-colors cursor-pointer"
              >
                Saluer {peer.firstName} 🙏
              </button>
            </div>
          ) : (
            conversationMessages.map((msg, idx) => {
              const isMine = msg.senderId === currentUser.id;
              const prevMsg = idx > 0 ? conversationMessages[idx - 1] : null;
              const nextMsg = idx < conversationMessages.length - 1 ? conversationMessages[idx + 1] : null;

              const msgTime = new Date(msg.createdAt).getTime();
              const prevTime = prevMsg ? new Date(prevMsg.createdAt).getTime() : 0;
              const nextTime = nextMsg ? new Date(nextMsg.createdAt).getTime() : 0;

              const showDateDivider = !prevMsg || msgTime - prevTime > 15 * 60 * 1000;
              const groupedWithPrev =
                Boolean(prevMsg) &&
                !showDateDivider &&
                prevMsg!.senderId === msg.senderId &&
                msgTime - prevTime <= 3 * 60 * 1000;
              const groupedWithNext =
                Boolean(nextMsg) &&
                nextMsg!.senderId === msg.senderId &&
                nextTime - msgTime <= 3 * 60 * 1000 &&
                nextTime - msgTime <= 15 * 60 * 1000;

              // Messenger grouped bubble corner rounding
              let bubbleShape = 'rounded-2xl';
              if (isMine) {
                if (groupedWithPrev && groupedWithNext) {
                  bubbleShape = 'rounded-2xl rounded-r-md';
                } else if (groupedWithPrev && !groupedWithNext) {
                  bubbleShape = 'rounded-2xl rounded-tr-md';
                } else if (!groupedWithPrev && groupedWithNext) {
                  bubbleShape = 'rounded-2xl rounded-br-md';
                }
              } else {
                if (groupedWithPrev && groupedWithNext) {
                  bubbleShape = 'rounded-2xl rounded-l-md';
                } else if (groupedWithPrev && !groupedWithNext) {
                  bubbleShape = 'rounded-2xl rounded-tl-md';
                } else if (!groupedWithPrev && groupedWithNext) {
                  bubbleShape = 'rounded-2xl rounded-bl-md';
                }
              }

              const reactionEntries: Array<[string, MemberChatReaction[]]> = msg.reactions
                ? (Object.entries(msg.reactions) as Array<[string, MemberChatReaction[]]>).filter(
                    ([, list]) => Array.isArray(list) && list.length > 0
                  )
                : [];
              const hasReactions = reactionEntries.length > 0;
              const feedback = pushFeedbackByMsg[msg.id];
              const isPushingThis = pushingMsgId === msg.id;
              const isOnlyQuickEmoji =
                !msg.imageUrl &&
                !msg.replyTo &&
                ['🙏', '👍', '❤️', '🔥', '🙌'].includes(msg.content.trim());

              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider && (
                    <div className="py-3 text-center">
                      <span className="text-[11px] font-medium text-slate-400">
                        {formatTimeSeparator(msg.createdAt)}
                      </span>
                    </div>
                  )}

                  <div
                    id={`chat-msg-${msg.id}`}
                    className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'} ${
                      groupedWithPrev ? 'mt-0.5' : 'mt-2.5'
                    } ${hasReactions ? 'mb-2.5' : ''} transition-colors duration-500 ${
                      highlightedMsgId === msg.id ? 'bg-amber-100/70 rounded-2xl px-1 -mx-1' : ''
                    }`}
                  >
                    <div
                      className={`flex items-end gap-2 max-w-[85%] sm:max-w-[72%] ${
                        isMine ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      {/* Peer Avatar on last bubble of consecutive group */}
                      {!isMine && (
                        <div className="w-7 shrink-0">
                          {!groupedWithNext && (
                            <img
                              src={peer.photoUrl}
                              alt={peer.firstName}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-full object-cover"
                            />
                          )}
                        </div>
                      )}

                      {/* Bubble + Overlapping Reactions */}
                      <div className={`relative flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        {msg.broadcastId && !isMine && !groupedWithPrev && (
                          <span className="text-[10px] font-bold text-[#0A3D36] mb-1 px-1">
                            Message du Pasteur Samuel YOMO
                          </span>
                        )}

                        {msg.replyTo && (
                          <button
                            type="button"
                            onClick={() => scrollToMessage(msg.replyTo!.id)}
                            className={`mb-1 px-3 py-1.5 rounded-2xl text-left text-[11px] max-w-full border cursor-pointer transition-opacity hover:opacity-90 ${
                              isMine
                                ? 'bg-slate-100 border-slate-200 text-slate-600'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          >
                            <span className="font-semibold text-[#0A3D36] block truncate">
                              ↩ {msg.replyTo.senderName}
                            </span>
                            <span className="line-clamp-1">
                              {msg.replyTo.content || (msg.replyTo.imageUrl ? '📷 Photo' : '')}
                            </span>
                          </button>
                        )}

                        {isOnlyQuickEmoji ? (
                          <div
                            className="text-3xl sm:text-4xl leading-none py-1 px-1 select-none"
                            title={new Date(msg.createdAt).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          >
                            {msg.content}
                          </div>
                        ) : (
                          <div
                            className={`${bubbleShape} overflow-hidden transition-transform ${
                              msg.imageUrl && !msg.content
                                ? 'bg-transparent border border-slate-200'
                                : isMine
                                ? 'bg-[#0A3D36] text-white'
                                : msg.broadcastId
                                ? 'bg-amber-50 text-slate-900 border border-[#C59A27]/60'
                                : 'bg-[#F0F2F5] text-slate-900'
                            }`}
                            title={new Date(msg.createdAt).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          >
                            {msg.imageUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxImageUrl(msg.imageUrl!)}
                                className="block w-full cursor-pointer overflow-hidden"
                              >
                                <img
                                  src={msg.imageUrl}
                                  alt="Photo partagée"
                                  className="max-h-64 w-auto object-cover"
                                />
                              </button>
                            )}
                            {msg.content && (
                              <p className="px-3.5 py-2 text-[13.5px] leading-snug whitespace-pre-wrap break-words">
                                {msg.content}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Reaction Chips overlapping bottom corner of bubble */}
                        {hasReactions && (
                          <div
                            className={`flex items-center gap-0.5 bg-white border border-slate-200 rounded-full px-1.5 py-0.5 shadow-xs -mt-2 z-10 ${
                              isMine ? 'mr-1' : 'ml-1'
                            }`}
                          >
                            {reactionEntries.map(([emoji, users]) => {
                              const mineReacted = users.some((u) => u.userId === currentUser.id);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => toggleReaction(msg.id, emoji)}
                                  title={users.map((u) => u.userName).join(', ')}
                                  className={`inline-flex items-center gap-0.5 text-[11px] px-1 rounded-full cursor-pointer transition-transform active:scale-90 ${
                                    mineReacted ? 'font-bold text-[#0A3D36]' : 'text-slate-600'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  {users.length > 1 && (
                                    <span className="text-[10px] tabular-nums">{users.length}</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Hover / Tap Messenger Action Bar (React, Reply, discreet WhatsApp push) */}
                      <div
                        className={`relative flex items-center gap-0.5 shrink-0 transition-opacity duration-150 ${
                          activeReactionMenuMsgId === msg.id
                            ? 'opacity-100'
                            : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                        }`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActiveReactionMenuMsgId((prev) => (prev === msg.id ? null : msg.id))
                          }
                          className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                          title="Réagir"
                          aria-label="Réagir au message"
                        >
                          <Smile className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReplyingTo({
                              id: msg.id,
                              senderId: msg.senderId,
                              senderName: isMine ? 'Vous' : msg.senderName,
                              content: msg.content,
                              imageUrl: msg.imageUrl,
                            });
                            textareaRef.current?.focus();
                          }}
                          className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                          title="Répondre"
                          aria-label="Répondre au message"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>

                        {isMine && peerPhone && !msg.pushedToWhatsApp && (
                          <button
                            type="button"
                            disabled={isPushingThis}
                            onClick={() => handlePushWhatsApp(msg, peer)}
                            className="p-1.5 rounded-full text-emerald-600 hover:bg-emerald-50 cursor-pointer disabled:opacity-50"
                            title="Transmettre aussi sur WhatsApp"
                            aria-label="Transmettre sur WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Reaction Picker Popover */}
                        {activeReactionMenuMsgId === msg.id && (
                          <div
                            className={`absolute bottom-8 z-30 flex items-center gap-1 bg-white border border-slate-200 rounded-full px-2 py-1 shadow-lg ${
                              isMine ? 'right-0' : 'left-0'
                            }`}
                          >
                            {QUICK_REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  toggleReaction(msg.id, emoji);
                                  setActiveReactionMenuMsgId(null);
                                }}
                                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100 hover:scale-125 transition-transform text-base cursor-pointer"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Subtle WhatsApp delivery feedback only when actually pushed or failed */}
                    {isMine && (msg.pushedToWhatsApp || (feedback && !feedback.success)) && (
                      <span
                        className={`text-[10px] mt-0.5 px-1 ${
                          feedback && !feedback.success ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {feedback && !feedback.success
                          ? feedback.error
                          : msg.whatsAppDeliveryMode === 'API_DIRECT'
                          ? 'Transmis sur WhatsApp ✓'
                          : 'Mis en file WhatsApp ✓'}
                      </span>
                    )}

                    {/* Messenger Read Receipt Mini-Avatar (only on last read outgoing message) or Sent Check */}
                    {isMine && msg.id === lastReadSentMsgId ? (
                      <div className="mt-1 flex items-center gap-1 pr-0.5" title="Lu">
                        <img
                          src={peer.photoUrl}
                          alt={`Lu par ${peer.firstName}`}
                          referrerPolicy="no-referrer"
                          className="w-3.5 h-3.5 rounded-full object-cover"
                        />
                      </div>
                    ) : isMine && msg.id === lastSentMsgId && !msg.readAt ? (
                      <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400 pr-0.5">
                        <Check className="w-3 h-3" />
                        <span>Envoyé</span>
                      </div>
                    ) : null}
                  </div>
                </React.Fragment>
              );
            })
          )}

          {/* Live Facebook Messenger Typing Bubble */}
          {isPeerTyping && (
            <div className="flex items-end gap-2 mt-2.5">
              <img
                src={peer.photoUrl}
                alt={peer.firstName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover shrink-0"
              />
              <div className="px-3.5 py-2.5 rounded-2xl bg-[#F0F2F5] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:-0.25s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:-0.12s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Floating Scroll to Newest Pill */}
        {showScrollToBottom && (
          <button
            type="button"
            onClick={() => {
              messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
              setShowScrollToBottom(false);
            }}
            className="absolute bottom-20 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[#0A3D36] text-white text-xs font-semibold shadow-lg flex items-center gap-1 cursor-pointer z-20 hover:bg-[#135E54]"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Nouveaux messages</span>
          </button>
        )}

        {/* Reply & Attachment Preview Strip */}
        {(replyingTo || pendingImageUrl || isUploadingImage) && (
          <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
            {replyingTo ? (
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[#0A3D36]">
                  Répondre à {replyingTo.senderName}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {replyingTo.content || '📷 Photo'}
                </p>
              </div>
            ) : isUploadingImage ? (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-[#0A3D36]" />
                <span>Préparation de l’image...</span>
              </div>
            ) : pendingImageUrl ? (
              <div className="flex items-center gap-2.5">
                <img
                  src={pendingImageUrl}
                  alt="Aperçu"
                  className="w-11 h-11 rounded-xl object-cover border border-slate-200"
                />
                <span className="text-xs font-medium text-slate-700">Photo prête à envoyer</span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => {
                setReplyingTo(null);
                setPendingImageUrl(null);
              }}
              className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 cursor-pointer shrink-0"
              aria-label="Annuler"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Emoji Quick Tray */}
        {showEmojiTray && (
          <div className="px-3 py-2 bg-white border-t border-slate-100 flex items-center gap-1 overflow-x-auto shrink-0">
            {COMPOSER_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setDraft((prev) => `${prev}${emoji}`);
                  textareaRef.current?.focus();
                }}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-lg shrink-0 cursor-pointer transition-transform active:scale-90"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Facebook Messenger Bottom Composer */}
        <div className="px-2.5 sm:px-3.5 py-2.5 bg-white border-t border-slate-200/80 shrink-0">
          <div className="flex items-end gap-1.5 sm:gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageFile(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-full text-[#0A3D36] hover:bg-slate-100 transition-colors cursor-pointer shrink-0 mb-0.5"
              title="Envoyer une photo"
              aria-label="Envoyer une photo"
            >
              <ImageIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setShowEmojiTray((v) => !v)}
              className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 mb-0.5 ${
                showEmojiTray
                  ? 'bg-[#0A3D36]/10 text-[#0A3D36]'
                  : 'text-[#0A3D36] hover:bg-slate-100'
              }`}
              title="Émojis"
              aria-label="Ouvrir les émojis"
            >
              <Smile className="w-5 h-5" />
            </button>

            {peerPhone && !isPeerOnline && (
              <button
                type="button"
                onClick={() => setAlsoPushWa((v) => !v)}
                className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer shrink-0 mb-1 ${
                  alsoPushWa
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title="Relayer également vers le WhatsApp du destinataire"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>+WhatsApp</span>
              </button>
            )}

            <div className="flex-1 bg-[#F0F2F5] rounded-2xl px-3.5 py-2 flex items-center">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft(val);
                  if (activePeer) {
                    sendTyping(activePeer.id, val.trim().length > 0);
                  }
                }}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                onBlur={() => {
                  if (activePeer) sendTyping(activePeer.id, false);
                }}
                placeholder={`Aa`}
                className="w-full bg-transparent text-[13.5px] text-slate-900 placeholder:text-slate-500 resize-none focus:outline-hidden max-h-[120px] leading-snug"
              />
            </div>

            {draft.trim() || pendingImageUrl ? (
              <button
                type="button"
                onClick={() => handleSend()}
                className="w-9 h-9 rounded-full bg-[#0A3D36] hover:bg-[#135E54] text-white flex items-center justify-center shadow-xs cursor-pointer shrink-0 mb-0.5 transition-transform active:scale-90"
                aria-label="Envoyer"
                title="Envoyer (Entrée)"
              >
                <Send className="w-4 h-4 text-[#E5B22F]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSend('🙏')}
                className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-xl cursor-pointer shrink-0 mb-0.5 transition-transform active:scale-125"
                aria-label="Envoyer un encouragement rapide"
                title="Envoyer 🙏"
              >
                🙏
              </button>
            )}
          </div>
        </div>

        {/* Image Lightbox */}
        {lightboxImageUrl && (
          <div
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setLightboxImageUrl(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxImageUrl(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImageUrl}
              alt="Aperçu agrandi"
              className="max-w-full max-h-[90vh] rounded-2xl object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </div>
    );
  };

  if (targetMember) {
    return renderConversationView(targetMember);
  }

  // Inbox Mode (ProfileView)
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
      <div
        className={`md:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col ${
          activePeer ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-3 border-b border-slate-100 bg-slate-50/70 space-y-2">
          <h4 className="text-xs font-bold text-[#0A3D36]">
            Discussions ({peersWithSummary.length})
          </h4>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={peerSearch}
              onChange={(e) => setPeerSearch(e.target.value)}
              placeholder="Rechercher un membre..."
              className="w-full pl-8 pr-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs focus:outline-hidden focus:border-[#0A3D36]"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {peersWithSummary.map(({ member, lastMsg, unreadCount, isOnline, isTyping }) => {
            const isSelected = activePeer?.id === member.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => setSelectedPeer(member)}
                className={`w-full p-3 text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#0A3D36]/10' : 'hover:bg-slate-50'
                }`}
              >
                <div className="relative shrink-0">
                  <img
                    src={member.photoUrl}
                    alt={`${member.firstName} ${member.lastName}`}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-slate-200"
                  />
                  <span
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                      isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-xs truncate ${
                        unreadCount > 0 ? 'font-extrabold text-slate-950' : 'font-semibold text-slate-900'
                      }`}
                    >
                      {member.firstName} {member.lastName}
                    </span>
                    {unreadCount > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0A3D36] text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[11px] truncate ${
                      isTyping
                        ? 'text-emerald-600 font-semibold'
                        : unreadCount > 0
                        ? 'text-slate-900 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {isTyping
                      ? 'En train d’écrire...'
                      : lastMsg
                      ? `${lastMsg.senderId === currentUser.id ? 'Vous : ' : ''}${
                          lastMsg.content || (lastMsg.imageUrl ? '📷 Photo' : '')
                        }`
                      : member.profession}
                  </p>
                </div>
              </button>
            );
          })}
          {peersWithSummary.length === 0 && (
            <p className="p-4 text-xs text-slate-500 text-center">Aucun membre trouvé.</p>
          )}
        </div>
      </div>

      <div className={`md:col-span-7 ${activePeer ? 'block' : 'hidden md:block'}`}>
        {activePeer ? (
          renderConversationView(activePeer)
        ) : (
          <div className="h-[420px] rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center p-6 text-center space-y-2">
            <Sparkles className="w-7 h-7 text-[#C59A27]" />
            <p className="text-xs font-bold text-[#0A3D36]">
              Sélectionnez une discussion
            </p>
            <p className="text-[11px] text-slate-500 max-w-xs">
              Échangez en direct avec vos frères et sœurs en temps réel.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
