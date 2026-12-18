import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import * as webpush from 'web-push';
import dotenv from 'dotenv';
import { INITIAL_MEMBERS, INITIAL_PRODUCTS, INITIAL_OPPORTUNITIES, INITIAL_DEPARTMENTS, INITIAL_EVENTS, INITIAL_POSTS } from './src/data/mockData';
import { INFLUENCE_GATES, INITIAL_GATE_MEMBERS } from './src/data/influenceGatesData';
import { INITIAL_TRIBES, INITIAL_TRIBE_MEMBERS } from './src/data/tribesData';
import { INITIAL_FAMILLES_HONNEUR, INITIAL_FAMILLE_INSCRIPTIONS } from './src/data/famillesHonneurData';
import { INITIAL_CULTES_RESUMES, INITIAL_RAPPORT_TEMPLATES, INITIAL_RAPPORTS_SOUMIS, INITIAL_RAPPORTS_SPECIAUX, INITIAL_CULTE_PRESENCES, PASTOR_USER_PROFILE } from './src/data/pastorData';
import { INITIAL_COEUR_CAMPAGNES, INITIAL_COEUR_DEMANDES } from './src/data/coeurHonneurData';
import { INITIAL_PASTOR_DELEGATIONS } from './src/data/pastorDelegationsData';
import { UserProfile, ProductItem, OpportunityItem, AISearchResult, GateMemberProfile, TribeMember, TribeInfo, FamilleHonneur, FamilleHonneurInscription, CulteResume, RapportTemplate, RapportSoumis, RapportSpecial, CultePresenceRecord, DepartmentItem, DepartmentMember, CoeurCampagneAide, CoeurDemandeAide, MemberChatMessage, GalerieEvenement, GalerieMediaItem, ComptabiliteTransaction, PastorBroadcastRecord, PastorBroadcastRecipientStatus, PastorBroadcastTargetScope, PastorDelegation } from './src/types';

dotenv.config();

const app = express();
const PORT = 3000;

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
const GALERIE_UPLOADS_DIR = path.join(UPLOADS_DIR, 'galerie');
const CHAT_UPLOADS_DIR = path.join(UPLOADS_DIR, 'chat');
fs.mkdirSync(GALERIE_UPLOADS_DIR, { recursive: true });
fs.mkdirSync(CHAT_UPLOADS_DIR, { recursive: true });

app.use(express.json({ limit: '50mb' }));
app.get('/uploads/galerie/:storedFileName', (req, _res, next) => {
  const safeName = path.basename(req.params.storedFileName || '');
  if (safeName) {
    ensureGalerieFileOnDisk(safeName);
  }
  next();
});
app.use('/uploads/chat', (_req, res, next) => {
  res.setHeader('Cache-Control', 'private, max-age=86400');
  next();
});
app.use('/uploads', express.static(UPLOADS_DIR));

// In-memory data store with live state
let members: UserProfile[] = [...INITIAL_MEMBERS];
let products: ProductItem[] = [...INITIAL_PRODUCTS];
let opportunities: OpportunityItem[] = [...INITIAL_OPPORTUNITIES];
let posts = [...INITIAL_POSTS];
let departments: DepartmentItem[] = [...INITIAL_DEPARTMENTS];
const events = [...INITIAL_EVENTS];
let gateMembers: GateMemberProfile[] = [...INITIAL_GATE_MEMBERS];
let tribes: TribeInfo[] = [...INITIAL_TRIBES];
let tribeMembers: TribeMember[] = [...INITIAL_TRIBE_MEMBERS];
let famillesHonneur: FamilleHonneur[] = [...INITIAL_FAMILLES_HONNEUR];
let familleInscriptions: FamilleHonneurInscription[] = [...INITIAL_FAMILLE_INSCRIPTIONS];
let cultesResumes: CulteResume[] = [...INITIAL_CULTES_RESUMES];
let rapportTemplates: RapportTemplate[] = [...INITIAL_RAPPORT_TEMPLATES];
let rapportsSoumis: RapportSoumis[] = [...INITIAL_RAPPORTS_SOUMIS];
let rapportsSpeciaux: RapportSpecial[] = [...INITIAL_RAPPORTS_SPECIAUX];
let cultesPresences: CultePresenceRecord[] = [...INITIAL_CULTE_PRESENCES];
let coeurCampagnes: CoeurCampagneAide[] = [...INITIAL_COEUR_CAMPAGNES];
let coeurDemandes: CoeurDemandeAide[] = [...INITIAL_COEUR_DEMANDES];
let memberMessages: MemberChatMessage[] = [];
let whatsappOutbox: Array<{
  id: string;
  messageId: string;
  to: string;
  recipientName: string;
  senderName: string;
  content: string;
  createdAt: string;
  status: string;
}> = [];
let galerieEvenements: GalerieEvenement[] = [];
let comptabiliteTransactions: ComptabiliteTransaction[] = [];
let pastorBroadcasts: PastorBroadcastRecord[] = [];
let pastorDelegations: PastorDelegation[] = [...INITIAL_PASTOR_DELEGATIONS];

interface PushSubscriptionRecord {
  id: string;
  userId: string;
  userName?: string;
  role?: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: string;
  updatedAt: string;
}

let pushSubscriptions: PushSubscriptionRecord[] = [];
let vapidKeys: { publicKey: string; privateKey: string } | null = null;

// File-backed persistence to keep live data across server restarts
const DB_FILE = path.join(process.cwd(), 'data-storage.json');

function loadStore() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const data = JSON.parse(raw);
      if (Array.isArray(data.members) && data.members.length > 0) members = data.members;
      if (Array.isArray(data.departments) && data.departments.length > 0) departments = data.departments;
      if (Array.isArray(data.tribes) && data.tribes.length > 0) tribes = data.tribes;
      if (Array.isArray(data.tribeMembers) && data.tribeMembers.length > 0) tribeMembers = data.tribeMembers;
      if (Array.isArray(data.gateMembers) && data.gateMembers.length > 0) gateMembers = data.gateMembers;
      if (Array.isArray(data.famillesHonneur) && data.famillesHonneur.length > 0) famillesHonneur = data.famillesHonneur;
      if (Array.isArray(data.familleInscriptions) && data.familleInscriptions.length > 0) familleInscriptions = data.familleInscriptions;
      if (Array.isArray(data.cultesPresences) && data.cultesPresences.length > 0) cultesPresences = data.cultesPresences;
      if (Array.isArray(data.coeurCampagnes) && data.coeurCampagnes.length > 0) coeurCampagnes = data.coeurCampagnes;
      if (Array.isArray(data.coeurDemandes) && data.coeurDemandes.length > 0) coeurDemandes = data.coeurDemandes;
      if (Array.isArray(data.cultesResumes) && data.cultesResumes.length > 0) cultesResumes = data.cultesResumes;
      if (Array.isArray(data.rapportsSoumis) && data.rapportsSoumis.length > 0) rapportsSoumis = data.rapportsSoumis;
      if (Array.isArray(data.rapportsSpeciaux) && data.rapportsSpeciaux.length > 0) rapportsSpeciaux = data.rapportsSpeciaux;
      if (Array.isArray(data.products) && data.products.length > 0) products = data.products;
      if (Array.isArray(data.opportunities) && data.opportunities.length > 0) opportunities = data.opportunities;
      if (Array.isArray(data.posts) && data.posts.length > 0) posts = data.posts;
      if (Array.isArray(data.memberMessages)) memberMessages = data.memberMessages;
      if (Array.isArray(data.whatsappOutbox)) whatsappOutbox = data.whatsappOutbox;
      if (Array.isArray(data.galerieEvenements)) galerieEvenements = data.galerieEvenements;
      if (Array.isArray(data.comptabiliteTransactions)) comptabiliteTransactions = data.comptabiliteTransactions;
      if (Array.isArray(data.pastorBroadcasts)) pastorBroadcasts = data.pastorBroadcasts;
      if (Array.isArray(data.pastorDelegations) && data.pastorDelegations.length > 0) pastorDelegations = data.pastorDelegations;
      if (Array.isArray(data.pushSubscriptions)) pushSubscriptions = data.pushSubscriptions;
      if (data.vapidKeys && data.vapidKeys.publicKey && data.vapidKeys.privateKey) {
        vapidKeys = data.vapidKeys;
      }
    }
  } catch (err) {
    console.error('Erreur chargement data-storage.json:', err);
  }
}

function ensurePastorMemberExists() {
  const idx = members.findIndex((m) => m.id === PASTOR_USER_PROFILE.id);
  if (idx === -1) {
    members.unshift({ ...PASTOR_USER_PROFILE });
  }
}

let pendingSaveTimer: ReturnType<typeof setTimeout> | null = null;

function buildStoreJson(): string {
  return JSON.stringify({
    members,
    departments,
    tribes,
    tribeMembers,
    gateMembers,
    famillesHonneur,
    familleInscriptions,
    cultesPresences,
    coeurCampagnes,
    coeurDemandes,
    cultesResumes,
    rapportsSoumis,
    rapportsSpeciaux,
    products,
    opportunities,
    posts,
    memberMessages,
    whatsappOutbox,
    galerieEvenements,
    comptabiliteTransactions,
    pastorBroadcasts,
    pastorDelegations,
    pushSubscriptions,
    vapidKeys,
    updatedAt: new Date().toISOString(),
  });
}

function saveStore() {
  try {
    if (pendingSaveTimer) {
      clearTimeout(pendingSaveTimer);
      pendingSaveTimer = null;
    }
    fs.writeFileSync(DB_FILE, buildStoreJson(), 'utf-8');
  } catch (err) {
    console.error('Erreur sauvegarde data-storage.json:', err);
  }
}

function scheduleSaveStore() {
  if (pendingSaveTimer) return;
  pendingSaveTimer = setTimeout(() => {
    pendingSaveTimer = null;
    fs.writeFile(DB_FILE, buildStoreJson(), 'utf-8', (err) => {
      if (err) console.error('Erreur sauvegarde asynchrone data-storage.json:', err);
    });
  }, 180);
}

loadStore();
ensurePastorMemberExists();

function initWebPushConfig() {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPublic && envPrivate) {
    vapidKeys = { publicKey: envPublic, privateKey: envPrivate };
  } else if (!vapidKeys) {
    vapidKeys = webpush.generateVAPIDKeys();
    saveStore();
  }
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:contact@vasesconnect.org';
  webpush.setVapidDetails(subject, vapidKeys.publicKey, vapidKeys.privateKey);
}

initWebPushConfig();

