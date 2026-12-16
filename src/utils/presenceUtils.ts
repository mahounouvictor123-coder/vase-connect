import {
  CultePresenceRecord,
  CulteServiceType,
  DepartmentItem,
  FamilleHonneurInscription,
  TribeId,
  TribeInfo,
  TribeMember,
  UserProfile,
} from '../types';

export const KNOWN_SUNDAYS = ['2026-09-20', '2026-09-13', '2026-09-06'];

/**
 * Universal entity representing any member across compartments (Tribes, Departments, Families)
 */
export interface GenericMemberEntity {
  id: string;
  nom: string;
  prenom: string;
  telephone?: string;
  numero?: string;
  phone?: string;
  memberId?: string;
  userId?: string;
  photoUrl?: string;
  quartier?: string;
  role?: string;
}

export interface UnifiedChurchMember extends TribeMember {
  sourceTypes: Array<'TRIBU' | 'ANNUAIRE' | 'DEPARTEMENT' | 'FAMILLE_HONNEUR'>;
  departmentNames: string[];
  familleIds: string[];
  hasTribeAssigned: boolean;
}

/**
 * Categorized presence lists for any compartment (Present, Absent, Chronic)
 */
export interface CompartmentPresenceStatus<T extends GenericMemberEntity = GenericMemberEntity> {
  all: T[];
  presents: T[];
  absents: T[];
  chronicAbsents: T[];
  presenceRatio: number; // 0 to 100%
  selectedSunday: string;
  matchedRecordsMap: Map<string, CultePresenceRecord>; // key: member.id, value: first CultePresenceRecord
  matchedRecordsListMap: Map<string, CultePresenceRecord[]>; // key: member.id, value: all CultePresenceRecord(s) on selectedSunday
}

export function formatCulteShortLabel(culte: CulteServiceType): string {
  return culte === 'CULTE_1_07H30' ? '07h30' : '10h30';
}

export function formatSundayDateFr(dateStr: string): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

/**
 * Get all available distinct Sunday dates from records and defaults, sorted descending (most recent first)
 */
export function getAllSundayDates(presences: CultePresenceRecord[] = []): string[] {
  const datesSet = new Set<string>(KNOWN_SUNDAYS);
  presences.forEach((p) => {
    if (p.dateDimanche) datesSet.add(p.dateDimanche);
  });
  return Array.from(datesSet).sort((a, b) => b.localeCompare(a));
}

/**
 * Normalise string for safe name comparison
 */
export function normalizeText(text: string = ''): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Clean phone number to digits only
 */
export function cleanPhoneNumber(phone?: string): string {
  if (!phone) return '';
  return phone.replace(/[^0-9]/g, '');
}

export function getMemberPhone(member: {
  telephone?: string;
  numero?: string;
  phone?: string;
}): string {
  return member.telephone || member.numero || member.phone || '';
}

/**
 * Checks if two phone strings match (exact or last 8+ digits suffix)
 */
export function phonesMatch(phoneA?: string, phoneB?: string): boolean {
  const a = cleanPhoneNumber(phoneA);
  const b = cleanPhoneNumber(phoneB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 8 && b.length >= 8) {
    return a.endsWith(b.slice(-8)) || b.endsWith(a.slice(-8));
  }
  return a.endsWith(b) || b.endsWith(a);
}

/**
 * Checks if a presence record matches any generic church member
 * Matches by memberId/userId, telephone, or normalized (nom + prenom)
 */
export function doesPresenceMatchGeneric(
  presence: CultePresenceRecord,
  member: GenericMemberEntity
): boolean {
  // 1. Direct ID match
  if (presence.memberId) {
    if (
      presence.memberId === member.id ||
      (member.memberId && presence.memberId === member.memberId) ||
      (member.userId && presence.memberId === member.userId)
    ) {
      return true;
    }
  }

  // 2. Phone match
  const memberPhone = getMemberPhone(member);
  if (phonesMatch(presence.telephone, memberPhone)) {
    return true;
  }

  // 3. Name match (both orientations: nom + prenom OR prenom + nom)
  const presNom = normalizeText(presence.nom);
  const presPrenom = normalizeText(presence.prenom);
  const memNom = normalizeText(member.nom);
  const memPrenom = normalizeText(member.prenom);

  if (!presNom || !memNom) return false;

  const directMatch = presNom === memNom && presPrenom === memPrenom;
  const invertedMatch = presNom === memPrenom && presPrenom === memNom;

  return directMatch || invertedMatch;
}

