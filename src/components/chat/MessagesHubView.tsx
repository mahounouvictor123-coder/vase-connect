import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Search,
  X,
  Briefcase,
  Images,
} from 'lucide-react';
import { UserProfile } from '../../types';
import { buildConversationId, useMemberChat } from '../../utils/memberChatClient';
import { useWebPushStatus } from '../../utils/webPushClient';
import { MemberChatPanel } from './MemberChatPanel';

function formatRelativeChatTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'À l’instant';
  if (diffMin < 60) return `${diffMin} min`;
  const now = new Date();
  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  if (isSameDay) {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return 'Hier';
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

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
  const { messages, onlineUserIds, typingByPeer, unreadCount } = useMemberChat(currentUser);
  const webPush = useWebPushStatus(currentUser);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('ALL');
  const [filterMode, setFilterMode] = useState<'ALL' | 'ONLINE' | 'UNREAD'>('ALL');
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [selectedPeer, setSelectedPeer] = useState<UserProfile | null>(() => {
    if (initialSelectedPeerId) {
      return members.find((m) => m.id === initialSelectedPeerId) || null;
    }
    return null;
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

  const allSortedSummaries = useMemo(() => {
    const list = effectiveMembers.filter((m) => !currentUser || m.id !== currentUser.id);
    return list
      .map((member) => {
        const isOnline = onlineUserIds.includes(member.id);
        const isTyping = Boolean(typingByPeer[member.id]);
        let lastMsg = null as (typeof messages)[number] | null;
        let memberUnread = 0;

        if (currentUser) {
          const convId = buildConversationId(currentUser.id, member.id);
          const convMsgs = messages.filter(
            (m) =>
              m.conversationId === convId &&
              ((m.senderId === currentUser.id && m.recipientId === member.id) ||
                (m.senderId === member.id && m.recipientId === currentUser.id))
          );
          lastMsg = convMsgs[convMsgs.length - 1] || null;
          memberUnread = convMsgs.filter(
            (m) => m.senderId === member.id && m.recipientId === currentUser.id && !m.readAt
          ).length;
        }

        return {
          member,
          lastMsg,
          unread: memberUnread,
          isOnline,
          isTyping,
        };
      })
      .sort((a, b) => {
        if (b.unread !== a.unread) return b.unread - a.unread;
        const timeA = a.lastMsg ? new Date(a.lastMsg.createdAt).getTime() : 0;
        const timeB = b.lastMsg ? new Date(b.lastMsg.createdAt).getTime() : 0;
        if (timeB !== timeA) return timeB - timeA;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if (a.member.role === 'PASTEUR' && b.member.role !== 'PASTEUR') return -1;
        if (b.member.role === 'PASTEUR' && a.member.role !== 'PASTEUR') return 1;
        return `${a.member.firstName} ${a.member.lastName}`.localeCompare(
          `${b.member.firstName} ${b.member.lastName}`
        );
      });
  }, [effectiveMembers, currentUser, messages, onlineUserIds, typingByPeer]);

  const filteredConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allSortedSummaries.filter(({ member, unread, isOnline }) => {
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
    });
  }, [allSortedSummaries, searchTerm, selectedDepartment, filterMode]);

  // Active rail: online members first, then recent contacts
  const activeRailMembers = useMemo(() => {
    const online = allSortedSummaries.filter((item) => item.isOnline);
    const others = allSortedSummaries.filter((item) => !item.isOnline);
    return [...online, ...others].slice(0, 14);
  }, [allSortedSummaries]);

  const sharedImages = useMemo(() => {
    if (!currentUser || !selectedPeer) return [];
    const convId = buildConversationId(currentUser.id, selectedPeer.id);
    return messages
      .filter(
        (m) =>
          m.conversationId === convId &&
          ((m.senderId === currentUser.id && m.recipientId === selectedPeer.id) ||
            (m.senderId === selectedPeer.id && m.recipientId === currentUser.id)) &&
          Boolean(m.imageUrl)
      )
      .map((m) => m.imageUrl!)
      .reverse();
  }, [messages, currentUser, selectedPeer]);

  return (
    <div className="max-w-7xl mx-auto px-0 sm:px-4 lg:px-6 pt-0 sm:pt-3 pb-16 md:pb-3">
      <div className="bg-white sm:rounded-2xl sm:border sm:border-slate-200/90 sm:shadow-sm overflow-hidden flex h-[calc(100dvh-132px)] md:h-[calc(100dvh-88px)] min-h-[520px]">
        {/* LEFT SIDEBAR: Facebook Messenger Conversations List */}
        <aside
          className={`w-full lg:w-[340px] xl:w-[360px] shrink-0 border-r border-slate-200/80 flex flex-col bg-white ${
            selectedPeer ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Sidebar Header */}
          <div className="px-4 pt-3.5 pb-2.5 space-y-2.5 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {onBackToHome && (
                  <button
                    type="button"
                    onClick={onBackToHome}
                    className="p-1.5 -ml-1.5 rounded-full hover:bg-slate-100 text-[#0A3D36] cursor-pointer"
                    title="Retour à l'accueil"
                    aria-label="Accueil"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  Discussions
                </h1>
                {unreadCount > 0 && (
                  <span className="text-xs font-semibold text-[#A31D24] tabular-nums">
                    · {unreadCount} non lu{unreadCount > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              {/* Compact Web Push Button */}
              {currentUser && webPush.supported && (
                <div className="flex items-center gap-1 shrink-0">
                  {!webPush.isSubscribed ? (
                    <button
                      type="button"
                      disabled={webPush.isBusy}
                      onClick={() => webPush.enablePush()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#0A3D36] hover:bg-[#135E54] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                      title="Activer les alertes Push sur cet appareil"
                    >
                      <Bell className="w-3.5 h-3.5 text-[#E5B22F]" />
                      <span>{webPush.isBusy ? '...' : 'Alertes Push'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={webPush.isBusy}
                      onClick={() => webPush.sendTestPush()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#0A3D36] text-[11px] font-semibold cursor-pointer"
                      title="Notifications Push actives — cliquer pour tester"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{webPush.testSent ? 'Test OK ✓' : 'Push actif'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {webPush.error && (
              <p className="text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-xl">
                {webPush.error}
              </p>
            )}

            {/* Messenger Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Rechercher dans Messenger..."
                className="w-full pl-9 pr-8 py-2 rounded-full bg-[#F0F2F5] text-xs text-slate-900 placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#0A3D36]/20 focus:bg-white transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Segmented Controls */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setFilterMode('ALL')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  filterMode === 'ALL'
                    ? 'bg-[#0A3D36]/12 text-[#0A3D36]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Tout
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('UNREAD')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  filterMode === 'UNREAD'
                    ? 'bg-[#A31D24]/12 text-[#A31D24]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Non lus {unreadCount > 0 ? `(${unreadCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('ONLINE')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  filterMode === 'ONLINE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                En ligne ({onlineUserIds.length})
              </button>

              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                aria-label="Filtrer par département"
                className="ml-auto px-2 py-1 rounded-full bg-slate-100 text-[11px] text-slate-700 max-w-[120px] focus:outline-hidden cursor-pointer"
              >
                <option value="ALL">Départements</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active / Quick Access Horizontal Avatar Rail (Facebook Messenger style) */}
          {!searchTerm && filterMode === 'ALL' && selectedDepartment === 'ALL' && activeRailMembers.length > 0 && (
            <div className="px-3 py-2.5 border-b border-slate-100 flex items-center gap-3 overflow-x-auto shrink-0">
              {activeRailMembers.map(({ member, isOnline }) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedPeer(member)}
                  className="flex flex-col items-center gap-1 w-14 shrink-0 group cursor-pointer"
                >
                  <div className="relative">
                    <img
                      src={member.photoUrl}
                      alt={member.firstName}
                      referrerPolicy="no-referrer"
                      className={`w-12 h-12 rounded-full object-cover transition-transform group-hover:scale-105 ${
                        selectedPeer?.id === member.id
                          ? 'ring-2 ring-[#0A3D36] ring-offset-1'
                          : 'border border-slate-200'
                      }`}
                    />
                    <span
                      className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${
                        isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] text-slate-700 font-medium truncate w-full text-center">
                    {member.firstName}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Conversations Scrollable List */}
          <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-0.5">
            {filteredConversations.map(({ member, lastMsg, unread, isOnline, isTyping }) => {
              const isSelected = selectedPeer?.id === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedPeer(member)}
                  className={`w-full px-2.5 py-2.5 rounded-xl text-left flex items-center gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A3D36]/10'
                      : 'hover:bg-[#F2F3F5]'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={member.photoUrl}
                      alt={`${member.firstName} ${member.lastName}`}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover border border-slate-200"
                    />
                    <span
                      className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${
                        isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[13.5px] truncate ${
                          unread > 0 ? 'font-extrabold text-slate-950' : 'font-semibold text-slate-900'
                        }`}
                      >
                        {member.firstName} {member.lastName}
                      </span>
                      {lastMsg && (
                        <span
                          className={`text-[11px] shrink-0 tabular-nums ${
                            unread > 0 ? 'font-bold text-[#0A3D36]' : 'text-slate-400'
                          }`}
                        >
                          {formatRelativeChatTime(lastMsg.createdAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-xs truncate ${
                          isTyping
                            ? 'text-emerald-600 font-semibold'
                            : unread > 0
                            ? 'font-bold text-slate-900'
                            : 'text-slate-500'
                        }`}
                      >
                        {isTyping ? (
                          'En train d’écrire...'
                        ) : lastMsg ? (
                          <>
                            {lastMsg.senderId === currentUser?.id ? 'Vous : ' : ''}
                            {lastMsg.content || (lastMsg.imageUrl ? '📷 Photo' : '')}
                          </>
                        ) : (
                          `${member.profession}`
                        )}
                      </p>

                      {unread > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0A3D36] text-white text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredConversations.length === 0 && (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-xs font-medium text-slate-600">
                  Aucune discussion trouvée.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedDepartment('ALL');
                    setFilterMode('ALL');
                  }}
                  className="text-xs font-semibold text-[#0A3D36] hover:underline cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* CENTER AREA: Active Messenger Conversation */}
        <section
          className={`flex-1 min-w-0 flex flex-col bg-white ${
            selectedPeer ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {selectedPeer ? (
            <MemberChatPanel
              currentUser={currentUser}
              targetMember={selectedPeer}
              onOpenAuth={onOpenAuth}
              onConversationRead={onConversationRead}
              onBackToList={() => {
                setSelectedPeer(null);
                setShowInfoDrawer(false);
              }}
              onToggleInfo={() => setShowInfoDrawer((v) => !v)}
              showInfoOpen={showInfoDrawer}
              fullHeight
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-5 bg-slate-50/40">
              <div className="w-16 h-16 rounded-full bg-[#0A3D36]/10 text-[#0A3D36] flex items-center justify-center">
                <MessageCircle className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Votre messagerie Vases Connect
                </h2>
                <p className="text-xs text-slate-500">
                  Sélectionnez une conversation à gauche ou cliquez sur un frère ou une sœur ci-dessous pour discuter en direct.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full max-w-xl pt-2">
                {allSortedSummaries.slice(0, 6).map(({ member, isOnline, unread }) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedPeer(member)}
                    className="p-3 rounded-2xl bg-white border border-slate-200 hover:border-[#0A3D36]/40 hover:shadow-xs text-left flex items-center gap-2.5 transition-all cursor-pointer group"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={member.photoUrl}
                        alt={member.firstName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <span
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                          isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate group-hover:text-[#0A3D36]">
                        {member.firstName} {member.lastName}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{member.profession}</p>
                    </div>
                    {unread > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#A31D24] text-white text-[10px] font-bold flex items-center justify-center">
                        {unread}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT DETAILS PANEL (Facebook Messenger Info Drawer) */}
        {selectedPeer && showInfoDrawer && (
          <aside className="fixed inset-0 z-40 lg:static lg:z-auto w-full lg:w-[290px] xl:w-[310px] shrink-0 bg-white border-l border-slate-200/80 flex flex-col overflow-y-auto">
            <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Infos de la discussion</span>
              <button
                type="button"
                onClick={() => setShowInfoDrawer(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Fermer les informations"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 text-center space-y-2 border-b border-slate-100">
              <img
                src={selectedPeer.photoUrl}
                alt={`${selectedPeer.firstName} ${selectedPeer.lastName}`}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-full object-cover mx-auto border-2 border-[#C59A27]/60"
              />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {selectedPeer.firstName} {selectedPeer.lastName}
                </h3>
                <p className="text-xs text-slate-500">
                  {onlineUserIds.includes(selectedPeer.id)
                    ? 'En ligne maintenant'
                    : 'Membre Vases Connect'}
                </p>
              </div>
            </div>

            <div className="p-4 space-y-4 text-xs">
              <div className="space-y-2 text-slate-700">
                <div className="flex items-start gap-2">
                  <Briefcase className="w-4 h-4 text-[#0A3D36] shrink-0 mt-0.5" />
                  <span>{selectedPeer.profession}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#C59A27] shrink-0 mt-0.5" />
                  <span>
                    {selectedPeer.departmentName} · {selectedPeer.city}
                  </span>
                </div>
              </div>

              {selectedPeer.bio && (
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-slate-400">Présentation</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{selectedPeer.bio}</p>
                </div>
              )}

              {selectedPeer.skills && selectedPeer.skills.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-400">Compétences</p>
                  <p className="text-xs text-slate-700">
                    {selectedPeer.skills.join(' · ')}
                  </p>
                </div>
              )}

              {sharedImages.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                    <Images className="w-3.5 h-3.5" />
                    <span>Photos partagées ({sharedImages.length})</span>
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {sharedImages.slice(0, 9).map((url, idx) => (
                      <a
                        key={`${url}-${idx}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="aspect-square rounded-lg overflow-hidden border border-slate-200 block"
                      >
                        <img
                          src={url}
                          alt="Média partagé"
                          className="w-full h-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