// Lazy initialize Gemini AI client
let aiClient: GoogleGenAI | null = null;
function getAIClient(): GoogleGenAI | null {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// REST API Endpoints
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Data endpoints
app.get('/api/data/all', (req, res) => {
  res.json({
    members,
    products,
    opportunities,
    departments,
    events,
    posts,
    gates: INFLUENCE_GATES,
    gateMembers,
    tribes,
    tribeMembers,
    famillesHonneur,
    familleInscriptions,
    cultesPresences,
    galerieEvenements,
  });
});

// Members directory endpoint
app.get('/api/members', (req, res) => {
  res.json({ members });
});

// 12 Influence Gates endpoints (Pasteur Mohammed Sanogo)
app.get('/api/gates', (req, res) => {
  res.json({ gates: INFLUENCE_GATES });
});

app.get('/api/gates/members', (req, res) => {
  const { gateId } = req.query;
  if (gateId && typeof gateId === 'string') {
    const filtered = gateMembers.filter(m => m.gateId === gateId);
    res.json({ members: filtered });
  } else {
    res.json({ members: gateMembers });
  }
});

app.post('/api/gates/members', (req, res) => {
  const profile: GateMemberProfile = req.body;
  if (!profile.id) {
    profile.id = 'gm-' + Date.now();
  }
  const existingIdx = gateMembers.findIndex(
    m => m.id === profile.id || (m.userId === profile.userId && m.gateId === profile.gateId)
  );
  if (existingIdx !== -1) {
    gateMembers[existingIdx] = profile;
  } else {
    gateMembers.unshift(profile);
  }
  saveStore();
  res.json({ success: true, profile });
});

// Les 12 Tribus endpoints
app.get('/api/tribes', (req, res) => {
  res.json({ tribes });
});

app.get('/api/tribes/members', (req, res) => {
  const { tribeId } = req.query;
  if (tribeId && typeof tribeId === 'string') {
    const filtered = tribeMembers.filter(m => m.tribeId === tribeId);
    res.json({ members: filtered });
  } else {
    res.json({ members: tribeMembers });
  }
});

app.post('/api/tribes/members', (req, res) => {
  const member: TribeMember = req.body;
  if (!member.id) {
    member.id = 'tm-' + Date.now();
  }
  const existingIdx = tribeMembers.findIndex(
    m => m.id === member.id ||
      (m.userId && member.userId && m.userId === member.userId && m.tribeId === member.tribeId) ||
      (member.numero && m.numero && m.numero.replace(/\s+/g, '') === member.numero.replace(/\s+/g, '') && m.tribeId === member.tribeId) ||
      (member.nom && member.prenom && m.nom.toLowerCase().trim() === member.nom.toLowerCase().trim() && m.prenom.toLowerCase().trim() === member.prenom.toLowerCase().trim() && m.tribeId === member.tribeId)
  );
  if (existingIdx !== -1) {
    tribeMembers[existingIdx] = { ...tribeMembers[existingIdx], ...member };
  } else {
    tribeMembers.unshift(member);
  }

  // If registering as leader, also update leader in tribes array
  if (member.roleInTribe === 'PATRIARCHE' || member.roleInTribe === 'MATRIARCHE') {
    const tIdx = tribes.findIndex(t => t.id === member.tribeId);
    if (tIdx !== -1) {
      tribes[tIdx] = {
        ...tribes[tIdx],
        leader: {
          title: member.roleInTribe === 'MATRIARCHE' ? 'Matriarche' : 'Patriarche',
          nom: member.nom,
          prenom: member.prenom,
          phone: member.numero,
          quartier: member.quartier,
          photoUrl: member.photoUrl,
          assignedAt: member.registeredAt,
        }
      };
    }
  }

  saveStore();
  res.json({ success: true, member, tribeMembersCount: tribeMembers.length });
});

// Departments endpoints
app.get('/api/departments', (req, res) => {
  res.json({ departments });
});

app.post('/api/departments', (req, res) => {
  const newDept: DepartmentItem = req.body;
  if (!newDept.id) {
    newDept.id = 'dept-' + Date.now();
  }
  if (!newDept.membersList) {
    newDept.membersList = [];
  }
  departments.unshift(newDept);
  saveStore();
  res.json({ success: true, department: newDept });
});

app.post('/api/departments/:id/members', (req, res) => {
  const { id } = req.params;
  const member: DepartmentMember = req.body;
  const dept = departments.find(d => d.id === id);
  if (!dept) {
    return res.status(404).json({ error: 'Département introuvable' });
  }
  if (!member.id) {
    member.id = 'dm-' + Date.now();
  }
  member.departmentId = id;
  if (!dept.membersList) {
    dept.membersList = [];
  }
  const cleanPhone = (p?: string) => (p ? p.replace(/\s+/g, '') : '');
  const existingIdx = dept.membersList.findIndex(m =>
    m.id === member.id ||
    (m.memberId && member.memberId && m.memberId === member.memberId) ||
    (member.email && m.email && m.email.toLowerCase().trim() === member.email.toLowerCase().trim()) ||
    (member.telephone && m.telephone && cleanPhone(m.telephone) === cleanPhone(member.telephone)) ||
    (member.nom && member.prenom && m.nom.toLowerCase().trim() === member.nom.toLowerCase().trim() && m.prenom.toLowerCase().trim() === member.prenom.toLowerCase().trim())
  );
  if (existingIdx !== -1) {
    dept.membersList[existingIdx] = { ...dept.membersList[existingIdx], ...member };
  } else {
    dept.membersList.unshift(member);
    dept.memberCount = dept.membersList.length;
  }
  saveStore();
  res.json({ success: true, member, department: dept });
});

// Familles d'Honneur endpoints
app.get('/api/familles-honneur', (req, res) => {
  const { commune, quartier } = req.query;
  let filtered = [...famillesHonneur];
  if (commune && typeof commune === 'string' && commune !== 'Toutes') {
    filtered = filtered.filter(f => f.commune.toLowerCase() === commune.toLowerCase());
  }
  if (quartier && typeof quartier === 'string' && quartier !== 'Tous les quartiers') {
    filtered = filtered.filter(f => f.quartier.toLowerCase().includes(quartier.toLowerCase()));
  }
  res.json({ familles: filtered });
});

app.post('/api/familles-honneur', (req, res) => {
  const newFamille: FamilleHonneur = req.body;
  if (!newFamille.id) {
    newFamille.id = 'fh-' + Date.now();
  }
  if (!newFamille.createdAt) {
    newFamille.createdAt = new Date().toISOString();
  }
  const existingIdx = famillesHonneur.findIndex(f => f.id === newFamille.id);
  if (existingIdx !== -1) {
    famillesHonneur[existingIdx] = newFamille;
  } else {
    famillesHonneur.unshift(newFamille);
  }
  saveStore();
  res.json({ success: true, famille: newFamille });
});

app.get('/api/familles-honneur/inscriptions', (req, res) => {
  const { familleId } = req.query;
  if (familleId && typeof familleId === 'string') {
    const list = familleInscriptions.filter(i => i.familleId === familleId);
    return res.json({ inscriptions: list });
  }
  res.json({ inscriptions: familleInscriptions });
});

app.post('/api/familles-honneur/inscriptions', (req, res) => {
  const inscription: FamilleHonneurInscription = req.body;
  if (!inscription.id) {
    inscription.id = 'fhi-' + Date.now();
  }
  if (!inscription.dateInscription) {
    inscription.dateInscription = new Date().toISOString().split('T')[0];
  }
  familleInscriptions.unshift(inscription);

  // Update count in famille
  const fIdx = famillesHonneur.findIndex(f => f.id === inscription.familleId);
  if (fIdx !== -1) {
    famillesHonneur[fIdx].membresInscritsCount = (famillesHonneur[fIdx].membresInscritsCount || 0) + 1;
  }

  saveStore();
  res.json({ success: true, inscription });
});

// ==========================================
// LE CŒUR D'HONNEUR - ESPACE SOCIAL API
// ==========================================

app.get('/api/coeur-honneur/campagnes', (req, res) => {
  res.json(coeurCampagnes);
});

app.post('/api/coeur-honneur/campagnes', (req, res) => {
  const nouvelleCampagne: CoeurCampagneAide = req.body;
  if (!nouvelleCampagne.id) {
    nouvelleCampagne.id = `camp-${Date.now()}`;
  }
  coeurCampagnes.unshift(nouvelleCampagne);
  saveStore();
  res.json({ success: true, campagne: nouvelleCampagne });
});

app.get('/api/coeur-honneur/demandes', (req, res) => {
  res.json(coeurDemandes);
});

app.post('/api/coeur-honneur/demandes', (req, res) => {
  const nouvelleDemande: CoeurDemandeAide = req.body;
  if (!nouvelleDemande.id) {
    nouvelleDemande.id = `dem-${Date.now()}`;
  }
  coeurDemandes.unshift(nouvelleDemande);
  // Incrémenter le compteur de la campagne si liée
  if (nouvelleDemande.campagneId) {
    const cIdx = coeurCampagnes.findIndex(c => c.id === nouvelleDemande.campagneId);
    if (cIdx !== -1) {
      coeurCampagnes[cIdx].nombreDemandesRecues = (coeurCampagnes[cIdx].nombreDemandesRecues || 0) + 1;
    }
  }
  saveStore();
  res.json({ success: true, demande: nouvelleDemande });
});

app.put('/api/coeur-honneur/demandes/:id', (req, res) => {
  const { id } = req.params;
  const updatedData: Partial<CoeurDemandeAide> = req.body;
  const dIdx = coeurDemandes.findIndex(d => d.id === id);
  if (dIdx !== -1) {
    coeurDemandes[dIdx] = { ...coeurDemandes[dIdx], ...updatedData };
    saveStore();
    res.json({ success: true, demande: coeurDemandes[dIdx] });
  } else {
    res.status(404).json({ error: 'Demande non trouvée' });
  }
});

// ==========================================
// ESPACE PASTEUR API ROUTES
// ==========================================

app.get('/api/pastor/data', (req, res) => {
  res.json({
    cultes: cultesResumes,
    templates: rapportTemplates,
    rapports: rapportsSoumis,
    rapportsSpeciaux: rapportsSpeciaux,
    cultesPresences: cultesPresences,
    comptabiliteTransactions,
    pastorBroadcasts,
  });
});

// Service Comptable Pastoral (Dîmes, Offrandes, Dons, Dépenses & Autres)
app.get('/api/pastor/comptabilite', (_req, res) => {
  const sorted = [...comptabiliteTransactions].sort((a, b) => {
    const d = (b.date || '').localeCompare(a.date || '');
    if (d !== 0) return d;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  res.json({ transactions: sorted });
});

app.post('/api/pastor/comptabilite', (req, res) => {
  const body = req.body || {};
  const montantNum = Number(body.montant);
  const libelle = String(body.libelle || '').trim();
  const date = String(body.date || '').trim();

  if (!date || !libelle || Number.isNaN(montantNum) || montantNum <= 0) {
    res.status(400).json({ error: 'Veuillez renseigner une date, un libellé et un montant valide.' });
    return;
  }

  const record: ComptabiliteTransaction = {
    id: body.id || `compta-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date,
    nature: body.nature === 'DEPENSE' ? 'DEPENSE' : 'RECETTE',
    categorie: body.categorie || (body.nature === 'DEPENSE' ? 'DEPENSE_FONCTIONNEMENT' : 'OFFRANDE'),
    libelle,
    montant: Math.round(montantNum),
    devise: String(body.devise || 'FCFA'),
    modePaiement: body.modePaiement || 'ESPECES',
    culteOuOrigine: body.culteOuOrigine ? String(body.culteOuOrigine).trim() : undefined,
    membreOuBeneficiaire: body.membreOuBeneficiaire ? String(body.membreOuBeneficiaire).trim() : undefined,
    notes: body.notes ? String(body.notes).trim() : undefined,
    enregistrePar: String(body.enregistrePar || 'Pasteur Samuel YOMO'),
    createdAt: body.createdAt || new Date().toISOString(),
  };

  const existingIdx = comptabiliteTransactions.findIndex((t) => t.id === record.id);
  if (existingIdx !== -1) {
    comptabiliteTransactions[existingIdx] = record;
  } else {
    comptabiliteTransactions.unshift(record);
  }
  saveStore();
  res.json({ success: true, transaction: record });
});

app.put('/api/pastor/comptabilite/:id', (req, res) => {
  const { id } = req.params;
  const idx = comptabiliteTransactions.findIndex((t) => t.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Écriture comptable introuvable.' });
    return;
  }
  const body = req.body || {};
  const montantNum = body.montant !== undefined ? Number(body.montant) : comptabiliteTransactions[idx].montant;
  if (Number.isNaN(montantNum) || montantNum <= 0) {
    res.status(400).json({ error: 'Montant invalide.' });
    return;
  }
  comptabiliteTransactions[idx] = {
    ...comptabiliteTransactions[idx],
    ...body,
    montant: Math.round(montantNum),
    id,
  };
  saveStore();
  res.json({ success: true, transaction: comptabiliteTransactions[idx] });
});

app.delete('/api/pastor/comptabilite/:id', (req, res) => {
  const { id } = req.params;
  comptabiliteTransactions = comptabiliteTransactions.filter((t) => t.id !== id);
  saveStore();
  res.json({ success: true });
});

// Présences aux Cultes (7h30 et 10h30)
app.get('/api/pastor/cultes-presences', (req, res) => {
  const { date, culte, tribeId } = req.query;
  let filtered = [...cultesPresences];

  if (date) {
    filtered = filtered.filter(p => p.dateDimanche === date);
  }
  if (culte && culte !== 'TOUS') {
    filtered = filtered.filter(p => p.culte === culte);
  }
  if (tribeId && tribeId !== 'TOUTES') {
    filtered = filtered.filter(p => p.tribeId === tribeId);
  }

  res.json(filtered);
});

function upsertCultePresenceRecord(rawRecord: CultePresenceRecord): {
  presence: CultePresenceRecord;
  created: boolean;
  updated: boolean;
  newMember?: TribeMember;
} {
  const record: CultePresenceRecord = {
    ...rawRecord,
    id: rawRecord.id || 'cp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    confirmeAt: rawRecord.confirmeAt || new Date().toISOString(),
    syncStatus: 'synced',
    syncedAt: new Date().toISOString(),
  };

  const norm = (s?: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  const cleanPhone = (p?: string) => (p || '').replace(/[^0-9]/g, '');

  const recPhone = cleanPhone(record.telephone);
  const recNom = norm(record.nom);
  const recPrenom = norm(record.prenom);

  // Associer au membre de tribu existant si memberId non fourni
  let createdTribeMember: TribeMember | undefined;
  if (record.tribeId && !record.memberId) {
    const existingTribeMember = tribeMembers.find((tm) => {
      if (tm.tribeId !== record.tribeId) return false;
      const tmPhone = cleanPhone(tm.numero);
      if (recPhone && tmPhone && (tmPhone === recPhone || tmPhone.endsWith(recPhone) || recPhone.endsWith(tmPhone))) {
        return true;
      }
      return (
        (norm(tm.nom) === recNom && norm(tm.prenom) === recPrenom) ||
        (norm(tm.nom) === recPrenom && norm(tm.prenom) === recNom)
      );
    });

    if (!existingTribeMember) {
      createdTribeMember = {
        id: 'tm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        tribeId: record.tribeId,
        nom: record.nom,
        prenom: record.prenom,
        numero: record.telephone,
        quartier: record.quartier || 'Non spécifié',
        photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
        roleInTribe: record.statutMembre === 'RESPONSABLE' ? 'RESPONSABLE' : 'MEMBRE',
        registeredAt: record.dateDimanche,
      };
      tribeMembers.unshift(createdTribeMember);
      record.memberId = createdTribeMember.id;
    } else {
      record.memberId = existingTribeMember.id;
    }
  }

  // Vérifier si une présence existe déjà pour ce membre et cette date/culte
  const existingIdx = cultesPresences.findIndex((p) => {
    if (p.id && record.id && p.id === record.id) return true;
    if (p.dateDimanche !== record.dateDimanche || p.culte !== record.culte) return false;
    if (record.memberId && p.memberId && p.memberId === record.memberId) return true;
    const pPhone = cleanPhone(p.telephone);
    if (recPhone && pPhone && (pPhone === recPhone || pPhone.endsWith(recPhone) || recPhone.endsWith(pPhone))) {
      return true;
    }
    return (
      (norm(p.nom) === recNom && norm(p.prenom) === recPrenom) ||
      (norm(p.nom) === recPrenom && norm(p.prenom) === recNom)
    );
  });

  if (existingIdx !== -1) {
    cultesPresences[existingIdx] = { ...cultesPresences[existingIdx], ...record };
    return {
      presence: cultesPresences[existingIdx],
      created: false,
      updated: true,
      newMember: createdTribeMember,
    };
  }

  cultesPresences.unshift(record);
  return {
    presence: record,
    created: true,
    updated: false,
    newMember: createdTribeMember,
  };
}

app.post('/api/pastor/cultes-presences', (req, res) => {
  const result = upsertCultePresenceRecord(req.body);
  saveStore();
  res.json({
    success: true,
    presence: result.presence,
    created: result.created,
    updated: result.updated,
    newMember: result.newMember,
  });
});

app.post('/api/pastor/cultes-presences/sync', (req, res) => {
  const incoming: CultePresenceRecord[] = Array.isArray(req.body?.presences)
    ? req.body.presences
    : Array.isArray(req.body)
    ? req.body
    : [];

  if (incoming.length === 0) {
    return res.json({
      success: true,
      syncedIds: [],
      syncedRecords: [],
      createdMembers: [],
      cultesPresences,
    });
  }

  // Trier par date de confirmation croissante afin que la modification la plus récente l'emporte
  const sortedIncoming = [...incoming].sort(
    (a, b) => new Date(a.confirmeAt || 0).getTime() - new Date(b.confirmeAt || 0).getTime()
  );

  const syncedIds: string[] = [];
  const syncedRecords: CultePresenceRecord[] = [];
  const createdMembers: TribeMember[] = [];

  for (const item of sortedIncoming) {
    if (!item || !item.nom || !item.prenom || !item.dateDimanche) continue;
    const resItem = upsertCultePresenceRecord(item);
    if (item.id) syncedIds.push(item.id);
    if (resItem.presence.id && !syncedIds.includes(resItem.presence.id)) {
      syncedIds.push(resItem.presence.id);
    }
    syncedRecords.push(resItem.presence);
    if (resItem.newMember) {
      createdMembers.push(resItem.newMember);
    }
  }

  saveStore();
  res.json({
    success: true,
    syncedIds,
    syncedRecords,
    createdMembers,
    cultesPresences,
  });
});

app.delete('/api/pastor/cultes-presences/:id', (req, res) => {
  const { id } = req.params;
  cultesPresences = cultesPresences.filter(p => p.id !== id);
  saveStore();
  res.json({ success: true });
});

app.post('/api/pastor/cultes', (req, res) => {
  const newCulte: CulteResume = req.body;
  if (!newCulte.id) {
    newCulte.id = 'culte-' + Date.now();
  }
  cultesResumes.unshift(newCulte);
  saveStore();
  res.json({ success: true, culte: newCulte });
});

app.post('/api/pastor/templates', (req, res) => {
  const newTemplate: RapportTemplate = req.body;
  if (!newTemplate.id) {
    newTemplate.id = 'tpl-' + Date.now();
  }
  rapportTemplates.push(newTemplate);
  saveStore();
  res.json({ success: true, template: newTemplate });
});

app.post('/api/pastor/rapports', (req, res) => {
  const newRapport: RapportSoumis = req.body;
  if (!newRapport.id) {
    newRapport.id = 'rap-' + Date.now();
  }
  rapportsSoumis.unshift(newRapport);
  saveStore();
  res.json({ success: true, rapport: newRapport });
});

app.put('/api/pastor/rapports/:id', (req, res) => {
  const { id } = req.params;
  const index = rapportsSoumis.findIndex(r => r.id === id);
  if (index !== -1) {
    rapportsSoumis[index] = { ...rapportsSoumis[index], ...req.body };
    saveStore();
    res.json({ success: true, rapport: rapportsSoumis[index] });
  } else {
    res.status(404).json({ error: 'Rapport non trouvé' });
  }
});

app.post('/api/pastor/speciaux', (req, res) => {
  const newSpecial: RapportSpecial = req.body;
  if (!newSpecial.id) {
    newSpecial.id = 'spec-' + Date.now();
  }
  rapportsSpeciaux.unshift(newSpecial);
  saveStore();
  res.json({ success: true, special: newSpecial });
});

app.post('/api/members', (req, res) => {
  const newMember: UserProfile = req.body;
  if (!newMember.id) {
    newMember.id = 'usr-' + Date.now();
  }
  const cleanPhone = (p?: string) => (p ? p.replace(/\s+/g, '') : '');
  const existingIdx = members.findIndex(m =>
    m.id === newMember.id ||
    (m.email && newMember.email && m.email.toLowerCase().trim() === newMember.email.toLowerCase().trim()) ||
    (m.phone && newMember.phone && cleanPhone(m.phone) === cleanPhone(newMember.phone)) ||
    (m.firstName && m.lastName && newMember.firstName && newMember.lastName &&
      m.firstName.toLowerCase().trim() === newMember.firstName.toLowerCase().trim() &&
      m.lastName.toLowerCase().trim() === newMember.lastName.toLowerCase().trim())
  );
  if (existingIdx !== -1) {
    members[existingIdx] = { ...members[existingIdx], ...newMember };
  } else {
    members.unshift(newMember);
  }
  saveStore();
  res.json({ success: true, member: newMember });
});

app.put('/api/members/:id', (req, res) => {
  const { id } = req.params;
  const index = members.findIndex(m => m.id === id);
  if (index !== -1) {
    members[index] = { ...members[index], ...req.body };
    saveStore();
    res.json({ success: true, member: members[index] });
  } else {
    res.status(404).json({ error: 'Membre non trouvé' });
  }
});

app.post('/api/products', (req, res) => {
  const newProduct: ProductItem = req.body;
  if (!newProduct.id) {
    newProduct.id = 'prod-' + Date.now();
  }
  products.unshift(newProduct);
  saveStore();
  res.json({ success: true, product: newProduct });
});

app.post('/api/opportunities', (req, res) => {
  const newOpp: OpportunityItem = req.body;
  if (!newOpp.id) {
    newOpp.id = 'opp-' + Date.now();
  }
  opportunities.unshift(newOpp);
  saveStore();
  res.json({ success: true, opportunity: newOpp });
});

app.get('/api/posts', (req, res) => {
  res.json({ posts });
});

app.post('/api/posts', (req, res) => {
  const newPost = req.body;
  if (!newPost.id) {
    newPost.id = 'post-' + Date.now();
  }
  if (!Array.isArray(newPost.comments)) {
    newPost.comments = [];
  }
  if (typeof newPost.likesCount !== 'number') {
    newPost.likesCount = 1;
  }
  if (!newPost.createdAt) {
    newPost.createdAt = new Date().toISOString();
  }
  const existingIdx = posts.findIndex(p => p.id === newPost.id);
  if (existingIdx !== -1) {
    posts[existingIdx] = { ...posts[existingIdx], ...newPost };
  } else {
    posts.unshift(newPost);
  }
  saveStore();
  res.json({ success: true, post: newPost });
});

app.post('/api/posts/:id/like', (req, res) => {
  const { id } = req.params;
  const { delta } = req.body || {};
  const post = posts.find(p => p.id === id);
  if (post) {
    if (typeof delta === 'number') {
      post.likesCount = Math.max(0, (post.likesCount || 0) + delta);
    } else {
      post.likedByCurrentUser = !post.likedByCurrentUser;
      post.likesCount = Math.max(0, (post.likesCount || 0) + (post.likedByCurrentUser ? 1 : -1));
    }
    saveStore();
    res.json({ success: true, likesCount: post.likesCount, liked: post.likedByCurrentUser });
  } else {
    res.status(404).json({ error: 'Post non trouvé' });
  }
});

app.post('/api/posts/:id/comments', (req, res) => {
  const { id } = req.params;
  const post = posts.find(p => p.id === id);
  if (!post) {
    res.status(404).json({ error: 'Post non trouvé' });
    return;
  }
  const { id: commentId, authorName, authorPhoto, content, createdAt } = req.body || {};
  if (!content || typeof content !== 'string' || !content.trim()) {
    res.status(400).json({ error: 'Le commentaire ne peut pas être vide' });
    return;
  }
  const newComment = {
    id: commentId || 'c-' + Date.now(),
    authorName: authorName || 'Visiteur Vases Connect',
    authorPhoto: authorPhoto || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
    content: content.trim(),
    createdAt: createdAt || new Date().toISOString(),
  };
  if (!Array.isArray(post.comments)) {
    post.comments = [];
  }
  post.comments.push(newComment);
  saveStore();
  res.json({ success: true, comment: newComment, comments: post.comments });
});

// Deterministic semantic fallback search engine
function fallbackSearch(query: string): AISearchResult {
  const q = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  
  // Matched members
  const matchedMembers: AISearchResult['matchedMembers'] = [];
  const matchedProducts: AISearchResult['matchedProducts'] = [];
  const matchedOpportunities: AISearchResult['matchedOpportunities'] = [];

  // Synonyms mappings
  const keywordsMap: { [key: string]: string[] } = {
    computer: ['ordinateur', 'ordinateur portable', 'pc', 'laptop', 'informaticien', 'dell', 'hp', 'informatique'],
    shoes: ['chaussure', 'chaussures', 'soulier', 'escarpin', 'richelieu', 'cuir'],
    pastry: ['patisserie', 'patissier', 'patissiere', 'gateau', 'gateaux', 'anniversaire', 'cake', 'traiteur'],
    logo: ['logo', 'graphiste', 'designer', 'infographiste', 'photoshop', 'illustrator', 'canva', 'identite visuelle', 'charte graphique'],
    excel: ['excel', 'comptable', 'comptabilite', 'powerbi', 'finance', 'tableur', 'gestion'],
    photo: ['photographe', 'photographie', 'videaste', 'video', 'filmer', 'mariage', 'camera', 'drone'],
    transport: ['transport', 'chauffeur', 'voiture', 'vehicule', 'deplacement', 'navette'],
    clothes: ['couturiere', 'couture', 'vetement', 'vetements', 'styliste', 'robe', 'tenue', 'enfant', 'enfants'],
    repair: ['reparer', 'reparation', 'telephone', 'smartphone', 'iphone', 'ecran'],
    dev: ['developpeur', 'developper', 'application', 'site web', 'react', 'code', 'programmeur', 'jeune developpeur'],
    recruitment: ['recruter', 'recrutement', 'embaucher', 'stage', 'emploi', 'secretaire']
  };

  // Check query against keywords
  for (const m of members) {
    const memberText = `${m.firstName} ${m.lastName} ${m.profession} ${m.bio} ${m.skills.join(' ')} ${m.activities.join(' ')} ${m.city} ${m.departmentName}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    
    let score = 0;
    let reasons: string[] = [];

    // Direct words check
    const queryWords = q.split(/\s+/).filter(w => w.length > 2);
    for (const w of queryWords) {
      if (memberText.includes(w)) {
        score += 25;
        reasons.push(`Correspondance avec "${w}"`);
      }
    }

    // Synonym cluster match
    for (const [, synonyms] of Object.entries(keywordsMap)) {
      const queryMatchesCategory = synonyms.some(s => q.includes(s));
      const memberMatchesCategory = synonyms.some(s => memberText.includes(s));
      if (queryMatchesCategory && memberMatchesCategory) {
        score += 40;
        reasons.push(`Compétence ou métier lié détecté`);
      }
    }

    // Location bonus if specified
    if (q.includes('cotonou') && m.city.toLowerCase().includes('cotonou')) {
      score += 15;
    }
    // Youth check
    if ((q.includes('jeune') || q.includes('jeunesse')) && (m.departmentId === 'jeunesse' || m.skills.includes('React Native'))) {
      score += 20;
      reasons.push('Membre du département Jeunesse');
    }

    if (score > 25) {
      matchedMembers.push({
        member: m,
        relevanceReason: reasons.slice(0, 2).join(' • ') || 'Profil pertinent pour votre besoin',
        matchScore: Math.min(score, 98),
      });
    }
  }

  // Products check
  for (const p of products) {
    const prodText = `${p.title} ${p.description} ${p.categoryLabel} ${p.tags.join(' ')} ${p.sellerName} ${p.sellerCity}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    
    let match = false;
    for (const [, synonyms] of Object.entries(keywordsMap)) {
      if (synonyms.some(s => q.includes(s)) && synonyms.some(s => prodText.includes(s))) {
        match = true;
        break;
      }
    }
    if (!match) {
      const queryWords = q.split(/\s+/).filter(w => w.length > 2);
      match = queryWords.some(w => prodText.includes(w));
    }

    if (match) {
      matchedProducts.push({
        product: p,
        relevanceReason: `Article "${p.title}" disponible auprès de ${p.sellerName}`,
      });
    }
  }

  // Sort by score
  matchedMembers.sort((a, b) => b.matchScore - a.matchScore);

  const hasResults = matchedMembers.length > 0 || matchedProducts.length > 0;

  let naturalAnswer = '';
  if (hasResults) {
    const parts: string[] = [];
    if (matchedMembers.length > 0) {
      parts.push(`J'ai trouvé ${matchedMembers.length} membre(s) qualifié(s) dans notre église pour répondre à votre besoin.`);
    }
    if (matchedProducts.length > 0) {
      parts.push(`${matchedProducts.length} offre(s) ou produit(s) vérifié(s) sont disponible(s) sur Vases Market.`);
    }
    naturalAnswer = parts.join(' ');
  } else {
    naturalAnswer = "Je n'ai trouvé aucun membre correspondant actuellement dans la plateforme. Vous pouvez publier une demande afin que les membres concernés puissent vous contacter.";
  }

  return {
    query,
    intent: 'Recherche communautaire Vases Connect',
    extractedCriteria: {
      location: q.includes('cotonou') ? 'Cotonou' : undefined,
    },
    matchedMembers,
    matchedProducts,
    matchedOpportunities,
    naturalAnswer,
    noResultsFound: !hasResults,
    suggestedAction: !hasResults ? 'Publier une annonce dans la section Entraide ou Opportunités' : undefined,
  };
}

// AI Assistant Intelligent Endpoint with Gemini 3.8-flash
app.post('/api/assistant', async (req, res) => {
  const { query } = req.body;

  if (!query || typeof query !== 'string') {
    res.status(400).json({ error: 'La requête est obligatoire' });
    return;
  }

  const ai = getAIClient();

  // If no Gemini API key is configured or server offline, use high-precision local matcher
  if (!ai) {
    const localResult = fallbackSearch(query);
    res.json(localResult);
    return;
  }

  try {
    // Sanitized context data for Gemini (respecting privacy: phone number hidden if not public)
    const membersData = members.map(m => ({
      id: m.id,
      name: `${m.firstName} ${m.lastName}`,
      profession: m.profession,
      skills: m.skills,
      activities: m.activities,
      city: m.city,
      department: m.departmentName,
      status: m.status,
      experienceYears: m.experienceYears,
      availableForOpportunities: m.availableForOpportunities,
      availableForMissions: m.availableForMissions,
      phonePublic: m.phonePublic,
    }));

    const productsData = products.map(p => ({
      id: p.id,
      title: p.title,
      type: p.type,
      category: p.categoryLabel,
      description: p.description,
      price: `${p.price} ${p.currency}`,
      sellerName: p.sellerName,
      sellerCity: p.sellerCity,
      tags: p.tags,
      isAvailable: p.isAvailable,
    }));

    const oppsData = opportunities.map(o => ({
      id: o.id,
      title: o.title,
      type: o.typeLabel,
      location: o.location,
      requiredSkills: o.requiredSkills,
      compensation: o.compensation,
    }));

    const prompt = `Tu es l'ASSISTANT VASES, le moteur d'intelligence artificielle de la communauté de l'église Vases d'Honneur (Assemblée Porte des Cieux).
Slogan : "Connecter les talents, les besoins et les opportunités de la communauté."

RÈGLES ABSOLUES :
1. Tu ne dois JAMAIS INVENTER une personne, un produit, un prix, un service ou une compétence.
2. Toutes les données doivent STRICTEMENT provenir de la liste fournie ci-dessous.
3. Si AUCUN résultat ne correspond, réponds exactement :
   "Je n'ai trouvé aucun membre correspondant actuellement dans la plateforme."
   et propose : "Vous pouvez publier une demande afin que les membres concernés puissent vous contacter."
4. Comprends les intentions, le contexte et les synonymes (ex: "faire mon logo" = graphiste, infographiste, designer, création visuelle ; "PC" = ordinateur portable, laptop ; "chaussures" = vendeurs de chaussures ; "filmer mariage" = photographe/vidéaste ; "couturière à Cotonou" = couturière installée à Cotonou).
5. Fournis une réponse structurée en JSON.

DONNÉES DISPONIBLES DANS LA PLATEFORME VASES CONNECT :
MEMBRES : ${JSON.stringify(membersData)}
PRODUITS & SERVICES EN VENTE : ${JSON.stringify(productsData)}
OPPORTUNITÉS : ${JSON.stringify(oppsData)}
ENSEIGNEMENT ET LIVRE « 12 PORTES D'INFLUENCE POUR TRANSFORMER UNE NATION » DU PASTEUR MOHAMMED SANOGO : ${JSON.stringify(INFLUENCE_GATES.map(g => ({ number: g.number, id: g.id, name: g.name, subSectors: g.keySubSectors, biblicalExample: g.biblicalExample })))}
LES 12 TRIBUS : ${JSON.stringify(tribes.map(t => ({ id: t.id, name: t.name, leader: t.leader, meaning: t.biblicalMeaning })))}
FAMILLES D'HONNEUR GÉOLOCALISÉES (COTONOU & ENVIRONS) : ${JSON.stringify(famillesHonneur.map(f => ({ id: f.id, nom: f.nom, quartier: f.quartier, commune: f.commune, repere: f.adresseRepere, hote: `${f.hotePrenom} ${f.hoteNom}`, phone: f.hotePhone, rencontre: f.rencontreFrequence, prochaine: f.prochaineDate })))}

Si l'utilisateur interroge sur les 12 Portes d'Influence pour Transformer une Nation, sur les 12 Tribus, ou sur les FAMILLES D'HONNEUR (cellules fraternelles de fin de mois dans les quartiers de Cotonou, Calavi, Sèmè), guide-le avec précision et bienveillance.

DEMANDE UTILISATEUR : "${query}"

Renvoie les IDs exacts des membres, produits et opportunités qui correspondent. Calcule un score de pertinence de 50 à 98% pour chaque membre correspondant.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: { type: Type.STRING },
            extractedCriteria: {
              type: Type.OBJECT,
              properties: {
                domain: { type: Type.STRING },
                activity: { type: Type.STRING },
                productOrSkill: { type: Type.STRING },
                location: { type: Type.STRING },
              },
            },
            matchedMemberIds: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  memberId: { type: Type.STRING },
                  relevanceReason: { type: Type.STRING },
                  matchScore: { type: Type.INTEGER },
                },
                required: ['memberId', 'relevanceReason', 'matchScore'],
              },
            },
            matchedProductIds: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: { type: Type.STRING },
                  relevanceReason: { type: Type.STRING },
                },
                required: ['productId', 'relevanceReason'],
              },
            },
            matchedOpportunityIds: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  opportunityId: { type: Type.STRING },
                  relevanceReason: { type: Type.STRING },
                },
                required: ['opportunityId', 'relevanceReason'],
              },
            },
            naturalAnswer: { type: Type.STRING },
            noResultsFound: { type: Type.BOOLEAN },
            suggestedAction: { type: Type.STRING },
          },
          required: ['intent', 'naturalAnswer', 'noResultsFound'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');

    // Hydrate back to full objects
    const hydratedMembers: AISearchResult['matchedMembers'] = [];
    if (parsed.matchedMemberIds && Array.isArray(parsed.matchedMemberIds)) {
      for (const item of parsed.matchedMemberIds) {
        const found = members.find(m => m.id === item.memberId);
        if (found) {
          hydratedMembers.push({
            member: found,
            relevanceReason: item.relevanceReason,
            matchScore: item.matchScore,
          });
        }
      }
    }

    const hydratedProducts: AISearchResult['matchedProducts'] = [];
    if (parsed.matchedProductIds && Array.isArray(parsed.matchedProductIds)) {
      for (const item of parsed.matchedProductIds) {
        const found = products.find(p => p.id === item.productId);
        if (found) {
          hydratedProducts.push({
            product: found,
            relevanceReason: item.relevanceReason,
          });
        }
      }
    }

    const hydratedOpportunities: AISearchResult['matchedOpportunities'] = [];
    if (parsed.matchedOpportunityIds && Array.isArray(parsed.matchedOpportunityIds)) {
      for (const item of parsed.matchedOpportunityIds) {
        const found = opportunities.find(o => o.id === item.opportunityId);
        if (found) {
          hydratedOpportunities.push({
            opportunity: found,
            relevanceReason: item.relevanceReason,
          });
        }
      }
    }

    // Fallback if AI found nothing or hallucinated IDs
    if (hydratedMembers.length === 0 && hydratedProducts.length === 0 && !parsed.noResultsFound) {
      const fallback = fallbackSearch(query);
      res.json(fallback);
      return;
    }

    const result: AISearchResult = {
      query,
      intent: parsed.intent || 'Recherche communautaire Vases Connect',
      extractedCriteria: parsed.extractedCriteria || {},
      matchedMembers: hydratedMembers,
      matchedProducts: hydratedProducts,
      matchedOpportunities: hydratedOpportunities,
      naturalAnswer: parsed.naturalAnswer || 'Voici les résultats trouvés dans la communauté Vases d\'Honneur.',
      noResultsFound: parsed.noResultsFound || (hydratedMembers.length === 0 && hydratedProducts.length === 0),
      suggestedAction: parsed.suggestedAction,
    };

    res.json(result);
  } catch (error) {
    console.error('Erreur Gemini Assistant:', error);
    // Graceful fallback to the high-precision semantic matcher
    const localResult = fallbackSearch(query);
    res.json(localResult);
  }
});

// ==========================================
// MESSAGERIE TEMPS RÉEL ENTRE MEMBRES & POUSSÉE WHATSAPP
// ==========================================
const chatSocketsByUser = new Map<string, Set<WebSocket>>();
const CHAT_SESSION_SECRET =
  process.env.CHAT_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const CHAT_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function signChatSessionToken(userId: string): string {
  const payload = {
    uid: userId,
    iat: Date.now(),
    exp: Date.now() + CHAT_TOKEN_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', CHAT_SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyChatSessionToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', CHAT_SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const bufProvided = Buffer.from(providedSig, 'utf8');
  const bufExpected = Buffer.from(expectedSig, 'utf8');
  if (bufProvided.length !== bufExpected.length) return null;
  if (!crypto.timingSafeEqual(bufProvided, bufExpected)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid.trim()) return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed.uid.trim();
  } catch {
    return null;
  }
}

function extractChatTokenFromRequest(req: express.Request): string | null {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const altHeader = typeof req.headers['x-chat-token'] === 'string' ? req.headers['x-chat-token'].trim() : '';
  return altHeader || null;
}

function requireChatAuth(req: express.Request, res: express.Response): string | null {
  const token = extractChatTokenFromRequest(req);
  const callerId = verifyChatSessionToken(token);
  if (!callerId) {
    res.status(401).json({
      error: 'Session de messagerie requise ou expirée. Veuillez reconnecter votre profil.',
    });
    return null;
  }
  return callerId;
}

function isKnownChatMember(userId: string): boolean {
  if (!userId || userId.length > 128) return false;
  ensurePastorMemberExists();
  if (userId === PASTOR_USER_PROFILE.id) return true;
  if (members.some((m) => m.id === userId)) return true;
  if (tribeMembers.some((tm) => (tm.userId || `tm-user-${tm.id}`) === userId)) return true;
  if (familleInscriptions.some((fi) => (fi.userId || `fam-user-${fi.id}`) === userId)) return true;
  for (const dept of departments) {
    if ((dept.membersList || []).some((dm) => (dm.memberId || `dept-user-${dm.id}`) === userId)) {
      return true;
    }
  }
  return false;
}

function isConversationParticipant(msg: MemberChatMessage, userId: string): boolean {
  return msg.senderId === userId || msg.recipientId === userId;
}

function buildConversationId(a: string, b: string): string {
  return [a, b].sort().join('__');
}

function getOnlineUserIds(): string[] {
  const ids: string[] = [];
  for (const [uid, sockets] of chatSocketsByUser.entries()) {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ids.push(uid);
        break;
      }
    }
  }
  return ids;
}

function sendToUserSockets(userId: string, payload: unknown) {
  const sockets = chatSocketsByUser.get(userId);
  if (!sockets) return;
  const serialized = JSON.stringify(payload);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

function broadcastPresence() {
  const payload = JSON.stringify({
    type: 'chat:presence',
    onlineUserIds: getOnlineUserIds(),
  });
  for (const sockets of chatSocketsByUser.values()) {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }
}

function upsertMemberChatMessage(
  raw: Partial<MemberChatMessage>
): { message: MemberChatMessage | null; created: boolean; forbidden?: boolean } {
  const senderId = String(raw.senderId || '').trim();
  const recipientId = String(raw.recipientId || '').trim();
  const content = String(raw.content || '').trim();
  const imageUrl = typeof raw.imageUrl === 'string' && raw.imageUrl.trim() ? raw.imageUrl.trim() : undefined;
  const id = String(raw.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  if (!senderId || !recipientId) {
    return { message: null, created: false, forbidden: true };
  }

  const existingIdx = memberMessages.findIndex((m) => m.id === id);
  if (existingIdx !== -1) {
    const existing = memberMessages[existingIdx];
    if (existing.senderId !== senderId || existing.recipientId !== recipientId) {
      return { message: null, created: false, forbidden: true };
    }
    return { message: existing, created: false };
  }

  const replyTo =
    raw.replyTo && raw.replyTo.id && raw.replyTo.senderName
      ? {
          id: String(raw.replyTo.id),
          senderId: String(raw.replyTo.senderId || ''),
          senderName: String(raw.replyTo.senderName),
          content: String(raw.replyTo.content || '').slice(0, 180),
          imageUrl: typeof raw.replyTo.imageUrl === 'string' ? raw.replyTo.imageUrl : undefined,
        }
      : undefined;

  // Always compute canonical conversationId on the server from senderId & recipientId
  const canonicalConvId = buildConversationId(senderId, recipientId);

  const msg: MemberChatMessage = {
    id,
    conversationId: canonicalConvId,
    senderId,
    senderName: String(raw.senderName || 'Membre Vases Connect'),
    senderPhoto: raw.senderPhoto,
    senderPhone: raw.senderPhone,
    recipientId,
    recipientName: String(raw.recipientName || 'Frère / Sœur'),
    recipientPhoto: raw.recipientPhoto,
    recipientPhone: raw.recipientPhone,
    content,
    imageUrl,
    replyTo,
    reactions: raw.reactions,
    createdAt: raw.createdAt || new Date().toISOString(),
    readAt: raw.readAt,
    pushedToWhatsApp: raw.pushedToWhatsApp,
    pushedToWhatsAppAt: raw.pushedToWhatsAppAt,
    whatsAppDeliveryMode: raw.whatsAppDeliveryMode,
    whatsAppTargetPhone: raw.whatsAppTargetPhone,
    broadcastId: raw.broadcastId,
    broadcastTitle: raw.broadcastTitle,
  };

  memberMessages.push(msg);
  scheduleSaveStore();
  return { message: msg, created: true };
}

function toggleMessageReaction(
  messageId: string,
  userId: string,
  userName: string,
  emoji: string
): { message: MemberChatMessage | null; forbidden?: boolean } {
  const idx = memberMessages.findIndex((m) => m.id === messageId);
  if (idx === -1) return { message: null };
  const existing = memberMessages[idx];
  if (!isConversationParticipant(existing, userId)) {
    return { message: null, forbidden: true };
  }

  const cleanEmoji = emoji.trim().slice(0, 12);
  if (!cleanEmoji) return { message: null };

  const nextReactions: Record<string, Array<{ userId: string; userName: string }>> = {};
  if (existing.reactions) {
    for (const [k, list] of Object.entries(existing.reactions)) {
      if (Array.isArray(list)) {
        nextReactions[k] = [...list];
      }
    }
  }

  const currentForEmoji = nextReactions[cleanEmoji] || [];
  const alreadyReactedWithSame = currentForEmoji.some((r) => r.userId === userId);

  // Like Facebook Messenger: one reaction per user per message (toggle off if same, replace if different)
  for (const [k, list] of Object.entries(nextReactions)) {
    const filtered = list.filter((r) => r.userId !== userId);
    if (filtered.length > 0) {
      nextReactions[k] = filtered;
    } else {
      delete nextReactions[k];
    }
  }

  if (!alreadyReactedWithSame) {
    nextReactions[cleanEmoji] = [...(nextReactions[cleanEmoji] || []), { userId, userName }];
  }

  const updated: MemberChatMessage = {
    ...existing,
    reactions: Object.keys(nextReactions).length > 0 ? nextReactions : undefined,
  };
  memberMessages[idx] = updated;
  scheduleSaveStore();
  return { message: updated };
}

function normalizePhoneDigits(rawPhone?: string): string {
  if (!rawPhone) return '';
  let digits = rawPhone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  // Si numéro local béninois à 8 ou 10 chiffres sans indicatif, ajouter 229
  if (digits.length === 8 || (digits.length === 10 && digits.startsWith('01'))) {
    digits = '229' + digits;
  }
  return digits;
}

app.post('/api/chat/session', (req, res) => {
  const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
  if (!userId) {
    res.status(400).json({ error: 'Identifiant membre requis.' });
    return;
  }
  if (!isKnownChatMember(userId)) {
    res.status(404).json({ error: 'Profil membre introuvable sur le serveur.' });
    return;
  }
  const token = signChatSessionToken(userId);
  res.json({ success: true, userId, token });
});

app.get('/api/chat/messages', (req, res) => {
  const callerId = requireChatAuth(req, res);
  if (!callerId) return;

  const requestedUserId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
  const peerId = typeof req.query.peerId === 'string' ? req.query.peerId.trim() : '';

  if (requestedUserId && requestedUserId !== callerId) {
    res.status(403).json({
      error: 'Accès refusé : vous ne pouvez consulter que vos propres conversations privées.',
    });
    return;
  }

  let filtered: MemberChatMessage[];
  if (peerId) {
    const convId = buildConversationId(callerId, peerId);
    filtered = memberMessages.filter(
      (m) =>
        m.conversationId === convId &&
        ((m.senderId === callerId && m.recipientId === peerId) ||
          (m.senderId === peerId && m.recipientId === callerId))
    );
  } else {
    filtered = memberMessages.filter((m) => isConversationParticipant(m, callerId));
  }

  res.json({
    messages: filtered,
    onlineUserIds: getOnlineUserIds(),
  });
});

// ==========================================
// WEB PUSH NOTIFICATIONS (PWA NATIF SANS API WHATSAPP)
// ==========================================

function isValidPushEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint);
    return (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    );
  } catch {
    return false;
  }
}

async function sendWebPushToUser(
  userId: string,
  payload: {
    title: string;
    body: string;
    url?: string;
    tag?: string;
    icon?: string;
    senderId?: string;
    broadcastId?: string;
  }
): Promise<{
  targetedDevices: number;
  sentCount: number;
  failedCount: number;
  status: 'SENT' | 'NO_SUBSCRIPTION' | 'FAILED';
  error?: string;
}> {
  const userSubs = pushSubscriptions.filter((s) => s.userId === userId);
  if (userSubs.length === 0) {
    return {
      targetedDevices: 0,
      sentCount: 0,
      failedCount: 0,
      status: 'NO_SUBSCRIPTION',
    };
  }

  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body.slice(0, 240),
    icon: payload.icon || '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    url: payload.url || '/#chat',
    tag: payload.tag || 'vases-connect-msg',
    senderId: payload.senderId,
    broadcastId: payload.broadcastId,
  });

  let sentCount = 0;
  let failedCount = 0;
  let lastError: string | undefined;
  const expiredEndpoints = new Set<string>();

  await Promise.all(
    userSubs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          serialized,
          { TTL: 60 * 60 * 24 }
        );
        sentCount += 1;
      } catch (err: unknown) {
        failedCount += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : undefined;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.add(sub.endpoint);
        }
        lastError = err instanceof Error ? err.message : 'Erreur envoi Push';
      }
    })
  );

  if (expiredEndpoints.size > 0) {
    pushSubscriptions = pushSubscriptions.filter((s) => !expiredEndpoints.has(s.endpoint));
    saveStore();
  }

  return {
    targetedDevices: userSubs.length,
    sentCount,
    failedCount,
    status: sentCount > 0 ? 'SENT' : 'FAILED',
    error: sentCount > 0 ? undefined : lastError,
  };
}

app.get('/api/push/vapid-public-key', (_req, res) => {
  res.json({
    enabled: Boolean(vapidKeys?.publicKey),
    publicKey: vapidKeys?.publicKey || '',
  });
});

app.get('/api/push/status', (req, res) => {
  const userId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
  const uniqueUsers = new Set(pushSubscriptions.map((s) => s.userId)).size;
  if (!userId) {
    res.json({
      subscribed: false,
      deviceCount: 0,
      totalSubscribedDevices: pushSubscriptions.length,
      totalSubscribedMembers: uniqueUsers,
    });
    return;
  }
  const userSubs = pushSubscriptions.filter((s) => s.userId === userId);
  res.json({
    subscribed: userSubs.length > 0,
    deviceCount: userSubs.length,
    totalSubscribedDevices: pushSubscriptions.length,
    totalSubscribedMembers: uniqueUsers,
  });
});

app.post('/api/push/subscribe', (req, res) => {
  const body = req.body || {};
  const userId = String(body.userId || '').trim();
  const sub = body.subscription;

  if (
    !userId ||
    !sub ||
    typeof sub.endpoint !== 'string' ||
    !isValidPushEndpoint(sub.endpoint) ||
    !sub.keys ||
    typeof sub.keys.p256dh !== 'string' ||
    typeof sub.keys.auth !== 'string'
  ) {
    res.status(400).json({ error: 'Abonnement Web Push invalide.' });
    return;
  }

  const now = new Date().toISOString();
  const existingIdx = pushSubscriptions.findIndex((s) => s.endpoint === sub.endpoint);
  const record: PushSubscriptionRecord = {
    id: existingIdx !== -1 ? pushSubscriptions[existingIdx].id : `push-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    userName: body.userName ? String(body.userName).trim() : undefined,
    role: body.role ? String(body.role).trim() : undefined,
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 180) : undefined,
    createdAt: existingIdx !== -1 ? pushSubscriptions[existingIdx].createdAt : now,
    updatedAt: now,
  };

  if (existingIdx !== -1) {
    pushSubscriptions[existingIdx] = record;
  } else {
    pushSubscriptions.unshift(record);
  }
  saveStore();

  const deviceCount = pushSubscriptions.filter((s) => s.userId === userId).length;
  res.json({
    success: true,
    deviceCount,
    totalSubscribedMembers: new Set(pushSubscriptions.map((s) => s.userId)).size,
  });
});

app.post('/api/push/unsubscribe', (req, res) => {
  const body = req.body || {};
  const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
  const userId = typeof body.userId === 'string' ? body.userId.trim() : '';

  const before = pushSubscriptions.length;
  if (endpoint) {
    pushSubscriptions = pushSubscriptions.filter((s) => s.endpoint !== endpoint);
  } else if (userId) {
    pushSubscriptions = pushSubscriptions.filter((s) => s.userId !== userId);
  }

  if (pushSubscriptions.length !== before) {
    saveStore();
  }

  res.json({
    success: true,
    deviceCount: userId ? pushSubscriptions.filter((s) => s.userId === userId).length : 0,
  });
});

app.post('/api/push/test', async (req, res) => {
  const userId = String(req.body?.userId || '').trim();
  if (!userId) {
    res.status(400).json({ error: 'userId requis.' });
    return;
  }
  const result = await sendWebPushToUser(userId, {
    title: 'Vases Connect • Notifications actives',
    body: 'Gloire à Dieu ! Vous recevrez désormais les messages du Pasteur et des membres directement sur cet appareil.',
    url: '/#chat',
    tag: `vases-test-${Date.now()}`,
  });
  if (result.status === 'NO_SUBSCRIPTION') {
    res.status(404).json({ error: "Aucun appareil abonné pour ce compte pour l'instant." });
    return;
  }
  res.json({ success: result.sentCount > 0, ...result });
});

app.post(
  '/api/chat/upload',
  express.raw({ type: '*/*', limit: '15mb' }),
  (req, res) => {
    const callerId = requireChatAuth(req, res);
    if (!callerId) return;

    try {
      const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      if (!bodyBuffer || bodyBuffer.length === 0) {
        res.status(400).json({ error: 'Image vide ou illisible.' });
        return;
      }

      const rawName = String(req.headers['x-file-name'] || '');
      const mimeType = String(req.headers['x-mime-type'] || req.headers['content-type'] || '').toLowerCase();
      const isSafeImageMime = mimeType.startsWith('image/') && !mimeType.includes('svg');
      const isSafeImageExt = /\.(jpg|jpeg|png|webp|gif|avif|heic)$/i.test(rawName);
      if (!isSafeImageMime && !(isSafeImageExt && (!mimeType || mimeType === 'application/octet-stream'))) {
        res.status(400).json({ error: 'Seules les images sont acceptées dans le chat.' });
        return;
      }

      const ext = guessMediaExtension(mimeType || 'image/jpeg', rawName || 'photo');
      const storedName = `chatimg-${crypto.randomBytes(16).toString('hex')}${ext}`;
      const targetPath = path.join(CHAT_UPLOADS_DIR, path.basename(storedName));
      fs.writeFileSync(targetPath, bodyBuffer);
      res.json({ success: true, imageUrl: `/uploads/chat/${path.basename(storedName)}` });
    } catch (err) {
      console.error('Erreur upload image chat:', err);
      res.status(500).json({ error: "Impossible d'envoyer l'image." });
    }
  }
);

app.post('/api/chat/messages', (req, res) => {
  const callerId = requireChatAuth(req, res);
  if (!callerId) return;

  const body = req.body || {};
  const requestedSenderId = body.senderId ? String(body.senderId).trim() : callerId;
  if (requestedSenderId !== callerId) {
    res.status(403).json({
      error: "Action non autorisée : vous ne pouvez pas envoyer un message au nom d'un autre membre.",
    });
    return;
  }

  const recipientId = body.recipientId ? String(body.recipientId).trim() : '';
  const hasText = Boolean(String(body.content || '').trim());
  const hasImage = Boolean(typeof body.imageUrl === 'string' && body.imageUrl.trim());
  if (!recipientId || (!hasText && !hasImage)) {
    res.status(400).json({ error: 'Expéditeur, destinataire et message requis.' });
    return;
  }

  const { message, created, forbidden } = upsertMemberChatMessage({
    ...body,
    senderId: callerId,
    recipientId,
  });
  if (forbidden || !message) {
    res.status(403).json({ error: 'Action non autorisée sur cette conversation.' });
    return;
  }

  if (created) {
    const event = { type: 'chat:message', message };
    sendToUserSockets(message.senderId, event);
    if (message.recipientId !== message.senderId) {
      sendToUserSockets(message.recipientId, event);
      sendWebPushToUser(message.recipientId, {
        title: `💬 ${message.senderName}`,
        body: message.content || '📷 Vous a envoyé une photo',
        url: '/#chat',
        tag: `vases-chat-${message.conversationId}`,
        icon: message.senderPhoto || '/pwa-192x192.png',
        senderId: message.senderId,
      }).catch(() => {});
    }
  }

  res.json({ success: true, message, created });
});

app.post('/api/chat/react', (req, res) => {
  const callerId = requireChatAuth(req, res);
  if (!callerId) return;

  const { messageId, userId, userName, emoji } = req.body || {};
  const requestedUserId = userId ? String(userId).trim() : callerId;
  if (requestedUserId !== callerId) {
    res.status(403).json({ error: 'Action non autorisée.' });
    return;
  }
  if (!messageId || !emoji) {
    res.status(400).json({ error: 'messageId et emoji requis.' });
    return;
  }

  const { message: updated, forbidden } = toggleMessageReaction(
    String(messageId),
    callerId,
    String(userName || 'Membre'),
    String(emoji)
  );
  if (forbidden) {
    res.status(403).json({
      error: 'Accès refusé : vous ne faites pas partie de cette conversation privée.',
    });
    return;
  }
  if (!updated) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  const event = { type: 'chat:reaction', message: updated };
  sendToUserSockets(updated.senderId, event);
  if (updated.recipientId !== updated.senderId) {
    sendToUserSockets(updated.recipientId, event);
  }
  res.json({ success: true, message: updated });
});

app.post('/api/chat/read', (req, res) => {
  const callerId = requireChatAuth(req, res);
  if (!callerId) return;

  const { userId, peerId } = req.body || {};
  const requestedUserId = userId ? String(userId).trim() : callerId;
  if (requestedUserId !== callerId) {
    res.status(403).json({ error: 'Action non autorisée.' });
    return;
  }
  const cleanPeerId = peerId ? String(peerId).trim() : '';
  if (!cleanPeerId) {
    res.status(400).json({ error: 'peerId requis.' });
    return;
  }

  const convId = buildConversationId(callerId, cleanPeerId);
  const now = new Date().toISOString();
  let updatedCount = 0;

  memberMessages = memberMessages.map((m) => {
    if (
      m.conversationId === convId &&
      m.senderId === cleanPeerId &&
      m.recipientId === callerId &&
      !m.readAt
    ) {
      updatedCount += 1;
      return { ...m, readAt: now };
    }
    return m;
  });

  if (updatedCount > 0) {
    scheduleSaveStore();
    const readEvent = { type: 'chat:read', conversationId: convId, readerId: callerId, readAt: now };
    sendToUserSockets(callerId, readEvent);
    if (cleanPeerId !== callerId) {
      sendToUserSockets(cleanPeerId, readEvent);
    }
  }

  res.json({ success: true, updatedCount, readAt: now });
});

function isWhatsAppGatewayConfigured(): boolean {
  return Boolean(
    (process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) ||
      process.env.WHATSAPP_WEBHOOK_URL
  );
}

async function deliverWhatsAppMessage(params: {
  cleanDigits: string;
  senderName: string;
  recipientName: string;
  content: string;
  messageId?: string;
  isPastorBroadcast?: boolean;
  broadcastTitle?: string;
}): Promise<{
  deliveredDirectly: boolean;
  provider: 'whatsapp_cloud' | 'webhook' | 'server_outbox';
  gatewayError?: string;
  formattedPhone: string;
  formattedText: string;
  deliveryMode: 'API_DIRECT' | 'QUEUED_OUTBOX';
  gatewayConfigured: boolean;
  sentAt: string;
}> {
  const {
    cleanDigits,
    senderName,
    recipientName,
    content,
    messageId,
    isPastorBroadcast,
    broadcastTitle,
  } = params;

  const formattedWhatsappText = isPastorBroadcast
    ? `🕊️ *VASES D'HONNEUR — MESSAGE DU PASTEUR SAMUEL YOMO*` +
      (broadcastTitle ? `\n📌 *${broadcastTitle}*` : '') +
      `\n\nBonjour *${recipientName}*,\n\n${content}\n\n_Reçu automatiquement dans votre boîte Vases Connect & sur WhatsApp._`
    : `🕊️ *Vases Connect — Message fraternel*\n` +
      `De : *${senderName}*\n\n` +
      `« ${content} »\n\n` +
      `_Envoyé directement depuis votre messagerie Vases Connect._`;

  let deliveredDirectly = false;
  let provider: 'whatsapp_cloud' | 'webhook' | 'server_outbox' = 'server_outbox';
  let gatewayError: string | undefined;

  const cloudToken = process.env.WHATSAPP_CLOUD_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
  const webhookSecret = process.env.WHATSAPP_WEBHOOK_SECRET;

  // 1. Envoi direct via Meta WhatsApp Cloud API (serveur -> WhatsApp sans quitter la plateforme)
  if (cloudToken && phoneNumberId) {
    try {
      const waResp = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cloudToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanDigits,
          type: 'text',
          text: { body: formattedWhatsappText },
        }),
      });
      if (waResp.ok) {
        deliveredDirectly = true;
        provider = 'whatsapp_cloud';
      } else {
        const errText = await waResp.text();
        gatewayError = `WhatsApp Cloud API (${waResp.status}): ${errText.slice(0, 140)}`;
      }
    } catch (err) {
      gatewayError = err instanceof Error ? err.message : 'Erreur réseau WhatsApp Cloud API';
    }
  } else if (webhookUrl) {
    // 2. Envoi direct via Passerelle Webhook configurée (Evolution API / Twilio / n8n / Make)
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (webhookSecret) {
        headers.Authorization = `Bearer ${webhookSecret}`;
      }
      const whResp = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: cleanDigits,
          phoneFormatted: `+${cleanDigits}`,
          recipientName,
          senderName,
          message: content,
          formattedText: formattedWhatsappText,
          messageId: messageId || '',
          isPastorBroadcast: Boolean(isPastorBroadcast),
          broadcastTitle,
          source: 'Vases Connect',
        }),
      });
      if (whResp.ok) {
        deliveredDirectly = true;
        provider = 'webhook';
      } else {
        gatewayError = `Passerelle Webhook (${whResp.status})`;
      }
    } catch (err) {
      gatewayError = err instanceof Error ? err.message : 'Erreur passerelle Webhook WhatsApp';
    }
  }

  const now = new Date().toISOString();
  const formattedPhone = `+${cleanDigits}`;
  const deliveryMode: 'API_DIRECT' | 'QUEUED_OUTBOX' = deliveredDirectly ? 'API_DIRECT' : 'QUEUED_OUTBOX';

  whatsappOutbox.unshift({
    id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    messageId: messageId || '',
    to: formattedPhone,
    recipientName,
    senderName,
    content: formattedWhatsappText,
    createdAt: now,
    status: deliveredDirectly ? 'DELIVERED' : 'QUEUED',
  });

  return {
    deliveredDirectly,
    provider,
    gatewayError,
    formattedPhone,
    formattedText: formattedWhatsappText,
    deliveryMode,
    gatewayConfigured: Boolean((cloudToken && phoneNumberId) || webhookUrl),
    sentAt: now,
  };
}