/**
 * Checks if a presence record matches a given tribe member
 */
export function doesPresenceMatchMember(
  presence: CultePresenceRecord,
  member: TribeMember
): boolean {
  return doesPresenceMatchGeneric(presence, member);
}

/**
 * Check if a generic member is confirmed present on a given date (and optionally specific service)
 */
export function isGenericMemberPresent(
  member: GenericMemberEntity,
  dateDimanche: string,
  presences: CultePresenceRecord[] = [],
  culteFilter?: 'TOUS' | CulteServiceType
): boolean {
  return presences.some((p) => {
    if (p.dateDimanche !== dateDimanche) return false;
    if (culteFilter && culteFilter !== 'TOUS' && p.culte !== culteFilter) return false;
    return doesPresenceMatchGeneric(p, member);
  });
}

/**
 * Get the specific record for a generic member on a date
 */
export function getGenericMemberRecord(
  member: GenericMemberEntity,
  dateDimanche: string,
  presences: CultePresenceRecord[] = [],
  culteFilter?: 'TOUS' | CulteServiceType
): CultePresenceRecord | undefined {
  return presences.find((p) => {
    if (p.dateDimanche !== dateDimanche) return false;
    if (culteFilter && culteFilter !== 'TOUS' && p.culte !== culteFilter) return false;
    return doesPresenceMatchGeneric(p, member);
  });
}

/**
 * Core Cross-Compartment Presence Engine:
 * Categorizes ANY list of members (department, tribe, family, unified church) into:
 * - presents: unique members who signed their presence at church on that Sunday (respecting optional culteFilter)
 * - absents: unique members who did not sign their presence
 * - chronicAbsents: members who missed 2 or more consecutive Sundays
 * - presenceRatio: percentage of attendance for that compartment
 */
export function computeCompartmentPresence<T extends GenericMemberEntity>(
  members: T[],
  presences: CultePresenceRecord[],
  selectedSunday: string,
  allSundays: string[] = KNOWN_SUNDAYS,
  culteFilter: 'TOUS' | CulteServiceType = 'TOUS'
): CompartmentPresenceStatus<T> {
  const presents: T[] = [];
  const absents: T[] = [];
  const chronicAbsents: T[] = [];
  const matchedRecordsMap = new Map<string, CultePresenceRecord>();
  const matchedRecordsListMap = new Map<string, CultePresenceRecord[]>();

  // Filter presences on the selected Sunday (and optional culteFilter)
  const sundayPresences = presences.filter((p) => {
    if (p.dateDimanche !== selectedSunday) return false;
    if (culteFilter !== 'TOUS' && p.culte !== culteFilter) return false;
    return true;
  });

  members.forEach((member) => {
    const matchedRecords = sundayPresences.filter((p) => doesPresenceMatchGeneric(p, member));
    if (matchedRecords.length > 0) {
      presents.push(member);
      matchedRecordsMap.set(member.id, matchedRecords[0]);
      matchedRecordsListMap.set(member.id, matchedRecords);
    } else {
      absents.push(member);
    }

    // Check chronic absence: missed 2 or more consecutive Sundays from the most recent
    let consecutiveMisses = 0;
    for (const sunday of allSundays) {
      const isPresent = isGenericMemberPresent(member, sunday, presences);
      if (!isPresent) {
        consecutiveMisses++;
      } else {
        break;
      }
    }
    if (consecutiveMisses >= 2) {
      chronicAbsents.push(member);
    }
  });

  const total = members.length;
  const presenceRatio = total > 0 ? Math.round((presents.length / total) * 100) : 0;

  return {
    all: members,
    presents,
    absents,
    chronicAbsents,
    presenceRatio,
    selectedSunday,
    matchedRecordsMap,
    matchedRecordsListMap,
  };
}

