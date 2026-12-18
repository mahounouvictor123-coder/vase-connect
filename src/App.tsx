import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, ShieldCheck, MessageCircle, MessageSquare, Phone, MapPin, User } from 'lucide-react';
import { MemberChatPanel } from './components/chat/MemberChatPanel';
import { MessagesHubView } from './components/chat/MessagesHubView';
import {
  memberChatClient,
  playSoftNotificationTone,
  useMemberChat,
} from './utils/memberChatClient';
import { Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { NavigationBreadcrumb } from './components/NavigationBreadcrumb';
import { FloatingBackButton } from './components/FloatingBackButton';
import { HomeView } from './components/HomeView';
import { AssistantView } from './components/AssistantView';
import { MembersDirectoryView } from './components/MembersDirectoryView';
import { MarketplaceView } from './components/MarketplaceView';
import { OpportunitiesView } from './components/OpportunitiesView';
import { MemberAdsView } from './components/MemberAdsView';
import { CommunityFeedView } from './components/CommunityFeedView';
import { DepartmentsView } from './components/DepartmentsView';
import { EventsView } from './components/EventsView';
import { VasesGalerieView } from './components/galerie/VasesGalerieView';
import {
  deleteMediaBlobFromVault,
  loadEventsFromVault,
  mergeGalerieEventsIdempotently,
  saveEventsToVault,
  saveLightweightGalerieLocalStorage,
  syncEventsToServer,
} from './utils/galerieVault';
import {
  buildGalerieAuthHeaders,
  getGalerieMediaAccess,
} from './utils/galeriePermissions';
import { ProfileView } from './components/ProfileView';
import { AdminView } from './components/AdminView';
import { AuthModal } from './components/AuthModal';
import { CreateAdModal } from './components/CreateAdModal';
import { ProfessionalProfileModal } from './components/ProfessionalProfileModal';
import { InfluenceGatesView } from './components/InfluenceGatesView';
import { TribesView } from './components/TribesView';
import { FamillesHonneurView } from './components/FamillesHonneurView';
import { PastorSpaceView } from './components/pastor/PastorSpaceView';
import { PastorAccessGuard } from './components/pastor/PastorAccessGuard';
import { CoeurHonneurView } from './components/CoeurHonneurView';
import { DirectCampagneSpotlightModal } from './components/campaign/DirectCampagneSpotlightModal';
import { DirectReportModal } from './components/pastor/DirectReportModal';
import { RapportDetailModal } from './components/pastor/RapportDetailModal';
import { InviteWelcomeModal } from './components/InviteWelcomeModal';
import { InviteMemberModal } from './components/InviteMemberModal';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { PastorDelegation } from './types';
import { getPastorDelegations } from './data/pastorDelegationsData';
import { DelegatedAccessBanner } from './components/delegation/DelegatedAccessBanner';
import { UnauthorizedPortionCard } from './components/delegation/UnauthorizedPortionCard';
import { AddToHomeScreenModal } from './components/common/AddToHomeScreenModal';
import {
  MOCK_CURRENT_USER,
  MOCK_MEMBERS,
  MOCK_PRODUCTS,
  MOCK_OPPORTUNITIES,
  MOCK_MEMBER_ADS,
  MOCK_DEPARTMENTS,
  MOCK_EVENTS,
  MOCK_COMMUNITY_POSTS,
  MOCK_NOTIFICATIONS,
} from './data/mockData';
import { INITIAL_GATE_MEMBERS, INFLUENCE_GATES } from './data/influenceGatesData';
import { INITIAL_TRIBES, INITIAL_TRIBE_MEMBERS } from './data/tribesData';
import { INITIAL_FAMILLES_HONNEUR, INITIAL_FAMILLE_INSCRIPTIONS } from './data/famillesHonneurData';
import { INITIAL_DEPARTMENTS_DATA } from './data/departmentsData';
import { INITIAL_COEUR_CAMPAGNES, INITIAL_COEUR_DEMANDES } from './data/coeurHonneurData';
import {
  INITIAL_CULTES_RESUMES,
  INITIAL_RAPPORT_TEMPLATES,
  INITIAL_RAPPORTS_SOUMIS,
  INITIAL_RAPPORTS_SPECIAUX,
  INITIAL_CULTE_PRESENCES,
  PASTOR_USER_PROFILE,
} from './data/pastorData';
import { CultePresenceConfirmationView } from './components/CultePresenceConfirmationView';
import {
  enqueuePendingOfflinePresence,
  flushPendingOfflinePresences,
  getPendingOfflinePresences,
  hydratePendingFromIDB,
  mergePresencesWithPending,
  reconcilePendingWithServerPresences,
  removePendingOfflinePresenceByIdOrSlot,
} from './utils/offlinePresenceSync';
import {
  UserProfile,
  ProductItem,
  OpportunityItem,
  CommunityPost,
  NotificationItem,
  MemberAd,
  GateMemberProfile,
  InfluenceGateId,
  TribeMember,
  TribeId,
  FamilleHonneur,
  FamilleHonneurInscription,
  CulteResume,
  RapportTemplate,
  RapportSoumis,
  RapportSpecial,
  CultePresenceRecord,
  CulteServiceType,
  DepartmentItem,
  DepartmentMember,
  CoeurCampagneAide,
  CoeurDemandeAide,
  MemberChatMessage,
  AppNotification,
  GalerieEvenement,
  GalerieMediaItem,
  ComptabiliteTransaction,
  PastorBroadcastRecord,
  PastorBroadcastTargetScope,
} from './types';

function ensurePastorInMembers(list: UserProfile[]): UserProfile[] {
  if (list.some((m) => m.id === PASTOR_USER_PROFILE.id)) return list;
  return [PASTOR_USER_PROFILE, ...list];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('accueil');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('vases_current_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id) return parsed;
      }
    } catch {}
    return null;
  });
  const [members, setMembers] = useState<UserProfile[]>(() => {
    try {
      const saved = localStorage.getItem('vases_members_directory');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return ensurePastorInMembers(parsed);
      }
    } catch {}
    return ensurePastorInMembers(MOCK_MEMBERS);
  });
  const [products, setProducts] = useState<ProductItem[]>(MOCK_PRODUCTS);
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>(MOCK_OPPORTUNITIES);
  const [ads, setAds] = useState<MemberAd[]>(MOCK_MEMBER_ADS);
  const [posts, setPosts] = useState<CommunityPost[]>(() => {
    try {
      const saved = localStorage.getItem('vases_community_posts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return MOCK_COMMUNITY_POSTS;
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>(MOCK_NOTIFICATIONS);
  const [gateMembers, setGateMembers] = useState<GateMemberProfile[]>(INITIAL_GATE_MEMBERS);
  const [selectedGateIdForView, setSelectedGateIdForView] = useState<InfluenceGateId | undefined>(undefined);
  const [selectedGateSubTabForView, setSelectedGateSubTabForView] = useState<'MEMBRES' | 'RESPONSABLE' | 'VISION' | undefined>(undefined);
  const [tribes, setTribes] = useState(() => {
    try {
      const saved = localStorage.getItem('vases_tribes');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_TRIBES;
  });
  const [tribeMembers, setTribeMembers] = useState<TribeMember[]>(() => {
    try {
      const saved = localStorage.getItem('vases_tribe_members');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_TRIBE_MEMBERS;
  });
  const [selectedTribeIdForView, setSelectedTribeIdForView] = useState<TribeId | undefined>(undefined);
  const [famillesHonneur, setFamillesHonneur] = useState<FamilleHonneur[]>(() => {
    try {
      const saved = localStorage.getItem('vases_familles_honneur');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_FAMILLES_HONNEUR;
  });
  const [familleInscriptions, setFamilleInscriptions] = useState<FamilleHonneurInscription[]>(() => {
    try {
      const saved = localStorage.getItem('vases_famille_inscriptions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_FAMILLE_INSCRIPTIONS;
  });
  const [cultes, setCultes] = useState<CulteResume[]>(INITIAL_CULTES_RESUMES);
  const [cultesPresences, setCultesPresences] = useState<CultePresenceRecord[]>(() => {
    try {
      const saved = localStorage.getItem('vases_cultes_presences');
      const baseList: CultePresenceRecord[] =
        saved && Array.isArray(JSON.parse(saved)) && JSON.parse(saved).length > 0
          ? JSON.parse(saved)
          : INITIAL_CULTE_PRESENCES;
      return mergePresencesWithPending(baseList, getPendingOfflinePresences());
    } catch {}
    return mergePresencesWithPending(INITIAL_CULTE_PRESENCES, getPendingOfflinePresences());
  });
  const [presenceParamDate, setPresenceParamDate] = useState<string | undefined>(undefined);
  const [presenceParamCulte, setPresenceParamCulte] = useState<CulteServiceType | undefined>(undefined);
  const [rapportTemplates, setRapportTemplates] = useState<RapportTemplate[]>(INITIAL_RAPPORT_TEMPLATES);
  const [rapports, setRapports] = useState<RapportSoumis[]>(INITIAL_RAPPORTS_SOUMIS);
  const [rapportsSpeciaux, setRapportsSpeciaux] = useState<RapportSpecial[]>(INITIAL_RAPPORTS_SPECIAUX);
  const [comptabiliteTransactions, setComptabiliteTransactions] = useState<ComptabiliteTransaction[]>(() => {
    try {
      const saved = localStorage.getItem('vases_pastor_comptabilite');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [pastorBroadcasts, setPastorBroadcasts] = useState<PastorBroadcastRecord[]>(() => {
    try {
      const saved = localStorage.getItem('vases_pastor_broadcasts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [targetRapportFormId, setTargetRapportFormId] = useState<string | undefined>(undefined);
  const [assistantPrompt, setAssistantPrompt] = useState<string | undefined>(undefined);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isInviteWelcomeModalOpen, setIsInviteWelcomeModalOpen] = useState<boolean>(() => {
    // Si l'utilisateur n'a pas encore validé son profil, présenter le guichet invité dès l'ouverture
    try {
      const hasOnboarded = localStorage.getItem('vases_user_onboarded');
      const savedUser = localStorage.getItem('vases_current_user');
      if (!hasOnboarded || !savedUser) {
        return true;
      }
    } catch {}
    return false;
  });
  const [inviteWelcomeInitialTab, setInviteWelcomeInitialTab] = useState<'PASTEUR' | 'RESPONSABLE' | 'MEMBRE' | undefined>(undefined);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmailHint, setInviteEmailHint] = useState('siloestore44@gmail.com');
  const [isCreateAdModalOpen, setIsCreateAdModalOpen] = useState(false);
  const [isProfessionalProfileModalOpen, setIsProfessionalProfileModalOpen] = useState(false);

  // Le Cœur d'Honneur - State (avec LocalStorage + données initiales)
  const [coeurCampagnes, setCoeurCampagnes] = useState<CoeurCampagneAide[]>(() => {
    try {
      const saved = localStorage.getItem('vases_coeur_campagnes');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Erreur lecture coeur_campagnes localStorage', e);
    }
    return INITIAL_COEUR_CAMPAGNES;
  });

  const [coeurDemandes, setCoeurDemandes] = useState<CoeurDemandeAide[]>(() => {
    try {
      const saved = localStorage.getItem('vases_coeur_demandes');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Erreur lecture coeur_demandes localStorage', e);
    }
    return INITIAL_COEUR_DEMANDES;
  });

  const [coeurCampagneParamId, setCoeurCampagneParamId] = useState<string | undefined>(undefined);
  const [directCampagneSpotlight, setDirectCampagneSpotlight] = useState<CoeurCampagneAide | null>(null);
  const [initialOpenDonCampagneId, setInitialOpenDonCampagneId] = useState<string | undefined>(undefined);
  const [directSubmitTemplate, setDirectSubmitTemplate] = useState<RapportTemplate | null>(null);
  const [directViewRapport, setDirectViewRapport] = useState<RapportSoumis | null>(null);
  const [activeDelegation, setActiveDelegation] = useState<PastorDelegation | null>(() => {
    try {
      const saved = localStorage.getItem('vases_active_delegation');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });
  const [showAddToHomeScreenModal, setShowAddToHomeScreenModal] = useState<boolean>(false);
  const [selectedMemberPreview, setSelectedMemberPreview] = useState<UserProfile | null>(null);
  const [memberPreviewTab, setMemberPreviewTab] = useState<'PROFIL' | 'CHAT'>('PROFIL');
  const [chatTargetPeerId, setChatTargetPeerId] = useState<string | null>(null);
  const [incomingChatToast, setIncomingChatToast] = useState<MemberChatMessage | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const [galerieEvenements, setGalerieEvenements] = useState<GalerieEvenement[]>(() => {
    try {
      const saved = localStorage.getItem('vases_galerie_events');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const galerieEvenementsRef = useRef<GalerieEvenement[]>(galerieEvenements);
  galerieEvenementsRef.current = galerieEvenements;
  const currentUserRef = useRef<UserProfile | null>(currentUser);
  currentUserRef.current = currentUser;
  const activeDelegationRef = useRef<PastorDelegation | null>(activeDelegation);
  activeDelegationRef.current = activeDelegation;

  useEffect(() => {
    loadEventsFromVault()
      .then((vaultEvents) => {
        if (vaultEvents.length === 0) return;
        const { merged } = mergeGalerieEventsIdempotently(
          galerieEvenementsRef.current,
          vaultEvents
        );
        setGalerieEvenements(merged);
        saveLightweightGalerieLocalStorage(merged);
      })
      .catch(() => {});
  }, []);

  const { unreadCount: unreadChatCount } = useMemberChat(currentUser);

  // Écouter en direct les nouveaux messages reçus pour alerter le destinataire
  useEffect(() => {
    const unsub = memberChatClient.subscribeIncoming((incomingMsg) => {
      if (!currentUser || incomingMsg.recipientId !== currentUser.id) return;

      const notifId = `notif-chat-${incomingMsg.id}`;
      const isPastoralBroadcast = Boolean(incomingMsg.broadcastId);
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notifId)) return prev;
        const newNotif: AppNotification = {
          id: notifId,
          title: isPastoralBroadcast
            ? `Message du ${incomingMsg.senderName}${incomingMsg.broadcastTitle ? ` • ${incomingMsg.broadcastTitle}` : ''}`
            : `Nouveau message de ${incomingMsg.senderName}`,
          message: incomingMsg.content,
          type: 'MESSAGE',
          timestamp: 'À l’instant',
          read: false,
          linkTab: 'chat',
          senderId: incomingMsg.senderId,
          senderPhoto: incomingMsg.senderPhoto,
        };
        return [newNotif, ...prev].slice(0, 30);
      });

      if (activeTabRef.current !== 'chat') {
        setIncomingChatToast(incomingMsg);
        if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = setTimeout(() => {
          setIncomingChatToast(null);
        }, 7500);
      }

      playSoftNotificationTone();

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        document.hidden
      ) {
        try {
          new Notification(`Vases Connect • ${incomingMsg.senderName}`, {
            body: incomingMsg.content,
            icon: incomingMsg.senderPhoto || '/pwa-192x192.png',
          });
        } catch {}
      }
    });

    return () => {
      unsub();
    };
  }, [currentUser?.id]);

  // Naviguer directement vers la messagerie si l'utilisateur clique sur une notification Push PWA
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data && data.type === 'vases:push-navigate') {
        if (data.senderId) {
          setChatTargetPeerId(String(data.senderId));
        }
        setActiveTab('chat');
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  // Afficher le nombre de messages non lus dans le titre du navigateur
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title =
        unreadChatCount > 0
          ? `(${unreadChatCount}) Vases Connect — Vases d'Honneur`
          : "Vases Connect — Vases d'Honneur";
    }
  }, [unreadChatCount]);

  const handleConversationRead = useCallback((peerId: string) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.type === 'MESSAGE' && n.senderId === peerId && !n.read
          ? { ...n, read: true }
          : n
      )
    );
  }, []);

  const handleAddCoeurDemande = (newDemande: CoeurDemandeAide) => {
    setCoeurDemandes(prev => {
      const updated = [newDemande, ...prev];
      try {
        localStorage.setItem('vases_coeur_demandes', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    // Incrémenter les demandes de la campagne si liée
    if (newDemande.campagneId) {
      setCoeurCampagnes(prev => {
        const updated = prev.map(c =>
          c.id === newDemande.campagneId
            ? { ...c, nombreDemandesRecues: (c.nombreDemandesRecues || 0) + 1 }
            : c
        );
        try {
          localStorage.setItem('vases_coeur_campagnes', JSON.stringify(updated));
        } catch (e) {
          console.error(e);
        }
        return updated;
      });
    }
    fetch('/api/coeur-honneur/demandes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newDemande),
    }).catch(() => {});
  };

  const handleUpdateCoeurDemande = (updatedDemande: CoeurDemandeAide) => {
    setCoeurDemandes(prev => {
      const updated = prev.map(d => (d.id === updatedDemande.id ? updatedDemande : d));
      try {
        localStorage.setItem('vases_coeur_demandes', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    fetch(`/api/coeur-honneur/demandes/${updatedDemande.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedDemande),
    }).catch(() => {});
  };

  const handleAddCoeurCampagne = (newCampagne: CoeurCampagneAide) => {
    setCoeurCampagnes(prev => {
      const updated = [newCampagne, ...prev];
      try {
        localStorage.setItem('vases_coeur_campagnes', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    fetch('/api/coeur-honneur/campagnes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newCampagne),
    }).catch(() => {});
  };

  const handleContributeCoeurCampagne = (campagneId: string, montant: number) => {
    setCoeurCampagnes(prev => {
      const updated = prev.map(c => {
        if (c.id === campagneId) {
          return {
            ...c,
            montantCollecte: (c.montantCollecte || 0) + montant,
            nombreContributeurs: (c.nombreContributeurs || 0) + 1,
          };
        }
        return c;
      });
      try {
        localStorage.setItem('vases_coeur_campagnes', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
  };

  // Departments State (with LocalStorage + initial data)
  const [departments, setDepartments] = useState<DepartmentItem[]>(() => {
    try {
      const saved = localStorage.getItem('vases_departments');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Error reading departments from localStorage', e);
    }
    return INITIAL_DEPARTMENTS_DATA;
  });
  const departmentsRef = useRef<DepartmentItem[]>(departments);
  departmentsRef.current = departments;

  // Fonction centrale de synchronisation en temps réel de tous les membres, tribus, départements et présences hors ligne
  const syncAllCommunityData = async () => {
    try {
      // 1. Envoyer d'abord les présences confirmées hors ligne dès que la connexion est disponible
      if (typeof navigator === 'undefined' || navigator.onLine) {
        const flushResult = await flushPendingOfflinePresences();
        if (flushResult.createdMembers.length > 0) {
          setTribeMembers(prev => {
            const next = [...prev];
            flushResult.createdMembers.forEach(cm => {
              if (!next.some(m => m.id === cm.id)) next.unshift(cm);
            });
            try {
              localStorage.setItem('vases_tribe_members', JSON.stringify(next));
            } catch {}
            return next;
          });
        }
        if (flushResult.syncedCount > 0 && flushResult.serverPresences) {
          const mergedAfterFlush = mergePresencesWithPending(
            flushResult.serverPresences,
            flushResult.remainingPending
          );
          setCultesPresences(mergedAfterFlush);
          try {
            localStorage.setItem('vases_cultes_presences', JSON.stringify(mergedAfterFlush));
          } catch {}
        }
      }

      const res = await fetch('/api/data/all');
      if (!res.ok) return;
      const data = await res.json();
      if (data.departments && Array.isArray(data.departments) && data.departments.length > 0) {
        setDepartments(data.departments);
        try {
          localStorage.setItem('vases_departments', JSON.stringify(data.departments));
        } catch {}
      }
      if (data.tribeMembers && Array.isArray(data.tribeMembers)) {
        setTribeMembers(data.tribeMembers);
        try {
          localStorage.setItem('vases_tribe_members', JSON.stringify(data.tribeMembers));
        } catch {}
      }
      if (data.tribes && Array.isArray(data.tribes)) {
        setTribes(data.tribes);
        try {
          localStorage.setItem('vases_tribes', JSON.stringify(data.tribes));
        } catch {}
      }
      if (data.members && Array.isArray(data.members) && data.members.length > 0) {
        const mergedMembers = ensurePastorInMembers(data.members);
        setMembers(mergedMembers);
        try {
          localStorage.setItem('vases_members_directory', JSON.stringify(mergedMembers));
        } catch {}
      }
      if (data.gateMembers && Array.isArray(data.gateMembers)) {
        setGateMembers(data.gateMembers);
      }
      if (data.famillesHonneur && Array.isArray(data.famillesHonneur) && data.famillesHonneur.length > 0) {
        setFamillesHonneur(data.famillesHonneur);
        try {
          localStorage.setItem('vases_familles_honneur', JSON.stringify(data.famillesHonneur));
        } catch {}
      }
      if (data.familleInscriptions && Array.isArray(data.familleInscriptions)) {
        setFamilleInscriptions(data.familleInscriptions);
        try {
          localStorage.setItem('vases_famille_inscriptions', JSON.stringify(data.familleInscriptions));
        } catch {}
      }
      if (data.cultesPresences && Array.isArray(data.cultesPresences)) {
        const remainingPending = reconcilePendingWithServerPresences(data.cultesPresences);
        const mergedPresences = mergePresencesWithPending(data.cultesPresences, remainingPending);
        setCultesPresences(mergedPresences);
        try {
          localStorage.setItem('vases_cultes_presences', JSON.stringify(mergedPresences));
        } catch {}
      }
      if (data.posts && Array.isArray(data.posts) && data.posts.length > 0) {
        let likedSet = new Set<string>();
        try {
          const likedRaw = localStorage.getItem('vases_liked_post_ids');
          if (likedRaw) {
            const parsedLiked = JSON.parse(likedRaw);
            if (Array.isArray(parsedLiked)) likedSet = new Set(parsedLiked);
          }
        } catch {}
        const hydratedPosts: CommunityPost[] = data.posts.map((p: CommunityPost) => ({
          ...p,
          likedByCurrentUser: likedSet.has(p.id),
        }));
        setPosts(hydratedPosts);
        try {
          localStorage.setItem('vases_community_posts', JSON.stringify(hydratedPosts));
        } catch {}
      }
      if (data.galerieEvenements && Array.isArray(data.galerieEvenements)) {
        const vaultEvents = await loadEventsFromVault().catch(() => []);
        const { merged: localUnion } = mergeGalerieEventsIdempotently(
          galerieEvenementsRef.current,
          vaultEvents
        );
        const { merged, eventsMissingOnServer } = mergeGalerieEventsIdempotently(
          data.galerieEvenements,
          localUnion
        );
        setGalerieEvenements(merged);
        saveLightweightGalerieLocalStorage(merged);
        saveEventsToVault(merged).catch(() => {});

        if (eventsMissingOnServer.length > 0) {
          const galerieAccess = getGalerieMediaAccess(
            currentUserRef.current,
            departmentsRef.current,
            activeDelegationRef.current
          );
          if (galerieAccess.canUploadAndDownload) {
            const authHeaders = buildGalerieAuthHeaders(
              currentUserRef.current,
              activeDelegationRef.current
            );
            syncEventsToServer(eventsMissingOnServer, authHeaders).then((synced) => {
              if (synced && synced.length > 0) {
                setGalerieEvenements(synced);
                saveLightweightGalerieLocalStorage(synced);
                saveEventsToVault(synced).catch(() => {});
              }
            });
          }
        }
      }
    } catch {
      // Ignoré en arrière-plan (ex: mode hors ligne)
    }
  };

  const handleSaveGalerieEvenement = (evt: GalerieEvenement) => {
    const galerieAccess = getGalerieMediaAccess(
      currentUserRef.current,
      departmentsRef.current,
      activeDelegationRef.current
    );
    if (!galerieAccess.canUploadAndDownload) return;
    setGalerieEvenements((prev) => {
      const exists = prev.some((e) => e.id === evt.id);
      const next = exists ? prev.map((e) => (e.id === evt.id ? evt : e)) : [evt, ...prev];
      saveLightweightGalerieLocalStorage(next);
      saveEventsToVault(next).catch(() => {});
      return next;
    });
  };

  const handleAppendGalerieMedia = (
    eventId: string,
    newMedia: GalerieMediaItem[],
    updatedEvent?: GalerieEvenement
  ) => {
    const galerieAccess = getGalerieMediaAccess(
      currentUserRef.current,
      departmentsRef.current,
      activeDelegationRef.current
    );
    if (!galerieAccess.canUploadAndDownload) return;
    setGalerieEvenements((prev) => {
      const next = prev.map((e) => {
        if (e.id !== eventId) return e;
        if (updatedEvent) return updatedEvent;
        const merged = [...e.media];
        newMedia.forEach((m) => {
          if (!merged.some((x) => x.id === m.id)) merged.push(m);
        });
        return {
          ...e,
          media: merged,
          coverUrl: e.coverUrl || merged.find((m) => m.type === 'IMAGE')?.url || merged[0]?.url,
        };
      });
      saveLightweightGalerieLocalStorage(next);
      saveEventsToVault(next).catch(() => {});
      return next;
    });
  };

  const handleDeleteGalerieMedia = (eventId: string, mediaId: string) => {
    const galerieAccess = getGalerieMediaAccess(
      currentUserRef.current,
      departmentsRef.current,
      activeDelegationRef.current
    );
    if (!galerieAccess.canUploadAndDownload) return;
    const authHeaders = buildGalerieAuthHeaders(
      currentUserRef.current,
      activeDelegationRef.current
    );
    deleteMediaBlobFromVault(mediaId).catch(() => {});
    setGalerieEvenements((prev) => {
      const next = prev.map((e) => {
        if (e.id !== eventId) return e;
        const remaining = e.media.filter((m) => m.id !== mediaId);
        return {
          ...e,
          media: remaining,
          coverUrl: remaining.find((m) => m.type === 'IMAGE')?.url || remaining[0]?.url,
        };
      });
      saveLightweightGalerieLocalStorage(next);
      saveEventsToVault(next).catch(() => {});
      return next;
    });
    fetch(`/api/galerie/${encodeURIComponent(eventId)}/media/${encodeURIComponent(mediaId)}`, {
      method: 'DELETE',
      headers: authHeaders,
    }).catch(() => {});
  };

  const handleDeleteGalerieEvenement = (eventId: string) => {
    const galerieAccess = getGalerieMediaAccess(
      currentUserRef.current,
      departmentsRef.current,
      activeDelegationRef.current
    );
    if (!galerieAccess.canUploadAndDownload) return;
    const authHeaders = buildGalerieAuthHeaders(
      currentUserRef.current,
      activeDelegationRef.current
    );
    const target = galerieEvenementsRef.current.find((e) => e.id === eventId);
    target?.media.forEach((m) => {
      deleteMediaBlobFromVault(m.id).catch(() => {});
    });
    setGalerieEvenements((prev) => {
      const next = prev.filter((e) => e.id !== eventId);
      saveLightweightGalerieLocalStorage(next);
      saveEventsToVault(next).catch(() => {});
      return next;
    });
    fetch(`/api/galerie/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
      headers: authHeaders,
    }).catch(() => {});
  };

  const handleAddDepartment = (newDept: DepartmentItem) => {
    setDepartments(prev => {
      const updated = [newDept, ...prev];
      try {
        localStorage.setItem('vases_departments', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newDept),
    })
      .then(() => syncAllCommunityData())
      .catch(() => {});
  };

  const handleAddMemberToDepartment = (deptId: string, member: DepartmentMember) => {
    setDepartments(prev => {
      const updated = prev.map(d => {
        if (d.id === deptId) {
          const currentList = d.membersList || [];
          const existingIdx = currentList.findIndex(m => m.id === member.id || (m.memberId && member.memberId && m.memberId === member.memberId));
          const newList = existingIdx !== -1
            ? currentList.map((m, i) => i === existingIdx ? { ...m, ...member } : m)
            : [member, ...currentList];
          return {
            ...d,
            membersList: newList,
            memberCount: newList.length,
          };
        }
        return d;
      });
      try {
        localStorage.setItem('vases_departments', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    fetch(`/api/departments/${deptId}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(member),
    })
      .then(() => syncAllCommunityData())
      .catch(() => {});
  };

  const handleUserLoginSuccess = (user: UserProfile) => {
    // Verrouillage de profil unique : empêcher de basculer vers un autre profil si déjà connecté
    let existingUser: UserProfile | null = currentUser;
    if (!existingUser) {
      try {
        const saved = localStorage.getItem('vases_current_user');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.id) existingUser = parsed;
        }
      } catch {}
    }
    if (existingUser && existingUser.id && existingUser.id !== user.id) {
      return;
    }

    setCurrentUser(user);
    const fullNameLower = `${user.firstName} ${user.lastName}`.trim().toLowerCase();
    if (user.role === 'MEMBRE' || user.role === 'PASTEUR') {
      setActiveDelegation(null);
      try {
        localStorage.removeItem('vases_active_delegation');
      } catch {}
    } else if (user.role === 'RESPONSABLE') {
      try {
        const storedDelStr = localStorage.getItem('vases_active_delegation');
        if (storedDelStr) {
          const storedDel = JSON.parse(storedDelStr);
          if (
            storedDel?.nomBeneficiaire &&
            storedDel.nomBeneficiaire.trim().toLowerCase() !== fullNameLower
          ) {
            setActiveDelegation(null);
            localStorage.removeItem('vases_active_delegation');
          }
        }
      } catch {}
    }
    try {
      localStorage.setItem('vases_user_onboarded', 'true');
      localStorage.setItem('vases_current_user', JSON.stringify(user));
    } catch {
      // Ignore
    }
    setMembers(prev => {
      const exists = prev.some(m => m.id === user.id);
      return exists ? prev.map(m => m.id === user.id ? user : m) : [user, ...prev];
    });
    fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    }).catch(() => {});
  };

  const openAuthIfNoProfile = () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
    }
  };

  const openWelcomeIfNoProfile = () => {
    if (!currentUser) {
      setIsInviteWelcomeModalOpen(true);
    }
  };

  const handleNavigateTab = (tab: string) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      if (window.history && window.history.pushState) {
        window.history.pushState({ tab }, '', tab === 'accueil' ? '/' : `#${tab}`);
      }
    } catch {
      // Ignored if sandboxed iframe restricts history
    }
  };

  useEffect(() => {
    // Restore persistent session from localStorage
    try {
      const savedUserStr = localStorage.getItem('vases_current_user');
      if (savedUserStr) {
        const parsed = JSON.parse(savedUserStr);
        if (parsed && parsed.id) {
          setCurrentUser(parsed);
        }
      }
    } catch {
      // Ignore
    }

    // Helper to safely extract clean tab name without query string from hash
    const extractCleanTab = (hashStr: string): string | null => {
      const clean = hashStr.replace(/^#/, '');
      const qIndex = clean.indexOf('?');
      const candidate = qIndex !== -1 ? clean.substring(0, qIndex) : clean;
      if (candidate.includes('=')) return null;
      return candidate || null;
    };

    // Helper to extract all query params from both window.location.search AND window.location.hash
    const getAllUrlParams = (): URLSearchParams => {
      const params = new URLSearchParams(window.location.search);
      if (typeof window !== 'undefined' && window.location.hash) {
        const rawHash = window.location.hash.replace(/^#/, '');
        const qIndex = rawHash.indexOf('?');
        if (qIndex !== -1) {
          const hashQuery = rawHash.substring(qIndex + 1);
          new URLSearchParams(hashQuery).forEach((val, key) => {
            if (!params.has(key)) params.set(key, val);
          });
        } else if (rawHash.includes('=')) {
          new URLSearchParams(rawHash).forEach((val, key) => {
            if (!params.has(key)) params.set(key, val);
          });
        }
      }
      return params;
    };

    // Synchronize browser history and physical back button
    const handlePopState = (e: PopStateEvent) => {
      if (e.state && e.state.tab) {
        setActiveTab(e.state.tab);
      } else if (window.location.hash) {
        const hashTab = extractCleanTab(window.location.hash);
        if (hashTab) setActiveTab(hashTab);
        else setActiveTab('accueil');
      } else {
        setActiveTab('accueil');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (window.location.hash) {
      const initialTab = extractCleanTab(window.location.hash);
      if (initialTab) setActiveTab(initialTab);
    }

    // Check query parameters for invite, direct report form link or tab
    try {
      const searchParams = getAllUrlParams();
      const isInviteParam =
        searchParams.get('invite') !== null ||
        searchParams.get('invited') !== null ||
        searchParams.get('invitation') !== null ||
        searchParams.get('join') !== null ||
        searchParams.get('ref') !== null ||
        (typeof window !== 'undefined' && window.location.hash.toLowerCase().includes('invite'));

      const hasLockedProfile = Boolean(localStorage.getItem('vases_current_user'));
      if (isInviteParam && !hasLockedProfile) {
        setIsInviteWelcomeModalOpen(true);
      }

      const emailParam = searchParams.get('email');
      if (emailParam) {
        setInviteEmailHint(emailParam);
      }

      // Campagnes d'aide (ex: ?campagne=camp-1 or #coeur_honneur?campagne=camp-1)
      const requestedCampagne =
        searchParams.get('campagne') ||
        searchParams.get('coeur_campagne') ||
        searchParams.get('campagneId') ||
        searchParams.get('aide');

      if (requestedCampagne) {
        setCoeurCampagneParamId(requestedCampagne);
        setActiveTab('coeur_honneur');

        // Immédiatement ouvrir la modale officielle de la campagne
        const foundCamp =
          coeurCampagnes.find((c) => c.id === requestedCampagne) ||
          INITIAL_COEUR_CAMPAGNES.find((c) => c.id === requestedCampagne);
        if (foundCamp) {
          setDirectCampagneSpotlight(foundCamp);
        }
      }

      // Rapports - FORMULAIRE À REMPLIR PAR LE MEMBRE/RESPONSABLE
      const requestedFormId =
        searchParams.get('rapportForm') ||
        searchParams.get('rapport_form') ||
        searchParams.get('template') ||
        searchParams.get('templateId') ||
        searchParams.get('formRapport');

      if (requestedFormId) {
        setTargetRapportFormId(requestedFormId);
        const targetTpl =
          rapportTemplates.find((t) => t.id === requestedFormId) ||
          INITIAL_RAPPORT_TEMPLATES.find((t) => t.id === requestedFormId);
        if (targetTpl) {
          setDirectSubmitTemplate(targetTpl);
        }
        // Ne PAS forcer activeTab = 'pastor' pour éviter le blocage par PastorAccessGuard
      }

      // Rapports - CONSULTATION D'UN RAPPORT TRANSMIS
      const requestedViewRapportId =
        searchParams.get('viewRapportId') ||
        searchParams.get('rapportId') ||
        searchParams.get('viewRapport');

      if (requestedViewRapportId) {
        const targetRap =
          rapports.find((r) => r.id === requestedViewRapportId) ||
          INITIAL_RAPPORTS_SOUMIS.find((r) => r.id === requestedViewRapportId);
        if (targetRap) {
          setDirectViewRapport(targetRap);
        }
      }

      // Délégation pastorale d'accès cloisonné (ex: ?delegation=del-resp-presences ou ?acces=VC-PRES-7721)
      const requestedDelegationParam =
        searchParams.get('delegation') ||
        searchParams.get('portion') ||
        searchParams.get('acces') ||
        searchParams.get('delegue') ||
        searchParams.get('acces_delegue');

      if (requestedDelegationParam) {
        const allDels = getPastorDelegations();
        const foundDel =
          allDels.find((d) => d.id === requestedDelegationParam) ||
          allDels.find((d) => d.codeAccesCourt.toLowerCase() === requestedDelegationParam.toLowerCase()) ||
          allDels.find((d) => d.typePortion.toLowerCase() === requestedDelegationParam.toLowerCase());

        if (foundDel && foundDel.actif) {
          setActiveDelegation(foundDel);
          try {
            localStorage.setItem('vases_active_delegation', JSON.stringify(foundDel));
          } catch {}
          const firstAuthorized = foundDel.ongletsAutorises[0] || 'accueil';
          setActiveTab(firstAuthorized);
          // Avant d'entrer directement, présenter l'invitation uniquement si aucun profil unique n'est encore verrouillé :
          if (!localStorage.getItem('vases_current_user')) {
            setIsInviteWelcomeModalOpen(true);
          }
        }
      }

      const requestedTab = searchParams.get('tab');
      const requestedDate = searchParams.get('date');
      const requestedCulte = searchParams.get('culte') as CulteServiceType | null;

      if (requestedDate) {
        setPresenceParamDate(requestedDate);
      }
      if (requestedCulte) {
        setPresenceParamCulte(requestedCulte);
      }

      if (requestedTab && !requestedCampagne && !requestedFormId) {
        setActiveTab(requestedTab);
      }

      const requestedGate = searchParams.get('gate') as InfluenceGateId | null;
      const requestedGateSubTab = searchParams.get('gateSubTab') || searchParams.get('subtab');
      if (requestedGate) {
        setSelectedGateIdForView(requestedGate);
        if (requestedGateSubTab === 'responsable' || requestedGateSubTab === 'RESPONSABLE') {
          setSelectedGateSubTabForView('RESPONSABLE');
        } else if (requestedGateSubTab === 'vision' || requestedGateSubTab === 'VISION') {
          setSelectedGateSubTabForView('VISION');
        }
        setActiveTab('portes');
      }
    } catch {
      // Ignored if URL parsing fails
    }

    window.addEventListener('popstate', handlePopState);

    // Hydrater les éventuelles confirmations hors ligne depuis IndexedDB puis synchroniser dès que possible
    hydratePendingFromIDB().then((pending) => {
      if (pending.length > 0) {
        setCultesPresences((prev) => mergePresencesWithPending(prev, pending));
      }
      syncAllCommunityData();
    });

    // Synchronisation continue en temps réel toutes les 3.5 secondes
    // pour que chaque fois qu'un membre s'inscrit ou se reconnecte, le Pasteur et les Responsables le voient immédiatement
    const syncInterval = setInterval(() => {
      syncAllCommunityData();
    }, 3500);

    const handleFocus = () => {
      syncAllCommunityData();
    };
    const handleVisibility = () => {
      if (!document.hidden) {
        syncAllCommunityData();
      }
    };
    const handleOnline = () => {
      syncAllCommunityData();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    // Fetch live Cœur d'Honneur (campagnes et demandes)
    fetch('/api/coeur-honneur/campagnes')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setCoeurCampagnes(data);
        }
      })
      .catch(() => {});

    fetch('/api/coeur-honneur/demandes')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setCoeurDemandes(data);
        }
      })
      .catch(() => {});

    // Fetch live Familles d'Honneur
    fetch('/api/familles-honneur')
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.familles) && data.familles.length > 0) {
          setFamillesHonneur(data.familles);
        }
      })
      .catch(() => {});

    // Fetch live Pastor Data (cultes, templates, rapports, speciaux, comptabilite)
    fetch('/api/pastor/data')
      .then(res => res.json())
      .then(data => {
        if (data) {
          if (Array.isArray(data.cultes) && data.cultes.length > 0) setCultes(data.cultes);
          if (Array.isArray(data.templates) && data.templates.length > 0) setRapportTemplates(data.templates);
          if (Array.isArray(data.rapports) && data.rapports.length > 0) setRapports(data.rapports);
          if (Array.isArray(data.rapportsSpeciaux) && data.rapportsSpeciaux.length > 0) setRapportsSpeciaux(data.rapportsSpeciaux);
          if (Array.isArray(data.comptabiliteTransactions)) {
            setComptabiliteTransactions(data.comptabiliteTransactions);
            try {
              localStorage.setItem('vases_pastor_comptabilite', JSON.stringify(data.comptabiliteTransactions));
            } catch {}
          }
          if (Array.isArray(data.pastorBroadcasts)) {
            setPastorBroadcasts(data.pastorBroadcasts);
            try {
              localStorage.setItem('vases_pastor_broadcasts', JSON.stringify(data.pastorBroadcasts));
            } catch {}
          }
        }
      })
      .catch(() => {});

    // Fetch live Cultes Presences (supports both array response and { presences } object)
    fetch('/api/pastor/cultes-presences')
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : data && Array.isArray(data.presences) ? data.presences : null;
        if (list && list.length > 0) {
          const remainingPending = reconcilePendingWithServerPresences(list);
          const merged = mergePresencesWithPending(list, remainingPending);
          setCultesPresences(merged);
          try {
            localStorage.setItem('vases_cultes_presences', JSON.stringify(merged));
          } catch {}
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('popstate', handlePopState);
      clearInterval(syncInterval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Synchroniser l'ouverture de la modale campagne si demandée par URL et dès chargement des campagnes
  useEffect(() => {
    if (coeurCampagneParamId && !directCampagneSpotlight && coeurCampagnes.length > 0) {
      const found = coeurCampagnes.find((c) => c.id === coeurCampagneParamId);
      if (found) {
        setDirectCampagneSpotlight(found);
      }
    }
  }, [coeurCampagneParamId, directCampagneSpotlight, coeurCampagnes]);

  // Synchroniser le formulaire direct de rapport dès chargement des templates
  useEffect(() => {
    if (targetRapportFormId && !directSubmitTemplate && rapportTemplates.length > 0) {
      const found = rapportTemplates.find((t) => t.id === targetRapportFormId);
      if (found) {
        setDirectSubmitTemplate(found);
      }
    }
  }, [targetRapportFormId, directSubmitTemplate, rapportTemplates]);

  const handleOpenAssistant = (prompt?: string) => {
    if (prompt) setAssistantPrompt(prompt);
    handleNavigateTab('assistant');
  };

  const handleAddProduct = (newProduct: ProductItem) => {
    setProducts(prev => [newProduct, ...prev]);
  };

  const handleDeleteProduct = (id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
  };

  const handleAddOpportunity = (newOpp: OpportunityItem) => {
    setOpportunities(prev => [newOpp, ...prev]);
  };

  const handleAddAd = (newAd: MemberAd) => {
    setAds(prev => [newAd, ...prev]);
  };

  const buildProfilePost = (user: UserProfile, customMessage?: string): CommunityPost => {
    const fallbackBio = user.bio && user.bio.trim().length > 0
      ? user.bio
      : `Je suis ${user.firstName} ${user.lastName}, ${user.profession} à ${user.city || 'Cotonou'} (${user.departmentName}).`;
    return {
      id: 'post-prof-' + user.id + '-' + Date.now(),
      authorId: user.id,
      authorName: `${user.firstName} ${user.lastName}`,
      authorProfession: user.profession,
      authorPhoto: user.photoUrl,
      authorDepartment: user.departmentName,
      authorCity: user.city || 'Cotonou',
      authorTribe: user.tribeId,
      authorSkills: user.skills,
      authorBio: user.bio,
      authorPhone: user.phonePublic ? user.phone : undefined,
      authorWhatsapp: user.phonePublic ? (user.whatsappNumber || user.phone) : undefined,
      phonePublic: user.phonePublic,
      category: 'PROFIL',
      categoryLabel: 'Profil Publié',
      content: customMessage && customMessage.trim().length > 0 ? customMessage.trim() : fallbackBio,
      imageUrl: user.photoUrl,
      likesCount: 1,
      likedByCurrentUser: true,
      comments: [],
      createdAt: new Date().toISOString(),
    };
  };

  const handleAddPost = (newPost: CommunityPost) => {
    setPosts(prev => {
      const updated = [newPost, ...prev.filter(p => p.id !== newPost.id)];
      try {
        localStorage.setItem('vases_community_posts', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (newPost.likedByCurrentUser) {
      try {
        const likedRaw = localStorage.getItem('vases_liked_post_ids');
        const likedArr: string[] = likedRaw ? JSON.parse(likedRaw) : [];
        if (!likedArr.includes(newPost.id)) {
          localStorage.setItem('vases_liked_post_ids', JSON.stringify([...likedArr, newPost.id]));
        }
      } catch {}
    }
    fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newPost),
    })
      .then(() => syncAllCommunityData())
      .catch(() => {});
  };

  const handlePublishProfilePost = (userSnapshot: UserProfile, caption?: string) => {
    const profilePost = buildProfilePost(userSnapshot, caption);
    handleAddPost(profilePost);
  };

  const handleLikePost = (postId: string) => {
    let delta = 1;
    try {
      const likedRaw = localStorage.getItem('vases_liked_post_ids');
      const likedArr: string[] = likedRaw ? JSON.parse(likedRaw) : [];
      const alreadyLiked = likedArr.includes(postId);
      delta = alreadyLiked ? -1 : 1;
      const nextLiked = alreadyLiked
        ? likedArr.filter(id => id !== postId)
        : [...likedArr, postId];
      localStorage.setItem('vases_liked_post_ids', JSON.stringify(nextLiked));
    } catch {}

    setPosts(prev => {
      const updated = prev.map(p => {
        if (p.id === postId) {
          const nextLikedState = !p.likedByCurrentUser;
          return {
            ...p,
            likesCount: Math.max(0, p.likesCount + (nextLikedState ? 1 : -1)),
            likedByCurrentUser: nextLikedState,
          };
        }
        return p;
      });
      try {
        localStorage.setItem('vases_community_posts', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    fetch(`/api/posts/${postId}/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta }),
    }).catch(() => {});
  };

  const handleAddComment = (
    postId: string,
    comment: {
      id: string;
      authorName: string;
      authorPhoto: string;
      content: string;
      createdAt: string;
    }
  ) => {
    setPosts(prev => {
      const updated = prev.map(p =>
        p.id === postId ? { ...p, comments: [...(p.comments || []), comment] } : p
      );
      try {
        localStorage.setItem('vases_community_posts', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    fetch(`/api/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(comment),
    })
      .then(() => syncAllCommunityData())
      .catch(() => {});
  };

  const handleUpdateProfile = (
    updated: Partial<UserProfile>,
    options?: { publishToFeed?: boolean; publishMessage?: string }
  ) => {
    if (!currentUser) return;
    const updatedUser: UserProfile = { ...currentUser, ...updated };
    setCurrentUser(updatedUser);
    try {
      localStorage.setItem('vases_current_user', JSON.stringify(updatedUser));
    } catch {}
    setMembers(mPrev => mPrev.map(m => (m.id === currentUser.id ? updatedUser : m)));

    // Persist updated member profile (including new photoUrl) to server
    fetch('/api/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedUser),
    })
      .then(() => syncAllCommunityData())
      .catch(() => {});

    // Propagate updated photo/name to tribeMembers, gateMembers, and departments
    if (updated.photoUrl || updated.firstName || updated.lastName) {
      setTribeMembers(tPrev => {
        const next = tPrev.map(tm =>
          tm.userId === currentUser.id || tm.id === `tm-${currentUser.id}`
            ? {
                ...tm,
                photoUrl: updatedUser.photoUrl,
                prenom: updatedUser.firstName,
                nom: updatedUser.lastName,
              }
            : tm
        );
        try {
          localStorage.setItem('vases_tribe_members', JSON.stringify(next));
        } catch {}
        next
          .filter(tm => tm.userId === currentUser.id || tm.id === `tm-${currentUser.id}`)
          .forEach(tm => {
            fetch('/api/tribes/members', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(tm),
            }).catch(() => {});
          });
        return next;
      });

      setGateMembers(gPrev => {
        const next = gPrev.map(gm =>
          gm.userId === currentUser.id
            ? {
                ...gm,
                memberPhoto: updatedUser.photoUrl,
                memberName: `${updatedUser.firstName} ${updatedUser.lastName}`,
              }
            : gm
        );
        next
          .filter(gm => gm.userId === currentUser.id)
          .forEach(gm => {
            fetch('/api/gates/members', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(gm),
            }).catch(() => {});
          });
        return next;
      });

      setDepartments(dPrev => {
        const next = dPrev.map(d => {
          const list = d.membersList || [];
          const hasMatch = list.some(m => m.memberId === currentUser.id);
          if (!hasMatch) return d;
          const newList = list.map(m => {
            if (m.memberId !== currentUser.id) return m;
            const updatedDm = {
              ...m,
              photoUrl: updatedUser.photoUrl,
              prenom: updatedUser.firstName,
              nom: updatedUser.lastName,
            };
            fetch(`/api/departments/${d.id}/members`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updatedDm),
            }).catch(() => {});
            return updatedDm;
          });
          return { ...d, membersList: newList };
        });
        try {
          localStorage.setItem('vases_departments', JSON.stringify(next));
        } catch {}
        return next;
      });
    }

    if (options?.publishToFeed) {
      handlePublishProfilePost(updatedUser, options.publishMessage);
    }
  };

  const handleToggleVerifyMember = (id: string) => {
    setMembers(prev =>
      prev.map(m => (m.id === id ? { ...m, role: m.role === 'ADMIN' ? 'MEMBRE' : 'ADMIN' } : m))
    );
  };

  const handleClearNotifications = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handleSaveGateProfile = (profile: GateMemberProfile, skipCurrentUserSync = false) => {
    // 1. Update gateMembers list
    setGateMembers(prev => {
      const existsIndex = prev.findIndex(
        m => m.id === profile.id || (m.userId === profile.userId && m.gateId === profile.gateId)
      );
      if (existsIndex >= 0) {
        const copy = [...prev];
        copy[existsIndex] = profile;
        return copy;
      }
      return [profile, ...prev];
    });

    // 2. Sync to currentUser & members directory without stale closure
    if (!skipCurrentUserSync) {
      setCurrentUser(prev => {
        if (!prev) return null;
        const currentGates = prev.influenceGates || [];
        const updatedGates = currentGates.includes(profile.gateId)
          ? currentGates
          : [...currentGates, profile.gateId];
        const updatedGateProfiles = {
          ...(prev.gateProfiles || {}),
          [profile.gateId]: profile,
        };

        const updatedUser: UserProfile = {
          ...prev,
          influenceGates: updatedGates,
          gateProfiles: updatedGateProfiles,
        };
        try {
          localStorage.setItem('vases_current_user', JSON.stringify(updatedUser));
        } catch {}
        setMembers(mPrev => mPrev.map(m => (m.id === prev.id ? updatedUser : m)));
        return updatedUser;
      });
    }
  };

  const handleSaveTribeMember = (member: TribeMember, isLeader: boolean, skipCurrentUserSync = false) => {
    // 1. Update tribeMembers list
    setTribeMembers(prev => {
      const existsIndex = prev.findIndex(
        m => m.id === member.id || (m.userId === member.userId && m.tribeId === member.tribeId)
      );
      let updated: TribeMember[];
      if (existsIndex >= 0) {
        updated = [...prev];
        updated[existsIndex] = { ...updated[existsIndex], ...member };
      } else {
        updated = [member, ...prev];
      }
      try {
        localStorage.setItem('vases_tribe_members', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // 2. If leader, update tribe's chief
    if (isLeader) {
      setTribes(prev =>
        prev.map(t => {
          if (t.id === member.tribeId) {
            return {
              ...t,
              leader: {
                title: member.roleInTribe === 'MATRIARCHE' ? 'Matriarche' : 'Patriarche',
                nom: member.nom,
                prenom: member.prenom,
                phone: member.numero,
                quartier: member.quartier,
                photoUrl: member.photoUrl,
                assignedAt: member.registeredAt,
              },
            };
          }
          return t;
        })
      );
    }

    // 3. Update current user safely without stale closure
    if (!skipCurrentUserSync) {
      setCurrentUser(prev => {
        if (!prev) return null;
        const updatedUser: UserProfile = {
          ...prev,
          tribeId: member.tribeId,
          tribeRole: member.roleInTribe,
        };
        try {
          localStorage.setItem('vases_current_user', JSON.stringify(updatedUser));
        } catch {}
        setMembers(mPrev => mPrev.map(m => (m.id === prev.id ? updatedUser : m)));
        return updatedUser;
      });
    }

    // 4. Asynchronously persist to server
    fetch('/api/tribes/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(member),
    })
      .then(() => syncAllCommunityData())
      .catch(() => {});
  };

  const handleSaveFamille = (newFamille: FamilleHonneur) => {
    setFamillesHonneur(prev => {
      const idx = prev.findIndex(f => f.id === newFamille.id);
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = newFamille;
        return copy;
      }
      return [newFamille, ...prev];
    });

    fetch('/api/familles-honneur', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newFamille),
    }).catch(() => {});
  };

  const handleSaveFamilleInscription = (inscription: FamilleHonneurInscription) => {
    setFamilleInscriptions(prev => [inscription, ...prev]);
    setFamillesHonneur(prev =>
      prev.map(f =>
        f.id === inscription.familleId
          ? { ...f, membresInscritsCount: (f.membresInscritsCount || 0) + 1 }
          : f
      )
    );

    fetch('/api/familles-honneur/inscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inscription),
    }).catch(() => {});
  };

  const handleRegisterMember = (
    user: UserProfile,
    affiliation: {
      tribeId: TribeId;
      departmentId: string;
      departmentIds?: string[];
      detectedGateId: InfluenceGateId;
      familleHonneurId?: string;
    }
  ) => {
    // 1. Rattachement automatique à la Tribu choisie
    const newTribeMember: TribeMember = {
      id: 'tm-' + user.id,
      tribeId: affiliation.tribeId,
      nom: user.lastName,
      prenom: user.firstName,
      numero: user.phone,
      quartier: user.quartier || 'Cotonou',
      photoUrl: user.photoUrl,
      roleInTribe: 'MEMBRE',
      registeredAt: new Date().toISOString().split('T')[0],
      userId: user.id,
    };
    handleSaveTribeMember(newTribeMember, false, true);

    // 2. Rattachement automatique aux Départements choisis
    const targetDeptIds = affiliation.departmentIds && affiliation.departmentIds.length > 0
      ? affiliation.departmentIds
      : [affiliation.departmentId];

    targetDeptIds.forEach((deptId, idx) => {
      const newDeptMember: DepartmentMember = {
        id: 'dep-m-' + user.id + '-' + deptId,
        departmentId: deptId,
        memberId: user.id,
        nom: user.lastName,
        prenom: user.firstName,
        telephone: user.phone,
        email: user.email,
        roleInDepartment: idx === 0 ? 'Membre Actif (Principal)' : 'Membre Actif',
        dateAdhesion: new Date().toISOString().split('T')[0],
        competences: user.skills && user.skills.length > 0 ? user.skills : [user.profession],
        photoUrl: user.photoUrl,
      };
      handleAddMemberToDepartment(deptId, newDeptMember);
    });

    // 3. Rattachement automatique à la Porte d'Influence correspondante
    const gate = INFLUENCE_GATES.find(g => g.id === affiliation.detectedGateId);
    let enrichedUser: UserProfile = {
      ...user,
      tribeId: affiliation.tribeId,
      tribeRole: 'MEMBRE',
    };
    if (gate) {
      const newGateProfile: GateMemberProfile = {
        id: 'gp-' + user.id,
        userId: user.id,
        gateId: affiliation.detectedGateId,
        memberName: `${user.firstName} ${user.lastName}`,
        memberProfession: user.profession,
        memberPhoto: user.photoUrl,
        memberPhone: user.phone,
        memberCity: user.city || 'Cotonou',
        memberCountry: user.country || 'Bénin',
        roleInGate: 'Professionnel / Cadre',
        subSector: gate.keySubSectors[0] || user.profession,
        visionImpact: `Membre engagé dans la Porte ${gate.name} pour manifester les valeurs du Royaume.`,
        skills: user.skills || [user.profession],
        seekingCollaboration: true,
        openForMentoring: true,
        whatsappContact: user.phone,
        emailContact: user.email,
        registeredAt: new Date().toISOString().split('T')[0],
      };
      handleSaveGateProfile(newGateProfile, true);
      enrichedUser = {
        ...enrichedUser,
        influenceGates: Array.from(new Set([...(user.influenceGates || []), affiliation.detectedGateId])),
        gateProfiles: {
          ...(user.gateProfiles || {}),
          [affiliation.detectedGateId]: newGateProfile,
        },
      };
    }

    // 4. Établir la session membre avec le profil complet (sans écrasement par closure)
    handleUserLoginSuccess(enrichedUser);

    // 5. Rattachement automatique à la Famille d'Honneur (cellule de proximité)
    if (affiliation.familleHonneurId) {
      const newInscription: FamilleHonneurInscription = {
        id: 'fhi-' + user.id,
        familleId: affiliation.familleHonneurId,
        userId: user.id,
        nom: user.lastName,
        prenom: user.firstName,
        telephone: user.phone,
        whatsapp: user.phone,
        quartier: user.quartier || 'Cotonou',
        profession: user.profession,
        statutMembre: 'MEMBRE_REGULIER',
        dateInscription: new Date().toISOString().split('T')[0],
        statut: 'PARTICIPANT_ACTIF',
      };
      handleSaveFamilleInscription(newInscription);
    }

    // 6. Publier automatiquement sur le fil social si le nouveau membre a ajouté sa photo
    if (enrichedUser.photoUrl && enrichedUser.photoUrl.startsWith('data:image')) {
      handlePublishProfilePost(enrichedUser);
    }

    // Déclencher une resynchronisation immédiate auprès du serveur
    setTimeout(() => {
      syncAllCommunityData();
    }, 200);
  };

  const handleAddCulte = (newCulte: CulteResume) => {
    setCultes(prev => [newCulte, ...prev]);
    fetch('/api/pastor/cultes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newCulte),
    }).catch(() => {});
  };

  const handleAddTemplate = (newTemplate: RapportTemplate) => {
    setRapportTemplates(prev => [...prev, newTemplate]);
    fetch('/api/pastor/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTemplate),
    }).catch(() => {});
  };

  const handleAddRapport = (newRapport: RapportSoumis) => {
    setRapports(prev => [newRapport, ...prev]);
    fetch('/api/pastor/rapports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRapport),
    }).catch(() => {});
  };

  const handleUpdateRapport = (updatedRapport: RapportSoumis) => {
    setRapports(prev => prev.map(r => (r.id === updatedRapport.id ? updatedRapport : r)));
    fetch(`/api/pastor/rapports/${updatedRapport.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedRapport),
    }).catch(() => {});
  };

  const handleAddRapportSpecial = (special: RapportSpecial) => {
    setRapportsSpeciaux(prev => [special, ...prev]);
    fetch('/api/pastor/speciaux', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(special),
    }).catch(() => {});
  };

  const updateCultePresenceInState = (record: CultePresenceRecord) => {
    setCultesPresences(prev => {
      const filtered = prev.filter(
        p =>
          !(
            p.id === record.id ||
            (p.dateDimanche === record.dateDimanche &&
              p.culte === record.culte &&
              ((p.memberId && record.memberId && p.memberId === record.memberId) ||
                (p.nom.toLowerCase().trim() === record.nom.toLowerCase().trim() &&
                  p.prenom.toLowerCase().trim() === record.prenom.toLowerCase().trim())))
          )
      );
      const next = [record, ...filtered];
      try {
        localStorage.setItem('vases_cultes_presences', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleAddCultePresence = async (newPresence: CultePresenceRecord): Promise<CultePresenceRecord> => {
    const isCurrentlyOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const optimisticRecord: CultePresenceRecord = {
      ...newPresence,
      syncStatus: isCurrentlyOffline ? 'pending_offline' : 'synced',
      offlineQueuedAt: isCurrentlyOffline ? new Date().toISOString() : newPresence.offlineQueuedAt,
    };

    updateCultePresenceInState(optimisticRecord);

    if (isCurrentlyOffline) {
      enqueuePendingOfflinePresence(optimisticRecord);
      return optimisticRecord;
    }

    try {
      const res = await fetch('/api/pastor/cultes-presences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPresence),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      const savedRecord: CultePresenceRecord = {
        ...(data?.presence || newPresence),
        syncStatus: 'synced',
        syncedAt: new Date().toISOString(),
      };
      removePendingOfflinePresenceByIdOrSlot(savedRecord);
      updateCultePresenceInState(savedRecord);

      if (data && data.newMember) {
        setTribeMembers(prev => {
          const exists = prev.some(m => m.id === data.newMember.id);
          if (exists) return prev;
          const next = [data.newMember, ...prev];
          try {
            localStorage.setItem('vases_tribe_members', JSON.stringify(next));
          } catch {}
          return next;
        });
      }
      syncAllCommunityData();
      return savedRecord;
    } catch {
      const pendingRecord: CultePresenceRecord = {
        ...newPresence,
        syncStatus: 'pending_offline',
        offlineQueuedAt: new Date().toISOString(),
      };
      enqueuePendingOfflinePresence(pendingRecord);
      updateCultePresenceInState(pendingRecord);
      return pendingRecord;
    }
  };

  const handleDeleteCultePresence = async (id: string) => {
    removePendingOfflinePresenceByIdOrSlot(id);
    setCultesPresences(prev => {
      const next = prev.filter(p => p.id !== id);
      try {
        localStorage.setItem('vases_cultes_presences', JSON.stringify(next));
      } catch {}
      return next;
    });
    try {
      await fetch(`/api/pastor/cultes-presences/${id}`, {
        method: 'DELETE',
      });
      syncAllCommunityData();
    } catch {}
  };

  const handleSaveComptabiliteTransaction = async (
    tx: ComptabiliteTransaction,
    isEdit?: boolean
  ) => {
    setComptabiliteTransactions((prev) => {
      const exists = prev.some((t) => t.id === tx.id);
      const next = exists ? prev.map((t) => (t.id === tx.id ? tx : t)) : [tx, ...prev];
      try {
        localStorage.setItem('vases_pastor_comptabilite', JSON.stringify(next));
      } catch {}
      return next;
    });

    const url = isEdit
      ? `/api/pastor/comptabilite/${encodeURIComponent(tx.id)}`
      : '/api/pastor/comptabilite';
    const res = await fetch(url, {
      method: isEdit ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tx),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.transaction) {
        setComptabiliteTransactions((prev) => {
          const next = prev.map((t) => (t.id === data.transaction.id ? data.transaction : t));
          try {
            localStorage.setItem('vases_pastor_comptabilite', JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    }
  };

  const handleDeleteComptabiliteTransaction = async (id: string) => {
    setComptabiliteTransactions((prev) => {
      const next = prev.filter((t) => t.id !== id);
      try {
        localStorage.setItem('vases_pastor_comptabilite', JSON.stringify(next));
      } catch {}
      return next;
    });
    try {
      await fetch(`/api/pastor/comptabilite/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {}
  };

  const handleSendPastorBroadcast = async (payload: {
    title?: string;
    content: string;
    targetScope: PastorBroadcastTargetScope;
    targetFilterValue?: string;
    pushWhatsApp: boolean;
    pushNotification?: boolean;
  }): Promise<PastorBroadcastRecord> => {
    const res = await fetch('/api/pastor/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        senderId: currentUser?.id || PASTOR_USER_PROFILE.id,
        senderName:
          currentUser && currentUser.role === 'PASTEUR'
            ? `Pasteur ${currentUser.firstName} ${currentUser.lastName}`
            : `Pasteur ${PASTOR_USER_PROFILE.firstName} ${PASTOR_USER_PROFILE.lastName}`,
        senderPhoto: currentUser?.photoUrl || PASTOR_USER_PROFILE.photoUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.broadcast) {
      throw new Error(data?.error || 'Erreur lors de la diffusion pastorale.');
    }
    const createdBroadcast: PastorBroadcastRecord = data.broadcast;
    setPastorBroadcasts((prev) => {
      const next = [createdBroadcast, ...prev.filter((b) => b.id !== createdBroadcast.id)];
      try {
        localStorage.setItem('vases_pastor_broadcasts', JSON.stringify(next));
      } catch {}
      return next;
    });
    if (currentUser?.id) {
      memberChatClient.syncFromServer(currentUser.id).catch(() => {});
    }
    return createdBroadcast;
  };

  const handleRetryBroadcastWhatsApp = async (
    broadcastId: string
  ): Promise<PastorBroadcastRecord> => {
    const res = await fetch(
      `/api/pastor/broadcasts/${encodeURIComponent(broadcastId)}/push-whatsapp`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }
    );
    const data = await res.json();
    if (!res.ok || !data?.broadcast) {
      throw new Error(data?.error || 'Erreur lors du renvoi WhatsApp.');
    }
    const updated: PastorBroadcastRecord = data.broadcast;
    setPastorBroadcasts((prev) => {
      const next = prev.map((b) => (b.id === updated.id ? updated : b));
      try {
        localStorage.setItem('vases_pastor_broadcasts', JSON.stringify(next));
      } catch {}
      return next;
    });
    return updated;
  };

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-slate-900 flex flex-col antialiased selection:bg-[#C59A27] selection:text-white">
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        onSelectTab={handleNavigateTab}
        currentUser={currentUser}
        unreadChatCount={unreadChatCount}
        onOpenAssistant={() => handleOpenAssistant()}
        onOpenAuth={openAuthIfNoProfile}
        onOpenInvite={() => setIsInviteModalOpen(true)}
        onOpenAddToHomeScreen={() => setShowAddToHomeScreenModal(true)}
        onOpenWelcomePortal={openWelcomeIfNoProfile}
        notifications={notifications}
        onSelectNotification={(notif) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
          );
          if (notif.type === 'MESSAGE' && notif.senderId) {
            setChatTargetPeerId(notif.senderId);
            handleNavigateTab('chat');
          } else if (notif.linkTab) {
            handleNavigateTab(notif.linkTab);
          }
        }}
        onClearNotifications={handleClearNotifications}
        activeDelegation={activeDelegation}
      />

      {/* Bandeau d'accès délégué si l'utilisateur est sous délégation pastorale */}
      {activeDelegation && (
        <DelegatedAccessBanner
          delegation={activeDelegation}
          activeTab={activeTab}
          onNavigateAuthorizedTab={handleNavigateTab}
        />
      )}

      {/* Bandeau d'accueil Invité permanent si l'utilisateur n'est pas encore identifié */}
      {!currentUser && (
        <div className="bg-gradient-to-r from-[#062722] via-[#0A3D36] to-[#12584E] text-white px-4 py-2.5 shadow-md border-b border-[#C59A27]/40 flex flex-col sm:flex-row items-center justify-between gap-2.5 animate-in fade-in">
          <div className="flex items-center gap-2.5 text-center sm:text-left">
            <span className="text-xl">🕊️</span>
            <div>
              <p className="text-xs font-bold text-[#F5DE98]">
                Portail Invité Vases Connect • Vases d'Honneur Cotonou
              </p>
              <p className="text-[11px] text-emerald-100/90">
                Avant d'entrer dans l'application, précisez si vous êtes Pasteur (Samuel YOMO), Responsable ou Membre pour déverrouiller votre espace.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            <button
              onClick={() => {
                setInviteWelcomeInitialTab('PASTEUR');
                setIsInviteWelcomeModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#C59A27] to-[#E5B22F] text-slate-950 font-black text-xs shadow-xs hover:scale-102 cursor-pointer transition-all flex items-center gap-1.5"
            >
              <span>👑 Pasteur · Samuel YOMO</span>
            </button>
            <button
              onClick={() => {
                setInviteWelcomeInitialTab('RESPONSABLE');
                setIsInviteWelcomeModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-[#C59A27]/50 cursor-pointer transition-all flex items-center gap-1.5"
            >
              <span>🛡️ Je suis Responsable</span>
            </button>
            <button
              onClick={() => {
                setInviteWelcomeInitialTab('MEMBRE');
                setIsInviteWelcomeModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 cursor-pointer transition-all flex items-center gap-1.5"
            >
              <span>🤝 Je suis Membre</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        {/* Persistent Breadcrumb & Back Navigation Bar (Visible on all tabs except accueil & full-screen Messenger) */}
        {activeTab !== 'chat' && (
          <NavigationBreadcrumb
            activeTab={activeTab}
            onSelectTab={handleNavigateTab}
          />
        )}

        {/* Protection de cloisonnement : si l'onglet demandé n'est pas autorisé par la délégation */}
        {activeDelegation && !activeDelegation.ongletsAutorises.includes(activeTab) ? (
          <UnauthorizedPortionCard
            delegation={activeDelegation}
            attemptedTab={activeTab}
            onReturnToAuthorized={handleNavigateTab}
          />
        ) : (
          <>
            {activeTab === 'accueil' && (
              <HomeView
                onSelectTab={handleNavigateTab}
                onOpenAssistantWithPrompt={handleOpenAssistant}
                onSelectMember={(member) => setSelectedMemberPreview(member)}
                onSelectProduct={() => handleNavigateTab('market')}
                onSelectGate={(gateId) => {
                  setSelectedGateIdForView(gateId as InfluenceGateId);
                  handleNavigateTab('portes');
                }}
                onSelectTribe={(tribeId) => {
                  setSelectedTribeIdForView(tribeId as TribeId);
                  handleNavigateTab('tribus');
                }}
                members={members}
                products={products}
                opportunities={opportunities}
                events={MOCK_EVENTS}
                posts={posts}
                ads={ads}
                currentUser={currentUser}
                onOpenInvite={() => setIsInviteModalOpen(true)}
                onOpenCreateAd={() => setIsCreateAdModalOpen(true)}
                onOpenProfessionalProfile={() => setIsProfessionalProfileModalOpen(true)}
                onLikePost={handleLikePost}
                onAddComment={handleAddComment}
                onOpenAuth={() => setIsAuthModalOpen(true)}
                unreadChatCount={unreadChatCount}
                galerieCount={galerieEvenements.length}
              />
            )}

            {activeTab === 'pastor' && (
              (currentUser?.role === 'PASTEUR' || (activeDelegation && activeDelegation.ongletsAutorises.includes('pastor'))) ? (
                <PastorSpaceView
                  currentUser={currentUser}
                  activeDelegation={activeDelegation}
                  cultes={cultes}
                  templates={rapportTemplates}
                  rapports={rapports}
                  rapportsSpeciaux={rapportsSpeciaux}
                  presences={cultesPresences}
                  tribes={tribes}
                  tribeMembers={tribeMembers}
                  allMembers={members}
                  departments={departments}
                  familleInscriptions={familleInscriptions}
                  comptabiliteTransactions={comptabiliteTransactions}
                  pastorBroadcasts={pastorBroadcasts}
                  initialRapportFormId={targetRapportFormId}
                  initialPastorTab={activeDelegation?.portionsPastoralesAutorisees?.[0] || 'inbox'}
                  onOpenInvite={() => setIsInviteModalOpen(true)}
                  onTestDelegation={(del) => {
                    setActiveDelegation(del);
                    handleNavigateTab(del.ongletsAutorises[0] || 'accueil');
                  }}
                  onAddCulte={handleAddCulte}
                  onAddTemplate={handleAddTemplate}
                  onAddRapport={handleAddRapport}
                  onUpdateRapport={handleUpdateRapport}
                  onAddRapportSpecial={handleAddRapportSpecial}
                  onAddPresence={handleAddCultePresence}
                  onDeletePresence={handleDeleteCultePresence}
                  onSaveComptabiliteTransaction={handleSaveComptabiliteTransaction}
                  onDeleteComptabiliteTransaction={handleDeleteComptabiliteTransaction}
                  onSendPastorBroadcast={handleSendPastorBroadcast}
                  onRetryBroadcastWhatsApp={handleRetryBroadcastWhatsApp}
                  onOpenPublicLink={(date, culte) => {
                    setPresenceParamDate(date);
                    setPresenceParamCulte(culte);
                    handleNavigateTab('presence_culte');
                  }}
                />
              ) : (
                <PastorAccessGuard
                  currentUser={currentUser}
                  onBackToHome={() => handleNavigateTab('accueil')}
                  onPastorUnlocked={(pastorUser) => {
                    handleUserLoginSuccess(pastorUser);
                  }}
                />
              )
            )}

        {activeTab === 'coeur_honneur' && (
          <CoeurHonneurView
            currentUser={currentUser}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            demandes={coeurDemandes}
            campagnes={coeurCampagnes}
            onAddDemande={handleAddCoeurDemande}
            onUpdateDemande={handleUpdateCoeurDemande}
            onAddCampagne={handleAddCoeurCampagne}
            onContributeCampagne={handleContributeCoeurCampagne}
            initialCampagneId={coeurCampagneParamId}
            initialOpenDonCampagneId={initialOpenDonCampagneId}
            tribes={tribes}
            famillesHonneur={famillesHonneur}
          />
        )}

        {activeTab === 'presence_culte' && (
          <CultePresenceConfirmationView
            tribes={tribes}
            tribeMembers={tribeMembers}
            allMembers={members}
            currentUser={currentUser}
            initialDate={presenceParamDate}
            initialCulte={presenceParamCulte}
            onConfirmPresence={handleAddCultePresence}
            onBackToHome={() => handleNavigateTab('accueil')}
            onOpenPastorSpace={() => handleNavigateTab('pastor')}
          />
        )}

        {activeTab === 'familles_honneur' && (
          <FamillesHonneurView
            currentUser={currentUser}
            familles={famillesHonneur}
            inscriptions={familleInscriptions}
            presences={cultesPresences}
            rapportTemplates={rapportTemplates}
            onSaveFamille={handleSaveFamille}
            onSaveInscription={handleSaveFamilleInscription}
            onAddPresence={handleAddCultePresence}
            onSubmitReport={handleAddRapport}
            onBackToHome={() => handleNavigateTab('accueil')}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}

        {activeTab === 'tribus' && (
          <TribesView
            currentUser={currentUser}
            tribes={tribes}
            tribeMembers={tribeMembers}
            presences={cultesPresences}
            rapportTemplates={rapportTemplates}
            onAddPresence={handleAddCultePresence}
            onSubmitReport={handleAddRapport}
            initialTribeId={selectedTribeIdForView}
            onSaveMember={handleSaveTribeMember}
            onSaveTribeMember={handleSaveTribeMember}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'portes' && (
          <InfluenceGatesView
            currentUser={currentUser}
            gateMembers={gateMembers}
            initialGateId={selectedGateIdForView}
            initialSubTab={selectedGateSubTabForView}
            onSaveGateProfile={handleSaveGateProfile}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onBackToHome={() => handleNavigateTab('accueil')}
            onOpenAssistantWithPrompt={handleOpenAssistant}
          />
        )}

        {activeTab === 'assistant' && (
          <AssistantView
            initialPrompt={assistantPrompt}
            onOpenMarket={() => handleNavigateTab('market')}
            onOpenDirectory={() => handleNavigateTab('membres')}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'membres' && (
          <MembersDirectoryView
            members={members}
            products={products}
            currentUser={currentUser}
            onSelectMember={(member) => {
              setMemberPreviewTab('PROFIL');
              setSelectedMemberPreview(member);
            }}
            onOpenAssistantWithPrompt={handleOpenAssistant}
            onOpenChatHub={() => handleNavigateTab('chat')}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'chat' && (
          <MessagesHubView
            currentUser={currentUser}
            members={members}
            initialSelectedPeerId={chatTargetPeerId}
            onConversationRead={handleConversationRead}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'market' && (
          <MarketplaceView
            products={products}
            currentUser={currentUser}
            onAddProduct={handleAddProduct}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'opportunites' && (
          <OpportunitiesView
            opportunities={opportunities}
            members={members}
            currentUser={currentUser}
            onAddOpportunity={handleAddOpportunity}
            onSelectMember={() => handleNavigateTab('membres')}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'ads' && (
          <MemberAdsView
            ads={ads}
            currentUser={currentUser}
            onOpenCreateAd={() => setIsCreateAdModalOpen(true)}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onSelectTab={handleNavigateTab}
          />
        )}

        {activeTab === 'feed' && (
          <CommunityFeedView
            posts={posts}
            members={members}
            currentUser={currentUser}
            onAddPost={handleAddPost}
            onLikePost={handleLikePost}
            onAddComment={handleAddComment}
            onSelectMember={(member) => {
              setMemberPreviewTab('PROFIL');
              setSelectedMemberPreview(member);
            }}
            onOpenMemberChat={(member) => {
              setMemberPreviewTab('CHAT');
              setSelectedMemberPreview(member);
            }}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenProfessionalProfile={() => setIsProfessionalProfileModalOpen(true)}
            onOpenAssistantWithPrompt={handleOpenAssistant}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'departements' && (
          <DepartmentsView
            departments={departments}
            currentUser={currentUser}
            existingUsers={members}
            presences={cultesPresences}
            rapportTemplates={rapportTemplates}
            onAddDepartment={handleAddDepartment}
            onAddMemberToDepartment={handleAddMemberToDepartment}
            onAddPresence={handleAddCultePresence}
            onSubmitReport={handleAddRapport}
            onOpenAssistantWithPrompt={handleOpenAssistant}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}

        {activeTab === 'evenements' && (
          <EventsView
            events={MOCK_EVENTS}
            onBackToHome={() => handleNavigateTab('accueil')}
            onOpenGalerie={() => handleNavigateTab('galerie')}
          />
        )}

        {activeTab === 'galerie' && (
          <VasesGalerieView
            evenements={galerieEvenements}
            currentUser={currentUser}
            departments={departments}
            activeDelegation={activeDelegation}
            onSaveEvenement={handleSaveGalerieEvenement}
            onAppendMediaToEvenement={handleAppendGalerieMedia}
            onDeleteMediaFromEvenement={handleDeleteGalerieMedia}
            onDeleteEvenement={handleDeleteGalerieEvenement}
            onBackToHome={() => handleNavigateTab('accueil')}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}

        {activeTab === 'profil' && (
          <ProfileView
            currentUser={currentUser}
            members={members}
            products={products}
            onUpdateProfile={handleUpdateProfile}
            onPublishProfile={handlePublishProfilePost}
            onOpenAuth={openAuthIfNoProfile}
            onSelectTab={handleNavigateTab}
            onOpenProfessionalProfile={() => setIsProfessionalProfileModalOpen(true)}
          />
        )}

        {activeTab === 'admin' && (
          <AdminView
            members={members}
            products={products}
            opportunities={opportunities}
            onToggleVerifyMember={handleToggleVerifyMember}
            onDeleteProduct={handleDeleteProduct}
            onBackToHome={() => handleNavigateTab('accueil')}
          />
        )}
          </>
        )}
      </main>

      {/* Floating Return to Home Button for deep scroll on mobile/desktop */}
      <FloatingBackButton
        activeTab={activeTab}
        onSelectTab={handleNavigateTab}
      />

      {/* Mobile Bottom Navigation with Floating Center AI Button */}
      <MobileNav
        activeTab={activeTab}
        onSelectTab={handleNavigateTab}
        onOpenAssistant={() => handleOpenAssistant()}
        activeDelegation={activeDelegation}
        currentUser={currentUser}
      />

      {/* Floating Incoming Chat Notification Toast */}
      {incomingChatToast && (
        <div className="fixed bottom-20 md:bottom-5 right-3 sm:right-5 z-50 max-w-sm w-[calc(100vw-24px)] bg-white rounded-2xl shadow-2xl border-2 border-[#C59A27] p-3.5 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-start gap-3">
            <img
              src={
                incomingChatToast.senderPhoto ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
              }
              alt={incomingChatToast.senderName}
              className="w-11 h-11 rounded-2xl object-cover border-2 border-[#0A3D36] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#C59A27] flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  {incomingChatToast.broadcastId ? 'Message du Pasteur' : 'Nouveau message reçu'}
                </span>
                <button
                  type="button"
                  onClick={() => setIncomingChatToast(null)}
                  className="text-slate-400 hover:text-slate-700 p-0.5 rounded-full cursor-pointer"
                  aria-label="Fermer la notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs font-black text-[#0A3D36] truncate mt-0.5">
                {incomingChatToast.senderName}
              </p>
              <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">
                {incomingChatToast.content}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setChatTargetPeerId(incomingChatToast.senderId);
                    handleNavigateTab('chat');
                    setIncomingChatToast(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#0A3D36] hover:bg-[#135E54] text-white text-[11px] font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#E5B22F]" />
                  <span>Ouvrir et répondre</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingChatToast(null)}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  Plus tard
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PWA Offline & Installation Banner */}
      <PWAInstallPrompt />

      {/* Modal Universelle Ajouter à l'Écran d'Accueil (Application Mobile Vases Connect avec logo officiel) */}
      <AddToHomeScreenModal
        isOpen={showAddToHomeScreenModal}
        onClose={() => setShowAddToHomeScreenModal(false)}
        customTitle={activeDelegation ? `Vases Connect • ${activeDelegation.titreRole}` : 'Vases Connect'}
        customPortion={activeDelegation?.titreRole}
      />

      {/* Phone & Gmail & Pastoral Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen && !currentUser}
        onClose={() => setIsAuthModalOpen(false)}
        onLoginSuccess={(user) => {
          handleUserLoginSuccess(user);
          setIsAuthModalOpen(false);
        }}
        onRegisterMember={(user, affiliation) => {
          handleRegisterMember(user, affiliation);
          setIsAuthModalOpen(false);
        }}
        onActivateDelegation={(del) => {
          setActiveDelegation(del);
          try {
            localStorage.setItem('vases_active_delegation', JSON.stringify(del));
          } catch {}
        }}
        availableMembers={members}
        tribes={tribes}
        departments={departments}
        famillesHonneur={famillesHonneur}
      />

      {/* Member Invite Link Generation Modal */}
      <InviteMemberModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        currentUser={currentUser}
        onPreviewInvite={currentUser ? undefined : () => setIsInviteWelcomeModalOpen(true)}
      />

      {/* Invite Welcome Modal for Members and Responsables Arriving via Link */}
      <InviteWelcomeModal
        isOpen={isInviteWelcomeModalOpen && !currentUser}
        onClose={() => setIsInviteWelcomeModalOpen(false)}
        initialDelegation={activeDelegation}
        initialTab={inviteWelcomeInitialTab}
        onActivateDelegation={(del) => {
          setActiveDelegation(del);
          try {
            localStorage.setItem('vases_active_delegation', JSON.stringify(del));
          } catch {}
          const firstAuthorized = del.ongletsAutorises[0] || 'accueil';
          handleNavigateTab(firstAuthorized);
        }}
        onLoginSuccess={(user) => {
          handleUserLoginSuccess(user);
          setIsInviteWelcomeModalOpen(false);
          if (user.role === 'PASTEUR') {
            handleNavigateTab('pastor');
          }
        }}
        onRegisterMember={(user, affiliation) => {
          handleRegisterMember(user, affiliation);
          setIsInviteWelcomeModalOpen(false);
        }}
        onOpenAddToHomeScreen={() => setShowAddToHomeScreenModal(true)}
        defaultEmail={inviteEmailHint}
        tribes={tribes}
        departments={departments}
        famillesHonneur={famillesHonneur}
      />

      {/* Create Ad & Promotion Modal */}
      <CreateAdModal
        isOpen={isCreateAdModalOpen}
        onClose={() => setIsCreateAdModalOpen(false)}
        currentUser={currentUser}
        onAddAd={handleAddAd}
      />

      {/* Professional Profile Definition Modal */}
      <ProfessionalProfileModal
        isOpen={isProfessionalProfileModalOpen}
        onClose={() => setIsProfessionalProfileModalOpen(false)}
        currentUser={currentUser}
        onUpdateProfile={handleUpdateProfile}
        onOpenAuth={() => setIsAuthModalOpen(true)}
      />

      {/* Member Public Profile Preview Modal (when clicking any published member card) */}
      {selectedMemberPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-100 text-slate-800 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-start gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={selectedMemberPreview.photoUrl}
                  alt={`${selectedMemberPreview.firstName} ${selectedMemberPreview.lastName}`}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-[#C59A27] shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-lg font-black text-[#0A3D36] truncate">
                      {selectedMemberPreview.firstName} {selectedMemberPreview.lastName}
                    </h2>
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">
                    {selectedMemberPreview.profession}
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-[#C59A27]" />
                    <span>
                      {selectedMemberPreview.departmentName} • {selectedMemberPreview.city}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedMemberPreview(null);
                  setMemberPreviewTab('PROFIL');
                }}
                className="text-slate-400 hover:text-slate-600 p-2 rounded-full bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Profile vs Member Chat Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100">
              <button
                type="button"
                onClick={() => setMemberPreviewTab('PROFIL')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  memberPreviewTab === 'PROFIL'
                    ? 'bg-white text-[#0A3D36] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Profil &amp; Compétences</span>
              </button>
              <button
                type="button"
                onClick={() => setMemberPreviewTab('CHAT')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  memberPreviewTab === 'CHAT'
                    ? 'bg-[#0A3D36] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#E5B22F]" />
                <span>Espace Chat</span>
              </button>
            </div>

            {memberPreviewTab === 'CHAT' ? (
              <MemberChatPanel
                currentUser={currentUser}
                targetMember={selectedMemberPreview}
                onOpenAuth={() => {
                  setSelectedMemberPreview(null);
                  setIsAuthModalOpen(true);
                }}
                onConversationRead={handleConversationRead}
                compact
              />
            ) : (
              <>
                {selectedMemberPreview.bio && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Présentation
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl">
                      {selectedMemberPreview.bio}
                    </p>
                  </div>
                )}

                {selectedMemberPreview.skills && selectedMemberPreview.skills.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Compétences
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedMemberPreview.skills.map((s, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 text-xs rounded-lg font-medium bg-emerald-50 text-[#0A3D36] border border-emerald-200"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMemberPreview(null);
                      setMemberPreviewTab('PROFIL');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Fermer
                  </button>

                  <button
                    type="button"
                    onClick={() => setMemberPreviewTab('CHAT')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A3D36] hover:bg-[#135E54] text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-[#E5B22F]" />
                    <span>Écrire dans le chat</span>
                  </button>

                  {selectedMemberPreview.phonePublic &&
                    (selectedMemberPreview.whatsappNumber || selectedMemberPreview.phone) && (
                      <>
                        <a
                          href={`tel:${selectedMemberPreview.phone || selectedMemberPreview.whatsappNumber}`}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Appeler</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            const raw = selectedMemberPreview.whatsappNumber || selectedMemberPreview.phone;
                            const cleanPhone = raw.replace(/[^0-9]/g, '');
                            const msg = encodeURIComponent(
                              `Bonjour ${selectedMemberPreview.firstName}, j'ai découvert votre profil sur Vases Connect.`
                            );
                            window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank');
                          }}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>WhatsApp</span>
                        </button>
                      </>
                    )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modale d'accueil officielle & immédiate sur la Campagne sélectionnée via lien direct */}
      {directCampagneSpotlight && (
        <DirectCampagneSpotlightModal
          campagne={directCampagneSpotlight}
          onClose={() => setDirectCampagneSpotlight(null)}
          onRequestHelp={(camp) => {
            setDirectCampagneSpotlight(null);
            setCoeurCampagneParamId(camp.id);
            setActiveTab('coeur_honneur');
            window.scrollTo({ top: 350, behavior: 'smooth' });
          }}
          onDonate={(camp) => {
            setDirectCampagneSpotlight(null);
            setInitialOpenDonCampagneId(camp.id);
            setActiveTab('coeur_honneur');
          }}
        />
      )}

      {/* Formulaire officiel de Rapport pastoral direct pour les membres et responsables via lien */}
      {directSubmitTemplate && (
        <DirectReportModal
          template={directSubmitTemplate}
          currentUser={currentUser}
          onClose={() => setDirectSubmitTemplate(null)}
          onSubmitReport={(newRapport) => {
            handleAddRapport(newRapport);
          }}
        />
      )}

      {/* Consultation directe d'un Rapport transmis pour consultation immédiate */}
      {directViewRapport && (
        <RapportDetailModal
          rapport={directViewRapport}
          canAnnotate={currentUser?.role === 'PASTEUR'}
          onClose={() => setDirectViewRapport(null)}
          onUpdateRapport={(updated) => {
            handleUpdateRapport(updated);
            setDirectViewRapport(updated);
          }}
        />
      )}
    </div>
  );
}
