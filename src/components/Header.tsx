import React, { useState } from 'react';
import { Logo } from './Logo';
import { Bell, BellRing, Sparkles, Shield, LogIn, ChevronDown, ArrowLeft, Crown, Users, BookOpen, Share2, Heart, Smartphone, MessageSquare, Images, Lock, CheckCircle2 } from 'lucide-react';
import { UserProfile, AppNotification, PastorDelegation } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useWebPushStatus } from '../utils/webPushClient';

interface HeaderProps {
  activeTab: string;
  currentUser: UserProfile | null;
  notifications: AppNotification[];
  unreadChatCount?: number;
  onOpenAssistant: () => void;
  onOpenAuth: () => void;
  onSelectTab: (tab: string) => void;
  onSelectNotification?: (notif: AppNotification) => void;
  onOpenInvite?: () => void;
  onOpenAddToHomeScreen?: () => void;
  onOpenWelcomePortal?: () => void;
  onClearNotifications?: () => void;
  activeDelegation?: PastorDelegation | null;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  currentUser,
  notifications,
  unreadChatCount = 0,
  onOpenAssistant,
  onOpenAuth,
  onSelectTab,
  onSelectNotification,
  onOpenInvite,
  onOpenAddToHomeScreen,
  onOpenWelcomePortal,
  onClearNotifications,
  activeDelegation,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const webPush = useWebPushStatus(currentUser);