/**
 * Build a deduplicated, unified directory of ALL church members across:
 * 1. Tribe Members (12 Tribus)
 * 2. Platform Directory Members (UserProfile[])
 * 3. Department Members
 * 4. Familles d'Honneur Inscriptions
 */
export function buildUnifiedChurchDirectory(
  tribeMembers: TribeMember[] = [],
  members: UserProfile[] = [],
  departments: DepartmentItem[] = [],
  familleInscriptions: FamilleHonneurInscription[] = []
): UnifiedChurchMember[] {
  const result: UnifiedChurchMember[] = [];

  const findExistingIdx = (candidate: {
    userId?: string;
    memberId?: string;
    id?: string;
    phone?: string;
    nom: string;
    prenom: string;
  }): number => {
    return result.findIndex((existing) => {
      if (candidate.userId && (existing.userId === candidate.userId || existing.id === candidate.userId)) {
        return true;
      }
      if (candidate.memberId && (existing.id === candidate.memberId || existing.userId === candidate.memberId)) {
        return true;
      }
      if (candidate.id && (existing.id === candidate.id || existing.userId === candidate.id)) {
        return true;
      }
      if (phonesMatch(existing.numero, candidate.phone)) {
        return true;
      }
      const eNom = normalizeText(existing.nom);
      const ePrenom = normalizeText(existing.prenom);
      const cNom = normalizeText(candidate.nom);
      const cPrenom = normalizeText(candidate.prenom);
      if (eNom && cNom && ePrenom && cPrenom) {
        return (
          (eNom === cNom && ePrenom === cPrenom) ||
          (eNom === cPrenom && ePrenom === cNom)
        );
      }
      return false;
    });
  };

  // 1. Seed with Tribe Members (primary pastoral structure)
  tribeMembers.forEach((tm) => {
    const idx = findExistingIdx({
      id: tm.id,
      userId: tm.userId,
      phone: tm.numero,
      nom: tm.nom,
      prenom: tm.prenom,
    });
    if (idx === -1) {
      result.push({
        ...tm,
        sourceTypes: ['TRIBU'],
        departmentNames: [],
        familleIds: [],
        hasTribeAssigned: true,
      });
    }
  });

  // 2. Merge Platform Members (UserProfile[])
  members.forEach((u) => {
    const idx = findExistingIdx({
      id: u.id,
      userId: u.id,
      phone: u.phone,
      nom: u.lastName,
      prenom: u.firstName,
    });
    const userDeptNames =
      u.departmentNames && u.departmentNames.length > 0
        ? u.departmentNames
        : u.departmentName
        ? [u.departmentName]
        : [];

    if (idx !== -1) {
      const existing = result[idx];
      if (!existing.sourceTypes.includes('ANNUAIRE')) existing.sourceTypes.push('ANNUAIRE');
      if (!existing.userId) existing.userId = u.id;
      if (!existing.quartier && (u.quartier || u.city)) existing.quartier = u.quartier || u.city;
      if (!existing.photoUrl && u.photoUrl) existing.photoUrl = u.photoUrl;
      if (!existing.numero && u.phone) existing.numero = u.phone;
      userDeptNames.forEach((dn) => {
        if (dn && !existing.departmentNames.includes(dn)) existing.departmentNames.push(dn);
      });
      if (u.familleHonneurId && !existing.familleIds.includes(u.familleHonneurId)) {
        existing.familleIds.push(u.familleHonneurId);
      }
    } else {
      result.push({
        id: u.id,
        userId: u.id,
        tribeId: u.tribeId || 'ruben',
        nom: u.lastName,
        prenom: u.firstName,
        numero: u.phone,
        quartier: u.quartier || u.city || 'Non renseigné',
        photoUrl: u.photoUrl,
        roleInTribe: u.tribeRole || (u.role === 'RESPONSABLE' ? 'RESPONSABLE' : 'MEMBRE'),
        registeredAt: u.createdAt ? u.createdAt.split('T')[0] : '2026-01-01',
        sourceTypes: ['ANNUAIRE'],
        departmentNames: userDeptNames,
        familleIds: u.familleHonneurId ? [u.familleHonneurId] : [],
        hasTribeAssigned: Boolean(u.tribeId),
      });
    }
  });

  // 3. Merge Department Members
  departments.forEach((dept) => {
    (dept.membersList || []).forEach((dm) => {
      const idx = findExistingIdx({
        id: dm.id,
        memberId: dm.memberId,
        phone: dm.telephone,
        nom: dm.nom,
        prenom: dm.prenom,
      });
      if (idx !== -1) {
        const existing = result[idx];
        if (!existing.sourceTypes.includes('DEPARTEMENT')) existing.sourceTypes.push('DEPARTEMENT');
        if (!existing.departmentNames.includes(dept.name)) existing.departmentNames.push(dept.name);
        if (!existing.numero && dm.telephone) existing.numero = dm.telephone;
        if (!existing.photoUrl && dm.photoUrl) existing.photoUrl = dm.photoUrl;
      } else {
        result.push({
          id: dm.memberId || dm.id,
          userId: dm.memberId,
          tribeId: 'ruben',
          nom: dm.nom,
          prenom: dm.prenom,
          numero: dm.telephone || '',
          quartier: 'Non renseigné',
          photoUrl: dm.photoUrl || '',
          roleInTribe: dm.roleInDepartment.toLowerCase().includes('responsable') ? 'RESPONSABLE' : 'MEMBRE',
          registeredAt: dm.dateAdhesion || '2026-01-01',
          sourceTypes: ['DEPARTEMENT'],
          departmentNames: [dept.name],
          familleIds: [],
          hasTribeAssigned: false,
        });
      }
    });
  });

  // 4. Merge Familles d'Honneur Inscriptions
  familleInscriptions.forEach((fi) => {
    const idx = findExistingIdx({
      id: fi.id,
      userId: fi.userId,
      phone: fi.telephone || fi.whatsapp,
      nom: fi.nom,
      prenom: fi.prenom,
    });
    if (idx !== -1) {
      const existing = result[idx];
      if (!existing.sourceTypes.includes('FAMILLE_HONNEUR')) existing.sourceTypes.push('FAMILLE_HONNEUR');
      if (!existing.familleIds.includes(fi.familleId)) existing.familleIds.push(fi.familleId);
      if (!existing.numero && (fi.telephone || fi.whatsapp)) existing.numero = fi.telephone || fi.whatsapp;
      if ((!existing.quartier || existing.quartier === 'Non renseigné') && fi.quartier) {
        existing.quartier = fi.quartier;
      }
    } else {
      result.push({
        id: fi.userId || fi.id,
        userId: fi.userId,
        tribeId: 'ruben',
        nom: fi.nom,
        prenom: fi.prenom,
        numero: fi.telephone || fi.whatsapp || '',
        quartier: fi.quartier || 'Non renseigné',
        photoUrl: '',
        roleInTribe: fi.statutMembre === 'RESPONSABLE_ACCUEIL' ? 'RESPONSABLE' : 'MEMBRE',
        registeredAt: fi.dateInscription || '2026-01-01',
        sourceTypes: ['FAMILLE_HONNEUR'],
        departmentNames: [],
        familleIds: [fi.familleId],
        hasTribeAssigned: false,
      });
    }
  });

  return result;
}

