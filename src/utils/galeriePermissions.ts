import { DepartmentItem, PastorDelegation, UserProfile } from '../types';

export interface GalerieAccessResult {
  canUploadAndDownload: boolean;
  roleLabel: 'Pasteur' | 'Responsable de la Com' | 'Membre de la Com' | null;
  reason: string;
}

function normalizeText(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function cleanPhone(phone?: string | null): string {
  return (phone || '').replace(/[^\d+]/g, '').replace(/^00/, '+');
}

export function isCommunicationDepartmentId(deptId?: string | null): boolean {
  const norm = normalizeText(deptId);
  return norm === 'communication' || norm === 'com';
}

export function isCommunicationDepartmentName(deptName?: string | null): boolean {
  const norm = normalizeText(deptName);
  if (!norm) return false;
  if (norm.includes('communication')) return true;
  // Match standalone "COM" (e.g. "COM (COMMUNICATION)", "Pôle Com", "Equipe Com") without matching unrelated words
  return /(^|[^a-z0-9])com([^a-z0-9]|$)/.test(norm);
}

export function isCommunicationDelegation(delegation?: PastorDelegation | null): boolean {
  if (!delegation || delegation.actif === false) return false;
  if (delegation.typePortion !== 'RESPONSABLE_DEPARTEMENT') return false;
  const combined = `${delegation.titreRole || ''} ${delegation.entiteAssociee || ''}`;
  return isCommunicationDepartmentName(combined);
}

export function getGalerieMediaAccess(
  currentUser: UserProfile | null,
  departments: DepartmentItem[] = [],
  activeDelegation?: PastorDelegation | null
): GalerieAccessResult {
  // 1. Pasteur principal
  if (currentUser?.role === 'PASTEUR') {
    return {
      canUploadAndDownload: true,
      roleLabel: 'Pasteur',
      reason: 'Accès complet autorisé en tant que Pasteur.',
    };
  }

  // 2. Délégation officielle du Responsable Communication
  if (isCommunicationDelegation(activeDelegation)) {
    return {
      canUploadAndDownload: true,
      roleLabel: 'Responsable de la Com',
      reason: 'Accès complet autorisé via la délégation du Département Communication.',
    };
  }

  if (!currentUser) {
    return {
      canUploadAndDownload: false,
      roleLabel: null,
      reason:
        'Connectez-vous avec un compte Pasteur, Responsable de la Com ou Membre de la Com pour ajouter ou télécharger des photos et vidéos.',
    };
  }

  // Si une délégation d'un autre rôle (ex: Membre, Berger, Tribu, autre département) est active
  if (
    activeDelegation &&
    activeDelegation.actif !== false &&
    activeDelegation.typePortion !== 'RESPONSABLE_DEPARTEMENT'
  ) {
    return {
      canUploadAndDownload: false,
      roleLabel: null,
      reason:
        'Seuls le Pasteur, le Responsable de la Com et les membres du département Communication peuvent ajouter ou télécharger des photos et vidéos.',
    };
  }

  const userFullName = normalizeText(`${currentUser.firstName} ${currentUser.lastName}`);
  const userFullNameRev = normalizeText(`${currentUser.lastName} ${currentUser.firstName}`);
  const userEmail = (currentUser.email || '').trim().toLowerCase();
  const userPhone = cleanPhone(currentUser.phone);

  // 3. Vérification via les champs département du profil membre
  const hasComDeptInProfile =
    isCommunicationDepartmentId(currentUser.departmentId) ||
    (Array.isArray(currentUser.departmentIds) &&
      currentUser.departmentIds.some((id) => isCommunicationDepartmentId(id))) ||
    isCommunicationDepartmentName(currentUser.departmentName) ||
    (Array.isArray(currentUser.departmentNames) &&
      currentUser.departmentNames.some((n) => isCommunicationDepartmentName(n)));

  // 4. Vérification via l'annuaire officiel du Département Communication
  const comDepts = departments.filter(
    (d) => isCommunicationDepartmentId(d.id) || isCommunicationDepartmentName(d.name)
  );

  let isComLeader = false;
  let isComDirectoryMember = false;

  for (const dept of comDepts) {
    const leaderPhone = cleanPhone(dept.leaderPhone);
    const leaderEmail = (dept.leaderEmail || '').trim().toLowerCase();
    const leaderName = normalizeText(dept.leaderName);

    if (
      (leaderPhone && userPhone && leaderPhone === userPhone) ||
      (leaderEmail && userEmail && leaderEmail === userEmail) ||
      (leaderName &&
        userFullName &&
        (leaderName === userFullName || leaderName === userFullNameRev))
    ) {
      isComLeader = true;
    }

    for (const dm of dept.membersList || []) {
      const dmPhone = cleanPhone(dm.telephone);
      const dmEmail = (dm.email || '').trim().toLowerCase();
      const dmName = normalizeText(`${dm.prenom} ${dm.nom}`);
      const dmNameRev = normalizeText(`${dm.nom} ${dm.prenom}`);

      const matched =
        (dm.id && dm.id === currentUser.id) ||
        (dmPhone && userPhone && dmPhone === userPhone) ||
        (dmEmail && userEmail && dmEmail === userEmail) ||
        (dmName &&
          userFullName &&
          (dmName === userFullName || dmNameRev === userFullName));

      if (matched) {
        isComDirectoryMember = true;
        if (normalizeText(dm.roleInDepartment).includes('responsable')) {
          isComLeader = true;
        }
      }
    }
  }

  if (isComLeader || (hasComDeptInProfile && currentUser.role === 'RESPONSABLE')) {
    return {
      canUploadAndDownload: true,
      roleLabel: 'Responsable de la Com',
      reason: 'Accès complet autorisé en tant que Responsable de la Communication.',
    };
  }

  if (hasComDeptInProfile || isComDirectoryMember) {
    return {
      canUploadAndDownload: true,
      roleLabel: 'Membre de la Com',
      reason: 'Accès autorisé en tant que membre du Département Communication.',
    };
  }

  return {
    canUploadAndDownload: false,
    roleLabel: null,
    reason:
      'Consultation seule : seuls le Pasteur, le Responsable de la Com et les membres du département Communication peuvent ajouter ou télécharger des photos et vidéos.',
  };
}

export function buildGalerieAuthHeaders(
  currentUser: UserProfile | null,
  activeDelegation?: PastorDelegation | null
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (currentUser?.id) {
    headers['x-user-id'] = currentUser.id;
  }
  if (activeDelegation?.id) {
    headers['x-delegation-id'] = activeDelegation.id;
  }
  return headers;
}
