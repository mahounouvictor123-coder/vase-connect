import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Phone,
  MessageSquare,
  Search,
  Plus,
  Crown,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserX,
  Filter,
  AlertTriangle,
  LayoutGrid,
} from 'lucide-react';
import {
  CultePresenceRecord,
  CulteServiceType,
  DepartmentItem,
  FamilleHonneurInscription,
  TribeInfo,
  TribeMember,
  TribeId,
  UserProfile,
} from '../../types';
import {
  buildUnifiedChurchDirectory,
  cleanPhoneNumber,
  computeCompartmentPresence,
  computeMemberAssiduity,
  doesPresenceMatchGeneric,
  formatCulteShortLabel,
  formatSundayDateFr,
  generatePastoralWhatsAppLink,
  getAllSundayDates,
  getMemberPhone,
  isMemberPresentOnSunday,
  UnifiedChurchMember,
} from '../../utils/presenceUtils';

interface CultePresencesManagerProps {
  presences: CultePresenceRecord[];
  tribes: TribeInfo[];
  tribeMembers: TribeMember[];
  allMembers?: UserProfile[];
  departments?: DepartmentItem[];
  familleInscriptions?: FamilleHonneurInscription[];
  currentUser?: UserProfile | null;
  onAddPresence: (presence: CultePresenceRecord) => Promise<void> | void;
  onDeletePresence?: (id: string) => Promise<void> | void;
  onOpenPublicLink?: (date: string, culte: CulteServiceType) => void;
}

