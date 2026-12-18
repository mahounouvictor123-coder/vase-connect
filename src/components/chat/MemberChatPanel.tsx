import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Send,
  MessageCircle,
  CheckCircle2,
  Check,
  Search,
  Lock,
  Sparkles,
  Copy,
  AlertCircle,
  Wifi,
  Clock,
  ArrowLeft,
  User,
} from 'lucide-react';
import { MemberChatMessage, UserProfile } from '../../types';
import {
  buildConversationId,
  PushWhatsAppResult,
  useMemberChat,
} from '../../utils/memberChatClient';

interface MemberChatPanelProps {
  currentUser: UserProfile | null;
  targetMember?: UserProfile | null;
  members?: UserProfile[];
  onOpenAuth?: () => void;
  onConversationRead?: (peerId: string) => void;
  compact?: boolean;
}

export const MemberChatPanel: React.FC<MemberChatPanelProps> = ({
  currentUser,
  targetMember = null,
  members = [],
  onOpenAuth,
  onConversationRead,
  compact = false,
}) => {
  const {
    messages,
    onlineUserIds,
    wsConnected,
    sendMessage,
    markRead,
    pushToWhatsApp,
  } = useMemberChat(currentUser);

  const [selectedPeer, setSelectedPeer] = useState<UserProfile | null>(targetMember);
  const [peerSearch, setPeerSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pushingMsgId, setPushingMsgId] = useState<string | null>(null);
  const [pushFeedbackByMsg, setPushFeedbackByMsg] = useState<Record<string, PushWhatsAppResult>>({});
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (targetMember) {
      setSelectedPeer(targetMember);
    }
  }, [targetMember]);

  const activePeer = targetMember || selectedPeer;

  const conversationMessages = useMemo(() => {
    if (!currentUser || !activePeer) return [];
    const convId = buildConversationId(currentUser.id, activePeer.id);
    return messages.filter((m) => m.conversationId === convId);
  }, [messages, currentUser, activePeer]);

  useEffect(() => {
    if (currentUser && activePeer) {
      markRead(activePeer.id);
      onConversationRead?.(activePeer.id);
    }
  }, [currentUser?.id, activePeer?.id, conversationMessages.length, markRead, onConversationRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationMessages.length, activePeer?.id]);

  // Liste des contacts + compteurs non lus pour le mode boîte de réception (Mon Profil)
  const peersWithSummary = useMemo(() => {
    if (!currentUser) return [];
    const otherMembers = members.filter((m) => m.id !== currentUser.id);
    const q = peerSearch.trim().toLowerCase();

    return otherMembers
      .map((member) => {
        const convId = buildConversationId(currentUser.id, member.id);
        const convMsgs = messages.filter((m) => m.conversationId === convId);
        const lastMsg = convMsgs[convMsgs.length - 1];
        const unreadCount = convMsgs.filter(
          (m) => m.recipientId === currentUser.id && !m.readAt
        ).length;
        return {
          member,
          lastMsg,
          unreadCount,
          isOnline: onlineUserIds.includes(member.id),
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
  }, [currentUser, members, messages, onlineUserIds, peerSearch]);

  if (!currentUser) {
    return (
      <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
        <div className="w-11 h-11 rounded-2xl bg-[#0A3D36]/10 text-[#0A3D36] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-black text-[#0A3D36]">
            Connectez-vous pour discuter avec ce membre
          </h4>
          <p className="text-xs text-slate-600 max-w-sm mx-auto">
            La messagerie entre frères et sœurs vous permet d’échanger directement et de pousser vos messages vers WhatsApp sans quitter la plateforme.
          </p>
        </div>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2.5 rounded-xl bg-[#0A3D36] hover:bg-[#135E54] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            Se connecter / Créer mon profil
          </button>
        )}
      </div>
    );
  }

  const handleSend = async (alsoPushWhatsApp = false) => {
    if (!activePeer || !draft.trim() || isSending) return;
    const textToSend = draft.trim();
    setDraft('');
    setIsSending(true);
    try {
      const sent = await sendMessage(activePeer, textToSend);
      if (sent && alsoPushWhatsApp) {
        await handlePushWhatsApp(sent);
      }
    } finally {
      setIsSending(false);
    }
  };

  const handlePushWhatsApp = async (msg: MemberChatMessage) => {
    if (!activePeer || pushingMsgId === msg.id) return;
    setPushingMsgId(msg.id);
    try {
      const res = await pushToWhatsApp(msg, activePeer);
      setPushFeedbackByMsg((prev) => ({ ...prev, [msg.id]: res }));
    } finally {
      setPushingMsgId(null);
    }
  };

  const handleCopyMessageForWa = (msg: MemberChatMessage, formattedText?: string) => {
    const text =
      formattedText ||
      `🕊️ Vases Connect — Message de ${msg.senderName} :\n\n« ${msg.content} »`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsgId(msg.id);
    setTimeout(() => setCopiedMsgId(null), 2200);
  };

  const renderConversationView = (peer: UserProfile) => {
    const isPeerOnline = onlineUserIds.includes(peer.id);
    const peerPhone = peer.whatsappNumber || peer.phone;
    const isSameUser = currentUser.id === peer.id;

    if (isSameUser) {
      return (
        <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 text-center space-y-2 text-xs text-slate-700">
          <User className="w-6 h-6 text-[#C59A27] mx-auto" />
          <p className="font-bold text-[#0A3D36]">Ceci est votre propre profil.</p>
          <p>
            Les messages que vos frères et sœurs vous envoient s’affichent dans votre onglet <strong>Messagerie</strong> sur « Mon Profil ».
          </p>
        </div>
      );
    }

    return (
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        {/* Chat Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-[#0A3D36] to-[#135E54] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {!targetMember && (
              <button
                type="button"
                onClick={() => setSelectedPeer(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer md:hidden"
                aria-label="Retour aux conversations"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="relative shrink-0">
              <img
                src={peer.photoUrl}
                alt={`${peer.firstName} ${peer.lastName}`}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-xl object-cover border border-[#E5B22F]"
              />
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0A3D36] ${
                  isPeerOnline ? 'bg-emerald-400' : 'bg-slate-400'
                }`}
              />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-black truncate">
                {peer.firstName} {peer.lastName}
              </h4>
              <p className="text-[10px] text-emerald-100/90 flex items-center gap-1.5 truncate">
                <span>
                  {isPeerOnline
                    ? '● En ligne sur la plateforme'
                    : '○ Hors ligne / Se connecte peu'}
                </span>
                {peerPhone && (
                  <span className="text-amber-200 font-semibold hidden sm:inline">
                    • WhatsApp prêt
                  </span>
                )}
              </p>
            </div>
          </div>

          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shrink-0 ${
              wsConnected
                ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-400/30'
                : 'bg-amber-500/20 text-amber-100 border border-amber-400/30'
            }`}
          >
            <Wifi className="w-3 h-3" />
            <span>{wsConnected ? 'Direct' : 'Synchro'}</span>
          </span>
        </div>

        {/* Info Banner explaining WhatsApp push without leaving */}
        {!isPeerOnline && (
          <div className="px-3.5 py-2 bg-emerald-50/80 border-b border-emerald-100 text-[11px] text-emerald-950 flex items-center gap-2">
            <MessageCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>
              <strong>{peer.firstName}</strong> n’est pas connecté(e) en ce moment. Après avoir écrit, cliquez sur <strong>« Pousser vers WhatsApp »</strong> pour lui transmettre sans quitter Vases Connect.
            </span>
          </div>
        )}

        {/* Messages Thread */}
        <div
          className={`p-3.5 space-y-3 overflow-y-auto bg-slate-50/70 ${
            compact ? 'max-h-64 min-h-[190px]' : 'max-h-80 min-h-[240px]'
          }`}
        >
          {conversationMessages.length === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <Sparkles className="w-6 h-6 text-[#C59A27] mx-auto" />
              <p className="text-xs font-bold text-slate-700">
                Démarrez la discussion avec {peer.firstName}
              </p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Écrivez votre message ci-dessous. S’il ne se connecte pas souvent, poussez-le sur son WhatsApp en un clic tout en restant sur la plateforme.
              </p>
            </div>
          ) : (
            conversationMessages.map((msg) => {
              const isMine = msg.senderId === currentUser.id;
              const feedback = pushFeedbackByMsg[msg.id];
              const isPushingThis = pushingMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} gap-1`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                      isMine
                        ? 'bg-[#0A3D36] text-white rounded-br-sm'
                        : msg.broadcastId
                        ? 'bg-amber-50 text-slate-900 border border-[#C59A27]/60 rounded-bl-sm'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {msg.broadcastId && !isMine && (
                      <p className="text-[10px] font-black uppercase tracking-wider text-[#0A3D36] mb-1">
                        Message du Pasteur Samuel YOMO
                      </p>
                    )}
                    <p className="leading-relaxed whitespace-pre-wrap break-words">
                      {msg.content}
                    </p>
                    <div
                      className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                        isMine ? 'text-emerald-200/80' : 'text-slate-400'
                      }`}
                    >
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {isMine && (
                        <span>
                          {msg.readAt ? '✓✓ Lu' : '✓ Envoyé'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bouton "Pousser vers WhatsApp" sur les messages envoyés */}
                  {isMine && (
                    <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-[90%]">
                      {msg.pushedToWhatsApp ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>
                            {msg.whatsAppDeliveryMode === 'API_DIRECT'
                              ? `Envoyé directement sur le WhatsApp (${msg.whatsAppTargetPhone || peerPhone})`
                              : `Poussé vers WhatsApp (${msg.whatsAppTargetPhone || peerPhone})`}
                          </span>
                          {msg.whatsAppDeliveryMode !== 'API_DIRECT' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyMessageForWa(msg, feedback?.formattedText)
                              }
                              className="ml-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white border border-emerald-300 text-[#0A3D36] hover:bg-emerald-100 cursor-pointer"
                              title="Copier le message formaté"
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="w-2.5 h-2.5" />
                                  <span>Copié</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-2.5 h-2.5" />
                                  <span>Copier</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isPushingThis}
                          onClick={() => handlePushWhatsApp(msg)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[10px] font-black shadow-2xs transition-all active:scale-95 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>
                            {isPushingThis
                              ? 'Envoi WhatsApp en cours...'
                              : 'Pousser vers WhatsApp'}
                          </span>
                        </button>
                      )}

                      {feedback && !feedback.success && feedback.error && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-[10px] font-semibold text-rose-700">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{feedback.error}</span>
                        </span>
                      )}

                      {feedback &&
                        feedback.success &&
                        !feedback.deliveredDirectly && (
                          <span className="text-[10px] text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#C59A27]" />
                            <span>
                              {feedback.gatewayConfigured
                                ? `Relais serveur en attente (${feedback.gatewayError || 'réessai'})`
                                : 'Enregistré pour passerelle WhatsApp serveur (vous restez sur la plateforme)'}
                            </span>
                          </span>
                        )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(false);
          }}
          className="p-3 bg-white border-t border-slate-200 space-y-2"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Écrire un message à ${peer.firstName}...`}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-[#0A3D36] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              className="px-3.5 py-2.5 rounded-xl bg-[#0A3D36] hover:bg-[#135E54] disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5 text-[#E5B22F]" />
              <span>Envoyer</span>
            </button>
          </div>

          {peerPhone && draft.trim() && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[10px] text-slate-500">
                Votre frère/sœur ne se connecte pas souvent ?
              </span>
              <button
                type="button"
                disabled={isSending}
                onClick={() => handleSend(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shadow-2xs cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Envoyer & Pousser vers WhatsApp</span>
              </button>
            </div>
          )}
        </form>
      </div>
    );
  };

  // Mode direct sur la fiche d'un membre spécifique
  if (targetMember) {
    return renderConversationView(targetMember);
  }

  // Mode Boîte de Messagerie sur "Mon Profil"
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
      <div
        className={`md:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col ${
          activePeer ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-3 border-b border-slate-100 bg-slate-50 space-y-2">
          <h4 className="text-xs font-black uppercase tracking-wider text-[#0A3D36]">
            Frères & Sœurs ({peersWithSummary.length})
          </h4>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={peerSearch}
              onChange={(e) => setPeerSearch(e.target.value)}
              placeholder="Chercher un membre..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-hidden focus:border-[#0A3D36]"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
          {peersWithSummary.map(({ member, lastMsg, unreadCount, isOnline }) => {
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
                    className="w-10 h-10 rounded-xl object-cover border border-[#C59A27]/60"
                  />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {member.firstName} {member.lastName}
                    </span>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {lastMsg ? lastMsg.content : member.profession}
                  </p>
                </div>
              </button>
            );
          })}
          {peersWithSummary.length === 0 && (
            <p className="p-4 text-xs text-slate-500 text-center">
              Aucun membre trouvé.
            </p>
          )}
        </div>
      </div>

      <div className={`md:col-span-7 ${activePeer ? 'block' : 'hidden md:block'}`}>
        {activePeer ? (
          renderConversationView(activePeer)
        ) : (
          <div className="h-full min-h-[260px] rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-6 text-center space-y-2">
            <MessageCircle className="w-8 h-8 text-[#C59A27]" />
            <p className="text-xs font-bold text-[#0A3D36]">
              Sélectionnez un frère ou une sœur pour démarrer une discussion
            </p>
            <p className="text-[11px] text-slate-500 max-w-xs">
              Vous pouvez échanger en direct sur la plateforme et pousser vos messages vers WhatsApp en un clic sans quitter Vases Connect.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