app.post('/api/chat/push-whatsapp', async (req, res) => {
  const callerId = requireChatAuth(req, res);
  if (!callerId) return;

  const {
    messageId,
    senderId,
    senderName,
    recipientId,
    recipientName,
    recipientPhone,
    content,
  } = req.body || {};

  const existingIdx = memberMessages.findIndex((m) => m.id === messageId);
  const existingMsg = existingIdx !== -1 ? memberMessages[existingIdx] : undefined;

  if (existingMsg && !isConversationParticipant(existingMsg, callerId)) {
    res.status(403).json({
      error: 'Accès refusé : vous ne pouvez pas consulter ou relayer la conversation d’autres membres.',
    });
    return;
  }
  if (!existingMsg && senderId && String(senderId).trim() !== callerId) {
    res.status(403).json({
      error: "Action non autorisée : vous ne pouvez pas envoyer un message au nom d'un autre membre.",
    });
    return;
  }

  const targetMember = members.find((m) => m.id === (existingMsg?.recipientId || recipientId));
  const rawPhone =
    existingMsg?.recipientPhone ||
    recipientPhone ||
    targetMember?.whatsappNumber ||
    targetMember?.phone ||
    '';

  const cleanDigits = normalizePhoneDigits(rawPhone);
  if (!cleanDigits || cleanDigits.length < 8) {
    res.status(400).json({
      error: "Ce membre n'a pas encore de numéro WhatsApp valide renseigné sur son profil.",
    });
    return;
  }

  const finalSenderName = existingMsg?.senderName || senderName || 'Un membre';
  const finalRecipientName = existingMsg?.recipientName || recipientName || (targetMember ? `${targetMember.firstName} ${targetMember.lastName}` : 'Frère/Sœur');
  const finalContent = String(existingMsg?.content || content || '').trim();

  if (!finalContent) {
    res.status(400).json({ error: 'Le contenu du message est vide.' });
    return;
  }

  const delivery = await deliverWhatsAppMessage({
    cleanDigits,
    senderName: finalSenderName,
    recipientName: finalRecipientName,
    content: finalContent,
    messageId: existingMsg?.id || messageId,
  });

  let updatedMessage: MemberChatMessage | undefined = existingMsg;
  if (existingIdx !== -1) {
    updatedMessage = {
      ...memberMessages[existingIdx],
      pushedToWhatsApp: true,
      pushedToWhatsAppAt: delivery.sentAt,
      whatsAppDeliveryMode: delivery.deliveryMode,
      whatsAppTargetPhone: delivery.formattedPhone,
    };
    memberMessages[existingIdx] = updatedMessage;
  } else if (recipientId) {
    const resMsg = upsertMemberChatMessage({
      id: messageId,
      senderId: callerId,
      senderName: finalSenderName,
      recipientId,
      recipientName: finalRecipientName,
      recipientPhone: delivery.formattedPhone,
      content: finalContent,
      createdAt: delivery.sentAt,
      pushedToWhatsApp: true,
      pushedToWhatsAppAt: delivery.sentAt,
      whatsAppDeliveryMode: delivery.deliveryMode,
      whatsAppTargetPhone: delivery.formattedPhone,
    });
    if (resMsg.message) {
      updatedMessage = resMsg.message;
    }
  }

  saveStore();

  if (updatedMessage) {
    const event = { type: 'chat:whatsapp_pushed', message: updatedMessage };
    sendToUserSockets(updatedMessage.senderId, event);
    if (updatedMessage.recipientId !== updatedMessage.senderId) {
      sendToUserSockets(updatedMessage.recipientId, event);
    }
  }

  res.json({
    success: true,
    deliveredDirectly: delivery.deliveredDirectly,
    provider: delivery.provider,
    phoneFormatted: delivery.formattedPhone,
    formattedText: delivery.formattedText,
    gatewayConfigured: delivery.gatewayConfigured,
    gatewayError: delivery.gatewayError,
    message: updatedMessage,
  });
});

