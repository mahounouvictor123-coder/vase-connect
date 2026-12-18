import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Mail,
  User,
  Crown,
  Briefcase,
  MapPin,
  Home,
  Church,
  ArrowRight,
  ShieldCheck,
  Phone,
  X,
  Check,
  Layers,
  AlertCircle,
  Compass,
  Calendar,
  Heart,
  KeyRound,
  Smartphone,
  Shield,
  Search,
  Users,
  Filter,
  BadgeCheck,
  Lock,
} from 'lucide-react';
import {
  UserProfile,
  TribeId,
  InfluenceGateId,
  FamilleHonneur,
  DepartmentItem,
  TribeInfo,
  PastorDelegation,
  DelegationPortionType,
} from '../types';
import { INITIAL_TRIBES } from '../data/tribesData';
import { INITIAL_DEPARTMENTS_DATA } from '../data/departmentsData';
import { INITIAL_FAMILLES_HONNEUR } from '../data/famillesHonneurData';
import { INFLUENCE_GATES } from '../data/influenceGatesData';
import {
  detectInfluenceGate,
  matchFamilleHonneur,
  GRAND_COTONOU_QUARTIERS,
} from '../utils/memberAffiliationUtils';
import { RegisterAffiliationData } from './AuthModal';
import {
  getPastorDelegations,
  savePastorDelegations,
  generateRandomAccessCode,
} from '../data/pastorDelegationsData';
import { PASTORAL_ACCESS_PASSCODE, PASTOR_USER_PROFILE } from '../data/pastorData';
import { getPastorCustomPasscode } from '../data/leadershipData';
import { AddToHomeScreenModal } from './common/AddToHomeScreenModal';
import { PhotoUploader } from './common/PhotoUploader';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InviteWelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: UserProfile) => void;
  onRegisterMember?: (
    user: UserProfile,
    affiliation: RegisterAffiliationData
  ) => void;
  onActivateDelegation?: (delegation: PastorDelegation) => void;
  initialDelegation?: PastorDelegation | null;
  initialTab?: 'PASTEUR' | 'RESPONSABLE' | 'MEMBRE';
  onOpenAddToHomeScreen?: () => void;
  defaultEmail?: string;
  tribes?: TribeInfo[];
  departments?: DepartmentItem[];
  famillesHonneur?: FamilleHonneur[];
}

export type ResponsableCategory =
  | 'ALL'
  | 'ASSISTANT_PASTEUR'
  | 'DEPARTEMENT'
  | 'TRIBU'
  | 'FAMILLE'
  | 'PRESENCES'
  | 'COEUR'
  | 'CODE';

export interface ResponsableDirectoryItem {
  id: string;
  type: DelegationPortionType;
  category: ResponsableCategory;
  categoryBadge: string;
  title: string;
  roleName: string;
  holderName: string;
  phone: string;
  email?: string;
  description: string;
  defaultOnglets: string[];
  defaultPastorPortions: (
    | 'inbox'
    | 'cultes'
    | 'templates'
    | 'speciaux'
    | 'presences'
    | 'membres'
    | 'responsables'
    | 'cloisonnement'
  )[];
  prefixCode: string;
  gradient: string;
  icon: any;
  associatedDeptId?: string;
  supervisedDeptIds?: string[];
  associatedTribeId?: TribeId;
  associatedQuartier?: string;
}

