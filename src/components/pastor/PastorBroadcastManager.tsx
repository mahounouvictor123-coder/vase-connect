import React, { useMemo, useState } from 'react';
import {
  Megaphone,
  Send,
  MessageCircle,
  Inbox,
  Users,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RefreshCw,
  Clock,
  PhoneOff,
  Filter,
  ExternalLink,
  BellRing,
} from 'lucide-react';
import { useWebPushStatus } from '../../utils/webPushClient';
import {
  DepartmentItem,
  FamilleHonneurInscription,
  PastorBroadcastRecord,
  PastorBroadcastTargetScope,
  TribeInfo,
  TribeMember,
  UserProfile,
} from '../../types';
import { buildUnifiedChurchDirectory } from '../../utils/presenceUtils';
import { PASTOR_USER_PROFILE } from '../../data/pastorData';

interface PastorBroadcastManagerProps {
  currentUser: UserProfile | null;
  broadcasts: PastorBroadcastRecord[];
  allMembers: UserProfile[];
  tribeMembers: TribeMember[];
  tribes: TribeInfo[];
  departments: DepartmentItem[];
  familleInscriptions: FamilleHonneurInscription[];
  onSendBroadcast: (payload: {
    title?: string;
    content: string;
    targetScope: PastorBroadcastTargetScope;
    targetFilterValue?: string;
    pushWhatsApp: boolean;
    pushNotification?: boolean;
  }) => Promise<PastorBroadcastRecord>;
  onRetryBroadcastWhatsApp?: (broadcastId: string) => Promise<PastorBroadcastRecord>;
}

const PASTOR_TEMPLATES = [
  {
    id: 'tpl-culte',
    label: 'Culte de Dimanche',
    title: 'Convocation au Culte de Dimanche',
    content:
      "Bien-aimé(e) dans le Seigneur,\n\nNous avons rendez-vous ce dimanche pour nos cultes de 7h30 et 10h30 à l'Assemblée Porte des Cieux. Préparez vos cœurs et invitez un proche afin que la gloire de Dieu soit manifestée.\n\nQue le Seigneur vous bénisse abondamment.\nPasteur Samuel YOMO",
  },
  {
    id: 'tpl-jeune',
    label: 'Jeûne & Prière',
    title: 'Programme de Jeûne & Prière',
    content:
      "Bien-aimé(e),\n\nToute l'église entre dans un temps spécial de jeûne et d'intercession cette semaine. Retrouvons-nous à 18h00 pour le moment de prière communautaire. Soyons tous mobilisés dans un même esprit.\n\nPasteur Samuel YOMO",
  },
  {
    id: 'tpl-annonce',
    label: 'Annonce Générale',
    title: 'Communication Pastorale Importante',
    content:
      "Chers frères et sœurs Vases d'Honneur,\n\nMerci de prendre note de cette information importante concernant la vie de notre assemblée.\n\nDemeurez dans la paix et la grâce de Christ.\nPasteur Samuel YOMO",
  },
  {
    id: 'tpl-exhortation',
    label: 'Encouragement',
    title: 'Parole de Bénédiction & Encouragement',
    content:
      "Bien-aimé(e),\n\nEn cette semaine nouvelle, je déclare la faveur, la sagesse et la protection divine sur votre maison, votre travail et tout ce que vous entreprenez. Vous êtes un Vase d'Honneur entre les mains du Maître.\n\nAvec toute mon affection pastorale,\nPasteur Samuel YOMO",
  },
];

function cleanPhoneForWa(phone?: string): string {
  if (!phone) return '';
  let digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 8 || (digits.length === 10 && digits.startsWith('01'))) {
    digits = '229' + digits;
  }
  return digits;
}