/**
 * Get all attendance records for a specific member
 */
export function getMemberPresenceRecords(
  member: GenericMemberEntity,
  presences: CultePresenceRecord[] = []
): CultePresenceRecord[] {
  return presences.filter((p) => doesPresenceMatchGeneric(p, member));
}

/**
 * Check if a member is confirmed present on a given date (and optionally specific service)
 */
export function isMemberPresentOnSunday(
  member: GenericMemberEntity,
  dateDimanche: string,
  presences: CultePresenceRecord[] = [],
  culteFilter?: 'TOUS' | CulteServiceType
): boolean {
  return isGenericMemberPresent(member, dateDimanche, presences, culteFilter);
}

/**
 * Get the specific record for a member on a date
 */
export function getMemberRecordOnSunday(
  member: GenericMemberEntity,
  dateDimanche: string,
  presences: CultePresenceRecord[] = [],
  culteFilter?: 'TOUS' | CulteServiceType
): CultePresenceRecord | undefined {
  return getGenericMemberRecord(member, dateDimanche, presences, culteFilter);
}

/**
 * Find the most recent date a member attended church
 */
export function getMemberLastAttendance(
  member: GenericMemberEntity,
  presences: CultePresenceRecord[] = []
): CultePresenceRecord | null {
  const memberRecords = getMemberPresenceRecords(member, presences);
  if (memberRecords.length === 0) return null;
  const sorted = [...memberRecords].sort((a, b) => b.dateDimanche.localeCompare(a.dateDimanche));
  return sorted[0];
}