// ==========================================
// DIFFUSION GÉNÉRALE DU PASTEUR (BOÎTE MEMBRE + WHATSAPP EN 1 CLIC)
// ==========================================
app.get('/api/pastor/broadcasts', (_req, res) => {
  res.json({
    broadcasts: pastorBroadcasts,
    gatewayConfigured: isWhatsAppGatewayConfigured(),
  });
});

app.post('/api/pastor/broadcast', async (req, res) => {
  const body = req.body || {};
  const rawContent = String(body.content || '').trim();
  const title = body.title ? String(body.title).trim() : undefined;
  const targetScope: PastorBroadcastTargetScope = body.targetScope || 'TOUS';
  const targetFilterValue = body.targetFilterValue ? String(body.targetFilterValue).trim() : undefined;
  const pushWhatsApp = body.pushWhatsApp === true;
  const pushNotification = body.pushNotification !== false;

  if (!rawContent) {
    res.status(400).json({ error: 'Veuillez écrire le message pastoral à diffuser.' });
    return;
  }

  ensurePastorMemberExists();

  const senderId = String(body.senderId || PASTOR_USER_PROFILE.id).trim();
  const senderName = String(
    body.senderName || `Pasteur ${PASTOR_USER_PROFILE.firstName} ${PASTOR_USER_PROFILE.lastName}`
  ).trim();
  const senderPhoto = body.senderPhoto || PASTOR_USER_PROFILE.photoUrl;

  // S'assurer que l'expéditeur existe dans members pour apparaître dans les boîtes de réception
  if (!members.some((m) => m.id === senderId)) {
    members.unshift({
      ...PASTOR_USER_PROFILE,
      id: senderId,
      photoUrl: senderPhoto || PASTOR_USER_PROFILE.photoUrl,
    });
  }

  // Construire la liste unifiée et dédupliquée de tous les membres de la plateforme
  interface BroadcastTarget {
    id: string;
    name: string;
    photo?: string;
    phone?: string;
    tribeId?: string;
    departmentId?: string;
  }

  const targetMap = new Map<string, BroadcastTarget>();
  const seenPhones = new Set<string>();

  const registerTarget = (t: BroadcastTarget) => {
    if (!t.id || t.id === senderId) return;
    const digits = normalizePhoneDigits(t.phone);
    if (targetMap.has(t.id)) {
      const existing = targetMap.get(t.id)!;
      if (!existing.phone && t.phone) existing.phone = t.phone;
      if (!existing.tribeId && t.tribeId) existing.tribeId = t.tribeId;
      if (!existing.departmentId && t.departmentId) existing.departmentId = t.departmentId;
      return;
    }
    if (digits && seenPhones.has(digits)) {
      // Déjà couvert par son profil principal
      for (const existing of targetMap.values()) {
        if (normalizePhoneDigits(existing.phone) === digits) {
          if (!existing.tribeId && t.tribeId) existing.tribeId = t.tribeId;
          if (!existing.departmentId && t.departmentId) existing.departmentId = t.departmentId;
          break;
        }
      }
      return;
    }
    if (digits) seenPhones.add(digits);
    targetMap.set(t.id, t);
  };

  for (const m of members) {
    if (m.id === senderId || m.role === 'PASTEUR') continue;
    registerTarget({
      id: m.id,
      name: `${m.firstName} ${m.lastName}`.trim(),
      photo: m.photoUrl,
      phone: m.whatsappNumber || m.phone,
      tribeId: m.tribeId,
      departmentId: m.departmentId,
    });
  }

  for (const tm of tribeMembers) {
    const uid = tm.userId || `tm-user-${tm.id}`;
    registerTarget({
      id: uid,
      name: `${tm.prenom} ${tm.nom}`.trim(),
      photo: tm.photoUrl,
      phone: tm.numero,
      tribeId: tm.tribeId,
    });
  }

  for (const dept of departments) {
    for (const dm of dept.membersList || []) {
      const uid = dm.memberId || `dept-user-${dm.id}`;
      registerTarget({
        id: uid,
        name: `${dm.prenom} ${dm.nom}`.trim(),
        photo: dm.photoUrl,
        phone: dm.telephone,
        departmentId: dept.id,
      });
    }
  }

  for (const fi of familleInscriptions) {
    const uid = fi.userId || `fam-user-${fi.id}`;
    registerTarget({
      id: uid,
      name: `${fi.prenom} ${fi.nom}`.trim(),
      phone: fi.whatsapp || fi.telephone,
    });
  }

  let targets = Array.from(targetMap.values());

  if (targetScope === 'AVEC_WHATSAPP') {
    targets = targets.filter((t) => normalizePhoneDigits(t.phone).length >= 8);
  } else if (targetScope === 'TRIBU' && targetFilterValue) {
    targets = targets.filter((t) => t.tribeId === targetFilterValue);
  } else if (targetScope === 'DEPARTEMENT' && targetFilterValue) {
    targets = targets.filter((t) => t.departmentId === targetFilterValue);
  }

  let targetLabel = 'Tous les membres de la plateforme';
  if (targetScope === 'AVEC_WHATSAPP') {
    targetLabel = 'Membres avec WhatsApp renseigné';
  } else if (targetScope === 'TRIBU' && targetFilterValue) {
    const tr = tribes.find((x) => x.id === targetFilterValue);
    targetLabel = tr ? `Tribu ${tr.name}` : `Tribu (${targetFilterValue})`;
  } else if (targetScope === 'DEPARTEMENT' && targetFilterValue) {
    const dp = departments.find((x) => x.id === targetFilterValue);
    targetLabel = dp ? `Département ${dp.name}` : `Département (${targetFilterValue})`;
  }

  const broadcastId = `bcast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();
  const inboxText = title ? `📢 ${title}\n\n${rawContent}` : rawContent;

  const recipientStatuses: PastorBroadcastRecipientStatus[] = [];
  const createdMessages: { target: BroadcastTarget; msg: MemberChatMessage; cleanDigits: string }[] = [];

  // 1. Diffusion instantanée dans la boîte de réception de chaque membre (DB + WebSocket)
  for (const target of targets) {
    const msgId = `msg-bcast-${broadcastId}-${target.id}`;
    const cleanDigits = normalizePhoneDigits(target.phone);
    const formattedPhone = cleanDigits ? `+${cleanDigits}` : target.phone;

    const { message } = upsertMemberChatMessage({
      id: msgId,
      senderId,
      senderName,
      senderPhoto,
      senderPhone: PASTOR_USER_PROFILE.phone,
      recipientId: target.id,
      recipientName: target.name,
      recipientPhoto: target.photo,
      recipientPhone: formattedPhone,
      content: inboxText,
      createdAt,
      broadcastId,
      broadcastTitle: title,
    });
    if (!message) continue;

    const event = { type: 'chat:message', message };
    sendToUserSockets(target.id, event);
    sendToUserSockets(senderId, event);

    createdMessages.push({ target, msg: message, cleanDigits });
  }

  // 2. Envoi des notifications Push PWA natives + poussée optionnelle WhatsApp par lots contrôlés
  let whatsappDirectCount = 0;
  let whatsappQueuedCount = 0;
  let missingPhoneCount = 0;
  let pushDeliveredCount = 0;
  let pushTargetedDevicesCount = 0;

  const BATCH_SIZE = 5;
  for (let i = 0; i < createdMessages.length; i += BATCH_SIZE) {
    const batch = createdMessages.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async ({ target, msg, cleanDigits }): Promise<PastorBroadcastRecipientStatus> => {
        let pushStatus: PastorBroadcastRecipientStatus['pushStatus'] = 'NOT_REQUESTED';
        let pushDeviceCount = 0;

        if (pushNotification) {
          const pushRes = await sendWebPushToUser(target.id, {
            title: title ? `🕊️ ${title}` : `🕊️ Message du ${senderName}`,
            body: rawContent,
            url: '/#chat',
            tag: `vases-broadcast-${broadcastId}`,
            icon: senderPhoto || '/pwa-192x192.png',
            senderId,
            broadcastId,
          });
          pushStatus = pushRes.status;
          pushDeviceCount = pushRes.sentCount;
          pushTargetedDevicesCount += pushRes.targetedDevices;
          if (pushRes.sentCount > 0) {
            pushDeliveredCount += 1;
          }
        }

        if (!pushWhatsApp) {
          return {
            memberId: target.id,
            memberName: target.name,
            phone: target.phone,
            inboxDelivered: true,
            messageId: msg.id,
            whatsappStatus: 'NOT_REQUESTED',
            pushStatus,
            pushDeviceCount,
          };
        }

        if (!cleanDigits || cleanDigits.length < 8) {
          missingPhoneCount += 1;
          return {
            memberId: target.id,
            memberName: target.name,
            phone: target.phone,
            inboxDelivered: true,
            messageId: msg.id,
            whatsappStatus: 'SKIPPED_NO_PHONE',
            pushStatus,
            pushDeviceCount,
          };
        }

        const delivery = await deliverWhatsAppMessage({
          cleanDigits,
          senderName,
          recipientName: target.name,
          content: rawContent,
          messageId: msg.id,
          isPastorBroadcast: true,
          broadcastTitle: title,
        });

        const msgIdx = memberMessages.findIndex((m) => m.id === msg.id);
        if (msgIdx !== -1) {
          const updatedMsg: MemberChatMessage = {
            ...memberMessages[msgIdx],
            pushedToWhatsApp: true,
            pushedToWhatsAppAt: delivery.sentAt,
            whatsAppDeliveryMode: delivery.deliveryMode,
            whatsAppTargetPhone: delivery.formattedPhone,
          };
          memberMessages[msgIdx] = updatedMsg;
          const waEvent = { type: 'chat:whatsapp_pushed', message: updatedMsg };
          sendToUserSockets(target.id, waEvent);
          sendToUserSockets(senderId, waEvent);
        }

        if (delivery.deliveredDirectly) {
          whatsappDirectCount += 1;
        } else {
          whatsappQueuedCount += 1;
        }

        return {
          memberId: target.id,
          memberName: target.name,
          phone: target.phone,
          whatsAppTargetPhone: delivery.formattedPhone,
          inboxDelivered: true,
          messageId: msg.id,
          whatsappStatus: delivery.deliveredDirectly ? 'DIRECT' : 'QUEUED',
          gatewayProvider: delivery.provider,
          pushStatus,
          pushDeviceCount,
          error: delivery.gatewayError,
        };
      })
    );
    recipientStatuses.push(...results);
  }

  const broadcastRecord: PastorBroadcastRecord = {
    id: broadcastId,
    title,
    content: rawContent,
    senderId,
    senderName,
    senderPhoto,
    targetScope,
    targetFilterValue,
    targetLabel,
    pushWhatsApp,
    pushNotification,
    totalTargeted: targets.length,
    inboxDeliveredCount: createdMessages.length,
    whatsappDirectCount,
    whatsappQueuedCount,
    missingPhoneCount,
    pushDeliveredCount,
    pushTargetedDevicesCount,
    gatewayConfigured: isWhatsAppGatewayConfigured(),
    recipients: recipientStatuses,
    createdAt,
  };

  pastorBroadcasts.unshift(broadcastRecord);
  saveStore();

  sendToUserSockets(senderId, { type: 'pastor:broadcast_sent', broadcast: broadcastRecord });

  res.json({
    success: true,
    broadcast: broadcastRecord,
  });
});

app.post('/api/pastor/broadcasts/:id/push-whatsapp', async (req, res) => {
  const { id } = req.params;
  const idx = pastorBroadcasts.findIndex((b) => b.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Diffusion pastorale introuvable.' });
    return;
  }

  const bcast = pastorBroadcasts[idx];
  let whatsappDirectCount = 0;
  let whatsappQueuedCount = 0;
  let missingPhoneCount = 0;

  const updatedRecipients: PastorBroadcastRecipientStatus[] = [];
  for (const r of bcast.recipients) {
    if (r.whatsappStatus === 'DIRECT') {
      whatsappDirectCount += 1;
      updatedRecipients.push(r);
      continue;
    }

    const cleanDigits = normalizePhoneDigits(r.whatsAppTargetPhone || r.phone);
    if (!cleanDigits || cleanDigits.length < 8) {
      missingPhoneCount += 1;
      updatedRecipients.push({ ...r, whatsappStatus: 'SKIPPED_NO_PHONE' });
      continue;
    }

    const delivery = await deliverWhatsAppMessage({
      cleanDigits,
      senderName: bcast.senderName,
      recipientName: r.memberName,
      content: bcast.content,
      messageId: r.messageId,
      isPastorBroadcast: true,
      broadcastTitle: bcast.title,
    });

    const msgIdx = memberMessages.findIndex((m) => m.id === r.messageId);
    if (msgIdx !== -1) {
      memberMessages[msgIdx] = {
        ...memberMessages[msgIdx],
        pushedToWhatsApp: true,
        pushedToWhatsAppAt: delivery.sentAt,
        whatsAppDeliveryMode: delivery.deliveryMode,
        whatsAppTargetPhone: delivery.formattedPhone,
      };
    }

    if (delivery.deliveredDirectly) whatsappDirectCount += 1;
    else whatsappQueuedCount += 1;

    updatedRecipients.push({
      ...r,
      whatsAppTargetPhone: delivery.formattedPhone,
      whatsappStatus: delivery.deliveredDirectly ? 'DIRECT' : 'QUEUED',
      gatewayProvider: delivery.provider,
      error: delivery.gatewayError,
    });
  }

  const updatedBroadcast: PastorBroadcastRecord = {
    ...bcast,
    pushWhatsApp: true,
    whatsappDirectCount,
    whatsappQueuedCount,
    missingPhoneCount,
    gatewayConfigured: isWhatsAppGatewayConfigured(),
    recipients: updatedRecipients,
  };

  pastorBroadcasts[idx] = updatedBroadcast;
  saveStore();

  res.json({ success: true, broadcast: updatedBroadcast });
});

// ==========================================
// VASES GALERIE — ARCHIVES MÉDIAS D'ÉVÉNEMENTS
// ==========================================

function guessMediaExtension(mimeType: string, originalName: string): string {
  const fromName = path.extname(originalName || '').replace(/[^a-zA-Z0-9.]/g, '').toLowerCase();
  if (fromName && fromName.length >= 2 && fromName.length <= 6) {
    return fromName;
  }
  const mime = (mimeType || '').toLowerCase();
  if (mime.includes('mp4')) return '.mp4';
  if (mime.includes('webm')) return '.webm';
  if (mime.includes('quicktime') || mime.includes('mov')) return '.mov';
  if (mime.includes('x-matroska') || mime.includes('mkv')) return '.mkv';
  if (mime.includes('png')) return '.png';
  if (mime.includes('webp')) return '.webp';
  if (mime.includes('gif')) return '.gif';
  if (mime.includes('avif')) return '.avif';
  if (mime.startsWith('video/')) return '.mp4';
  return '.jpg';
}

interface GalerieArchiveEntry {
  mediaId: string;
  storedFileName: string;
  mimeType: string;
  fileName: string;
  base64: string;
  savedAt: string;
}

const GALERIE_ARCHIVE_FILE = path.join(process.cwd(), 'galerie-media-archive.json');
let galerieMediaArchive: Record<string, GalerieArchiveEntry> = {};

function loadGalerieArchive() {
  try {
    if (fs.existsSync(GALERIE_ARCHIVE_FILE)) {
      const raw = fs.readFileSync(GALERIE_ARCHIVE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        galerieMediaArchive = parsed;
      }
    }
  } catch (err) {
    console.error('Erreur chargement galerie-media-archive.json:', err);
  }
}

function saveGalerieArchive() {
  try {
    fs.writeFileSync(GALERIE_ARCHIVE_FILE, JSON.stringify(galerieMediaArchive), 'utf-8');
  } catch (err) {
    console.error('Erreur sauvegarde galerie-media-archive.json:', err);
  }
}

function ensureGalerieFileOnDisk(storedFileNameOrId: string): string | null {
  const safeName = path.basename(storedFileNameOrId || '');
  if (!safeName) return null;
  const directPath = path.join(GALERIE_UPLOADS_DIR, safeName);
  if (fs.existsSync(directPath)) return directPath;

  const entry =
    galerieMediaArchive[safeName] ||
    Object.values(galerieMediaArchive).find(
      (e) => e.storedFileName === safeName || e.mediaId === safeName
    );
  if (!entry || !entry.base64) return null;

  try {
    const targetPath = path.join(GALERIE_UPLOADS_DIR, path.basename(entry.storedFileName));
    fs.writeFileSync(targetPath, Buffer.from(entry.base64, 'base64'));
    return targetPath;
  } catch (err) {
    console.error('Erreur réhydratation média galerie:', err);
    return null;
  }
}

function persistDataUrlToGalerieArchive(item: GalerieMediaItem): GalerieMediaItem {
  const cleanItem: GalerieMediaItem = { ...item, pendingSync: false };
  const dataUrl = item.backupDataUrl;
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    return cleanItem;
  }

  const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrl);
  if (!match) return cleanItem;

  const mime = match[1].toLowerCase();
  if (mime.includes('svg')) return cleanItem;
  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) return cleanItem;

  const ext = guessMediaExtension(mime, item.fileName || 'photo');
  const storedFileName = item.storedFileName
    ? path.basename(item.storedFileName)
    : `${item.id || `galm-${Date.now()}`}${ext}`;
  const targetPath = path.join(GALERIE_UPLOADS_DIR, storedFileName);

  try {
    fs.writeFileSync(targetPath, buffer);
    if (buffer.length <= 6 * 1024 * 1024) {
      galerieMediaArchive[storedFileName] = {
        mediaId: cleanItem.id,
        storedFileName,
        mimeType: mime,
        fileName: cleanItem.fileName || storedFileName,
        base64,
        savedAt: new Date().toISOString(),
      };
      saveGalerieArchive();
    }
  } catch (err) {
    console.error('Erreur persistance backupDataUrl galerie:', err);
  }

  const normalized: GalerieMediaItem = {
    ...cleanItem,
    storedFileName,
    url: `/uploads/galerie/${storedFileName}`,
    sizeBytes: cleanItem.sizeBytes || buffer.length,
  };
  delete normalized.backupDataUrl;
  return normalized;
}

loadGalerieArchive();
Object.keys(galerieMediaArchive).forEach((key) => {
  ensureGalerieFileOnDisk(key);
});

function normalizeGalerieAuthText(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function cleanGaleriePhone(phone?: string | null): string {
  return (phone || '').replace(/[^\d+]/g, '').replace(/^00/, '+');
}

function isServerComDeptId(deptId?: string | null): boolean {
  const norm = normalizeGalerieAuthText(deptId);
  return norm === 'communication' || norm === 'com';
}

function isServerComDeptName(deptName?: string | null): boolean {
  const norm = normalizeGalerieAuthText(deptName);
  if (!norm) return false;
  if (norm.includes('communication')) return true;
  return /(^|[^a-z0-9])com([^a-z0-9]|$)/.test(norm);
}

function resolveGalerieAccessForRequest(req: express.Request): {
  allowed: boolean;
  roleLabel: string | null;
} {
  const userId = String(req.headers['x-user-id'] || req.query.userId || '').trim();
  const delegationId = String(req.headers['x-delegation-id'] || req.query.delegationId || '').trim();

  const user = userId ? members.find((m) => m.id === userId) || null : null;
  if (user?.role === 'PASTEUR') {
    return { allowed: true, roleLabel: 'Pasteur' };
  }

  if (delegationId) {
    const del = pastorDelegations.find((d) => d.id === delegationId) || null;
    if (
      del &&
      del.actif !== false &&
      del.typePortion === 'RESPONSABLE_DEPARTEMENT' &&
      isServerComDeptName(`${del.titreRole || ''} ${del.entiteAssociee || ''}`)
    ) {
      return { allowed: true, roleLabel: 'Responsable de la Com' };
    }
    if (del && del.actif !== false && del.typePortion !== 'RESPONSABLE_DEPARTEMENT') {
      return { allowed: false, roleLabel: null };
    }
  }

  if (!user) {
    return { allowed: false, roleLabel: null };
  }

  const hasComInProfile =
    isServerComDeptId(user.departmentId) ||
    (Array.isArray(user.departmentIds) && user.departmentIds.some((id) => isServerComDeptId(id))) ||
    isServerComDeptName(user.departmentName) ||
    (Array.isArray(user.departmentNames) && user.departmentNames.some((n) => isServerComDeptName(n)));

  if (hasComInProfile) {
    return {
      allowed: true,
      roleLabel: user.role === 'RESPONSABLE' ? 'Responsable de la Com' : 'Membre de la Com',
    };
  }

  const userFullName = normalizeGalerieAuthText(`${user.firstName} ${user.lastName}`);
  const userFullNameRev = normalizeGalerieAuthText(`${user.lastName} ${user.firstName}`);
  const userEmail = (user.email || '').trim().toLowerCase();
  const userPhone = cleanGaleriePhone(user.phone);

  const comDepts = departments.filter(
    (d) => isServerComDeptId(d.id) || isServerComDeptName(d.name)
  );

  for (const dept of comDepts) {
    const leaderPhone = cleanGaleriePhone(dept.leaderPhone);
    const leaderEmail = (dept.leaderEmail || '').trim().toLowerCase();
    const leaderName = normalizeGalerieAuthText(dept.leaderName);

    if (
      (leaderPhone && userPhone && leaderPhone === userPhone) ||
      (leaderEmail && userEmail && leaderEmail === userEmail) ||
      (leaderName && userFullName && (leaderName === userFullName || leaderName === userFullNameRev))
    ) {
      return { allowed: true, roleLabel: 'Responsable de la Com' };
    }

    for (const dm of dept.membersList || []) {
      const dmPhone = cleanGaleriePhone(dm.telephone);
      const dmEmail = (dm.email || '').trim().toLowerCase();
      const dmName = normalizeGalerieAuthText(`${dm.prenom} ${dm.nom}`);
      const dmNameRev = normalizeGalerieAuthText(`${dm.nom} ${dm.prenom}`);

      if (
        (dm.id && dm.id === user.id) ||
        (dmPhone && userPhone && dmPhone === userPhone) ||
        (dmEmail && userEmail && dmEmail === userEmail) ||
        (dmName && userFullName && (dmName === userFullName || dmNameRev === userFullName))
      ) {
        const isLeader = normalizeGalerieAuthText(dm.roleInDepartment).includes('responsable');
        return {
          allowed: true,
          roleLabel: isLeader ? 'Responsable de la Com' : 'Membre de la Com',
        };
      }
    }
  }

  return { allowed: false, roleLabel: null };
}

function requireGalerieComOrPastor(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const access = resolveGalerieAccessForRequest(req);
  if (!access.allowed) {
    res.status(403).json({
      error:
        'Accès refusé : seuls le Pasteur, le Responsable de la Com et les membres de la Com peuvent ajouter ou télécharger des photos et vidéos dans Vases Galerie.',
    });
    return;
  }
  next();
}

app.get('/api/galerie', (_req, res) => {
  const sorted = [...galerieEvenements].sort((a, b) => {
    const dateDiff = (b.date || '').localeCompare(a.date || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  res.json({ evenements: sorted });
});

app.get('/api/galerie/media/:mediaId', (req, res) => {
  const mediaId = String(req.params.mediaId || '').trim();
  const entry =
    Object.values(galerieMediaArchive).find(
      (e) => e.mediaId === mediaId || e.storedFileName === mediaId
    ) || null;

  if (entry) {
    const diskPath = ensureGalerieFileOnDisk(entry.storedFileName);
    if (diskPath && fs.existsSync(diskPath)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.type(entry.mimeType || 'image/jpeg');
      res.sendFile(diskPath);
      return;
    }
    const buf = Buffer.from(entry.base64, 'base64');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(entry.mimeType || 'image/jpeg');
    res.send(buf);
    return;
  }

  // Try matching from galerieEvenements storedFileName
  for (const evt of galerieEvenements) {
    const found = evt.media.find((m) => m.id === mediaId || m.storedFileName === mediaId);
    if (found?.storedFileName) {
      const diskPath = path.join(GALERIE_UPLOADS_DIR, path.basename(found.storedFileName));
      if (fs.existsSync(diskPath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.sendFile(diskPath);
        return;
      }
    }
  }

  res.status(404).json({ error: 'Média introuvable dans Vases Galerie.' });
});

app.post(
  '/api/galerie/upload',
  requireGalerieComOrPastor,
  express.raw({ type: '*/*', limit: '250mb' }),
  (req, res) => {
    try {
      const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      if (!bodyBuffer || bodyBuffer.length === 0) {
        res.status(400).json({ error: 'Fichier vide ou illisible.' });
        return;
      }

      const rawNameHeader = String(req.headers['x-file-name'] || req.query.filename || 'media');
      let decodedName = rawNameHeader;
      try {
        decodedName = decodeURIComponent(rawNameHeader);
      } catch {}
      const cleanOriginalName = path.basename(decodedName).replace(/[^\w.\- ()À-ÿ]/g, '_') || 'media';
      const mimeType = String(req.headers['x-mime-type'] || req.headers['content-type'] || 'application/octet-stream')
        .split(';')[0]
        .trim()
        .toLowerCase();
      const isGenericMime = !mimeType || mimeType === 'application/octet-stream';
      const isVideo =
        mimeType.startsWith('video/') ||
        (isGenericMime && /\.(mp4|mov|webm|mkv|avi|m4v|3gp)$/i.test(cleanOriginalName));
      const isImage =
        (mimeType.startsWith('image/') && !mimeType.includes('svg')) ||
        (isGenericMime && /\.(jpg|jpeg|png|webp|gif|avif|heic)$/i.test(cleanOriginalName));

      if (!isVideo && !isImage) {
        res.status(400).json({ error: 'Seuls les fichiers image et vidéo sont acceptés dans Vases Galerie.' });
        return;
      }

      const ext = guessMediaExtension(mimeType, cleanOriginalName);
      const requestedId =
        typeof req.headers['x-media-id'] === 'string' && req.headers['x-media-id'].trim()
          ? req.headers['x-media-id'].trim().replace(/[^\w-]/g, '')
          : '';
      const id = requestedId || `galm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const storedFileName = `${id}${ext}`;
      const targetPath = path.join(GALERIE_UPLOADS_DIR, storedFileName);
      fs.writeFileSync(targetPath, bodyBuffer);

      const finalMime =
        mimeType === 'application/octet-stream' ? (isVideo ? 'video/mp4' : 'image/jpeg') : mimeType;

      // Permanent server-side image archive backup (<= 6MB)
      if (!isVideo && bodyBuffer.length <= 6 * 1024 * 1024) {
        galerieMediaArchive[storedFileName] = {
          mediaId: id,
          storedFileName,
          mimeType: finalMime,
          fileName: cleanOriginalName,
          base64: bodyBuffer.toString('base64'),
          savedAt: new Date().toISOString(),
        };
        saveGalerieArchive();
      }

      const mediaItem: GalerieMediaItem = {
        id,
        type: isVideo ? 'VIDEO' : 'IMAGE',
        url: `/uploads/galerie/${storedFileName}`,
        storedFileName,
        fileName: cleanOriginalName,
        mimeType: finalMime,
        sizeBytes: bodyBuffer.length,
        pendingSync: false,
        createdAt: new Date().toISOString(),
      };

      res.json({ success: true, media: mediaItem });
    } catch (err) {
      console.error('Erreur upload Vases Galerie:', err);
      res.status(500).json({ error: "Impossible d'enregistrer le fichier média sur le serveur." });
    }
  }
);