export const InviteWelcomeModal: React.FC<InviteWelcomeModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onRegisterMember,
  onActivateDelegation,
  initialDelegation,
  initialTab,
  onOpenAddToHomeScreen,
  defaultEmail = 'siloestore44@gmail.com',
  tribes = INITIAL_TRIBES,
  departments = INITIAL_DEPARTMENTS_DATA,
  famillesHonneur = INITIAL_FAMILLES_HONNEUR,
}) => {
  // Choix initial : 'PASTEUR', 'RESPONSABLE' ou 'MEMBRE'
  const [profileType, setProfileType] = useState<'PASTEUR' | 'RESPONSABLE' | 'MEMBRE'>(() => {
    if (initialTab) return initialTab;
    if (initialDelegation && initialDelegation.typePortion !== 'MEMBRE') {
      return 'RESPONSABLE';
    }
    return 'MEMBRE';
  });

  const [pastorCodeInput, setPastorCodeInput] = useState('');
  const [pastorPhotoUrl, setPastorPhotoUrl] = useState(PASTOR_USER_PROFILE.photoUrl);
  const [showAddToHomeScreen, setShowAddToHomeScreen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome !== 'unavailable') return;
    }
    if (onOpenAddToHomeScreen) onOpenAddToHomeScreen();
    else setShowAddToHomeScreen(true);
  };

  useEffect(() => {
    if (isOpen && initialTab) {
      setProfileType(initialTab);
    }
  }, [isOpen, initialTab]);

  // ==========================================
  // 1. ÉTAT DU MEMBRE (Nom, Prénom, Département, Tribu, Quartier)
  // ==========================================
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('+229 97 00 11 22');
  const [email, setEmail] = useState(defaultEmail);
  const [profession, setProfession] = useState('Fidèle Vases d’Honneur');
  const [selectedTribe, setSelectedTribe] = useState<TribeId>('juda');
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([
    departments[0]?.id || 'communication',
  ]);
  const [deptSearchQuery, setDeptSearchQuery] = useState('');
  const [quartier, setQuartier] = useState('Fidjrossè Plage / Akogbato');
  const [customQuartier, setCustomQuartier] = useState('');
  const [memberPhotoUrl, setMemberPhotoUrl] = useState('');

  // ==========================================
  // 2. ÉTAT DE LA FENÊTRE DES DIVERS RESPONSABLES
  // ==========================================
  const [respSearchQuery, setRespSearchQuery] = useState('');
  const [selectedRespCategory, setSelectedRespCategory] = useState<ResponsableCategory>('ALL');
  const [selectedRespId, setSelectedRespId] = useState<string>('resp-presences');

  // Données du responsable sélectionné pour confirmation / édition
  const [respFirstName, setRespFirstName] = useState('');
  const [respLastName, setRespLastName] = useState('');
  const [respPhone, setRespPhone] = useState('');
  const [respCodeAcces, setRespCodeAcces] = useState('');
  const [respPhotoUrl, setRespPhotoUrl] = useState('');
  const [apSupervisedDeptIds, setApSupervisedDeptIds] = useState<string[]>([]);

  // Synchronisation avec initialDelegation si injecté depuis l'URL
  useEffect(() => {
    if (initialDelegation) {
      if (initialDelegation.typePortion === 'MEMBRE') {
        setProfileType('MEMBRE');
      } else {
        setProfileType('RESPONSABLE');
        if (initialDelegation.codeAccesCourt) {
          setRespCodeAcces(initialDelegation.codeAccesCourt);
        }
        if (initialDelegation.nomBeneficiaire) {
          const parts = initialDelegation.nomBeneficiaire.split(' ');
          setRespFirstName(parts[0] || '');
          setRespLastName(parts.slice(1).join(' ') || '');
        }
        if (initialDelegation.telephoneBeneficiaire) {
          setRespPhone(initialDelegation.telephoneBeneficiaire);
        }
      }
    }
  }, [initialDelegation]);

  // CONSTRUCTION DU DIRECTOIRE COMPLET DES DIVERS RESPONSABLES (AP + DÉPARTEMENTS + TRIBUS + FAMILLES...)
  const allResponsables = useMemo<ResponsableDirectoryItem[]>(() => {
    const list: ResponsableDirectoryItem[] = [];

    // 0. Assistants Pasteurs (AP) — Coiffent les Responsables de Départements
    const matchDeptsByKeywords = (keywords: string[]) =>
      departments
        .filter((d) =>
          keywords.some(
            (kw) =>
              d.id.toLowerCase().includes(kw) ||
              d.name.toLowerCase().includes(kw)
          )
        )
        .map((d) => d.id);

    list.push(
      {
        id: 'resp-ap-louange-medias',
        type: 'ASSISTANT_PASTEUR',
        category: 'ASSISTANT_PASTEUR',
        categoryBadge: 'Assistant Pasteur (AP)',
        title: 'Assistant Pasteur (AP) — Pôle Louange, Médias & Arts',
        roleName: 'Assistant Pasteur (AP) • Supervision Louange & Médias',
        holderName: 'Assistant Pasteur Pôle Louange & Médias',
        phone: '+229 97 11 66 01',
        email: 'ap.louange@vasesconnect.org',
        description:
          'Coiffe les responsables des départements Chorale, Louange, Communication, Digital & Régie audiovisuelle.',
        defaultOnglets: ['departements', 'presence_culte', 'pastor', 'accueil'],
        defaultPastorPortions: ['templates', 'presences', 'inbox', 'membres'],
        prefixCode: 'VC-AP',
        gradient: 'from-indigo-700 via-[#0A3D36] to-slate-900',
        icon: Shield,
        supervisedDeptIds: matchDeptsByKeywords(['chantre', 'louange', 'chorale', 'com', 'digital', 'media', 'art']),
      },
      {
        id: 'resp-ap-intercession-accueil',
        type: 'ASSISTANT_PASTEUR',
        category: 'ASSISTANT_PASTEUR',
        categoryBadge: 'Assistant Pasteur (AP)',
        title: 'Assistant Pasteur (AP) — Pôle Intercession, Accueil & Protocole',
        roleName: 'Assistant Pasteur (AP) • Supervision Intercession & Accueil',
        holderName: 'Assistant Pasteur Pôle Intercession & Protocole',
        phone: '+229 97 11 66 02',
        email: 'ap.intercession@vasesconnect.org',
        description:
          'Coiffe les responsables des départements Intercession, Prière, Accueil, Protocole, Ordre & Service du Sanctuaire.',
        defaultOnglets: ['departements', 'presence_culte', 'pastor', 'accueil'],
        defaultPastorPortions: ['templates', 'presences', 'inbox', 'membres'],
        prefixCode: 'VC-AP',
        gradient: 'from-indigo-700 via-[#0A3D36] to-slate-900',
        icon: Shield,
        supervisedDeptIds: matchDeptsByKeywords(['intercess', 'priere', 'accueil', 'protocol', 'ordre', 'secur']),
      },
      {
        id: 'resp-ap-jeunesse-education',
        type: 'ASSISTANT_PASTEUR',
        category: 'ASSISTANT_PASTEUR',
        categoryBadge: 'Assistant Pasteur (AP)',
        title: 'Assistant Pasteur (AP) — Pôle Jeunesse, Éducation & Familles',
        roleName: 'Assistant Pasteur (AP) • Supervision Jeunesse & Éducation',
        holderName: 'Assistant Pasteur Pôle Jeunesse & Éducation',
        phone: '+229 97 11 66 03',
        email: 'ap.jeunesse@vasesconnect.org',
        description:
          'Coiffe les responsables des départements Jeunesse, Bloom/Enfants, Académie, Couples & Formation Biblique.',
        defaultOnglets: ['departements', 'presence_culte', 'pastor', 'accueil'],
        defaultPastorPortions: ['templates', 'presences', 'inbox', 'membres'],
        prefixCode: 'VC-AP',
        gradient: 'from-indigo-700 via-[#0A3D36] to-slate-900',
        icon: Shield,
        supervisedDeptIds: matchDeptsByKeywords(['jeunesse', 'enfant', 'bloom', 'academie', 'ecole', 'couple', 'femme', 'homme']),
      },
      {
        id: 'resp-ap-evangelisation-social',
        type: 'ASSISTANT_PASTEUR',
        category: 'ASSISTANT_PASTEUR',
        categoryBadge: 'Assistant Pasteur (AP)',
        title: 'Assistant Pasteur (AP) — Pôle Évangélisation, Missions & Social',
        roleName: 'Assistant Pasteur (AP) • Supervision Évangélisation & Social',
        holderName: 'Assistant Pasteur Pôle Évangélisation & Social',
        phone: '+229 97 11 66 04',
        email: 'ap.missions@vasesconnect.org',
        description:
          'Coiffe les responsables des départements Évangélisation, Missions, Cœur d’Honneur, Diaconie & Projets.',
        defaultOnglets: ['departements', 'presence_culte', 'pastor', 'accueil'],
        defaultPastorPortions: ['templates', 'presences', 'inbox', 'membres'],
        prefixCode: 'VC-AP',
        gradient: 'from-indigo-700 via-[#0A3D36] to-slate-900',
        icon: Shield,
        supervisedDeptIds: matchDeptsByKeywords(['evang', 'mission', 'coeur', 'social', 'diacon', 'projet']),
      },
      {
        id: 'resp-ap-coordinateur',
        type: 'ASSISTANT_PASTEUR',
        category: 'ASSISTANT_PASTEUR',
        categoryBadge: 'Assistant Pasteur (AP)',
        title: 'Assistant Pasteur (AP) — Coordination Générale des Départements',
        roleName: 'Assistant Pasteur (AP) • Directoire Général des Départements',
        holderName: 'Assistant Pasteur Coordinateur',
        phone: '+229 97 00 66 66',
        email: 'ap.coordination@vasesconnect.org',
        description:
          'Coiffe et coordonne l’ensemble des Responsables de Départements auprès du Pasteur Samuel YOMO.',
        defaultOnglets: ['departements', 'presence_culte', 'pastor', 'accueil'],
        defaultPastorPortions: ['templates', 'presences', 'inbox', 'membres'],
        prefixCode: 'VC-AP',
        gradient: 'from-indigo-800 via-[#0A3D36] to-amber-900',
        icon: Crown,
        supervisedDeptIds: departments.slice(0, 6).map((d) => d.id),
      }
    );

    // A. Responsable du Pointage des Présences au Culte
    list.push({
      id: 'resp-presences',
      type: 'RESPONSABLE_PRESENCES',
      category: 'PRESENCES',
      categoryBadge: 'Cultes & Présences',
      title: 'Responsable du Pointage des Présences au Culte',
      roleName: 'Responsable du Pointage des Présences au Culte',
      holderName: 'Équipe Pastorale des Cultes',
      phone: '+229 97 00 77 22',
      email: 'presences@vasesdhonneur.org',
      description: 'Pointage dominical en direct (7h30 & 10h30), comptage des fidèles et bilans pastoraux.',
      defaultOnglets: ['presence_culte', 'pastor'],
      defaultPastorPortions: ['presences', 'cultes'],
      prefixCode: 'VC-PRES',
      gradient: 'from-emerald-600 to-teal-700',
      icon: Calendar,
    });

    // B. Responsable Cœur d'Honneur (Diaconie & Social)
    list.push({
      id: 'resp-coeur-honneur',
      type: 'RESPONSABLE_COEUR_HONNEUR',
      category: 'COEUR',
      categoryBadge: 'Diaconie & Social',
      title: 'Responsable Cœur d’Honneur (Bienfaisance & Secours)',
      roleName: 'Responsable Cœur d’Honneur (Action Sociale)',
      holderName: 'ESPOIR TOGBE',
      phone: '96 21 37 21',
      email: 'coeur@vasesdhonneur.org',
      description: 'Ce service manifeste de la compassion en faveur des fidèles qui vivent des situations difficultés, par des aides financières, scolaires, d’hébergement...',
      defaultOnglets: ['coeur_honneur', 'pastor'],
      defaultPastorPortions: ['templates', 'speciaux'],
      prefixCode: 'VC-COEUR',
      gradient: 'from-rose-600 to-pink-700',
      icon: Heart,
    });

    // C. Responsables des 41 Départements & Ministères
    departments.forEach((dept) => {
      let icon = Briefcase;
      let gradient = 'from-purple-600 to-indigo-700';

      if (dept.id.includes('chantre') || dept.id.includes('louange')) {
        gradient = 'from-amber-600 to-yellow-600';
      } else if (dept.id.includes('com') || dept.id.includes('digital')) {
        gradient = 'from-cyan-600 to-blue-700';
      } else if (dept.id.includes('enfant') || dept.id.includes('bloom') || dept.id.includes('jeunesse')) {
        gradient = 'from-pink-600 to-rose-700';
      } else if (dept.id.includes('academie') || dept.id.includes('ecole')) {
        gradient = 'from-emerald-700 to-teal-800';
      }

      list.push({
        id: `resp-dept-${dept.id}`,
        type: 'RESPONSABLE_DEPARTEMENT',
        category: 'DEPARTEMENT',
        categoryBadge: 'Département & Ministère',
        title: `Responsable ${dept.name}`,
        roleName: `Responsable ${dept.name}`,
        holderName: dept.leaderName || 'Responsable désigné',
        phone: dept.leaderPhone || '+229 97 00 00 00',
        email: dept.leaderEmail || `${dept.id}@vasesdhonneur.org`,
        description: dept.description,
        defaultOnglets:
          dept.id === 'communication'
            ? ['accueil', 'galerie', 'opportunites', 'evenements']
            : ['accueil', 'opportunites', 'evenements'],
        defaultPastorPortions: ['templates'],
        prefixCode: 'VC-DEPT',
        gradient,
        icon,
        associatedDeptId: dept.id,
      });
    });

    // D. Patriarches / Responsables des 12 Tribus
    tribes.forEach((tribe) => {
      const leaderFullName =
        typeof tribe.leader === 'object' && tribe.leader
          ? `${tribe.leader.prenom || ''} ${tribe.leader.nom || ''}`.trim()
          : (typeof tribe.leader === 'string' ? tribe.leader : `Patriarche ${tribe.name}`);
      const leaderPhone =
        typeof tribe.leader === 'object' && tribe.leader?.phone
          ? tribe.leader.phone
          : '+229 97 00 12 00';

      list.push({
        id: `resp-tribu-${tribe.id}`,
        type: 'RESPONSABLE_TRIBU',
        category: 'TRIBU',
        categoryBadge: '12 Tribus Royales',
        title: `Patriarche / Matriarche Tribu de ${tribe.name}`,
        roleName: `Patriarche de la Tribu de ${tribe.name}`,
        holderName: leaderFullName || `Patriarche ${tribe.name}`,
        phone: leaderPhone,
        description: `Supervision, mobilisation et communion fraternelle de la Tribu de ${tribe.name} (${tribe.biblicalMeaning}).`,
        defaultOnglets: ['tribus', 'presence_culte'],
        defaultPastorPortions: ['membres'],
        prefixCode: 'VC-TRIBU',
        gradient: 'from-amber-500 to-yellow-600',
        icon: Crown,
        associatedTribeId: tribe.id,
      });
    });

    // E. Bergers des Familles d'Honneur (Cellules de maison)
    famillesHonneur.forEach((famille) => {
      const bergerFullName =
        `${famille.bergerPrenom || ''} ${famille.bergerNom || ''}`.trim() || 'Berger de Cellule';
      const famillePhone =
        famille.bergerPhone || famille.bergerWhatsapp || '+229 97 00 33 00';
      const familleDesc =
        `Animation de la cellule de maison à ${famille.quartier} (${famille.commune || 'Cotonou'}), visites fraternelles et suivi des nouveaux.`;

      list.push({
        id: `resp-famille-${famille.id}`,
        type: 'BERGER_FAMILLE',
        category: 'FAMILLE',
        categoryBadge: 'Cellule de Maison',
        title: `Berger Famille d’Honneur ${famille.nom}`,
        roleName: `Berger de Famille d’Honneur (${famille.quartier})`,
        holderName: bergerFullName,
        phone: famillePhone,
        description: familleDesc,
        defaultOnglets: ['familles_honneur', 'coeur_honneur'],
        defaultPastorPortions: ['templates'],
        prefixCode: 'VC-FAMILLE',
        gradient: 'from-blue-600 to-indigo-700',
        icon: Home,
        associatedQuartier: famille.quartier,
      });
    });

    // F. Mission Spéciale / Code d'Accès Pastoral
    list.push({
      id: 'resp-sur-mesure',
      type: 'SUR_MESURE',
      category: 'CODE',
      categoryBadge: 'Chaire Pastorale',
      title: 'Autre Mission Pastorale / Saisie de Code d’Accès',
      roleName: 'Délégué Pastoral',
      holderName: 'Mandataire Pastoral Spécial',
      phone: '+229 97 00 00 00',
      description: 'Code d’accès ou délégation confidentielle délivrée par le Pasteur Samuel YOMO.',
      defaultOnglets: ['pastor', 'accueil'],
      defaultPastorPortions: ['templates', 'inbox'],
      prefixCode: 'VC-DELEG',
      gradient: 'from-slate-700 to-slate-900',
      icon: KeyRound,
    });

    return list;
  }, [departments, tribes, famillesHonneur]);

  // Filtrage de la fenêtre des responsables
  const filteredResponsables = useMemo(() => {
    let items = allResponsables;

    if (selectedRespCategory !== 'ALL') {
      items = items.filter((item) => item.category === selectedRespCategory);
    }

    if (respSearchQuery.trim()) {
      const q = respSearchQuery.toLowerCase().trim();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.holderName.toLowerCase().includes(q) ||
          item.phone.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.categoryBadge.toLowerCase().includes(q)
      );
    }

    return items;
  }, [allResponsables, selectedRespCategory, respSearchQuery]);

  // Responsable actuellement sélectionné
  const activeRespItem = useMemo(() => {
    return (
      allResponsables.find((r) => r.id === selectedRespId) ||
      allResponsables[0]
    );
  }, [allResponsables, selectedRespId]);

  // Met à jour les champs de saisie du responsable lors de la sélection
  const handleSelectResponsable = (item: ResponsableDirectoryItem) => {
    setSelectedRespId(item.id);
    setErrorMessage('');

    // Extraire prénom et nom
    const parts = item.holderName.split(' ');
    if (parts.length > 1) {
      setRespFirstName(parts[0]);
      setRespLastName(parts.slice(1).join(' '));
    } else {
      setRespFirstName(item.holderName);
      setRespLastName('');
    }

    setRespPhone(item.phone);
    if (item.category === 'ASSISTANT_PASTEUR') {
      setApSupervisedDeptIds(
        item.supervisedDeptIds && item.supervisedDeptIds.length > 0
          ? item.supervisedDeptIds
          : departments.slice(0, 3).map((d) => d.id)
      );
    }
    if (!respCodeAcces || respCodeAcces.startsWith('VC-')) {
      setRespCodeAcces(generateRandomAccessCode(item.prefixCode));
    }
  };

  // Pré-remplir la première fois
  useEffect(() => {
    if (activeRespItem && !respFirstName) {
      const parts = activeRespItem.holderName.split(' ');
      setRespFirstName(parts[0] || 'Responsable');
      setRespLastName(parts.slice(1).join(' ') || '');
      setRespPhone(activeRespItem.phone);
      if (!respCodeAcces) {
        setRespCodeAcces(generateRandomAccessCode(activeRespItem.prefixCode));
      }
    }
  }, [activeRespItem]);

  // 1. Détection de la Porte d'Influence en temps réel pour le membre
  const detectedGateResult = useMemo(() => {
    return detectInfluenceGate(profession);
  }, [profession]);

  const effectiveGate = useMemo(() => {
    return (
      INFLUENCE_GATES.find((g) => g.id === detectedGateResult.gateId) ||
      INFLUENCE_GATES[0]
    );
  }, [detectedGateResult.gateId]);

  // 2. Détection de la Famille d'Honneur en temps réel pour le membre
  const effectiveQuartier = quartier === 'AUTRE' ? customQuartier : quartier;
  const matchedFamille = useMemo(() => {
    return matchFamilleHonneur(effectiveQuartier, famillesHonneur);
  }, [effectiveQuartier, famillesHonneur]);

  // 3. Infos Tribu sélectionnée
  const selectedTribeInfo = useMemo(() => {
    return tribes.find((t) => t.id === selectedTribe) || tribes[0];
  }, [selectedTribe, tribes]);

  // 4. Filtrage de la liste des départements pour le choix du membre
  const filteredDepartmentsForMember = useMemo(() => {
    if (!deptSearchQuery.trim()) return departments;
    const q = deptSearchQuery.toLowerCase().trim();
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.leaderName.toLowerCase().includes(q)
    );
  }, [departments, deptSearchQuery]);

  // Toggle département : autorise 1 département principal (ou 2 max)
  const toggleDepartment = (deptId: string) => {
    setErrorMessage('');
    if (selectedDepartments.includes(deptId)) {
      if (selectedDepartments.length <= 1) {
        setErrorMessage('Vous devez choisir au minimum 1 département de service.');
        return;
      }
      setSelectedDepartments((prev) => prev.filter((id) => id !== deptId));
    } else {
      if (selectedDepartments.length >= 2) {
        // Remplace le premier ou limite à 2
        setSelectedDepartments([selectedDepartments[1], deptId]);
      } else {
        setSelectedDepartments((prev) => [...prev, deptId]);
      }
    }
  };

  // ==========================================
  // SOUMISSION EN TANT QUE MEMBRE / FIDÈLE
  // ==========================================
  const handleMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('Veuillez renseigner votre prénom et votre nom.');
      return;
    }
    if (!phone.trim()) {
      setErrorMessage('Veuillez renseigner votre numéro de téléphone.');
      return;
    }
    if (selectedDepartments.length === 0) {
      setErrorMessage('Veuillez choisir votre département de service.');
      return;
    }

    setErrorMessage('');
    setIsSigningIn(true);

    setTimeout(() => {
      const generatedId = 'usr-mbr-' + Date.now();
      const finalEmail =
        email ||
        `${firstName.toLowerCase().trim()}.${lastName.toLowerCase().trim()}@gmail.com`;
      const finalQuartier = effectiveQuartier.trim() || 'Cotonou';

      const chosenDeptNames = departments
        .filter((d) => selectedDepartments.includes(d.id))
        .map((d) => d.name);
      const primaryDeptName = chosenDeptNames[0] || 'Département';
      const primaryDeptId = selectedDepartments[0] || 'age_dor';

      const chosenPhoto =
        memberPhotoUrl.trim() ||
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80';

      const newUser: UserProfile = {
        id: generatedId,
        email: finalEmail,
        phone: phone.trim(),
        phonePublic: true,
        addressPublic: false,
        proInfoPublic: true,
        firstName:
          firstName.trim().charAt(0).toUpperCase() + firstName.trim().slice(1),
        lastName: lastName.trim().toUpperCase(),
        photoUrl: chosenPhoto,
        profession: profession.trim() || 'Fidèle Vases d’Honneur',
        bio: `Membre officiel de Vases d’Honneur Cotonou. Quartier : ${finalQuartier} • Tribu : ${selectedTribeInfo?.name || 'Juda'} • Département : ${primaryDeptName}.`,
        city: 'Cotonou',
        country: 'Bénin',
        skills: [profession.trim() || 'Membre actif', 'Service Fraternel'],
        activities: [
          ...chosenDeptNames,
          `Tribu de ${selectedTribeInfo?.name || 'Juda'}`,
        ],
        departmentId: primaryDeptId,
        departmentName: chosenDeptNames.join(', '),
        departmentIds: selectedDepartments,
        departmentNames: chosenDeptNames,
        availableForOpportunities: true,
        availableForMissions: true,
        status: 'DISPONIBLE',
        role: 'MEMBRE',
        tribeId: selectedTribe,
        tribeRole: 'MEMBRE',
        influenceGates: [effectiveGate.id],
        gateProfiles: {
          [effectiveGate.id]: {
            id: 'gp-' + generatedId,
            userId: generatedId,
            gateId: effectiveGate.id,
            memberName: `${firstName.trim()} ${lastName.trim().toUpperCase()}`,
            memberProfession: profession.trim() || 'Membre',
            memberPhoto: chosenPhoto,
            memberPhone: phone.trim(),
            memberCity: 'Cotonou',
            memberCountry: 'Bénin',
            roleInGate: 'Fidèle & Acteur d’Impact',
            subSector: effectiveGate.keySubSectors[0] || profession.trim(),
            visionImpact: `Membre rattaché à la Porte ${effectiveGate.name}.`,
            skills: [profession.trim()],
            seekingCollaboration: true,
            openForMentoring: true,
            whatsappContact: phone.trim(),
            emailContact: finalEmail,
            registeredAt: new Date().toISOString().split('T')[0],
          },
        },
        quartier: finalQuartier,
        familleHonneurId: matchedFamille?.id,
        completionScore: 100,
        createdAt: new Date().toISOString(),
      };

      const affiliation: RegisterAffiliationData = {
        tribeId: selectedTribe,
        departmentId: primaryDeptId,
        departmentIds: selectedDepartments,
        detectedGateId: effectiveGate.id,
        familleHonneurId: matchedFamille?.id,
      };

      try {
        localStorage.removeItem('vases_active_delegation');
        localStorage.setItem('vases_user_onboarded', 'true');
        localStorage.setItem('vases_current_user', JSON.stringify(newUser));
      } catch {}

      if (onRegisterMember) {
        onRegisterMember(newUser, affiliation);
      } else {
        onLoginSuccess(newUser);
      }

      setIsSigningIn(false);
      onClose();
    }, 350);
  };

  // ==========================================
  // SOUMISSION EN TANT QUE RESPONSABLE
  // ==========================================
  const handleResponsableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!respFirstName.trim() || !respLastName.trim()) {
      setErrorMessage('Veuillez renseigner le prénom et le nom du responsable.');
      return;
    }
    if (!respPhone.trim()) {
      setErrorMessage('Veuillez renseigner votre numéro WhatsApp / Téléphone.');
      return;
    }

    setErrorMessage('');
    setIsSigningIn(true);

    setTimeout(() => {
      const generatedId = 'usr-resp-' + Date.now();
      const fullName = `${respFirstName.trim().charAt(0).toUpperCase() + respFirstName.trim().slice(1)} ${respLastName.trim().toUpperCase()}`;
      const code =
        respCodeAcces.trim() || generateRandomAccessCode(activeRespItem.prefixCode);

      const isAP = activeRespItem.category === 'ASSISTANT_PASTEUR';
      const supervisedDeptNames = isAP
        ? departments
            .filter((d) => apSupervisedDeptIds.includes(d.id))
            .map((d) => d.name)
        : [];
      const finalEntite = isAP
        ? supervisedDeptNames.length > 0
          ? `${activeRespItem.title} (${supervisedDeptNames.length} département(s) coiffé(s))`
          : activeRespItem.title
        : activeRespItem.title;

      // Création / Activation de la délégation pastorale
      const newDelegation: PastorDelegation = {
        id: initialDelegation?.id || 'del-resp-' + Date.now(),
        nomBeneficiaire: fullName,
        telephoneBeneficiaire: respPhone.trim(),
        typePortion: activeRespItem.type,
        titreRole: activeRespItem.roleName,
        ongletsAutorises: activeRespItem.defaultOnglets,
        portionsPastoralesAutorisees: activeRespItem.defaultPastorPortions,
        entiteAssociee: finalEntite,
        codeAccesCourt: code,
        actif: true,
        notesPastorales: isAP
          ? `Assistant Pasteur (AP) accrédité — Coiffe les départements : ${supervisedDeptNames.join(', ') || 'Ensemble des départements'}.`
          : `Accès Responsable validé via la Fenêtre des Responsables le ${new Date().toLocaleDateString('fr-FR')}.`,
        dateCreation: new Date().toISOString(),
      };

      // Sauvegarde dans la liste des délégations
      const allDels = getPastorDelegations();
      const existingIdx = allDels.findIndex((d) => d.id === newDelegation.id);
      let updatedDels: PastorDelegation[];
      if (existingIdx >= 0) {
        updatedDels = [...allDels];
        updatedDels[existingIdx] = newDelegation;
      } else {
        updatedDels = [newDelegation, ...allDels];
      }
      savePastorDelegations(updatedDels);

      // Stockage de la délégation active
      try {
        localStorage.setItem(
          'vases_active_delegation',
          JSON.stringify(newDelegation)
        );
        localStorage.setItem('vases_user_onboarded', 'true');
      } catch {}

      if (onActivateDelegation) {
        onActivateDelegation(newDelegation);
      }

      // Création du profil utilisateur correspondant
      const respUser: UserProfile = {
        id: generatedId,
        email: `${respFirstName.toLowerCase().trim()}.${respLastName.toLowerCase().trim()}@vasesdhonneur.org`,
        phone: respPhone.trim(),
        phonePublic: true,
        addressPublic: false,
        proInfoPublic: true,
        firstName:
          respFirstName.trim().charAt(0).toUpperCase() + respFirstName.trim().slice(1),
        lastName: respLastName.trim().toUpperCase(),
        photoUrl:
          respPhotoUrl.trim() ||
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
        profession: isAP ? 'Assistant Pasteur (AP)' : activeRespItem.roleName,
        bio: isAP
          ? `Assistant Pasteur (AP) coiffant les responsables de département (${supervisedDeptNames.join(', ') || 'Directoire'}). Code : ${code}.`
          : `Responsable officiel désigné. Entité : ${finalEntite} • Code d’accès : ${code}.`,
        city: 'Cotonou',
        country: 'Bénin',
        skills: isAP
          ? ['Assistant Pasteur (AP)', 'Supervision des Départements', 'Leadership Pastoral']
          : ['Leadership Pastoral', 'Coordination', 'Gouvernance'],
        activities: isAP
          ? ['Assistant Pasteur (AP)', ...supervisedDeptNames]
          : [activeRespItem.roleName, finalEntite],
        departmentId: isAP
          ? apSupervisedDeptIds[0] || ''
          : activeRespItem.associatedDeptId || '',
        departmentName: isAP
          ? supervisedDeptNames.join(', ') || finalEntite
          : finalEntite,
        departmentIds: isAP
          ? apSupervisedDeptIds
          : activeRespItem.associatedDeptId
          ? [activeRespItem.associatedDeptId]
          : [],
        departmentNames: isAP
          ? supervisedDeptNames.length > 0
            ? supervisedDeptNames
            : [finalEntite]
          : [finalEntite],
        availableForOpportunities: true,
        availableForMissions: true,
        status: 'DISPONIBLE',
        role: 'RESPONSABLE',
        tribeId: activeRespItem.associatedTribeId || 'juda',
        tribeRole:
          activeRespItem.type === 'RESPONSABLE_TRIBU'
            ? 'PATRIARCHE'
            : isAP
            ? 'RESPONSABLE'
            : 'MEMBRE',
        influenceGates: ['gouvernance'],
        gateProfiles: {},
        quartier: activeRespItem.associatedQuartier || 'Cotonou',
        completionScore: 100,
        createdAt: new Date().toISOString(),
      };

      try {
        localStorage.setItem('vases_current_user', JSON.stringify(respUser));
      } catch {}

      onLoginSuccess(respUser);
      setIsSigningIn(false);
      onClose();
    }, 400);
  };

  // ==========================================
  // SOUMISSION EN TANT QUE PASTEUR (SAMUEL YOMO)
  // ==========================================
  const handlePastorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = pastorCodeInput.trim();
    if (!entered) {
      setErrorMessage('Veuillez saisir votre code d’accès pastoral secret.');
      return;
    }

    setErrorMessage('');
    setIsSigningIn(true);

    setTimeout(() => {
      const customCode = getPastorCustomPasscode();
      if (
        entered === customCode ||
        entered === PASTORAL_ACCESS_PASSCODE ||
        entered.toLowerCase() === 'pasteur2026'
      ) {
        const pastorUser: UserProfile = {
          ...PASTOR_USER_PROFILE,
          firstName: 'Samuel',
          lastName: 'YOMO',
          profession: 'Pasteur Principal • Samuel YOMO',
          photoUrl: pastorPhotoUrl.trim() || PASTOR_USER_PROFILE.photoUrl,
        };

        try {
          localStorage.removeItem('vases_active_delegation');
          localStorage.setItem('vases_user_onboarded', 'true');
          localStorage.setItem('vases_current_user', JSON.stringify(pastorUser));
        } catch {}

        setIsSigningIn(false);
        onLoginSuccess(pastorUser);
        onClose();
      } else {
        setIsSigningIn(false);
        setErrorMessage('Code pastoral incorrect. Accès réservé au Pasteur Samuel YOMO.');
      }
    }, 350);
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
        <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl border-2 border-[#C59A27]/40 overflow-hidden text-slate-800 animate-in zoom-in-95 my-auto max-h-[96vh] flex flex-col">
          {/* ======================================================== */}
          {/* EN-TÊTE MAJESTUEUX : GUICHET D'ACCUEIL & ENTRÉE INVITÉ */}
          {/* ======================================================== */}
          <div className="bg-gradient-to-br from-[#062722] via-[#0A3D36] to-[#12584E] p-4 sm:p-6 text-white relative text-center shrink-0 border-b border-[#C59A27]/30">
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3.5 right-3.5 p-2 rounded-full text-white/70 hover:text-white bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
              title="Fermer ou continuer la visite"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Logo officiel & Sceau */}
            <div className="flex items-center justify-center gap-2 mb-2">
              <img
                src="/pwa-192x192.png"
                alt="Logo Vases Connect"
                className="w-10 h-10 rounded-2xl object-cover border-2 border-[#E5B22F] bg-[#0A3D36] shadow-md"
              />
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C59A27]/25 border border-[#C59A27]/50 text-[#F5DE98] text-[11px] font-black uppercase tracking-wider">
                <span>🕊️ GUICHET D'ACCUEIL & ENTRÉE INVITÉ</span>
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Bienvenue sur Vases Connect • Cotonou
            </h2>

            <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-xl mx-auto leading-relaxed">
              Avant de rentrer dans l'application, précisez votre statut (Pasteur Samuel YOMO, Responsable ou Membre) afin de déverrouiller votre espace dédié :
            </p>

            {/* SÉLECTEUR MAJEUR : 1. PASTEUR SAMUEL YOMO vs 2. RESPONSABLE vs 3. MEMBRE */}
            <div className="mt-4 max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-2xl bg-black/35 border border-white/20">
              <button
                type="button"
                onClick={() => {
                  setProfileType('PASTEUR');
                  setErrorMessage('');
                }}
                className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  profileType === 'PASTEUR'
                    ? 'bg-gradient-to-r from-[#C59A27] via-[#E5B22F] to-[#C59A27] text-slate-950 shadow-lg scale-102 ring-2 ring-[#E5B22F]/50 font-black'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <Crown className="w-4 h-4 shrink-0" />
                <span className="text-center font-black truncate">1. Pasteur · Samuel YOMO</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileType('RESPONSABLE');
                  setErrorMessage('');
                }}
                className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  profileType === 'RESPONSABLE'
                    ? 'bg-gradient-to-r from-[#C59A27] via-[#E5B22F] to-[#C59A27] text-slate-950 shadow-lg scale-102 ring-2 ring-[#E5B22F]/50 font-black'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="text-center font-black">2. Je suis Responsable</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileType('MEMBRE');
                  setErrorMessage('');
                }}
                className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  profileType === 'MEMBRE'
                    ? 'bg-gradient-to-r from-[#C59A27] via-[#E5B22F] to-[#C59A27] text-slate-950 shadow-lg scale-102 ring-2 ring-[#E5B22F]/50 font-black'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span className="text-center font-black">3. Je suis Membre</span>
              </button>
            </div>
          </div>

          {/* MESSAGE D'ERREUR ÉVENTUEL */}
          {errorMessage && (
            <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-2xl bg-rose-50 text-rose-700 font-bold border border-rose-200 flex items-center gap-2 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ======================================================== */}
          {/* BRANCHE 0 : ACCÈS PASTEUR PRINCIPAL (SAMUEL YOMO)        */}
          {/* ======================================================== */}
          {profileType === 'PASTEUR' && (
            <form onSubmit={handlePastorSubmit} className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              <div className="bg-gradient-to-r from-amber-50 via-yellow-50/80 to-amber-50 border-2 border-[#C59A27]/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#0A3D36] text-[#E5B22F] flex items-center justify-center shrink-0 shadow-md border-2 border-[#C59A27]/60">
                    <Crown className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#C59A27]">
                      Chaire Pastorale • Vases d'Honneur Cotonou
                    </span>
                    <h4 className="font-black text-[#0A3D36] text-base sm:text-lg">
                      Pasteur Samuel YOMO
                    </h4>
                    <p className="text-[11px] text-slate-600">
                      Accès complet aux cultes, statistiques des présences, rapports pastoraux, tribus et annuaire général.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#0A3D36] text-[#E5B22F] text-[10px] font-black uppercase tracking-wider self-start sm:self-center shrink-0">
                  Pasteur Principal
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <PhotoUploader
                  photoUrl={pastorPhotoUrl}
                  onChange={setPastorPhotoUrl}
                  label="Photo du Pasteur Samuel YOMO (optionnelle)"
                  compact
                />

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-black text-slate-800 flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-[#C59A27]" />
                      <span>Code d’accès pastoral secret <span className="text-rose-500">*</span></span>
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono bg-white px-2 py-0.5 rounded-md border border-slate-200">
                      (Code démo : <strong>7777</strong>)
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#0A3D36]" />
                    <input
                      type="password"
                      required
                      autoFocus
                      value={pastorCodeInput}
                      onChange={(e) => setPastorCodeInput(e.target.value)}
                      placeholder="Saisissez le code confidentiel pastoral (ex: 7777)..."
                      className="w-full pl-9 pr-3 py-3 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] text-sm font-mono font-bold outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {!isInstalled && (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/pwa-192x192.png"
                      alt="Logo Vases Connect"
                      className="w-8 h-8 rounded-xl object-cover border border-[#E5B22F] bg-[#0A3D36]"
                    />
                    <div className="text-[11px]">
                      <span className="font-black text-[#0A3D36] block">
                        Installer Vases Connect sur votre téléphone
                      </span>
                      <span className="text-slate-500 text-[10px]">
                        Accès direct en 1 clic à la Chaire Pastorale
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="px-3 py-1.5 rounded-xl bg-[#0A3D36] hover:bg-[#062722] text-[#E5B22F] font-black text-xs shrink-0 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>📲 Installer l'App</span>
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-[#062722] via-[#0A3D36] to-[#12584E] hover:from-[#000] hover:to-[#0A3D36] text-white font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all hover:scale-101 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isSigningIn ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Ouverture de la Chaire Pastorale...</span>
                  </>
                ) : (
                  <>
                    <Crown className="w-4 h-4 text-[#E5B22F]" />
                    <span>Accéder à l'Espace du Pasteur Samuel YOMO</span>
                    <ArrowRight className="w-4 h-4 text-[#E5B22F]" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ======================================================== */}
          {/* BRANCHE 1 : LA FENÊTRE DES DIVERS RESPONSABLES S'AFFICHE */}
          {/* ======================================================== */}
          {profileType === 'RESPONSABLE' && (
            <form onSubmit={handleResponsableSubmit} className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              {/* Bandeau explicatif Responsable */}
              <div className="bg-gradient-to-r from-amber-50/90 to-yellow-50/70 border border-amber-300/80 rounded-2xl p-3 sm:p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0A3D36] text-[#E5B22F] flex items-center justify-center shrink-0 shadow-xs">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-black text-[#0A3D36] text-xs sm:text-sm">
                    Fenêtre Officielle des Divers Responsables Vases d'Honneur
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    Retrouvez votre charge pastorale ou départementale ci-dessous. Cliquez sur votre carte pour charger automatiquement vos accès et déverrouiller votre portion pastorale autorisée.
                  </p>
                </div>
              </div>

              {/* FENÊTRE DÉDIÉE : ASSISTANT PASTEUR (AP) QUI COIFFE LES RESPONSABLES DE DÉPARTEMENT */}
              <div className="rounded-2xl bg-gradient-to-r from-indigo-950 via-[#0A3D36] to-slate-900 text-white p-3.5 sm:p-4 border border-indigo-400/40 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/30 border border-indigo-300/50 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-[#E5B22F]" />
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#C59A27]/25 border border-[#C59A27]/50 text-[#F5DE98] text-[9px] font-black uppercase tracking-wider mb-1">
                      Fenêtre Assistant Pasteur (AP)
                    </div>
                    <h4 className="font-black text-xs sm:text-sm text-white">
                      Vous êtes Assistant Pasteur (AP) ?
                    </h4>
                    <p className="text-[11px] text-indigo-100/90 leading-relaxed">
                      Les Assistants Pasteurs (AP) coiffent et supervisent les Responsables de Département auprès du Pasteur Samuel YOMO.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRespCategory('ASSISTANT_PASTEUR');
                    const firstAp = allResponsables.find((r) => r.category === 'ASSISTANT_PASTEUR');
                    if (firstAp) handleSelectResponsable(firstAp);
                  }}
                  className={`px-3.5 py-2 rounded-xl font-black text-xs shrink-0 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm ${
                    selectedRespCategory === 'ASSISTANT_PASTEUR'
                      ? 'bg-[#E5B22F] text-slate-950 ring-2 ring-white/50'
                      : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>Ouvrir la Fenêtre AP</span>
                </button>
              </div>

              {/* BARRE DE RECHERCHE ET FILTRES DES RESPONSABLES */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Rechercher un AP, responsable, département ou rôle (ex: Assistant Pasteur, AP, Bloom, Com...)"
                      value={respSearchQuery}
                      onChange={(e) => setRespSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 focus:bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden text-xs font-medium"
                    />
                    {respSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setRespSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* FILTRES PAR CATÉGORIE DE RESPONSABLES */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
                  <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider shrink-0 flex items-center gap-1 pl-1">
                    <Filter className="w-3 h-3 text-[#C59A27]" />
                    Filtres :
                  </span>

                  {[
                    { key: 'ALL', label: `Tous (${allResponsables.length})` },
                    { key: 'ASSISTANT_PASTEUR', label: `🎖️ Assistants Pasteurs (AP)` },
                    { key: 'DEPARTEMENT', label: `🏛️ Départements (${departments.length})` },
                    { key: 'TRIBU', label: `👑 12 Tribus (${tribes.length})` },
                    { key: 'FAMILLE', label: `🏡 Cellules (Familles)` },
                    { key: 'PRESENCES', label: `📋 Cultes & Pointage` },
                    { key: 'COEUR', label: `💖 Cœur d'Honneur` },
                    { key: 'CODE', label: `🔑 Code Spécial` },
                  ].map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setSelectedRespCategory(cat.key as ResponsableCategory)}
                      className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition-all cursor-pointer ${
                        selectedRespCategory === cat.key
                          ? 'bg-[#0A3D36] text-[#E5B22F] shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* GRILLE DES CARTES DES DIVERS RESPONSABLES */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label className="font-black text-slate-800 uppercase tracking-wider">
                    Sélectionnez votre Mandat de Responsable : <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-slate-500 font-bold">
                    {filteredResponsables.length} responsable(s) trouvé(s)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 sm:max-h-64 overflow-y-auto p-1 border border-slate-200 rounded-2xl bg-slate-50/50">
                  {filteredResponsables.length === 0 ? (
                    <div className="col-span-full py-8 text-center text-slate-400">
                      <p className="font-bold text-xs">Aucun responsable ne correspond à votre recherche.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setRespSearchQuery('');
                          setSelectedRespCategory('ALL');
                        }}
                        className="mt-2 text-xs font-black text-[#0A3D36] underline cursor-pointer"
                      >
                        Réinitialiser les filtres
                      </button>
                    </div>
                  ) : (
                    filteredResponsables.map((item) => {
                      const isSelected = selectedRespId === item.id;
                      const Icon = item.icon;

                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelectResponsable(item)}
                          className={`p-2.5 rounded-xl border-2 transition-all cursor-pointer relative text-left flex flex-col justify-between ${
                            isSelected
                              ? 'bg-amber-50/90 border-[#C59A27] shadow-md ring-2 ring-[#C59A27]/25 scale-101'
                              : 'bg-white hover:bg-slate-100/70 border-slate-200'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-gradient-to-br ${item.gradient} text-white shadow-xs`}
                            >
                              <Icon className="w-4 h-4 text-white" />
                            </div>

                            <div className="flex-1 min-w-0 pr-4">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="text-[9px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                                  {item.categoryBadge}
                                </span>
                              </div>
                              <h5 className="font-black text-slate-900 text-xs leading-snug line-clamp-1">
                                {item.title}
                              </h5>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[10px] font-black text-[#0A3D36] flex items-center gap-1">
                                  <BadgeCheck className="w-3 h-3 text-[#C59A27]" />
                                  {item.holderName}
                                </span>
                                {item.phone && (
                                  <span className="text-[10px] text-slate-500 font-mono">
                                    📞 {item.phone}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>

                          {isSelected && (
                            <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#0A3D36] text-[#E5B22F] flex items-center justify-center shadow-xs">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* RENSEIGNEMENTS DU RESPONSABLE SÉLECTIONNÉ */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
                <div className="flex items-center justify-between border-b border-amber-200/70 pb-2">
                  <h4 className="font-black text-slate-900 text-xs flex items-center gap-2">
                    <User className="w-4 h-4 text-[#C59A27]" />
                    <span>Vos Informations de Responsable • {activeRespItem.title}</span>
                  </h4>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#0A3D36] text-[#E5B22F]">
                    Portion : {activeRespItem.defaultOnglets.join(', ')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Prénom du Responsable <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Jean-Luc"
                      value={respFirstName}
                      onChange={(e) => setRespFirstName(e.target.value)}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden font-medium"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Nom de Famille <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: KOUASSI"
                      value={respLastName}
                      onChange={(e) => setRespLastName(e.target.value)}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden font-medium uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Numéro WhatsApp / Téléphone <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="tel"
                        required
                        placeholder="+229 97 00 00 00"
                        value={respPhone}
                        onChange={(e) => setRespPhone(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Code d'Accès Pastoral (Généré ou reçu)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Ex: VC-PRES-7721"
                        value={respCodeAcces}
                        onChange={(e) => setRespCodeAcces(e.target.value.toUpperCase())}
                        className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden font-mono uppercase"
                      />
                    </div>
                  </div>
                </div>

                {activeRespItem.category === 'ASSISTANT_PASTEUR' && (
                  <div className="p-3 rounded-xl bg-indigo-50/90 border border-indigo-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-indigo-950 text-[11px] flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Départements coiffés par cet Assistant Pasteur (AP) ({apSupervisedDeptIds.length}) :</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {departments.map((dept) => {
                        const checked = apSupervisedDeptIds.includes(dept.id);
                        return (
                          <label
                            key={dept.id}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                              checked
                                ? 'bg-indigo-100 border-indigo-400 text-indigo-950 font-bold'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setApSupervisedDeptIds((prev) =>
                                  prev.includes(dept.id)
                                    ? prev.filter((id) => id !== dept.id)
                                    : [...prev, dept.id]
                                )
                              }
                              className="accent-indigo-700 rounded"
                            />
                            <span className="truncate">{dept.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <PhotoUploader
                  photoUrl={respPhotoUrl}
                  onChange={setRespPhotoUrl}
                  label="Votre photo de profil (optionnelle)"
                  compact
                />
              </div>

              {/* BOUTON AJOUTER À L'ÉCRAN D'ACCUEIL */}
              {!isInstalled && (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/pwa-192x192.png"
                      alt="Logo Vases Connect"
                      className="w-8 h-8 rounded-xl object-cover border border-[#E5B22F] bg-[#0A3D36]"
                    />
                    <div className="text-[11px]">
                      <span className="font-black text-[#0A3D36] block">
                        Installer sur l'écran d'accueil de votre téléphone
                      </span>
                      <span className="text-slate-500 text-[10px]">
                        Pour retrouver l'application en plein écran avec le logo officiel
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="px-3 py-1.5 rounded-xl bg-[#0A3D36] hover:bg-[#062722] text-[#E5B22F] font-black text-xs shrink-0 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>📲 Installer l'App</span>
                  </button>
                </div>
              )}

              {/* BOUTON DE VALIDATION RESPONSABLE */}
              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-[#0A3D36] via-[#12584E] to-[#0A3D36] hover:from-[#062722] hover:to-[#0A3D36] text-white font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all hover:scale-101 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isSigningIn ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Déverrouillage de votre portion responsable...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-[#E5B22F]" />
                    <span>Valider ma Responsabilité & Déverrouiller mon Espace</span>
                    <ArrowRight className="w-4 h-4 text-[#E5B22F]" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ======================================================== */}
          {/* BRANCHE 2 : LE MEMBRE CHOISIT DÉPARTEMENT, TRIBU, NOM, QUARTIER */}
          {/* ======================================================== */}
          {profileType === 'MEMBRE' && (
            <form onSubmit={handleMemberSubmit} className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              {/* Bandeau d'accueil fraternel Membre */}
              <div className="bg-gradient-to-r from-emerald-50/90 to-teal-50/70 border border-emerald-300/80 rounded-2xl p-3 sm:p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0A3D36] text-[#E5B22F] flex items-center justify-center shrink-0 shadow-xs">
                  <User className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-black text-[#0A3D36] text-xs sm:text-sm">
                    Fiche d'Inscription Officielle du Membre
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    Renseignez vos coordonnées, votre <strong>nom</strong>, votre <strong>département</strong>, votre <strong>tribu</strong> et votre <strong>quartier</strong> pour être officiellement rattaché(e) à votre assemblée locale Vases d'Honneur Cotonou.
                  </p>
                </div>
              </div>

              {/* 1. NOM ET PRÉNOM DU MEMBRE */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-1.5 border-b border-slate-200/80 pb-1.5">
                  <User className="w-4 h-4 text-[#C59A27]" />
                  <span className="font-black text-slate-800 text-xs uppercase tracking-wider">
                    1. Vos Nom et Prénom : <span className="text-rose-500">*</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Prénom <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        placeholder="Ex: Samuel"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Nom de Famille <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        placeholder="Ex: ADJOVI"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden font-medium uppercase"
                      />
                    </div>
                  </div>
                </div>

                {/* Téléphone / WhatsApp */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Numéro WhatsApp / Téléphone <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="tel"
                        required
                        placeholder="+229 97 00 11 22"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Adresse Email (Optionnelle)
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        placeholder="votre.email@gmail.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden"
                      />
                    </div>
                  </div>
                </div>

                <PhotoUploader
                  photoUrl={memberPhotoUrl}
                  onChange={setMemberPhotoUrl}
                  label="Votre photo de profil (optionnelle)"
                  compact
                />
              </div>

              {/* 2. CHOISIT SON DÉPARTEMENT (41 DÉPARTEMENTS) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Church className="w-4 h-4 text-[#C59A27]" />
                    <span className="font-black text-slate-800 text-xs uppercase tracking-wider">
                      2. Choisissez votre Département : <span className="text-rose-500">*</span>
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">
                    {selectedDepartments.length} sélectionné(s) • 41 départements disponibles
                  </span>
                </div>

                {/* Recherche rapide du département */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filtrer parmi les 41 départements (ex: Chantres, Bloom, Com, Baptême, Enfants, Âge d'Or...)"
                    value={deptSearchQuery}
                    onChange={(e) => setDeptSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] text-xs font-medium outline-hidden"
                  />
                </div>

                {/* Grille des départements */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pt-1 p-1 bg-white rounded-xl border border-slate-200">
                  {filteredDepartmentsForMember.map((dept) => {
                    const isSelected = selectedDepartments.includes(dept.id);
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => toggleDepartment(dept.id)}
                        className={`p-2 rounded-xl text-left border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#0A3D36] text-white border-[#0A3D36] shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Church
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected ? 'text-[#E5B22F]' : 'text-slate-400'
                            }`}
                          />
                          <div className="truncate">
                            <span className="font-bold text-xs truncate block">{dept.name}</span>
                            <span
                              className={`text-[9px] block truncate ${
                                isSelected ? 'text-emerald-200' : 'text-slate-400'
                              }`}
                            >
                              Resp : {dept.leaderName}
                            </span>
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#E5B22F] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Aperçu du département choisi */}
                {selectedDepartments.length > 0 && (
                  <div className="p-2 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-slate-700">
                    <span className="font-bold text-[#0A3D36] block">
                      Département principal retenu :{' '}
                      {departments.find((d) => d.id === selectedDepartments[0])?.name}
                    </span>
                    <span className="text-slate-500 text-[10px]">
                      {departments.find((d) => d.id === selectedDepartments[0])?.description}
                    </span>
                  </div>
                )}
              </div>

              {/* 3. CHOISIT SA TRIBU (12 TRIBUS D'ISRAËL) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-[#C59A27]" />
                    <span className="font-black text-slate-800 text-xs uppercase tracking-wider">
                      3. Choisissez votre Tribu : <span className="text-rose-500">*</span>
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-full">
                    12 Tribus d'Israël
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 max-h-36 overflow-y-auto p-1 bg-white rounded-xl border border-slate-200">
                  {tribes.map((tribe) => {
                    const isSelected = selectedTribe === tribe.id;
                    return (
                      <button
                        key={tribe.id}
                        type="button"
                        onClick={() => setSelectedTribe(tribe.id)}
                        className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#0A3D36] text-white border-[#0A3D36] shadow-xs ring-1 ring-[#C59A27]'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <span className="font-black text-xs truncate">
                          {tribe.name}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#E5B22F] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. RENSEIGNE SON QUARTIER ET RATTACHEMENT CELLULE DE MAISON */}
              <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#C59A27]" />
                    <span className="font-black text-[#0A3D36] text-xs uppercase tracking-wider">
                      4. Renseignez votre Quartier de Résidence : <span className="text-rose-500">*</span>
                    </span>
                  </div>
                  <span className="text-[10px] text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded-full">
                    Rattachement Cellule
                  </span>
                </div>

                <select
                  value={quartier}
                  onChange={(e) => setQuartier(e.target.value)}
                  className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] font-bold text-xs"
                >
                  {GRAND_COTONOU_QUARTIERS.map((q) => (
                    <option key={`${q.commune}-${q.quartier}`} value={q.quartier}>
                      {q.quartier} ({q.commune}) → {q.familleNom}
                    </option>
                  ))}
                  <option value="AUTRE">Autre quartier non listé...</option>
                </select>

                {quartier === 'AUTRE' && (
                  <input
                    type="text"
                    required
                    placeholder="Tapez le nom de votre quartier précis (ex: Cocotomey, Pahou, Abomey-Calavi...)"
                    value={customQuartier}
                    onChange={(e) => setCustomQuartier(e.target.value)}
                    className="w-full px-3 py-2 bg-white rounded-xl border border-amber-300 text-xs font-medium"
                  />
                )}

                {/* Détection dynamique de la Famille d'Honneur (Cellule de maison) */}
                <div className="p-2.5 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Home className="w-4 h-4 text-[#C59A27] shrink-0" />
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">
                        Votre Famille d'Honneur (Cellule de Maison) la plus proche :
                      </span>
                      <span className="font-black text-[#0A3D36] text-xs">
                        {matchedFamille?.nom || 'Famille d’Honneur Centrale'}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                    {matchedFamille?.bergerNom
                      ? `Berger : ${matchedFamille.bergerPrenom || ''} ${matchedFamille.bergerNom}`.trim()
                      : 'Assignation auto'}
                  </span>
                </div>
              </div>

              {/* 5. PROFESSION & PORTE D'INFLUENCE (Détection automatique) */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <label className="font-bold text-slate-700 block mb-1">
                  Profession / Activité (Porte d'Influence de la Cité)
                </label>
                <div className="relative">
                  <Briefcase className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Ex: Comptable, Enseignant, Commerçant, Étudiant..."
                    value={profession}
                    onChange={(e) => setProfession(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-300 focus:border-[#0A3D36] outline-hidden text-xs"
                  />
                </div>
                <div className="mt-2 text-[10px] text-slate-500 flex items-center gap-1.5">
                  <Compass className="w-3 h-3 text-[#C59A27]" />
                  <span>
                    Porte d'influence identifiée : <strong>{effectiveGate.name}</strong> ({effectiveGate.icon})
                  </span>
                </div>
              </div>

              {/* BOUTON AJOUTER À L'ÉCRAN D'ACCUEIL */}
              {!isInstalled && (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/pwa-192x192.png"
                      alt="Logo Vases Connect"
                      className="w-8 h-8 rounded-xl object-cover border border-[#E5B22F] bg-[#0A3D36]"
                    />
                    <div className="text-[11px]">
                      <span className="font-black text-[#0A3D36] block">
                        Installer l'application sur l'écran d'accueil
                      </span>
                      <span className="text-slate-500 text-[10px]">
                        Icône avec logo officiel Vases Connect sur votre smartphone
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="px-3 py-1.5 rounded-xl bg-[#0A3D36] hover:bg-[#062722] text-[#E5B22F] font-black text-xs shrink-0 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>📲 Installer l'App</span>
                  </button>
                </div>
              )}

              {/* BOUTON DE VALIDATION MEMBRE */}
              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-[#0A3D36] via-[#12584E] to-[#0A3D36] hover:from-[#062722] hover:to-[#0A3D36] text-white font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all hover:scale-101 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isSigningIn ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Création de votre fiche membre officiel...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#E5B22F]" />
                    <span>Valider mon Inscription & Entrer dans l'Église</span>
                    <ArrowRight className="w-4 h-4 text-[#E5B22F]" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* PIED DE MODALE : VISITE EN MODE SIMPLE INVITÉ */}
          <div className="p-3 bg-slate-50 border-t border-slate-200/80 text-center flex items-center justify-between text-xs px-4">
            <span className="text-slate-500 text-[11px]">
              Vases d'Honneur Cotonou • Église Locale
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-[#0A3D36] hover:underline font-bold text-[11px] cursor-pointer"
            >
              Découvrir en invité simple &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Modal PWA autonome */}
      {showAddToHomeScreen && (
        <AddToHomeScreenModal
          isOpen={showAddToHomeScreen}
          onClose={() => setShowAddToHomeScreen(false)}
          customTitle="Vases Connect Officiel"
        />
      )}
    </>
  );
};