export type MemberAssiduityStatus =
  | 'REGULIER' // Présent au culte récent
  | 'ABSENT_1_DIMANCHE' // Absent seulement au dernier culte
  | 'ABSENT_2_DIMANCHES' // Absent depuis 2 dimanches consécutifs
  | 'ABSENT_PROLONGE' // Absent depuis 3 dimanches consécutifs ou plus
  | 'JAMAIS_POINTE'; // Jamais pointé aux cultes enregistrés

export interface MemberAssiduityProfile<T extends TribeMember = TribeMember> {
  member: T;
  status: MemberAssiduityStatus;
  consecutiveAbsencesCount: number;
  lastPresence: CultePresenceRecord | null;
  totalPresencesCount: number;
  isChronicAbsent: boolean; // Absent depuis un moment (2 dimanches ou plus, ou jamais venu)
  statusLabel: string;
  badgeBg: string;
  badgeTextColor: string;
}

/**
 * Compute the complete assiduity profile for a member across all Sundays
 */
export function computeMemberAssiduity<T extends TribeMember>(
  member: T,
  presences: CultePresenceRecord[] = [],
  referenceSundays: string[] = KNOWN_SUNDAYS
): MemberAssiduityProfile<T> {
  const memberRecords = getMemberPresenceRecords(member, presences);
  const totalPresencesCount = memberRecords.length;
  const lastPresence = getMemberLastAttendance(member, presences);

  // Count consecutive absences from the most recent Sunday backwards
  let consecutiveAbsencesCount = 0;
  for (const sunday of referenceSundays) {
    const isPresent = isMemberPresentOnSunday(member, sunday, presences);
    if (!isPresent) {
      consecutiveAbsencesCount++;
    } else {
      break;
    }
  }

  let status: MemberAssiduityStatus = 'REGULIER';
  let statusLabel = 'Fidèle & Présent';
  let badgeBg = 'bg-emerald-100';
  let badgeTextColor = 'text-emerald-900';
  let isChronicAbsent = false;

  if (totalPresencesCount === 0) {
    status = 'JAMAIS_POINTE';
    statusLabel = 'Aucun pointage récent';
    badgeBg = 'bg-rose-100';
    badgeTextColor = 'text-rose-900';
    isChronicAbsent = true;
  } else if (consecutiveAbsencesCount === 0) {
    status = 'REGULIER';
    statusLabel = 'Présent au dernier culte';
    badgeBg = 'bg-emerald-100';
    badgeTextColor = 'text-emerald-900';
    isChronicAbsent = false;
  } else if (consecutiveAbsencesCount === 1) {
    status = 'ABSENT_1_DIMANCHE';
    statusLabel = 'Absent ce dimanche';
    badgeBg = 'bg-amber-100';
    badgeTextColor = 'text-amber-900';
    isChronicAbsent = false;
  } else if (consecutiveAbsencesCount === 2) {
    status = 'ABSENT_2_DIMANCHES';
    statusLabel = 'Absent depuis 2 dimanches';
    badgeBg = 'bg-orange-100';
    badgeTextColor = 'text-orange-900';
    isChronicAbsent = true;
  } else {
    status = 'ABSENT_PROLONGE';
    statusLabel = `Absent depuis ${consecutiveAbsencesCount} dimanches`;
    badgeBg = 'bg-red-100';
    badgeTextColor = 'text-red-900';
    isChronicAbsent = true;
  }

  return {
    member,
    status,
    consecutiveAbsencesCount,
    lastPresence,
    totalPresencesCount,
    isChronicAbsent,
    statusLabel,
    badgeBg,
    badgeTextColor,
  };
}

/**
 * Generate a personalized pastoral WhatsApp follow-up link
 */