export const PastorBroadcastManager: React.FC<PastorBroadcastManagerProps> = ({
  currentUser,
  broadcasts,
  allMembers,
  tribeMembers,
  tribes,
  departments,
  familleInscriptions,
  onSendBroadcast,
  onRetryBroadcastWhatsApp,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetScope, setTargetScope] = useState<PastorBroadcastTargetScope>('TOUS');
  const [targetFilterValue, setTargetFilterValue] = useState<string>('');
  const [pushNotification, setPushNotification] = useState<boolean>(true);
  const [pushWhatsApp, setPushWhatsApp] = useState<boolean>(false);
  const [isSending, setIsSending] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSentResult, setLastSentResult] = useState<PastorBroadcastRecord | null>(null);
  const [expandedBroadcastId, setExpandedBroadcastId] = useState<string | null>(null);
  const webPush = useWebPushStatus(currentUser);

  const unifiedDirectory = useMemo(
    () =>
      buildUnifiedChurchDirectory(tribeMembers, allMembers, departments, familleInscriptions).filter(
        (m) => m.id !== (currentUser?.id || PASTOR_USER_PROFILE.id) && m.id !== PASTOR_USER_PROFILE.id
      ),
    [tribeMembers, allMembers, departments, familleInscriptions, currentUser?.id]
  );

  const previewStats = useMemo(() => {
    let filtered = unifiedDirectory;
    if (targetScope === 'AVEC_WHATSAPP') {
      filtered = unifiedDirectory.filter((m) => cleanPhoneForWa(m.telephone).length >= 8);
    } else if (targetScope === 'TRIBU' && targetFilterValue) {
      filtered = unifiedDirectory.filter((m) => m.tribeId === targetFilterValue);
    } else if (targetScope === 'DEPARTEMENT' && targetFilterValue) {
      const dept = departments.find((d) => d.id === targetFilterValue);
      filtered = unifiedDirectory.filter(
        (m) =>
          m.departmentName &&
          dept &&
          m.departmentName.toLowerCase() === dept.name.toLowerCase()
      );
    }

    const withWhatsapp = filtered.filter((m) => cleanPhoneForWa(m.telephone).length >= 8).length;
    return {
      totalTargets: filtered.length,
      withWhatsapp,
      withoutWhatsapp: Math.max(0, filtered.length - withWhatsapp),
    };
  }, [unifiedDirectory, targetScope, targetFilterValue, departments]);

  const handleApplyTemplate = (tpl: (typeof PASTOR_TEMPLATES)[number]) => {
    setTitle(tpl.title);
    setContent(tpl.content);
    setErrorMsg(null);
  };

  const handleSubmitBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!content.trim()) {
      setErrorMsg('Veuillez écrire le message que vous souhaitez diffuser aux membres.');
      return;
    }

    if (targetScope === 'TRIBU' && !targetFilterValue) {
      setErrorMsg('Veuillez sélectionner une tribu cible.');
      return;
    }

    if (targetScope === 'DEPARTEMENT' && !targetFilterValue) {
      setErrorMsg('Veuillez sélectionner un département cible.');
      return;
    }

    setIsSending(true);
    try {
      const record = await onSendBroadcast({
        title: title.trim() || undefined,
        content: content.trim(),
        targetScope,
        targetFilterValue:
          targetScope === 'TRIBU' || targetScope === 'DEPARTEMENT' ? targetFilterValue : undefined,
        pushWhatsApp,
        pushNotification,
      });
      setLastSentResult(record);
      setExpandedBroadcastId(record.id);
      setTitle('');
      setContent('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Impossible d'envoyer la diffusion pastorale pour le moment."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleRetryWhatsApp = async (bcastId: string) => {
    if (!onRetryBroadcastWhatsApp || retryingId) return;
    setRetryingId(bcastId);
    try {
      await onRetryBroadcastWhatsApp(bcastId);
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio de Diffusion Générale */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-gradient-to-r from-[#062722] via-[#0A3D36] to-[#135E54] p-5 sm:p-6 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#C59A27]/30">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#E5B22F] text-xs font-black uppercase tracking-wider">
              <Megaphone className="w-4 h-4" />
              <span>Diffusion Générale Pastorale & WhatsApp</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white">
              Écrire & Diffuser un Message à Tous les Membres
            </h2>
            <p className="text-xs text-emerald-100/90 max-w-2xl">
              En un seul clic, votre message arrive automatiquement dans la boîte de réception de chaque membre sur la plateforme et est poussé vers son WhatsApp sans quitter l'application.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 shrink-0">
            <div className="px-3.5 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-center">
              <span className="text-[10px] font-bold uppercase text-emerald-200 block">
                Boîtes ciblées
              </span>
              <span className="text-lg font-black text-white tabular-nums">
                {previewStats.totalTargets}
              </span>
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-400/20 border border-emerald-300/40 text-center">
              <span className="text-[10px] font-bold uppercase text-emerald-200 block">
                Alertes Push PWA
              </span>
              <span className="text-lg font-black text-white tabular-nums">
                {webPush.totalSubscribedMembers}
              </span>
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#C59A27]/20 border border-[#C59A27]/40 text-center col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold uppercase text-[#E5B22F] block">
                WhatsApp actifs
              </span>
              <span className="text-lg font-black text-white tabular-nums">
                {previewStats.withWhatsapp}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmitBroadcast} className="p-5 sm:p-6 space-y-5">
          {/* Modèles rapides */}
          <div className="space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C59A27]" />
              <span>Modèles rapides du Pasteur</span>
            </span>
            <div className="flex flex-wrap gap-2">
              {PASTOR_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-[#0A3D36]/40 text-xs font-bold text-slate-700 hover:text-[#0A3D36] transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Destinataires */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#0A3D36]" />
                <span>Destinataires de la diffusion</span>
              </label>
              <select
                value={targetScope}
                onChange={(e) => {
                  const next = e.target.value as PastorBroadcastTargetScope;
                  setTargetScope(next);
                  setTargetFilterValue('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#0A3D36]"
              >
                <option value="TOUS">Tous les membres de la plateforme ({unifiedDirectory.length})</option>
                <option value="AVEC_WHATSAPP">Membres avec numéro WhatsApp valide</option>
                <option value="TRIBU">Membres d'une Tribu spécifique</option>
                <option value="DEPARTEMENT">Membres d'un Département spécifique</option>
              </select>
            </div>

            {targetScope === 'TRIBU' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800">Choisir la Tribu</label>
                <select
                  value={targetFilterValue}
                  onChange={(e) => setTargetFilterValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#0A3D36]"
                >
                  <option value="">-- Sélectionner une tribu --</option>
                  {tribes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : targetScope === 'DEPARTEMENT' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800">Choisir le Département</label>
                <select
                  value={targetFilterValue}
                  onChange={(e) => setTargetFilterValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#0A3D36]"
                >
                  <option value="">-- Sélectionner un département --</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col justify-center text-xs text-slate-600 bg-white rounded-xl px-3.5 py-2.5 border border-slate-200">
                <span className="font-bold text-slate-800">
                  Portée actuelle : {previewStats.totalTargets} membre{previewStats.totalTargets > 1 ? 's' : ''}
                </span>
                <span className="text-[11px] text-slate-500 mt-0.5">
                  Boîte plateforme : {previewStats.totalTargets} • WhatsApp prêt : {previewStats.withWhatsapp}
                  {previewStats.withoutWhatsapp > 0 ? ` • Sans n° : ${previewStats.withoutWhatsapp}` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Objet & Contenu */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1">
                Objet / Titre du message (optionnel)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex : Convocation Culte Spécial de Dimanche, Programme de Jeûne..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A3D36]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-black text-slate-800">
                  Message Pastoral à diffuser *
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {content.length} caractères
                </span>
              </div>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Écrivez ici votre message pour tous les membres de l'église..."
                className="w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0A3D36] leading-relaxed"
              />
            </div>
          </div>

          {/* Option Notification Push PWA sur les téléphones */}
          <label className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50/70 border border-[#C59A27]/40 cursor-pointer hover:bg-amber-50 transition-colors">
            <input
              type="checkbox"
              checked={pushNotification}
              onChange={(e) => setPushNotification(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0A3D36] rounded cursor-pointer"
            />
            <div className="space-y-0.5 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <BellRing className="w-4 h-4 text-[#C59A27]" />
                <span className="text-xs sm:text-sm font-black text-[#0A3D36]">
                  Envoyer une notification Push sur les téléphones des membres (PWA)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                  {webPush.totalSubscribedMembers} abonné{webPush.totalSubscribedMembers > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">
                Les membres ayant activé les alertes ou installé l'application Vases Connect reçoivent immédiatement la notification sur leur écran de verrouillage, sans aucune API WhatsApp.
              </p>
            </div>
          </label>

          {/* Option Poussée WhatsApp Automatique en 1 clic */}
          <label className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 cursor-pointer hover:bg-emerald-50 transition-colors">
            <input
              type="checkbox"
              checked={pushWhatsApp}
              onChange={(e) => setPushWhatsApp(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
            <div className="space-y-0.5 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <MessageCircle className="w-4 h-4 text-emerald-700" />
                <span className="text-xs sm:text-sm font-black text-emerald-950">
                  Préparer aussi l'envoi WhatsApp (optionnel)
                </span>
              </div>
              <p className="text-[11px] text-emerald-900/80 leading-relaxed">
                Envoie via passerelle serveur si configurée, ou génère les liens d'envoi individuel WhatsApp dans l'historique ci-dessous.
              </p>
            </div>
          </label>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {lastSentResult && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  Diffusion effectuée avec succès auprès de {lastSentResult.totalTargeted} membre
                  {lastSentResult.totalTargeted > 1 ? 's' : ''} !
                </span>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-emerald-900">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Inbox className="w-3.5 h-3.5 text-[#0A3D36]" />
                  Boîte plateforme : {lastSentResult.inboxDeliveredCount} reçu(s)
                </span>
                {lastSentResult.pushNotification !== false && (
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <BellRing className="w-3.5 h-3.5 text-[#C59A27]" />
                    Push téléphone : {lastSentResult.pushDeliveredCount || 0} membre(s) notifié(s)
                  </span>
                )}
                {lastSentResult.pushWhatsApp && (
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                    WhatsApp :{' '}
                    {lastSentResult.whatsappDirectCount > 0
                      ? `${lastSentResult.whatsappDirectCount} transmis en direct`
                      : `${lastSentResult.whatsappQueuedCount} préparé(s)`}
                    {lastSentResult.missingPhoneCount > 0
                      ? ` (${lastSentResult.missingPhoneCount} sans numéro)`
                      : ''}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Bouton principal 1 clic */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <span className="text-[11px] text-slate-500">
              Expéditeur affiché : <strong className="text-slate-800">Pasteur Samuel YOMO</strong>
            </span>

            <button
              type="submit"
              disabled={isSending || !content.trim()}
              className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#0A3D36] via-[#135E54] to-emerald-700 hover:from-[#062722] hover:to-emerald-800 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2.5 shadow-md transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSending ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#E5B22F]" />
                  <span>Diffusion en cours...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-[#E5B22F]" />
                  <span>
                    {pushNotification
                      ? 'Diffuser & alerter en Push sur les téléphones'
                      : 'Diffuser dans la boîte de tous les membres'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Historique des Diffusions Pastorales */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0A3D36]" />
              <span>Historique des Diffusions Générales ({broadcasts.length})</span>
            </h3>
            <p className="text-xs text-slate-500">
              Suivi en temps réel de la remise dans la boîte des membres et sur WhatsApp.
            </p>
          </div>
        </div>

        {broadcasts.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 space-y-2">
            <Megaphone className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-600">
              Aucune diffusion générale envoyée pour le moment.
            </p>
            <p className="text-[11px] text-slate-500">
              Rédigez votre premier message ci-dessus pour l'envoyer en un clic dans la boîte et sur le WhatsApp de tous les membres.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {broadcasts.map((bcast) => {
              const isExpanded = expandedBroadcastId === bcast.id;
              const dateFormatted = new Date(bcast.createdAt).toLocaleString('fr-FR', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={bcast.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden"
                >
                  <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-bold text-[#0A3D36]">{bcast.targetLabel}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {dateFormatted}
                        </span>
                      </div>
                      {bcast.title && (
                        <h4 className="text-sm font-black text-slate-900">{bcast.title}</h4>
                      )}
                      <p className="text-xs text-slate-700 whitespace-pre-line line-clamp-3">
                        {bcast.content}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-lg bg-[#0A3D36]/10 text-[#0A3D36] text-[11px] font-black inline-flex items-center gap-1 tabular-nums">
                        <Inbox className="w-3.5 h-3.5" />
                        Boîte : {bcast.inboxDeliveredCount}/{bcast.totalTargeted}
                      </span>

                      {typeof bcast.pushDeliveredCount === 'number' && (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-black inline-flex items-center gap-1 tabular-nums">
                          <BellRing className="w-3.5 h-3.5 text-[#C59A27]" />
                          Push : {bcast.pushDeliveredCount}
                        </span>
                      )}

                      {bcast.pushWhatsApp && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-[11px] font-black inline-flex items-center gap-1 tabular-nums">
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                          WhatsApp :{' '}
                          {bcast.whatsappDirectCount > 0
                            ? `${bcast.whatsappDirectCount} direct`
                            : `${bcast.whatsappQueuedCount} poussé(s)`}
                        </span>
                      )}

                      {onRetryBroadcastWhatsApp &&
                        (bcast.whatsappQueuedCount > 0 || !bcast.pushWhatsApp) && (
                          <button
                            type="button"
                            onClick={() => handleRetryWhatsApp(bcast.id)}
                            disabled={retryingId === bcast.id}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${retryingId === bcast.id ? 'animate-spin' : ''}`}
                            />
                            <span>Pousser WhatsApp</span>
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBroadcastId(isExpanded ? null : bcast.id)
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Détails ({bcast.recipients.length})</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-200 p-4 space-y-2 max-h-80 overflow-y-auto">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {bcast.recipients.map((rec) => {
                          const waDigits = cleanPhoneForWa(rec.whatsAppTargetPhone || rec.phone);
                          const waPreviewText =
                            `🕊️ *VASES D'HONNEUR — MESSAGE DU PASTEUR SAMUEL YOMO*\n` +
                            (bcast.title ? `📌 *${bcast.title}*\n\n` : '\n') +
                            bcast.content;
                          return (
                            <div
                              key={`${bcast.id}-${rec.memberId}`}
                              className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate">
                                  {rec.memberName}
                                </p>
                                <p className="text-[10px] text-slate-500 truncate tabular-nums">
                                  {rec.whatsAppTargetPhone || rec.phone || 'Téléphone non renseigné'}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  title="Reçu dans sa boîte plateforme"
                                  className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold"
                                >
                                  Boîte ✓
                                </span>
                                {rec.pushStatus === 'SENT' && (
                                  <span
                                    title="Notification Push reçue sur son appareil"
                                    className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300 text-[10px] font-bold"
                                  >
                                    Push ✓
                                  </span>
                                )}
                                {rec.whatsappStatus === 'DIRECT' && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                                    WA Envoyé
                                  </span>
                                )}
                                {rec.whatsappStatus === 'QUEUED' && (
                                  <>
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                      WA File
                                    </span>
                                    {waDigits && (
                                      <a
                                        href={`https://wa.me/${waDigits}?text=${encodeURIComponent(waPreviewText)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="Envoyer manuellement sur WhatsApp"
                                        className="p-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    )}
                                  </>
                                )}
                                {rec.whatsappStatus === 'SKIPPED_NO_PHONE' && (
                                  <span
                                    title="Aucun numéro WhatsApp valide"
                                    className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold inline-flex items-center gap-0.5"
                                  >
                                    <PhoneOff className="w-2.5 h-2.5" />
                                    N/A
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