app.post('/api/galerie', requireGalerieComOrPastor, (req, res) => {
  const { id, titre, date, description, lieu, categorie, media, createdBy, createdByPhoto } = req.body || {};
  const cleanTitre = String(titre || '').trim();
  const cleanDate = String(date || '').trim();

  if (!cleanTitre || !cleanDate) {
    res.status(400).json({ error: "Le titre et la date de l'événement sont obligatoires." });
    return;
  }

  const rawIncomingMedia: GalerieMediaItem[] = Array.isArray(media) ? media : [];
  const incomingMedia = rawIncomingMedia.map(persistDataUrlToGalerieArchive);
  const existingIdx = id ? galerieEvenements.findIndex((e) => e.id === id) : -1;

  if (existingIdx !== -1) {
    const existing = galerieEvenements[existingIdx];
    const mergedMedia = [...existing.media];
    incomingMedia.forEach((item) => {
      const mIdx = mergedMedia.findIndex((m) => m.id === item.id);
      if (mIdx !== -1) {
        mergedMedia[mIdx] = { ...mergedMedia[mIdx], ...item };
      } else {
        mergedMedia.push(item);
      }
    });
    const firstImage = mergedMedia.find((m) => m.type === 'IMAGE');
    const updated: GalerieEvenement = {
      ...existing,
      titre: cleanTitre,
      date: cleanDate,
      description: description !== undefined ? String(description).trim() : existing.description,
      lieu: lieu !== undefined ? String(lieu).trim() : existing.lieu,
      categorie: categorie !== undefined ? String(categorie).trim() : existing.categorie,
      media: mergedMedia,
      coverUrl: firstImage?.url || mergedMedia[0]?.url || existing.coverUrl,
    };
    galerieEvenements[existingIdx] = updated;
    saveStore();
    res.json({ success: true, evenement: updated });
    return;
  }

  const firstImage = incomingMedia.find((m) => m.type === 'IMAGE');
  const created: GalerieEvenement = {
    id: id || `galevt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    titre: cleanTitre,
    date: cleanDate,
    description: description ? String(description).trim() : undefined,
    lieu: lieu ? String(lieu).trim() : undefined,
    categorie: categorie ? String(categorie).trim() : undefined,
    coverUrl: firstImage?.url || incomingMedia[0]?.url,
    media: incomingMedia,
    createdBy: createdBy ? String(createdBy) : undefined,
    createdByPhoto: createdByPhoto ? String(createdByPhoto) : undefined,
    createdAt: new Date().toISOString(),
  };

  galerieEvenements.unshift(created);
  saveStore();
  res.json({ success: true, evenement: created });
});

app.post('/api/galerie/sync', requireGalerieComOrPastor, (req, res) => {
  const incomingList: GalerieEvenement[] = Array.isArray(req.body?.evenements)
    ? req.body.evenements
    : [];
  let addedOrUpdated = 0;

  incomingList.forEach((evt) => {
    if (!evt || !evt.id || !evt.titre || !evt.date) return;
    const normalizedMedia = Array.isArray(evt.media)
      ? evt.media.map(persistDataUrlToGalerieArchive)
      : [];
    const existingIdx = galerieEvenements.findIndex((e) => e.id === evt.id);
    if (existingIdx === -1) {
      const firstImage = normalizedMedia.find((m) => m.type === 'IMAGE');
      galerieEvenements.unshift({
        ...evt,
        media: normalizedMedia,
        coverUrl: firstImage?.url || normalizedMedia[0]?.url || evt.coverUrl,
      });
      addedOrUpdated += 1;
    } else {
      const existing = galerieEvenements[existingIdx];
      const mergedMedia = [...existing.media];
      let mediaChanged = false;
      normalizedMedia.forEach((item) => {
        if (!mergedMedia.some((m) => m.id === item.id)) {
          mergedMedia.push(item);
          mediaChanged = true;
        }
      });
      if (mediaChanged) {
        const firstImage = mergedMedia.find((m) => m.type === 'IMAGE');
        galerieEvenements[existingIdx] = {
          ...existing,
          media: mergedMedia,
          coverUrl: existing.coverUrl || firstImage?.url || mergedMedia[0]?.url,
        };
        addedOrUpdated += 1;
      }
    }
  });

  if (addedOrUpdated > 0) {
    saveStore();
  }

  const sorted = [...galerieEvenements].sort((a, b) => {
    const dateDiff = (b.date || '').localeCompare(a.date || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  res.json({ success: true, evenements: sorted, syncedCount: addedOrUpdated });
});

app.post('/api/galerie/:id/media', requireGalerieComOrPastor, (req, res) => {
  const { id } = req.params;
  const idx = galerieEvenements.findIndex((e) => e.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Boîte événement introuvable.' });
    return;
  }
  const rawIncoming: GalerieMediaItem[] = Array.isArray(req.body?.media)
    ? req.body.media
    : req.body?.item
    ? [req.body.item]
    : [];
  const incoming = rawIncoming.map(persistDataUrlToGalerieArchive);

  const existing = galerieEvenements[idx];
  const merged = [...existing.media];
  incoming.forEach((m) => {
    if (m && m.url && !merged.some((x) => x.id === m.id)) {
      merged.push(m);
    }
  });
  const firstImage = merged.find((m) => m.type === 'IMAGE');
  const updated: GalerieEvenement = {
    ...existing,
    media: merged,
    coverUrl: existing.coverUrl || firstImage?.url || merged[0]?.url,
  };
  galerieEvenements[idx] = updated;
  saveStore();
  res.json({ success: true, evenement: updated });
});

app.delete('/api/galerie/:eventId/media/:mediaId', requireGalerieComOrPastor, (req, res) => {
  const { eventId, mediaId } = req.params;
  const idx = galerieEvenements.findIndex((e) => e.id === eventId);
  if (idx === -1) {
    res.status(404).json({ error: 'Boîte événement introuvable.' });
    return;
  }
  const targetEvent = galerieEvenements[idx];
  const removed = targetEvent.media.find((m) => m.id === mediaId);
  const remaining = targetEvent.media.filter((m) => m.id !== mediaId);

  if (removed?.storedFileName) {
    const safeName = path.basename(removed.storedFileName);
    const localPath = path.join(GALERIE_UPLOADS_DIR, safeName);
    if (fs.existsSync(localPath)) {
      try {
        fs.unlinkSync(localPath);
      } catch {}
    }
    if (galerieMediaArchive[safeName]) {
      delete galerieMediaArchive[safeName];
      saveGalerieArchive();
    }
  }

  const firstImage = remaining.find((m) => m.type === 'IMAGE');
  const updated: GalerieEvenement = {
    ...targetEvent,
    media: remaining,
    coverUrl: firstImage?.url || remaining[0]?.url,
  };
  galerieEvenements[idx] = updated;
  saveStore();
  res.json({ success: true, evenement: updated });
});

app.delete('/api/galerie/:eventId', requireGalerieComOrPastor, (req, res) => {
  const { eventId } = req.params;
  const target = galerieEvenements.find((e) => e.id === eventId);
  if (!target) {
    res.status(404).json({ error: 'Boîte événement introuvable.' });
    return;
  }
  let archiveChanged = false;
  target.media.forEach((m) => {
    if (m.storedFileName) {
      const safeName = path.basename(m.storedFileName);
      const localPath = path.join(GALERIE_UPLOADS_DIR, safeName);
      if (fs.existsSync(localPath)) {
        try {
          fs.unlinkSync(localPath);
        } catch {}
      }
      if (galerieMediaArchive[safeName]) {
        delete galerieMediaArchive[safeName];
        archiveChanged = true;
      }
    }
  });
  if (archiveChanged) saveGalerieArchive();
  galerieEvenements = galerieEvenements.filter((e) => e.id !== eventId);
  saveStore();
  res.json({ success: true });
});

app.get('/api/galerie/download/:storedFileName', requireGalerieComOrPastor, (req, res) => {
  const safeStoredName = path.basename(req.params.storedFileName || '');
  const baseDir = path.resolve(GALERIE_UPLOADS_DIR);
  const targetPath = ensureGalerieFileOnDisk(safeStoredName);
  const resolvedTarget = targetPath ? path.resolve(targetPath) : '';
  if (
    !safeStoredName ||
    !resolvedTarget ||
    !resolvedTarget.startsWith(baseDir + path.sep) ||
    !fs.existsSync(resolvedTarget)
  ) {
    res.status(404).json({ error: 'Fichier introuvable.' });
    return;
  }
  const requestedName = req.query.name
    ? path.basename(String(req.query.name)).replace(/[^\w.\- ()À-ÿ]/g, '_')
    : safeStoredName;
  res.download(resolvedTarget, requestedName);
});

// Vite middleware configuration & WebSocket Server on same port 3000
async function startServer() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/ws/chat') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
      // Ne pas détruire les autres requêtes upgrade (ex: /__vite_hmr géré par Vite)
    } catch {
      // Ignorer les URL malformées
    }
  });

  wss.on('connection', (ws) => {
    let boundUserId: string | null = null;

    ws.on('message', (rawData) => {
      try {
        const packet = JSON.parse(rawData.toString());
        if (packet.type === 'chat:join') {
          const requestedUserId = packet.userId ? String(packet.userId).trim() : '';
          const verifiedUserId = verifyChatSessionToken(
            typeof packet.token === 'string' ? packet.token : ''
          );
          if (!verifiedUserId || !requestedUserId || verifiedUserId !== requestedUserId) {
            ws.send(
              JSON.stringify({
                type: 'chat:error',
                code: 'UNAUTHORIZED',
                error: 'Session de messagerie invalide ou expirée.',
              })
            );
            ws.close(4001, 'Unauthorized');
            return;
          }
          if (boundUserId && boundUserId !== verifiedUserId) {
            ws.send(
              JSON.stringify({
                type: 'chat:error',
                code: 'FORBIDDEN',
                error: 'Changement identité interdit sur cette connexion.',
              })
            );
            ws.close(4003, 'Forbidden');
            return;
          }

          boundUserId = verifiedUserId;
          if (!chatSocketsByUser.has(boundUserId)) {
            chatSocketsByUser.set(boundUserId, new Set());
          }
          chatSocketsByUser.get(boundUserId)!.add(ws);

          const userMessages = memberMessages.filter((m) =>
            isConversationParticipant(m, boundUserId!)
          );
          ws.send(
            JSON.stringify({
              type: 'chat:init',
              messages: userMessages,
              onlineUserIds: getOnlineUserIds(),
            })
          );
          broadcastPresence();
        } else if (!boundUserId) {
          ws.send(
            JSON.stringify({
              type: 'chat:error',
              code: 'UNAUTHORIZED',
              error: 'Authentification messagerie requise.',
            })
          );
          return;
        } else if (packet.type === 'chat:send' && packet.payload) {
          const payload = packet.payload;
          const requestedSenderId = payload.senderId ? String(payload.senderId).trim() : boundUserId;
          if (requestedSenderId !== boundUserId) {
            return;
          }
          const recipientId = payload.recipientId ? String(payload.recipientId).trim() : '';
          const hasText = Boolean(String(payload.content || '').trim());
          const hasImage = Boolean(typeof payload.imageUrl === 'string' && payload.imageUrl.trim());
          if (!recipientId || (!hasText && !hasImage)) {
            return;
          }
          const { message, created, forbidden } = upsertMemberChatMessage({
            ...payload,
            senderId: boundUserId,
            recipientId,
          });
          if (forbidden || !message) {
            return;
          }
          if (created) {
            const event = { type: 'chat:message', message };
            sendToUserSockets(message.senderId, event);
            if (message.recipientId !== message.senderId) {
              sendToUserSockets(message.recipientId, event);
              sendWebPushToUser(message.recipientId, {
                title: `💬 ${message.senderName}`,
                body: message.content || '📷 Vous a envoyé une photo',
                url: '/#chat',
                tag: `vases-chat-${message.conversationId}`,
                icon: message.senderPhoto || '/pwa-192x192.png',
                senderId: message.senderId,
              }).catch(() => {});
            }
          }
        } else if (packet.type === 'chat:typing' && packet.recipientId) {
          const requestedSenderId = packet.senderId ? String(packet.senderId).trim() : boundUserId;
          if (requestedSenderId !== boundUserId) {
            return;
          }
          sendToUserSockets(String(packet.recipientId).trim(), {
            type: 'chat:typing',
            senderId: boundUserId,
            isTyping: Boolean(packet.isTyping),
            at: Date.now(),
          });
        } else if (packet.type === 'chat:react' && packet.messageId && packet.emoji) {
          const requestedUserId = packet.userId ? String(packet.userId).trim() : boundUserId;
          if (requestedUserId !== boundUserId) {
            return;
          }
          const { message: updated } = toggleMessageReaction(
            String(packet.messageId),
            boundUserId,
            String(packet.userName || 'Membre'),
            String(packet.emoji)
          );
          if (updated) {
            const event = { type: 'chat:reaction', message: updated };
            sendToUserSockets(updated.senderId, event);
            if (updated.recipientId !== updated.senderId) {
              sendToUserSockets(updated.recipientId, event);
            }
          }
        } else if (packet.type === 'chat:read' && packet.peerId) {
          const requestedUserId = packet.userId ? String(packet.userId).trim() : boundUserId;
          if (requestedUserId !== boundUserId) {
            return;
          }
          const cleanPeerId = String(packet.peerId).trim();
          const convId = buildConversationId(boundUserId, cleanPeerId);
          const now = new Date().toISOString();
          let changed = false;
          memberMessages = memberMessages.map((m) => {
            if (
              m.conversationId === convId &&
              m.senderId === cleanPeerId &&
              m.recipientId === boundUserId &&
              !m.readAt
            ) {
              changed = true;
              return { ...m, readAt: now };
            }
            return m;
          });
          if (changed) {
            scheduleSaveStore();
            const readEvent = {
              type: 'chat:read',
              conversationId: convId,
              readerId: boundUserId,
              readAt: now,
            };
            sendToUserSockets(boundUserId, readEvent);
            if (cleanPeerId !== boundUserId) {
              sendToUserSockets(cleanPeerId, readEvent);
            }
          }
        }
      } catch (err) {
        console.error('Erreur message WebSocket chat:', err);
      }
    });

    ws.on('close', () => {
      if (boundUserId && chatSocketsByUser.has(boundUserId)) {
        const set = chatSocketsByUser.get(boundUserId)!;
        set.delete(ws);
        if (set.size === 0) {
          chatSocketsByUser.delete(boundUserId);
        }
        broadcastPresence();
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Serveur Vases Connect opérationnel sur http://0.0.0.0:${PORT}`);
  });
}

startServer();