export function generatePastoralWhatsAppLink(
  member: Pick<TribeMember, 'prenom' | 'nom' | 'numero'>,
  entityName: string,
  type: 'DIMANCHE_ABSENT' | 'ABSENT_PROLONGE' | 'ENCOURAGEMENT',
  selectedDate?: string
): string {
  const cleanPhone = cleanPhoneNumber(member.numero);
  let dateFr = '';
  if (selectedDate) {
    dateFr = formatSundayDateFr(selectedDate);
  }

  let text = '';
  if (type === 'ABSENT_PROLONGE') {
    text =
      `🕊️ *Shalom bien-aimé(e) ${member.prenom} !*\n\n` +
      `C'est le Bureau Pastoral de l'Église Vases d'Honneur (${entityName}).\n\n` +
      `Cela fait quelques dimanches que nous n'avons pas eu la joie de vous voir au milieu du peuple de Dieu. Vous êtes une pierre précieuse pour le Corps de Christ et toute la communauté a pensé à vous avec amour.\n\n` +
      `Nous prions que la paix et la santé de Dieu reposent sur vous et votre famille. Y a-t-il un sujet de prière particulier, une difficulté ou un besoin d'accompagnement pastoral pour lequel nous pouvons nous tenir avec vous ?\n\n` +
      `Donnez-nous de vos nouvelles, le Seigneur vous aime et veille sur vous ! 🙏`;
  } else if (type === 'DIMANCHE_ABSENT') {
    text =
      `🕊️ *Shalom bien-aimé(e) ${member.prenom} !*\n\n` +
      `C'est votre église Vases d'Honneur (${entityName}).\n\n` +
      `Nous avons remarqué votre absence au culte ${dateFr ? `du dimanche ${dateFr}` : 'de ce dimanche'}. Votre place était vide et vous nous avez beaucoup manqué !\n\n` +
      `Nous espérons de tout cœur que tout va bien pour vous. Que la grâce du Seigneur Jésus-Christ vous comble en cette nouvelle semaine. À très bientôt dans la maison de Dieu ! ❤️`;
  } else {
    text =
      `🕊️ *Shalom bien-aimé(e) ${member.prenom} !*\n\n` +
      `Une pensée fraternelle et une prière de bénédiction pour vous depuis Vases d'Honneur (${entityName}).\n` +
      `« Que l'Éternel te bénisse et te garde ! » Passez une excellente semaine dans la paix du Christ.`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}

/**
 * Generate a fraternal Tribe Leader WhatsApp link
 */
export function generateTribeLeaderWhatsAppLink(
  member: TribeMember,
  tribe: TribeInfo,
  type: 'ABSENT_DIMANCHE' | 'ABSENT_PROLONGE'
): string {
  const cleanPhone = cleanPhoneNumber(member.numero);
  const leaderTitle = tribe.leader?.title || 'Patriarche / Matriarche';
  const leaderName = tribe.leader ? `${tribe.leader.prenom} ${tribe.leader.nom}` : '';

  let text = '';
  if (type === 'ABSENT_PROLONGE') {
    text =
      `👑 *Shalom frère / sœur ${member.prenom} !*\n\n` +
      `C'est votre famille de la *Tribu de ${tribe.name}* (${leaderTitle} ${leaderName}).\n\n` +
      `Nous remarquons que cela fait plusieurs dimanches que vous n'avez pas pu vous joindre à nous pour célébrer le Seigneur au temple.\n\n` +
      `Dans notre tribu, aucun membre n'est oublié ni délaissé. Nous souhaitons prendre de vos nouvelles et savoir comment vous vous portez. Seriez-vous disponible pour une visite fraternelle ou un appel de prière ?\n\n` +
      `Nous vous embrassons dans l'amour du Seigneur Jésus !`;
  } else {
    text =
      `👑 *Shalom cher(e) ${member.prenom} !*\n\n` +
      `C'est votre famille de la *Tribu de ${tribe.name}*.\n\n` +
      `Tu n'as pas pu être avec nous au culte ce dimanche et tu as beaucoup manqué à la tribu ! On espère que tout va bien chez toi.\n\n` +
      `Prends soin de toi et excellente semaine sous la protection divine !`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}