export const CultePresencesManager: React.FC<CultePresencesManagerProps> = ({
  presences,
  tribes,
  tribeMembers,
  allMembers = [],
  departments = [],
  familleInscriptions = [],
  onAddPresence,
  onDeletePresence,
  onOpenPublicLink,
}) => {
  // Tous les dimanches disponibles (triés du plus récent au plus ancien)
  const allSundays = useMemo(() => getAllSundayDates(presences), [presences]);

  const [selectedDate, setSelectedDate] = useState<string>(() => allSundays[0] || '2026-09-20');
  const [selectedCulteFilter, setSelectedCulteFilter] = useState<'TOUS' | CulteServiceType>('TOUS');
  const [selectedTribeFilter, setSelectedTribeFilter] = useState<'TOUTES' | TribeId>('TOUTES');
  const [activeSubTab, setActiveSubTab] = useState<
    'overview' | 'tribes' | 'all_absents' | 'chronic_absents' | 'all_presents'
  >('overview');
  const [overviewStatusFilter, setOverviewStatusFilter] = useState<
    'ALL' | 'PRESENTS' | 'ABSENTS' | 'CHRONIC'
  >('ALL');
  const [searchMemberQuery, setSearchMemberQuery] = useState('');
  const latestSundayRef = React.useRef<string>(allSundays[0] || '2026-09-20');

  // Si un nouveau dimanche plus récent arrive (ex: confirmation ou synchro hors ligne), l'afficher automatiquement
  useEffect(() => {
    const newLatest = allSundays[0];
    if (newLatest && newLatest !== latestSundayRef.current) {
      if (selectedDate === latestSundayRef.current || !allSundays.includes(selectedDate)) {
        setSelectedDate(newLatest);
      }
      latestSundayRef.current = newLatest;
    }
  }, [allSundays, selectedDate]);

  // États pour les retours visuels
  const [isCopiedLink, setIsCopiedLink] = useState(false);
  const [isCopiedReport, setIsCopiedReport] = useState(false);
  const [isCopiedAbsents, setIsCopiedAbsents] = useState(false);

  // Modal d'ajout manuel rapide
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualNom, setManualNom] = useState('');
  const [manualPrenom, setManualPrenom] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualTribeId, setManualTribeId] = useState<TribeId>('ruben');
  const [manualCulte, setManualCulte] = useState<CulteServiceType>('CULTE_1_07H30');
  const [manualStatut, setManualStatut] =
    useState<CultePresenceRecord['statutMembre']>('MEMBRE_REGULIER');
  const [manualNotes, setManualNotes] = useState('');

  // Répertoire unifié de TOUS les membres de l'église (Tribus + Annuaire + Départements + Familles d'Honneur)
  const unifiedMembers = useMemo<UnifiedChurchMember[]>(() => {
    return buildUnifiedChurchDirectory(tribeMembers, allMembers, departments, familleInscriptions);
  }, [tribeMembers, allMembers, departments, familleInscriptions]);

  // Membres filtrés par tribu sélectionnée
  const scopedMembers = useMemo(() => {
    if (selectedTribeFilter === 'TOUTES') return unifiedMembers;
    return unifiedMembers.filter((m) => m.tribeId === selectedTribeFilter);
  }, [unifiedMembers, selectedTribeFilter]);

  // 1. Présences brutes pour la date sélectionnée (pour comptage par culte / visiteurs)
  const datePresences = useMemo(() => {
    return presences.filter((p) => {
      if (p.dateDimanche !== selectedDate) return false;
      if (selectedTribeFilter !== 'TOUTES' && p.tribeId !== selectedTribeFilter) return false;
      return true;
    });
  }, [presences, selectedDate, selectedTribeFilter]);

  // Présences brutes filtrées par culte
  const culteFilteredPresences = useMemo(() => {
    if (selectedCulteFilter === 'TOUS') return datePresences;
    return datePresences.filter((p) => p.culte === selectedCulteFilter);
  }, [datePresences, selectedCulteFilter]);

  // Statut unifié cohérent sur les membres (garantit presents + absents === total)
  const unifiedPresenceStatus = useMemo(() => {
    return computeCompartmentPresence(
      scopedMembers,
      presences,
      selectedDate,
      allSundays,
      selectedCulteFilter
    );
  }, [scopedMembers, presences, selectedDate, allSundays, selectedCulteFilter]);

  // Profils d'assiduité pour tous les membres scopés
  const scopedAssiduityProfiles = useMemo(() => {
    return scopedMembers.map((m) => computeMemberAssiduity(m, presences, allSundays));
  }, [scopedMembers, presences, allSundays]);

  const assiduityById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeMemberAssiduity<UnifiedChurchMember>>>();
    scopedAssiduityProfiles.forEach((profile) => {
      map.set(profile.member.id, profile);
    });
    return map;
  }, [scopedAssiduityProfiles]);

  // Comptages cohérents
  const totalInscrits = scopedMembers.length;
  const totalPresentsMembers = unifiedPresenceStatus.presents.length;
  const totalAbsentsIdentifies = unifiedPresenceStatus.absents.length;
  const tauxPresence = unifiedPresenceStatus.presenceRatio;

  // Présents uniques au 1er culte et au 2ème culte (sur l'effectif) + pointages visiteurs externes
  const countCulte1 = useMemo(
    () => datePresences.filter((p) => p.culte === 'CULTE_1_07H30').length,
    [datePresences]
  );
  const countCulte2 = useMemo(
    () => datePresences.filter((p) => p.culte === 'CULTE_2_10H30').length,
    [datePresences]
  );

  // Membres qui ne viennent plus (2+ dimanches manqués ou jamais pointés)
  const chronicAbsentsList = useMemo(() => {
    return scopedAssiduityProfiles.filter((p) => p.isChronicAbsent);
  }, [scopedAssiduityProfiles]);

  // Tous les membres absents du dimanche (selon le culte et la tribu sélectionnés)
  const allAbsentsList = unifiedPresenceStatus.absents;

  // 2. Calcul détaillé par Tribu (Présents vs Absents — 100% cohérent avec unifiedMembers)
  const tribeStats = useMemo(() => {
    return tribes.map((tribe) => {
      const membersOfTribe = unifiedMembers.filter((m) => m.tribeId === tribe.id);
      const status = computeCompartmentPresence(
        membersOfTribe,
        presences,
        selectedDate,
        allSundays,
        selectedCulteFilter
      );

      const presentsCulte1 = membersOfTribe.filter((m) =>
        isMemberPresentOnSunday(m, selectedDate, presences, 'CULTE_1_07H30')
      ).length;
      const presentsCulte2 = membersOfTribe.filter((m) =>
        isMemberPresentOnSunday(m, selectedDate, presences, 'CULTE_2_10H30')
      ).length;

      // Pointages bruts de la tribu pour affichage détaillé ou suppression éventuelle
      const rawTribeRecords = culteFilteredPresences.filter((p) => {
        if (p.tribeId === tribe.id) return true;
        return membersOfTribe.some((m) => doesPresenceMatchGeneric(p, m));
      });

      return {
        tribe,
        totalMembers: membersOfTribe.length,
        presentsCount: status.presents.length,
        absentsCount: status.absents.length,
        presentsCulte1,
        presentsCulte2,
        rate: status.presenceRatio,
        presentMembers: status.presents,
        matchedRecordsListMap: status.matchedRecordsListMap,
        rawRecords: rawTribeRecords,
        absents: status.absents,
      };
    });
  }, [tribes, unifiedMembers, presences, selectedDate, allSundays, selectedCulteFilter, culteFilteredPresences]);

  const filteredTribeStats = useMemo(() => {
    if (selectedTribeFilter === 'TOUTES') return tribeStats;
    return tribeStats.filter((t) => t.tribe.id === selectedTribeFilter);
  }, [tribeStats, selectedTribeFilter]);

  // Liste filtrée pour la Vue d'Ensemble (Présents + Absents)
  const overviewFilteredMembers = useMemo(() => {
    const q = searchMemberQuery.toLowerCase().trim();
    return scopedMembers
      .filter((member) => {
        const isPresent = unifiedPresenceStatus.matchedRecordsListMap.has(member.id);
        const assid = assiduityById.get(member.id);

        if (overviewStatusFilter === 'PRESENTS' && !isPresent) return false;
        if (overviewStatusFilter === 'ABSENTS' && isPresent) return false;
        if (overviewStatusFilter === 'CHRONIC' && !assid?.isChronicAbsent) return false;

        if (!q) return true;
        const phone = getMemberPhone(member).toLowerCase();
        const tribeObj = tribes.find((t) => t.id === member.tribeId);
        return (
          `${member.prenom} ${member.nom}`.toLowerCase().includes(q) ||
          phone.includes(q) ||
          (member.quartier && member.quartier.toLowerCase().includes(q)) ||
          (tribeObj && tribeObj.name.toLowerCase().includes(q)) ||
          member.departmentNames.some((d) => d.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        // Absents en premier si filtre ALL pour faciliter la prise de contact, ou alphabétique
        const aPresent = unifiedPresenceStatus.matchedRecordsListMap.has(a.id) ? 1 : 0;
        const bPresent = unifiedPresenceStatus.matchedRecordsListMap.has(b.id) ? 1 : 0;
        if (overviewStatusFilter === 'ALL' && aPresent !== bPresent) {
          return aPresent - bPresent;
        }
        return `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`);
      });
  }, [
    scopedMembers,
    unifiedPresenceStatus.matchedRecordsListMap,
    assiduityById,
    overviewStatusFilter,
    searchMemberQuery,
    tribes,
  ]);

  // URL du lien généré pour les membres
  const generatedLink = useMemo(() => {
    const baseUrl = `${window.location.origin}${window.location.pathname}?tab=presence_culte&date=${selectedDate}`;
    if (selectedCulteFilter !== 'TOUS') {
      return `${baseUrl}&culte=${selectedCulteFilter}`;
    }
    return baseUrl;
  }, [selectedDate, selectedCulteFilter]);

  const shareWhatsAppUrl = useMemo(() => {
    const text =
      `🙏 *VASES D'HONNEUR — POINTAGE & CONFIRMATION DES CULTES*\n` +
      `📅 *Dimanche ${formatSundayDateFr(selectedDate)}*\n\n` +
      `Chers Patriarches, Matriarches et Bien-aimés des 12 Tribus,\n` +
      `Merci de confirmer dès maintenant votre présence au culte (1er Culte 07h30 ou 2ème Culte 10h30) en cliquant sur le lien ci-dessous :\n\n` +
      `🔗 *Confirmer ma Présence :*\n${generatedLink}\n\n` +
      `_« Venez, montons à la montagne de l'Éternel... afin qu'il nous enseigne ses voies ! »_`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [selectedDate, generatedLink]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(generatedLink);
    setIsCopiedLink(true);
    setTimeout(() => setIsCopiedLink(false), 2000);
  };

  // Copie de la Synthèse Pastorale pour WhatsApp
  const handleCopyPastoralReport = () => {
    let report = `📊 *SYNTHÈSE PASTORALE DU POINTAGE DOMINICAL*\n`;
    report += `📅 *Dimanche : ${formatSundayDateFr(selectedDate)}*\n\n`;
    report += `🏛️ *PARTICIPATION GLOBALE :*\n`;
    report += `• Effectif Suivi : ${totalInscrits} membres\n`;
    report += `• Membres Présents Confirmés : ${totalPresentsMembers} (${tauxPresence}%)\n`;
    report += `  - ☀️ 1er Culte (07h30) : ${countCulte1} pointages\n`;
    report += `  - 🕊️ 2ème Culte (10h30) : ${countCulte2} pointages\n`;
    report += `• Absents à contacter : ${totalAbsentsIdentifies} membres\n\n`;

    report += `👑 *MOBILISATION DES 12 TRIBUS :*\n`;
    filteredTribeStats.forEach((ts) => {
      report += `• *Tribu ${ts.tribe.name}* : ${ts.presentsCount}/${ts.totalMembers} présents (${ts.rate}%) — [07h30: ${ts.presentsCulte1} | 10h30: ${ts.presentsCulte2}]\n`;
      if (ts.absents.length > 0) {
        report += `  ↳ _Absents (${ts.absents.length}) : ${ts.absents
          .map((a) => `${a.prenom} ${a.nom}${a.numero ? ` (${a.numero})` : ''}`)
          .join(', ')}_\n`;
      }
    });

    report += `\n✍️ *Directives :* Que chaque Patriarche, Berger et Responsable prenne des nouvelles chaleureuses des membres absents pour la gloire de Dieu.`;

    navigator.clipboard.writeText(report);
    setIsCopiedReport(true);
    setTimeout(() => setIsCopiedReport(false), 2500);
  };

  // Copie rapide de la liste des absents à contacter (nom + téléphone)
  const handleCopyAbsentsList = () => {
    const lines = allAbsentsList.map((m, idx) => {
      const tribe = tribes.find((t) => t.id === m.tribeId);
      const phone = getMemberPhone(m) || 'N° non renseigné';
      return `${idx + 1}. ${m.prenom} ${m.nom} — ${phone} (${tribe ? `Tribu ${tribe.name}` : 'Sans tribu'})`;
    });
    const header = `📋 *LISTE DES MEMBRES ABSENTS À CONTACTER — Dimanche ${formatSundayDateFr(selectedDate)} (${allAbsentsList.length})*\n\n`;
    navigator.clipboard.writeText(header + lines.join('\n'));
    setIsCopiedAbsents(true);
    setTimeout(() => setIsCopiedAbsents(false), 2500);
  };

  // Validation manuelle rapide pour un absent (s'il était présent)
  const handleQuickValidatePresence = async (
    member: TribeMember,
    tribe: TribeInfo | undefined,
    culte: CulteServiceType
  ) => {
    const record: CultePresenceRecord = {
      id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateDimanche: selectedDate,
      culte,
      culteLabel: culte === 'CULTE_1_07H30' ? '1er Culte (07h30)' : '2ème Culte (10h30)',
      memberId: member.id,
      nom: member.nom,
      prenom: member.prenom,
      telephone: member.numero || '',
      tribeId: tribe ? tribe.id : member.tribeId || 'ruben',
      tribeName: tribe ? tribe.name : member.tribeId || 'Non assignée',
      quartier: member.quartier,
      statutMembre: member.roleInTribe === 'RESPONSABLE' ? 'RESPONSABLE' : 'MEMBRE_REGULIER',
      confirmeAt: new Date().toISOString(),
      source: 'PASTEUR_MANUEL',
      notes: 'Pointé manuellement par le bureau pastoral',
    };

    await onAddPresence(record);
  };

  // Soumission manuelle d'un fidèle externe
  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualNom.trim() || !manualPrenom.trim() || !manualPhone.trim()) return;

    const tribeObj = tribes.find((t) => t.id === manualTribeId);
    const tribeName = tribeObj ? tribeObj.name : manualTribeId;

    const record: CultePresenceRecord = {
      id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateDimanche: selectedDate,
      culte: manualCulte,
      culteLabel: manualCulte === 'CULTE_1_07H30' ? '1er Culte (07h30)' : '2ème Culte (10h30)',
      nom: manualNom.trim(),
      prenom: manualPrenom.trim(),
      telephone: manualPhone.trim(),
      tribeId: manualTribeId,
      tribeName,
      statutMembre: manualStatut,
      confirmeAt: new Date().toISOString(),
      source: 'PASTEUR_MANUEL',
      notes: manualNotes.trim() ? manualNotes.trim() : undefined,
    };

    await onAddPresence(record);
    setShowManualModal(false);
    setManualNom('');
    setManualPrenom('');
    setManualPhone('');
    setManualNotes('');
  };

  const quickSundayShortcuts = allSundays.slice(0, 3);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 1. Bandeau Générateur de Lien & Partage */}
      <div className="bg-gradient-to-r from-[#0A3D36] via-[#104D44] to-[#0A3D36] rounded-3xl p-6 text-white border border-[#C59A27]/40 shadow-lg space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59A27]/20 border border-[#C59A27]/40 text-[#E5B22F] text-xs font-black uppercase tracking-wider">
              <Share2 className="w-3.5 h-3.5" />
              <span>Générateur de Lien & Supervision Pastorale</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              Pointage des Cultes & Vue d'Ensemble des Fidèles (7h30 & 10h30)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Visualisez en temps réel tous les membres de l'église (Tribus, Annuaire, Départements, Familles d'Honneur), identifiez qui est venu au culte et qui est absent, puis appelez ou relancez en 1 clic.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href={shareWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-md hover:scale-102 active:scale-95 transition-all"
            >
              <Share2 className="w-4 h-4" />
              <span>Partager sur WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLink}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-black flex items-center gap-2 transition-all"
            >
              {isCopiedLink ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4 text-[#E5B22F]" />
              )}
              <span>{isCopiedLink ? 'Lien copié !' : 'Copier le lien'}</span>
            </button>

            {onOpenPublicLink ? (
              <button
                type="button"
                onClick={() =>
                  onOpenPublicLink(
                    selectedDate,
                    selectedCulteFilter === 'TOUS' ? 'CULTE_1_07H30' : selectedCulteFilter
                  )
                }
                className="px-4 py-2.5 rounded-xl bg-[#C59A27] hover:bg-[#b58c21] text-slate-950 text-xs font-black flex items-center gap-2 shadow-sm hover:scale-102 active:scale-95 transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Ouvrir Pointage Membre</span>
              </button>
            ) : (
              <a
                href={generatedLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-[#C59A27] hover:bg-[#b58c21] text-slate-950 text-xs font-black flex items-center gap-2 shadow-sm hover:scale-102 active:scale-95 transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Ouvrir Pointage Membre</span>
              </a>
            )}
          </div>
        </div>

        {/* Aperçu de l'URL */}
        <div className="bg-black/30 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-mono text-slate-300 border border-white/10 overflow-hidden">
          <div className="truncate text-ellipsis">{generatedLink}</div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#E5B22F] shrink-0">
            Actif
          </span>
        </div>
      </div>

      {/* 2. Filtres & Sélection du Dimanche */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          {/* Choix Dimanche & Raccourcis dynamiques */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#C59A27]" />
              <span>Dimanche :</span>
            </span>

            {quickSundayShortcuts.map((sunday, idx) => (
              <button
                key={sunday}
                type="button"
                onClick={() => setSelectedDate(sunday)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedDate === sunday
                    ? 'bg-[#0A3D36] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {formatSundayDateFr(sunday)} {idx === 0 ? '(Récent)' : ''}
              </button>
            ))}

            {/* Date Picker Manuel */}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-black text-slate-800 bg-slate-50 focus:outline-hidden focus:ring-2 focus:ring-[#C59A27]"
            />
          </div>

          {/* Actions Export Pastoral & Pointage Manuel */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAbsentsList}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
              title="Copier les noms et téléphones des absents"
            >
              {isCopiedAbsents ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Phone className="w-3.5 h-3.5 text-rose-600" />
              )}
              <span>{isCopiedAbsents ? 'Liste copiée !' : `Copier Absents (${allAbsentsList.length})`}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPastoralReport}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-2 transition-all"
            >
              {isCopiedReport ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4 text-[#C59A27]" />
              )}
              <span>{isCopiedReport ? 'Synthèse copiée !' : 'Copier Rapport WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0A3D36] hover:bg-[#072722] text-white text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4 text-[#E5B22F]" />
              <span>Pointer Manuellement</span>
            </button>
          </div>
        </div>

        {/* Filtres Cultes & Tribus */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Bascule Cultes : TOUS / 7h30 / 10h30 */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => setSelectedCulteFilter('TOUS')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                selectedCulteFilter === 'TOUS'
                  ? 'bg-white text-[#0A3D36] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tous les Cultes ({datePresences.length})
            </button>

            <button
              type="button"
              onClick={() => setSelectedCulteFilter('CULTE_1_07H30')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
                selectedCulteFilter === 'CULTE_1_07H30'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>☀️ 1er Culte (07h30)</span>
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black">
                {countCulte1}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedCulteFilter('CULTE_2_10H30')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
                selectedCulteFilter === 'CULTE_2_10H30'
                  ? 'bg-white text-indigo-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>🕊️ 2ème Culte (10h30)</span>
              <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-900 text-[10px] font-black">
                {countCulte2}
              </span>
            </button>
          </div>

          {/* Filtre Tribu */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedTribeFilter}
              onChange={(e) => setSelectedTribeFilter(e.target.value as 'TOUTES' | TribeId)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#C59A27]"
            >
              <option value="TOUTES">Toutes les 12 Tribus</option>
              {tribes.map((t) => (
                <option key={t.id} value={t.id}>
                  Tribu {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 3. Statistiques & KPIs Pastoraux Globaux */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 sm:gap-4">
        <div
          onClick={() => {
            setActiveSubTab('overview');
            setOverviewStatusFilter('ALL');
          }}
          className={`rounded-2xl p-4 border shadow-xs space-y-1 cursor-pointer transition-all ${
            activeSubTab === 'overview' && overviewStatusFilter === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white border-slate-200/80 hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>Effectif Global</span>
          </div>
          <div className="text-2xl font-black">{totalInscrits}</div>
          <div className="text-[10px] opacity-70">Tous compartiments</div>
        </div>

        <div
          onClick={() => setActiveSubTab('all_presents')}
          className={`rounded-2xl p-4 border shadow-xs space-y-1 cursor-pointer transition-all ${
            activeSubTab === 'all_presents'
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'bg-emerald-50/30 border-emerald-200/80 text-emerald-950 hover:border-emerald-300'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Membres Présents</span>
          </div>
          <div className="text-2xl font-black">{totalPresentsMembers}</div>
          <div className="text-[10px] opacity-75">Confirmés ce jour</div>
        </div>

        <div
          onClick={() => setActiveSubTab('all_absents')}
          className={`rounded-2xl p-4 border shadow-xs space-y-1 cursor-pointer transition-all ${
            activeSubTab === 'all_absents'
              ? 'bg-rose-700 text-white border-rose-700'
              : 'bg-rose-50/30 border-rose-200/80 text-rose-950 hover:border-rose-300'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
            <UserX className="w-3.5 h-3.5" />
            <span>Membres Absents</span>
          </div>
          <div className="text-2xl font-black">{totalAbsentsIdentifies}</div>
          <div className="text-[10px] opacity-75">À contacter</div>
        </div>

        <div
          onClick={() => setActiveSubTab('chronic_absents')}
          className={`rounded-2xl p-4 border shadow-xs space-y-1 cursor-pointer transition-all ${
            activeSubTab === 'chronic_absents'
              ? 'bg-red-800 text-white border-red-800'
              : 'bg-red-50/70 border-red-300 text-red-900 hover:border-red-400'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
            <span>Ne viennent plus</span>
          </div>
          <div className="text-2xl font-black">{chronicAbsentsList.length}</div>
          <div className="text-[10px] font-bold opacity-75">2+ dimanches manqués</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-amber-200/80 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>1er Culte 07h30</span>
          </div>
          <div className="text-2xl font-black text-amber-800">{countCulte1}</div>
          <div className="text-[10px] text-slate-400">Pointages matin</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-indigo-200/80 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-indigo-800 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
            <span>2ème Culte 10h30</span>
          </div>
          <div className="text-2xl font-black text-indigo-800">{countCulte2}</div>
          <div className="text-[10px] text-slate-400">Pointages célébration</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#C59A27]/40 shadow-xs space-y-1">
          <div className="text-[11px] font-bold text-[#0A3D36] uppercase tracking-wider flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#C59A27]" />
            <span>Taux Présence</span>
          </div>
          <div className="text-2xl font-black text-[#0A3D36]">{tauxPresence}%</div>
          <div className="text-[10px] text-[#C59A27] font-bold">Mobilisation réelle</div>
        </div>
      </div>

      {/* 4. Barre d'Onglets de Suivi Dominical */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('overview')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeSubTab === 'overview'
                ? 'bg-[#0A3D36] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#C59A27]" />
            <span>Vue d'Ensemble (Tous : {totalInscrits})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('tribes')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeSubTab === 'tribes'
                ? 'bg-[#0A3D36] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-[#C59A27]" />
            <span>Par Tribus ({filteredTribeStats.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('all_absents')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeSubTab === 'all_absents'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200'
            }`}
          >
            <UserX className="w-3.5 h-3.5" />
            <span>Absents du Dimanche ({allAbsentsList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('chronic_absents')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeSubTab === 'chronic_absents'
                ? 'bg-red-800 text-white shadow-xs'
                : 'bg-red-50 hover:bg-red-100 text-red-900 border border-red-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
            <span>Ne viennent plus ({chronicAbsentsList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('all_presents')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeSubTab === 'all_presents'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Tous les Pointages ({culteFilteredPresences.length})</span>
          </button>
        </div>

        {/* Recherche globale dans les membres */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchMemberQuery}
            onChange={(e) => setSearchMemberQuery(e.target.value)}
            placeholder="Rechercher nom, tél, quartier..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-[#C59A27] bg-slate-50 focus:bg-white"
          />
        </div>
      </div>

      {/* ===================================================================== */}
      {/* ONGLET 0 : VUE D'ENSEMBLE COMPLÈTE (TOUS LES MEMBRES AU CULTE ET NON) */}
      {/* ===================================================================== */}
      {activeSubTab === 'overview' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-[#0A3D36] flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-[#C59A27]" />
                  <span>
                    Vue d'Ensemble de Tous les Membres • Dimanche {formatSundayDateFr(selectedDate)}
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Liste unifiée des {totalInscrits} membres de l'église : visualisez en un coup d'œil qui était au culte ({totalPresentsMembers}) et qui est absent ({totalAbsentsIdentifies}) avec boutons d'appel et WhatsApp directs.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOverviewStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                    overviewStatusFilter === 'ALL'
                      ? 'bg-[#0A3D36] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Tous ({totalInscrits})
                </button>
                <button
                  type="button"
                  onClick={() => setOverviewStatusFilter('PRESENTS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                    overviewStatusFilter === 'PRESENTS'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  Au culte ({totalPresentsMembers})
                </button>
                <button
                  type="button"
                  onClick={() => setOverviewStatusFilter('ABSENTS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                    overviewStatusFilter === 'ABSENTS'
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  Absents ({totalAbsentsIdentifies})
                </button>
                <button
                  type="button"
                  onClick={() => setOverviewStatusFilter('CHRONIC')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                    overviewStatusFilter === 'CHRONIC'
                      ? 'bg-red-800 text-white'
                      : 'bg-red-50 text-red-900 border border-red-200 hover:bg-red-100'
                  }`}
                >
                  Ne viennent plus ({chronicAbsentsList.length})
                </button>
              </div>
            </div>
          </div>

          {overviewFilteredMembers.length === 0 ? (
            <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-slate-200 space-y-2">
              <Users className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-black text-slate-700">Aucun membre ne correspond à ces critères.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {overviewFilteredMembers.map((member) => {
                const tribe = tribes.find((t) => t.id === member.tribeId);
                const matchedRecords = unifiedPresenceStatus.matchedRecordsListMap.get(member.id) || [];
                const isPresent = matchedRecords.length > 0;
                const assid = assiduityById.get(member.id);
                const isChronic = Boolean(assid?.isChronicAbsent);
                const phone = getMemberPhone(member);
                const cleanDigits = cleanPhoneNumber(phone);

                const whatsappUrl = generatePastoralWhatsAppLink(
                  { prenom: member.prenom, nom: member.nom, numero: phone },
                  tribe ? `Tribu de ${tribe.name}` : 'Église Vases d\'Honneur',
                  isPresent ? 'ENCOURAGEMENT' : isChronic ? 'ABSENT_PROLONGE' : 'DIMANCHE_ABSENT',
                  selectedDate
                );

                return (
                  <div
                    key={member.id}
                    className={`bg-white rounded-3xl p-4 border shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-3 ${
                      isPresent
                        ? 'border-emerald-200/90'
                        : isChronic
                        ? 'border-red-300 ring-1 ring-red-100'
                        : 'border-rose-200/90'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          {member.photoUrl ? (
                            <img
                              src={member.photoUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-2xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-11 h-11 rounded-2xl font-black text-xs flex items-center justify-center shrink-0 ${
                                isPresent
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : isChronic
                                  ? 'bg-red-100 text-red-900'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {member.prenom[0]}
                              {member.nom[0]}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="font-black text-slate-900 text-sm truncate">
                              {member.prenom} {member.nom}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {phone || 'Tél. non renseigné'} {member.quartier ? `• ${member.quartier}` : ''}
                            </div>
                          </div>
                        </div>

                        {isPresent ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black shrink-0 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              {Array.from(new Set(matchedRecords.map((r) => formatCulteShortLabel(r.culte)))).join(' & ')}
                            </span>
                          </span>
                        ) : isChronic ? (
                          <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-900 text-[10px] font-black shrink-0">
                            {assid && assid.consecutiveAbsencesCount > 0
                              ? `Absent ${assid.consecutiveAbsencesCount} dim.`
                              : 'Jamais pointé'}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black shrink-0">
                            Absent
                          </span>
                        )}
                      </div>

                      {/* Badges Tribu & Compartiments */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {tribe && member.hasTribeAssigned ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black text-white"
                            style={{ backgroundColor: tribe.color || '#0A3D36' }}
                          >
                            <span>{tribe.symbol}</span>
                            <span>Tribu {tribe.name}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                            Tribu à confirmer
                          </span>
                        )}

                        {member.departmentNames.slice(0, 2).map((dn) => (
                          <span
                            key={dn}
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200"
                          >
                            {dn}
                          </span>
                        ))}

                        {member.familleIds.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                            Famille d'Honneur
                          </span>
                        )}
                      </div>

                      {!isPresent && assid?.lastPresence && (
                        <div className="text-[11px] text-slate-500">
                          Dernier culte : <strong className="text-slate-700">{formatSundayDateFr(assid.lastPresence.dateDimanche)}</strong>
                        </div>
                      )}
                    </div>

                    {/* Actions Directes de Contact & Pointage */}
                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 flex-1">
                        {cleanDigits ? (
                          <>
                            <a
                              href={`tel:${phone.replace(/\s+/g, '')}`}
                              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                              title={`Appeler ${member.prenom}`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                            <a
                              href={whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`flex-1 py-1.5 px-2.5 rounded-xl text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-all ${
                                isPresent
                                  ? 'bg-[#0A3D36] hover:bg-[#135E54]'
                                  : 'bg-emerald-600 hover:bg-emerald-700'
                              }`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{isPresent ? 'Encourager' : 'Contacter (WhatsApp)'}</span>
                            </a>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Aucun numéro enregistré</span>
                        )}
                      </div>

                      {!isPresent && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleQuickValidatePresence(member, tribe, 'CULTE_1_07H30')}
                            className="px-2 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-black transition-all"
                            title="Pointer présent au 1er culte (07h30)"
                          >
                            + 07h30
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickValidatePresence(member, tribe, 'CULTE_2_10H30')}
                            className="px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[10px] font-black transition-all"
                            title="Pointer présent au 2ème culte (10h30)"
                          >
                            + 10h30
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* ONGLET 1 : DÉNOTATION PAR TRIBU                                       */}
      {/* ===================================================================== */}
      {activeSubTab === 'tribes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#0A3D36] uppercase tracking-wider">
                <Crown className="w-4 h-4 text-[#C59A27]" />
                <span>Dénotation de Présence par Tribu ({filteredTribeStats.length} tribus)</span>
              </div>
              <p className="text-xs text-slate-500">
                Pour chaque tribu, visualisez instantanément qui est venu (07h30 et 10h30) et qui ne s'est pas encore présenté.
              </p>
            </div>
          </div>

          {/* Grille des Tribus */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredTribeStats.map(
              ({
                tribe,
                totalMembers,
                presentsCount,
                absentsCount,
                presentsCulte1,
                presentsCulte2,
                rate,
                presentMembers,
                matchedRecordsListMap,
                absents,
              }) => {
                const q = searchMemberQuery.toLowerCase().trim();
                const filteredPresentMembers = presentMembers.filter(
                  (m) =>
                    !q ||
                    `${m.prenom} ${m.nom}`.toLowerCase().includes(q) ||
                    getMemberPhone(m).includes(q)
                );
                const filteredAbsents = absents.filter(
                  (a) =>
                    !q ||
                    `${a.prenom} ${a.nom}`.toLowerCase().includes(q) ||
                    getMemberPhone(a).includes(q)
                );

                const leaderDisplay = tribe.leader
                  ? `${tribe.leader.title} ${tribe.leader.prenom} ${tribe.leader.nom}`
                  : 'À désigner';

                return (
                  <div
                    key={tribe.id}
                    className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between"
                  >
                    {/* Entête de la Tribu */}
                    <div className="p-5 border-b border-slate-100 bg-slate-50/50 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-black text-xs shadow-xs"
                            style={{ backgroundColor: tribe.color || '#0A3D36' }}
                          >
                            {tribe.symbol}
                          </div>
                          <div>
                            <h3 className="text-base font-black text-slate-900">Tribu {tribe.name}</h3>
                            <p className="text-xs text-slate-500">
                              Responsable : <span className="font-bold text-slate-700">{leaderDisplay}</span>
                            </p>
                          </div>
                        </div>

                        {/* Jauge et Taux */}
                        <div className="text-right">
                          <div
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black"
                            style={{
                              backgroundColor:
                                rate >= 70 ? '#ECFDF5' : rate >= 40 ? '#FFFBEB' : '#FEF2F2',
                              color: rate >= 70 ? '#047857' : rate >= 40 ? '#B45309' : '#B91C1C',
                            }}
                          >
                            <span>{rate}%</span>
                          </div>
                          <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                            {presentsCount} / {totalMembers} présents
                          </div>
                        </div>
                      </div>

                      {/* Barre de Progression */}
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${rate}%`,
                            backgroundColor: tribe.color || '#0A3D36',
                          }}
                        />
                      </div>

                      {/* Détail par Culte (7h30 et 10h30) */}
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 pt-1">
                        <span className="flex items-center gap-1 text-amber-800">
                          <span>☀️ 1er Culte (07h30) :</span>
                          <strong className="text-slate-900">{presentsCulte1}</strong>
                        </span>
                        <span className="flex items-center gap-1 text-indigo-800">
                          <span>🕊️ 2ème Culte (10h30) :</span>
                          <strong className="text-slate-900">{presentsCulte2}</strong>
                        </span>
                        <span className="flex items-center gap-1 text-rose-700">
                          <span>❌ Absents :</span>
                          <strong className="text-rose-700">{absentsCount}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Corps : Liste des Présents et des Absents */}
                    <div className="p-5 space-y-4 flex-1">
                      {/* SOUS-SECTION 1 : CEUX QUI SONT VENUS (PRÉSENTS) */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-black text-emerald-800">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>Ceux qui sont venus ({filteredPresentMembers.length})</span>
                          </span>
                        </div>

                        {filteredPresentMembers.length === 0 ? (
                          <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400">
                            Aucun membre n'a encore confirmé pour ce filtre.
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden bg-[#FBFDFB]">
                            {filteredPresentMembers.map((presentMember) => {
                              const recs = matchedRecordsListMap.get(presentMember.id) || [];
                              const primaryRec = recs[0];
                              return (
                                <div
                                  key={presentMember.id}
                                  className="p-3 flex items-center justify-between gap-3 hover:bg-emerald-50/40 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black flex items-center justify-center shrink-0">
                                      {presentMember.prenom[0]}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs font-black text-slate-900 truncate">
                                        {presentMember.prenom} {presentMember.nom}
                                      </div>
                                      <div className="text-[10px] text-slate-500 truncate">
                                        {getMemberPhone(presentMember)}{' '}
                                        {presentMember.quartier ? `• ${presentMember.quartier}` : ''}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {recs.map((rec) => (
                                      <span
                                        key={rec.id}
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                          rec.culte === 'CULTE_1_07H30'
                                            ? 'bg-amber-100 text-amber-900'
                                            : 'bg-indigo-100 text-indigo-900'
                                        }`}
                                      >
                                        {formatCulteShortLabel(rec.culte)}
                                      </span>
                                    ))}

                                    {onDeletePresence && primaryRec && (
                                      <button
                                        type="button"
                                        onClick={() => onDeletePresence(primaryRec.id)}
                                        className="text-slate-300 hover:text-red-500 p-1 transition-colors"
                                        title="Retirer ce pointage"
                                      >
                                        ×
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* SOUS-SECTION 2 : CEUX QUI NE SONT PAS VENUS (ABSENTS) */}
                      <div className="space-y-2.5 pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between text-xs font-black text-rose-800">
                          <span className="flex items-center gap-1.5">
                            <XCircle className="w-4 h-4 text-rose-600" />
                            <span>Ceux qui ne sont pas venus ({filteredAbsents.length})</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            À contacter
                          </span>
                        </div>

                        {filteredAbsents.length === 0 ? (
                          <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/50 text-center text-xs text-emerald-800 font-bold flex items-center justify-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#C59A27]" />
                            <span>Gloire à Dieu ! 100% des membres de cette tribu sont présents.</span>
                          </div>
                        ) : (
                          <div className="divide-y divide-rose-100/60 border border-rose-100 rounded-2xl overflow-hidden bg-rose-50/20">
                            {filteredAbsents.map((absent) => {
                              const phone = getMemberPhone(absent);
                              const cleanDigits = cleanPhoneNumber(phone);
                              const whatsappUrl = generatePastoralWhatsAppLink(
                                { prenom: absent.prenom, nom: absent.nom, numero: phone },
                                `Tribu de ${tribe.name}`,
                                'DIMANCHE_ABSENT',
                                selectedDate
                              );
                              return (
                                <div
                                  key={absent.id}
                                  className="p-3 flex items-center justify-between gap-3 hover:bg-rose-50/60 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {absent.photoUrl ? (
                                      <img
                                        src={absent.photoUrl}
                                        alt=""
                                        referrerPolicy="no-referrer"
                                        className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                                      />
                                    ) : (
                                      <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 text-xs font-black flex items-center justify-center shrink-0">
                                        {absent.prenom[0]}
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="text-xs font-black text-slate-900 truncate">
                                        {absent.prenom} {absent.nom}
                                      </div>
                                      <div className="text-[10px] text-slate-500 truncate">
                                        {phone || 'Tél. manquant'} {absent.quartier ? `• ${absent.quartier}` : ''}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Actions Pastorales pour l'Absent */}
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {cleanDigits && (
                                      <>
                                        <a
                                          href={`tel:${phone.replace(/\s+/g, '')}`}
                                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                          title="Appeler"
                                        >
                                          <Phone className="w-3 h-3" />
                                        </a>
                                        <a
                                          href={whatsappUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black flex items-center gap-1 shadow-xs transition-all"
                                          title="Envoyer message pastoral WhatsApp"
                                        >
                                          <MessageSquare className="w-3 h-3" />
                                          <span>Relancer</span>
                                        </a>
                                      </>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleQuickValidatePresence(
                                          absent,
                                          tribe,
                                          selectedCulteFilter === 'CULTE_2_10H30'
                                            ? 'CULTE_2_10H30'
                                            : 'CULTE_1_07H30'
                                        )
                                      }
                                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold transition-all"
                                      title="Pointer comme présent en salle"
                                    >
                                      + Présent
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ONGLET 2 : TOUS LES ABSENTS DU DIMANCHE                               */}
      {/* ===================================================================== */}
      {activeSubTab === 'all_absents' && (
        <div className="space-y-4">
          <div className="bg-rose-50/60 border border-rose-200 rounded-3xl p-5 sm:p-6 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 text-rose-900 font-black text-base">
                <UserX className="w-5 h-5 text-rose-600" />
                <span>
                  Tous les Membres Absents du Dimanche {formatSundayDateFr(selectedDate)} ({allAbsentsList.length})
                </span>
              </div>
              <span className="text-xs bg-rose-200/80 text-rose-900 font-bold px-3 py-1 rounded-full">
                À contacter & visiter en priorité
              </span>
            </div>
            <p className="text-xs text-rose-800">
              Ces membres inscrits ne se sont pas enregistrés au(x) culte(s) sélectionné(s) pour ce dimanche. Vous pouvez les appeler ou leur envoyer un message de bienveillance pastorale sur WhatsApp.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allAbsentsList
              .filter((m) => {
                const q = searchMemberQuery.toLowerCase().trim();
                const phone = getMemberPhone(m);
                return (
                  !q ||
                  `${m.prenom} ${m.nom}`.toLowerCase().includes(q) ||
                  phone.includes(q) ||
                  (m.quartier && m.quartier.toLowerCase().includes(q))
                );
              })
              .map((member) => {
                const tribe = tribes.find((t) => t.id === member.tribeId);
                const phone = getMemberPhone(member);
                const cleanDigits = cleanPhoneNumber(phone);
                const whatsappUrl = generatePastoralWhatsAppLink(
                  { prenom: member.prenom, nom: member.nom, numero: phone },
                  tribe && member.hasTribeAssigned ? `Tribu de ${tribe.name}` : 'Église Vases d\'Honneur',
                  'DIMANCHE_ABSENT',
                  selectedDate
                );

                return (
                  <div
                    key={member.id}
                    className="bg-white rounded-2xl border border-rose-200/80 p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      {member.photoUrl ? (
                        <img
                          src={member.photoUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover border-2 border-rose-100 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-rose-100 text-rose-800 font-black text-sm flex items-center justify-center shrink-0">
                          {member.prenom[0]}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-slate-900 text-sm truncate">
                          {member.prenom} {member.nom}
                        </div>
                        <div className="text-xs text-slate-500 truncate flex items-center gap-1">
                          <span>{phone || 'Tél. non renseigné'}</span>
                          {member.quartier && <span>• {member.quartier}</span>}
                        </div>
                        {tribe && member.hasTribeAssigned && (
                          <div
                            className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md text-[10px] font-black text-white"
                            style={{ backgroundColor: tribe.color || '#0A3D36' }}
                          >
                            <span>{tribe.symbol}</span>
                            <span>Tribu {tribe.name}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                      {cleanDigits ? (
                        <>
                          <a
                            href={`tel:${phone.replace(/\s+/g, '')}`}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            title="Appeler par téléphone"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-all"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Prendre des nouvelles</span>
                          </a>
                        </>
                      ) : (
                        <span className="flex-1 text-[11px] text-slate-400 italic">Aucun n° disponible</span>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleQuickValidatePresence(
                            member,
                            tribe,
                            selectedCulteFilter === 'CULTE_2_10H30' ? 'CULTE_2_10H30' : 'CULTE_1_07H30'
                          )
                        }
                        className="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all"
                        title="Pointer présent"
                      >
                        + Présent
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ONGLET 3 : MEMBRES QUI NE VIENNENT PLUS DEPUIS UN MOMENT              */}
      {/* ===================================================================== */}
      {activeSubTab === 'chronic_absents' && (
        <div className="space-y-4">
          <div className="bg-red-50 border border-red-300 rounded-3xl p-5 sm:p-6 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 text-red-950 font-black text-base">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span>Brebis qui ne viennent plus depuis un moment ({chronicAbsentsList.length})</span>
              </div>
              <span className="text-xs bg-red-200 text-red-900 font-black px-3 py-1 rounded-full">
                Attention Pastorale Requise (2+ dimanches sans présence)
              </span>
            </div>
            <p className="text-xs text-red-800">
              « Quel homme d'entre vous, s'il a cent brebis, et qu'il en perde une, ne laisse les quatre-vingt-dix-neuf dans le désert pour aller après celle qui est perdue, jusqu'à ce qu'il la retrouve ? » (Luc 15:4).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {chronicAbsentsList
              .filter((p) => {
                const q = searchMemberQuery.toLowerCase().trim();
                const phone = getMemberPhone(p.member);
                return (
                  !q ||
                  `${p.member.prenom} ${p.member.nom}`.toLowerCase().includes(q) ||
                  phone.includes(q) ||
                  (p.member.quartier && p.member.quartier.toLowerCase().includes(q))
                );
              })
              .map(({ member, consecutiveAbsencesCount, lastPresence, totalPresencesCount }) => {
                const tribe = tribes.find((t) => t.id === member.tribeId);
                const phone = getMemberPhone(member);
                const cleanDigits = cleanPhoneNumber(phone);
                const whatsappUrl = generatePastoralWhatsAppLink(
                  { prenom: member.prenom, nom: member.nom, numero: phone },
                  tribe && member.hasTribeAssigned ? `Tribu de ${tribe.name}` : 'Église Vases d\'Honneur',
                  'ABSENT_PROLONGE',
                  selectedDate
                );

                return (
                  <div
                    key={member.id}
                    className="bg-white rounded-3xl border-2 border-red-300 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      {member.photoUrl ? (
                        <img
                          src={member.photoUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border-2 border-red-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-red-100 text-red-800 font-black text-sm flex items-center justify-center shrink-0">
                          {member.prenom[0]}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-slate-900 text-sm truncate">
                          {member.prenom} {member.nom}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {phone || 'Tél. manquant'} {member.quartier ? `• ${member.quartier}` : ''}
                        </div>
                        {tribe && member.hasTribeAssigned && (
                          <div
                            className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md text-[10px] font-black text-white"
                            style={{ backgroundColor: tribe.color || '#0A3D36' }}
                          >
                            <span>{tribe.symbol}</span>
                            <span>Tribu {tribe.name}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-red-50/80 rounded-2xl p-3 border border-red-200 space-y-1">
                      <div className="text-xs font-bold text-red-900 flex items-center justify-between">
                        <span>Statut d'assiduité :</span>
                        <span className="font-black text-red-700 bg-red-200 px-2 py-0.5 rounded-md">
                          {totalPresencesCount === 0
                            ? 'Jamais pointé'
                            : `${consecutiveAbsencesCount} dimanche(s) manqué(s)`}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Dernier culte assisté :{' '}
                        <strong className="text-slate-800">
                          {lastPresence ? formatSundayDateFr(lastPresence.dateDimanche) : 'Aucun enregistré'}
                        </strong>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                      {cleanDigits ? (
                        <>
                          <a
                            href={`tel:${phone.replace(/\s+/g, '')}`}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            title="Appeler par téléphone"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-all"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Prendre des nouvelles</span>
                          </a>
                        </>
                      ) : (
                        <span className="flex-1 text-[11px] text-slate-400 italic">Aucun n° disponible</span>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleQuickValidatePresence(
                            member,
                            tribe,
                            selectedCulteFilter === 'CULTE_2_10H30' ? 'CULTE_2_10H30' : 'CULTE_1_07H30'
                          )
                        }
                        className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all"
                        title="Pointer présent"
                      >
                        + Présent
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ONGLET 4 : TOUS LES POINTAGES ENREGISTRÉS                             */}
      {/* ===================================================================== */}
      {activeSubTab === 'all_presents' && (
        <div className="space-y-4">
          <div className="bg-emerald-50/60 border border-emerald-200 rounded-3xl p-5 sm:p-6 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 text-emerald-950 font-black text-base">
                <UserCheck className="w-5 h-5 text-emerald-600" />
                <span>
                  Tous les Pointages du Dimanche {formatSundayDateFr(selectedDate)} ({culteFilteredPresences.length} pointage{culteFilteredPresences.length > 1 ? 's' : ''} • {totalPresentsMembers} membres uniques)
                </span>
              </div>
              <span className="text-xs bg-emerald-200 text-emerald-900 font-black px-3 py-1 rounded-full">
                Présences confirmées
              </span>
            </div>
            <p className="text-xs text-emerald-800">
              Liste complète des fiches de présence enregistrées (y compris visiteurs et personnes ayant assisté aux deux cultes).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {culteFilteredPresences
              .filter((p) => {
                const q = searchMemberQuery.toLowerCase().trim();
                return !q || `${p.prenom} ${p.nom}`.toLowerCase().includes(q) || p.telephone.includes(q);
              })
              .map((presence) => {
                const tribe = tribes.find((t) => t.id === presence.tribeId);
                return (
                  <div
                    key={presence.id}
                    className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-black text-sm flex items-center justify-center shrink-0">
                        {presence.prenom[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-slate-900 text-sm truncate">
                          {presence.prenom} {presence.nom}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{presence.telephone}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {presence.culte === 'CULTE_1_07H30' ? 'Culte 1 (07h30)' : 'Culte 2 (10h30)'}
                          </span>
                          {tribe && (
                            <span className="text-[10px] text-slate-600 font-bold truncate">
                              • Tribu {tribe.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {onDeletePresence && (
                      <button
                        type="button"
                        onClick={() => onDeletePresence(presence.id)}
                        className="text-slate-300 hover:text-rose-600 p-2 text-xs font-bold transition-all"
                        title="Supprimer ce pointage"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* 5. MODAL D'AJOUT MANUEL D'UN FIDÈLE */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-[#C59A27]/30 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-slate-900 font-black text-base">
                <Plus className="w-5 h-5 text-[#C59A27]" />
                <span>Pointer un Fidèle Manuellement</span>
              </div>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="text-slate-400 hover:text-slate-700 text-xl font-bold p-1"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitManual} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Prénom</label>
                  <input
                    type="text"
                    required
                    value={manualPrenom}
                    onChange={(e) => setManualPrenom(e.target.value)}
                    placeholder="Prénom"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nom</label>
                  <input
                    type="text"
                    required
                    value={manualNom}
                    onChange={(e) => setManualNom(e.target.value)}
                    placeholder="Nom"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Téléphone</label>
                  <input
                    type="tel"
                    required
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                    placeholder="+225 07 00 00 00 00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tribu</label>
                  <select
                    value={manualTribeId}
                    onChange={(e) => setManualTribeId(e.target.value as TribeId)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    {tribes.map((t) => (
                      <option key={t.id} value={t.id}>
                        Tribu {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Culte Confirmé</label>
                  <select
                    value={manualCulte}
                    onChange={(e) => setManualCulte(e.target.value as CulteServiceType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    <option value="CULTE_1_07H30">1er Culte (07h30)</option>
                    <option value="CULTE_2_10H30">2ème Culte (10h30)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Statut</label>
                  <select
                    value={manualStatut}
                    onChange={(e) =>
                      setManualStatut(e.target.value as CultePresenceRecord['statutMembre'])
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white"
                  >
                    <option value="MEMBRE_REGULIER">Membre Régulier</option>
                    <option value="RESPONSABLE">Responsable / Patriarche</option>
                    <option value="OUVRIER">Ouvrier</option>
                    <option value="NOUVEAU_CONVERTI">Nouveau Converti</option>
                    <option value="VISITEUR">Visiteur</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes pastorales</label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Ex: Arrivé en retard, requiert visite..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0A3D36] hover:bg-[#072722] text-white text-xs font-black shadow-md transition-all"
                >
                  Enregistrer la Présence
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