  const handleInstallButtonClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome !== 'unavailable') return;
    }
    if (onOpenAddToHomeScreen) {
      onOpenAddToHomeScreen();
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const defaultTabs = [
    { id: 'accueil', label: 'Accueil' },
    {
      id: 'pastor',
      label: currentUser?.role === 'PASTEUR' ? 'Espace Pasteur 📖' : 'Espace Pasteur 🔒',
    },
    { id: 'coeur_honneur', label: 'Cœur d’Honneur 💖' },
    { id: 'presence_culte', label: 'Pointage Culte 🙏' },
    { id: 'familles_honneur', label: "Familles d'Honneur 📍" },
    { id: 'tribus', label: '12 Tribus' },
    { id: 'departements', label: 'Départements' },
    { id: 'portes', label: '12 Portes d\'Influence' },
    { id: 'membres', label: 'Annuaire' },
    { id: 'chat', label: 'Messagerie 💬' },
    { id: 'market', label: 'Market' },
    { id: 'opportunites', label: 'Emplois' },
    { id: 'ads', label: 'Boutiques' },
    { id: 'evenements', label: 'Événements' },
    { id: 'galerie', label: 'Vases Galerie' },
  ];

  // If delegation is active, filter desktop nav to only authorized tabs
  const visibleTabs = activeDelegation
    ? defaultTabs.filter((t) => activeDelegation.ongletsAutorises.includes(t.id))
    : defaultTabs;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
        {/* Left: Brand Logo & Direct Back to Home button */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            onClick={() => onSelectTab('accueil')}
            className="cursor-pointer hover:opacity-95 transition-opacity"
            title="Accueil Vases Connect"
          >
            <Logo variant="full" size="sm" />
          </div>

          {activeTab !== 'accueil' && (
            <button
              onClick={() => onSelectTab('accueil')}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0A3D36] to-[#135E54] hover:from-[#082e29] hover:to-[#0f4b43] text-white font-black text-xs shadow-xs transition-all hover:scale-102 active:scale-95 group border border-[#C59A27]/40 cursor-pointer"
              title="Retourner à la page d'accueil"
              aria-label="Retour à l'accueil"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#E5B22F] group-hover:-translate-x-0.5 transition-transform" />
              <span className="hidden sm:inline">Accueil</span>
              <span className="sm:hidden text-[11px]">Accueil</span>
            </button>
          )}
        </div>

        {/* Navigation Links for Desktop */}
        <nav className="hidden lg:flex items-center gap-1 mx-2">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`relative px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? tab.id === 'coeur_honneur'
                    ? 'bg-[#541424] text-white shadow-xs'
                    : 'bg-[#0A3D36] text-white shadow-xs'
                  : tab.id === 'pastor'
                  ? 'text-[#0A3D36] bg-amber-50 hover:bg-amber-100/80 border border-[#C59A27]/40'
                  : tab.id === 'coeur_honneur'
                  ? 'text-[#541424] bg-rose-50 hover:bg-rose-100/80 border border-rose-200/60 font-black'
                  : tab.id === 'chat'
                  ? 'text-[#0A3D36] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
                  : 'text-slate-600 hover:text-[#0A3D36] hover:bg-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === 'chat' && unreadChatCount > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-[#A31D24] text-white text-[9px] font-black leading-none animate-pulse">
                  {unreadChatCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Center: Quick Assistant Trigger (Desktop) */}
        <div className="hidden md:flex items-center flex-1 max-w-xs mx-2">
          <button
            onClick={onOpenAssistant}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200 text-slate-500 text-xs transition-all group shadow-xs cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C59A27] group-hover:scale-110 transition-transform" />
              <span className="truncate">Assistant IA Vases...</span>
            </div>
          </button>
        </div>

        {/* Right: Actions & Profile */}
        <div className="flex items-center gap-2">
          {/* Bouton Ajouter l'application à l'écran */}
          {!isInstalled && (onOpenAddToHomeScreen || isInstallable) && (
            <button
              onClick={handleInstallButtonClick}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0A3D36] to-[#135E54] hover:from-[#062722] hover:to-[#0A3D36] text-amber-200 border border-[#C59A27]/60 text-xs font-bold transition-all shadow-xs hover:scale-102 active:scale-95 cursor-pointer"
              title="Installer l'application Vases Connect sur votre écran d'accueil"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#E5B22F]" />
              <span className="hidden sm:inline font-black">📲 Installer l'App</span>
              <span className="sm:hidden font-black">Installer</span>
            </button>
          )}

          {/* Bouton Inviter un Membre */}
          {onOpenInvite && (
            <button
              onClick={onOpenInvite}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#0A3D36] border border-[#C59A27]/40 text-xs font-bold transition-all shadow-2xs hover:scale-102 active:scale-95 cursor-pointer"
              title="Inviter un frère ou une sœur sur Vases Connect"
            >
              <Share2 className="w-3.5 h-3.5 text-[#C59A27]" />
              <span className="hidden sm:inline">Inviter</span>
            </button>
          )}

          {/* AI Sparkle Button for Mobile */}
          <button
            onClick={onOpenAssistant}
            className="md:hidden flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#0A3D36] to-[#135E54] text-amber-300 shadow-sm border border-[#C59A27]/40 active:scale-95"
            aria-label="Ouvrir Assistant Vases"
          >
            <Sparkles className="w-4 h-4" />
          </button>

          {/* Quick Messagerie Chat Button (Mobile + Desktop) */}
          <button
            type="button"
            onClick={() => onSelectTab('chat')}
            className={`relative p-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-[#0A3D36] text-[#E5B22F]'
                : 'text-slate-600 hover:text-[#0A3D36] hover:bg-slate-100'
            }`}
            aria-label="Messagerie entre Membres"
            title="Messagerie — Discuter avec tous les membres"
          >
            <MessageSquare className="w-5 h-5" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 bg-[#A31D24] text-white text-[9px] font-black rounded-full flex items-center justify-center animate-pulse border border-white">
                {unreadChatCount}
              </span>
            )}
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 text-slate-600 hover:text-[#0A3D36] hover:bg-slate-100 rounded-xl transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-[#A31D24] text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notification Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                  <h4 className="text-xs font-bold text-[#0A3D36]">Notifications</h4>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && onClearNotifications && (
                      <button
                        type="button"
                        onClick={onClearNotifications}
                        className="text-[10px] font-bold text-[#0A3D36] hover:underline cursor-pointer"
                      >
                        Tout lire
                      </button>
                    )}
                    <span className="text-[10px] text-slate-400">{notifications.length} récentes</span>
                  </div>
                </div>
                {/* Barre d'activation Web Push PWA */}
                {currentUser && webPush.supported && (
                  <div className="mb-2.5 p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-black text-[#0A3D36] flex items-center gap-1">
                        {webPush.isSubscribed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Alertes téléphone actives</span>
                          </>
                        ) : (
                          <>
                            <BellRing className="w-3.5 h-3.5 text-[#C59A27] shrink-0" />
                            <span>Alertes Push téléphone</span>
                          </>
                        )}
                      </p>
                      <p className="text-[10px] text-slate-600 truncate">
                        {webPush.error
                          ? webPush.error
                          : webPush.testSent
                          ? 'Notification de test envoyée !'
                          : webPush.isSubscribed
                          ? 'Messages du Pasteur et membres en direct'
                          : 'Recevez les alertes même app fermée'}
                      </p>
                    </div>
                    {webPush.isSubscribed ? (
                      <button
                        type="button"
                        disabled={webPush.isBusy}
                        onClick={() => webPush.sendTestPush()}
                        className="px-2.5 py-1 rounded-lg bg-[#0A3D36] hover:bg-[#135E54] text-white text-[10px] font-black shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {webPush.isBusy ? '...' : 'Tester'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={webPush.isBusy}
                        onClick={() => webPush.enablePush()}
                        className="px-2.5 py-1 rounded-lg bg-[#C59A27] hover:bg-[#E5B22F] text-slate-950 text-[10px] font-black shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {webPush.isBusy ? '...' : 'Activer'}
                      </button>
                    )}
                  </div>
                )}

                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {notifications.map(notif => (
                    <div
                      key={notif.id}
                      onClick={() => {
                        setShowNotifications(false);
                        if (onSelectNotification) {
                          onSelectNotification(notif);
                        } else if (notif.linkTab) {
                          onSelectTab(notif.linkTab);
                        }
                      }}
                      className={`p-2 rounded-xl border cursor-pointer text-left transition-colors flex items-start gap-2.5 ${
                        notif.read
                          ? 'bg-slate-50 hover:bg-[#F8FAF9] border-slate-100'
                          : 'bg-amber-50/70 hover:bg-amber-50 border-amber-200'
                      }`}
                    >
                      {notif.senderPhoto && (
                        <img
                          src={notif.senderPhoto}
                          alt=""
                          className="w-8 h-8 rounded-full object-cover border border-[#C59A27] shrink-0 mt-0.5"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold text-[#0A3D36] truncate">
                            {!notif.read && (
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#A31D24] mr-1 align-middle" />
                            )}
                            {notif.title}
                          </span>
                          <span className="text-[9px] text-slate-400 shrink-0">{notif.timestamp}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{notif.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* User Account / Profile */}
          {currentUser ? (
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors max-w-[165px] sm:max-w-[230px]"
              >
                <img
                  src={currentUser.photoUrl}
                  alt={`${currentUser.firstName} ${currentUser.lastName}`}
                  className="w-7 h-7 rounded-full object-cover border border-[#C59A27] shrink-0"
                />
                <span className="text-xs font-bold text-slate-800 truncate">
                  {currentUser.firstName} {currentUser.lastName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {/* User switcher & options dropdown */}
              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50">
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                    <img
                      src={currentUser.photoUrl}
                      alt={currentUser.firstName}
                      className="w-10 h-10 rounded-full object-cover border-2 border-[#C59A27]"
                    />
                    <div className="overflow-hidden">
                      <p className="font-bold text-xs text-slate-800 truncate">
                        {currentUser.firstName} {currentUser.lastName}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{currentUser.profession}</p>
                      <span className="inline-flex items-center gap-1 text-[9px] px-2 py-0.5 mt-1 rounded-full font-medium bg-[#0A3D36]/10 text-[#0A3D36]">
                        <Shield className="w-2.5 h-2.5 text-[#C59A27]" />
                        {currentUser.role}
                      </span>
                    </div>
                  </div>

                  <div className="py-2 px-2 border-b border-slate-100 flex items-center gap-2 text-[11px] text-emerald-800 bg-emerald-50/70 rounded-xl my-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#0A3D36] shrink-0" />
                    <span className="font-semibold">Profil unique actif et verrouillé</span>
                  </div>

                  <div className="pt-1 flex flex-col gap-1">
                    {currentUser.role === 'PASTEUR' && (
                      <button
                        onClick={() => {
                          onSelectTab('pastor');
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left text-xs py-1.5 px-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#0A3D36] font-bold flex items-center justify-between border border-[#C59A27]/30"
                      >
                        <div className="flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-[#C59A27]" />
                          <span>Espace Pasteur & Rapports</span>
                        </div>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#C59A27] text-slate-950 font-black">CHAIRE</span>
                      </button>
                    )}
                    {onOpenInvite && (
                      <button
                        onClick={() => {
                          onOpenInvite();
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-amber-50 text-[#0A3D36] font-bold flex items-center gap-1.5"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#C59A27]" />
                        <span>Inviter un membre (Lien invité)</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        onSelectTab('profil');
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 text-[#0A3D36] font-medium"
                    >
                      Voir mon profil & opportunités
                    </button>
                    <button
                      onClick={() => {
                        onSelectTab('tribus');
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 text-[#0A3D36] font-medium flex items-center gap-1.5"
                    >
                      <Crown className="w-3.5 h-3.5 text-[#C59A27]" />
                      Les 12 Tribus & Chefs
                    </button>
                    <button
                      onClick={() => {
                        onSelectTab('familles_honneur');
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 text-[#0A3D36] font-medium flex items-center gap-1.5"
                    >
                      <Users className="w-3.5 h-3.5 text-[#C59A27]" />
                      Familles d'Honneur
                    </button>
                    <button
                      onClick={() => {
                        onSelectTab('galerie');
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 text-[#0A3D36] font-bold flex items-center gap-1.5"
                    >
                      <Images className="w-3.5 h-3.5 text-[#C59A27]" />
                      Vases Galerie (Photos & Vidéos)
                    </button>
                    <button
                      onClick={() => {
                        onSelectTab('coeur_honneur');
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left text-xs py-1.5 px-2 rounded-lg bg-rose-50/80 hover:bg-rose-100 text-[#541424] font-bold flex items-center gap-1.5 border border-rose-200/50"
                    >
                      <Heart className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
                      Le Cœur d’Honneur (Entraide & Social)
                    </button>
                    {currentUser.role === 'ADMIN' && (
                      <button
                        onClick={() => {
                          onSelectTab('admin');
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 text-purple-700 font-medium flex items-center gap-1.5"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        Tableau de bord Administrateur
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {onOpenWelcomePortal && (
                <button
                  onClick={onOpenWelcomePortal}
                  className="flex items-center gap-1.5 bg-[#C59A27] hover:bg-[#d8ab30] text-slate-950 text-xs font-black px-2.5 sm:px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
                  title="Choisir votre statut : Responsable ou Membre"
                >
                  <Shield className="w-3.5 h-3.5 text-slate-950" />
                  <span className="hidden sm:inline">Portail Invité</span>
                  <span className="sm:hidden">Invité</span>
                </button>
              )}
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 bg-[#0A3D36] hover:bg-[#0D473E] text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#E5B22F]" />
                <span className="hidden sm:inline">S'inscrire / Connexion</span>
                <span className="sm:hidden">Connexion</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
