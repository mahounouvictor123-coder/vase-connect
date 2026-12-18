import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Search,
  Users,
  Wifi,
} from 'lucide-react';
import { UserProfile } from '../../types';
import { buildConversationId, useMemberChat } from '../../utils/memberChatClient';
import { MemberChatPanel } from './MemberChatPanel';

interface MessagesHubViewProps {
  currentUser: UserProfile | null;
  members: UserProfile[];
  initialSelectedPeerId?: string | null;
  onConversationRead?: (peerId: string) => void;
  onOpenAuth: () => void;
  onBackToHome?: () => void;
}

export const MessagesHubView: React.FC<MessagesHubViewProps> = ({
  currentUser,
  members,
  initialSelectedPeerId = null,
  onConversationRead,
  onOpenAuth,
  onBackToHome,
}) => {
  const { messages, onlineUserIds, wsConnected, unreadCount } = useMemberChat(currentUser);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('ALL');
  const [filterMode, setFilterMode] = useState<'ALL' | 'ONLINE' | 'UNREAD'>('ALL');
  const [selectedPeer, setSelectedPeer] = useState<UserProfile | null>(() => {
    if (initialSelectedPeerId) {
      return members.find((m) => m.id === initialSelectedPeerId) || null;
    }
    return null;
  });
  const [browserNotifPermission, setBrowserNotifPermission] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const effectiveMembers = useMemo(() => {
    const map = new Map<string, UserProfile>();
    members.forEach((m) => map.set(m.id, m));

    if (currentUser) {
      messages.forEach((msg) => {
        const peerId =
          msg.senderId === currentUser.id
            ? msg.recipientId
            : msg.recipientId === currentUser.id
            ? msg.senderId
            : null;
        if (!peerId || peerId === currentUser.id || map.has(peerId)) return;

        const isSenderPeer = msg.senderId === peerId;
        const rawName = (isSenderPeer ? msg.senderName : msg.recipientName) || 'Membre Vases Connect';
        const parts = rawName.trim().split(/\s+/);
        const firstName = parts[0] || rawName;
        const lastName = parts.slice(1).join(' ');
        const isPastor = peerId === 'usr-pasteur-principal' || rawName.toLowerCase().includes('pasteur');

        map.set(peerId, {
          id: peerId,
          phone: (isSenderPeer ? msg.senderPhone : msg.recipientPhone) || '',
          phonePublic: true,
          addressPublic: false,
          proInfoPublic: true,
          firstName,
          lastName,
          photoUrl:
            (isSenderPeer ? msg.senderPhoto : msg.recipientPhoto) ||
            'https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop&q=80',
          profession: isPastor ? 'Pasteur Principal • Samuel YOMO' : 'Membre Vases Connect',
          bio: isPastor
            ? 'Chaire Pastorale • Vases d’Honneur'
            : 'Membre de la communauté Vases d’Honneur.',
          city: 'Cotonou',
          country: 'Bénin',
          skills: [],
          activities: [],
          departmentId: isPastor ? 'pastoral' : 'general',
          departmentName: isPastor ? 'Chaire Pastorale' : 'Vases Connect',
          availableForOpportunities: false,
          availableForMissions: true,
          status: 'DISPONIBLE',
          role: isPastor ? 'PASTEUR' : 'MEMBRE',
          completionScore: 100,
          createdAt: msg.createdAt,
        });
      });
    }

    return Array.from(map.values());
  }, [members, messages, currentUser]);

  useEffect(() => {
    if (initialSelectedPeerId) {
      const target = effectiveMembers.find((m) => m.id === initialSelectedPeerId);
      if (target) {
        setSelectedPeer(target);
      }
    }
  }, [initialSelectedPeerId, effectiveMembers]);

  const departments = useMemo(() => {
    const set = new Set(effectiveMembers.map((m) => m.departmentName).filter(Boolean));
    return Array.from(set).sort();
  }, [effectiveMembers]);

  const membersWithChatSummary = useMemo(() => {
    const list = effectiveMembers.filter((m) => !currentUser || m.id !== currentUser.id);
    const q = searchTerm.trim().toLowerCase();

    return list
      .map((member) => {
        const isOnline = onlineUserIds.includes(member.id);
        let lastMsg = null as (typeof messages)[number] | null;
        let memberUnread = 0;

        if (currentUser) {
          const convId = buildConversationId(currentUser.id, member.id);
          const convMsgs = messages.filter((m) => m.conversationId === convId);
          lastMsg = convMsgs[convMsgs.length - 1] || null;
          memberUnread = convMsgs.filter(
            (m) => m.recipientId === currentUser.id && !m.readAt
          ).length;
        }

        return {
          member,
          lastMsg,
          unread: memberUnread,
          isOnline,
        };
      })
      .filter(({ member, unread, isOnline }) => {
        if (selectedDepartment !== 'ALL' && member.departmentName !== selectedDepartment) {
          return false;
        }
        if (filterMode === 'ONLINE' && !isOnline) return false;
        if (filterMode === 'UNREAD' && unread === 0) return false;

        if (!q) return true;
        return (
          `${member.firstName} ${member.lastName}`.toLowerCase().includes(q) ||
          (member.profession || '').toLowerCase().includes(q) ||
          (member.departmentName || '').toLowerCase().includes(q) ||
          (member.city || '').toLowerCase().includes(q) ||
          (member.skills || []).some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (b.unread !== a.unread) return b.unread - a.unread;
        const timeA = a.lastMsg ? new Date(a.lastMsg.createdAt).getTime() : 0;
        const timeB = b.lastMsg ? new Date(b.lastMsg.createdAt).getTime() : 0;
        if (timeB !== timeA) return timeB - timeA;
        if (a.member.role === 'PASTEUR' && b.member.role !== 'PASTEUR') return -1;
        if (b.member.role === 'PASTEUR' && a.member.role !== 'PASTEUR') return 1;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return `${a.member.firstName} ${a.member.lastName}`.localeCompare(
          `${b.member.firstName} ${b.member.lastName}`
        );
      });
  }, [effectiveMembers, currentUser, messages, onlineUserIds, searchTerm, selectedDepartment, filterMode]);

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setBrowserNotifPermission(perm);
    } catch {}
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 pb-24 space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0A3D36] via-[#135E54] to-[#0A3D36] text-white rounded-3xl p-5 sm:p-6 shadow-md border border-[#C59A27]/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#E5B22F]" />
                <span>Accueil</span>
              </button>
            )}
            <span className="px-2.5 py-0.5 rounded-full bg-[#C59A27]/20 border border-[#C59A27]/40 text-[#E5B22F] text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
              <Wifi className="w-3 h-3" />
              <span>{wsConnected ? 'Messagerie en direct' : 'Synchro auto'}</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-emerald-100 text-[10px] font-bold">
              {effectiveMembers.length} membres disponibles
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-[#E5B22F] shrink-0" />
            <span>Messagerie Fraternelle — Tous les Membres</span>
          </h1>
          <p className="text-xs text-emerald-100/90 max-w-2xl">
            Cliquez sur n'importe quel frère ou sœur ci-dessous pour ouvrir son chat et échanger directement. Chaque destinataire reçoit une notification instantanée (et vous pouvez aussi pousser vers WhatsApp sans quitter la plateforme).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <div className="px-3.5 py-2 rounded-xl bg-[#A31D24] text-white text-xs font-black flex items-center gap-1.5 shadow-sm animate-pulse">
              <BellRing className="w-4 h-4" />
              <span>
                {unreadCount} nouveau{unreadCount > 1 ? 'x' : ''} message{unreadCount > 1 ? 's' : ''}
              </span>
            </div>
          )}

          {browserNotifPermission === 'default' && (
            <button
              type="button"
              onClick={handleRequestBrowserNotifications}
              className="px-3.5 py-2 rounded-xl bg-[#C59A27] hover:bg-[#E5B22F] text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Activer alertes appareil</span>
            </button>
          )}
          {browserNotifPermission === 'granted' && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-[11px] font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
              <span>Alertes activées</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Split Workspace: All Members List + Live Chat Room */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: All Members Directory Clickable */}
        <div
          className={`lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col ${
            selectedPeer ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-slate-100 bg-slate-50/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0A3D36]" />
                <h2 className="text-xs sm:text-sm font-black text-[#0A3D36] uppercase tracking-wider">
                  Tous les Membres ({membersWithChatSummary.length})
                </h2>
              </div>
              {onlineUserIds.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  {onlineUserIds.length} en ligne
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Chercher par prénom, nom, métier, département..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-hidden focus:border-[#0A3D36]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterMode('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  filterMode === 'ALL'
                    ? 'bg-[#0A3D36] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                Tous
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('ONLINE')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  filterMode === 'ONLINE'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                ● En ligne
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('UNREAD')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  filterMode === 'UNREAD'
                    ? 'bg-[#A31D24] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                Non lus {unreadCount > 0 ? `(${unreadCount})` : ''}
              </button>

              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="ml-auto px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700 max-w-[160px]"
              >
                <option value="ALL">Tous départements</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {membersWithChatSummary.map(({ member, lastMsg, unread, isOnline }) => {
              const isSelected = selectedPeer?.id === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedPeer(member)}
                  className={`w-full p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A3D36]/10 border-l-4 border-l-[#0A3D36]'
                      : unread > 0
                      ? 'bg-amber-50/60 hover:bg-amber-50'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={member.photoUrl}
                      alt={`${member.firstName} ${member.lastName}`}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-[#C59A27]/70"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                        isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                      title={isOnline ? 'En ligne' : 'Hors ligne'}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-black text-slate-900 truncate">
                        {member.firstName} {member.lastName}
                      </span>
                      {unread > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#A31D24] text-white text-[10px] font-black shrink-0">
                          {unread}
                        </span>
                      ) : lastMsg ? (
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {new Date(lastMsg.createdAt).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      ) : null}
                    </div>

                    <p className="text-[11px] font-semibold text-[#0A3D36] truncate">
                      {member.profession}
                    </p>

                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {lastMsg ? (
                        <span className={unread > 0 ? 'font-bold text-slate-800' : ''}>
                          {lastMsg.senderId === currentUser?.id ? 'Vous : ' : ''}
                          {lastMsg.content}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#C59A27]" />
                          <span>
                            {member.departmentName} • {member.city}
                          </span>
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 text-[#0A3D36] text-[10px] font-black border border-emerald-200">
                      <MessageSquare className="w-3 h-3" />
                      <span className="hidden sm:inline">Chat</span>
                    </span>
                  </div>
                </button>
              );
            })}

            {membersWithChatSummary.length === 0 && (
              <div className="p-8 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-600">
                  Aucun membre trouvé pour cette recherche.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedDepartment('ALL');
                    setFilterMode('ALL');
                  }}
                  className="text-xs font-bold text-[#0A3D36] underline cursor-pointer"
                >
                  Afficher tous les membres
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Chat Conversation */}
        <div className={`lg:col-span-7 space-y-3 ${selectedPeer ? 'block' : 'hidden lg:block'}`}>
          {selectedPeer ? (
            <div className="space-y-3">
              {/* Mobile back button to members list */}
              <div className="lg:hidden flex items-center justify-between bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedPeer(null)}
                  className="flex items-center gap-1.5 text-xs font-black text-[#0A3D36] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-[#C59A27]" />
                  <span>Voir tous les membres ({membersWithChatSummary.length})</span>
                </button>
                <span className="text-[11px] font-semibold text-slate-500 truncate max-w-[140px]">
                  {selectedPeer.firstName}
                </span>
              </div>

              <MemberChatPanel
                currentUser={currentUser}
                targetMember={selectedPeer}
                onOpenAuth={onOpenAuth}
                onConversationRead={onConversationRead}
              />
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-5">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-3xl bg-[#0A3D36] text-[#E5B22F] flex items-center justify-center mx-auto shadow-sm">
                  <MessageCircle className="w-7 h-7" />
                </div>
                <h3 className="text-base sm:text-lg font-black text-[#0A3D36]">
                  Cliquez sur n'importe quel membre pour discuter
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Sélectionnez un frère ou une sœur dans la liste de gauche (ou ci-dessous) pour ouvrir immédiatement votre espace de discussion et lui envoyer une notification en direct.
                </p>
              </div>

              {/* Quick clickable member tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                {membersWithChatSummary.slice(0, 6).map(({ member, isOnline, unread }) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedPeer(member)}
                    className="p-3 rounded-2xl border border-slate-200 hover:border-[#0A3D36] hover:bg-emerald-50/40 text-left flex items-center gap-3 transition-all cursor-pointer group"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={member.photoUrl}
                        alt={member.firstName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-xl object-cover border border-[#C59A27]"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                          isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black text-slate-900 truncate group-hover:text-[#0A3D36]">
                        {member.firstName} {member.lastName}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{member.profession}</p>
                    </div>
                    {unread > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#A31D24] text-white text-[10px] font-black">
                        {unread}
                      </span>
                    ) : (
                      <MessageSquare className="w-4 h-4 text-[#0A3D36] opacity-70 group-hover:opacity-100 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
