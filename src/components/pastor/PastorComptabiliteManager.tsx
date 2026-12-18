import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Share2,
  Trash2,
  Wallet,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  ComptabiliteCategorie,
  ComptabiliteNature,
  ComptabiliteTransaction,
  UserProfile,
} from '../../types';

interface PastorComptabiliteManagerProps {
  transactions: ComptabiliteTransaction[];
  currentUser: UserProfile | null;
  onSaveTransaction: (tx: ComptabiliteTransaction, isEdit?: boolean) => Promise<void> | void;
  onDeleteTransaction: (id: string) => Promise<void> | void;
}

type PeriodMode = 'SEMAINE' | 'MOIS' | 'ANNEE' | 'TOUT';

const RECETTE_CATEGORIES: { id: ComptabiliteCategorie; label: string }[] = [
  { id: 'DIME', label: 'Dîme' },
  { id: 'OFFRANDE', label: 'Offrande' },
  { id: 'DON', label: 'Don & Libéralité' },
  { id: 'ACTION_GRACE', label: 'Action de grâce / Prémices' },
  { id: 'AUTRE_RECETTE', label: 'Autre recette' },
];

const DEPENSE_CATEGORIES: { id: ComptabiliteCategorie; label: string }[] = [
  { id: 'DEPENSE_FONCTIONNEMENT', label: 'Fonctionnement & Charges' },
  { id: 'DEPENSE_EVENEMENT', label: 'Événements & Missions' },
  { id: 'DEPENSE_SOCIAL', label: 'Aide Sociale & Bienfaisance' },
  { id: 'DEPENSE_MATERIEL', label: 'Matériel & Travaux' },
  { id: 'AUTRE_DEPENSE', label: 'Autre dépense' },
];

const CATEGORY_LABELS: Record<ComptabiliteCategorie, string> = {
  DIME: 'Dîme',
  OFFRANDE: 'Offrande',
  DON: 'Don & Libéralité',
  ACTION_GRACE: 'Action de grâce / Prémices',
  AUTRE_RECETTE: 'Autre recette',
  DEPENSE_FONCTIONNEMENT: 'Fonctionnement & Charges',
  DEPENSE_EVENEMENT: 'Événements & Missions',
  DEPENSE_SOCIAL: 'Aide Sociale & Bienfaisance',
  DEPENSE_MATERIEL: 'Matériel & Travaux',
  AUTRE_DEPENSE: 'Autre dépense',
};

const PAYMENT_MODES: { id: ComptabiliteTransaction['modePaiement']; label: string }[] = [
  { id: 'ESPECES', label: 'Espèces' },
  { id: 'MOBILE_MONEY', label: 'Mobile Money' },
  { id: 'VIREMENT', label: 'Virement bancaire' },
  { id: 'CHEQUE', label: 'Chèque' },
  { id: 'AUTRE', label: 'Autre' },
];

const PAYMENT_LABELS: Record<ComptabiliteTransaction['modePaiement'], string> = {
  ESPECES: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  VIREMENT: 'Virement',
  CHEQUE: 'Chèque',
  AUTRE: 'Autre',
};

const MONTHS_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function getMondayOfWeek(isoDate: string): Date {
  const d = parseIsoDate(isoDate);
  const day = d.getDay(); // 0 = Dim, 1 = Lun
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getWeekBounds(isoDate: string): { start: string; end: string; label: string } {
  const startD = getMondayOfWeek(isoDate);
  const endD = new Date(startD);
  endD.setDate(startD.getDate() + 6);
  const startStr = startD.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const endStr = endD.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return {
    start: toIsoDate(startD),
    end: toIsoDate(endD),
    label: `Semaine du ${startStr} au ${endStr}`,
  };
}

function computeTotals(list: ComptabiliteTransaction[]) {
  let dimes = 0;
  let offrandes = 0;
  let dons = 0;
  let actionsGrace = 0;
  let autresRecettes = 0;
  let depenses = 0;

  list.forEach((tx) => {
    const m = Number(tx.montant) || 0;
    if (tx.nature === 'DEPENSE') {
      depenses += m;
    } else {
      if (tx.categorie === 'DIME') dimes += m;
      else if (tx.categorie === 'OFFRANDE') offrandes += m;
      else if (tx.categorie === 'DON') dons += m;
      else if (tx.categorie === 'ACTION_GRACE') actionsGrace += m;
      else autresRecettes += m;
    }
  });

  const totalRecettes = dimes + offrandes + dons + actionsGrace + autresRecettes;
  const solde = totalRecettes - depenses;

  return {
    dimes,
    offrandes,
    dons,
    actionsGrace,
    autresRecettes,
    totalRecettes,
    depenses,
    solde,
  };
}

export const PastorComptabiliteManager: React.FC<PastorComptabiliteManagerProps> = ({
  transactions,
  currentUser,
  onSaveTransaction,
  onDeleteTransaction,
}) => {
  const todayIso = toIsoDate(new Date());
  const [periodMode, setPeriodMode] = useState<PeriodMode>('MOIS');
  const [selectedWeekAnchor, setSelectedWeekAnchor] = useState<string>(todayIso);
  const [selectedMonth, setSelectedMonth] = useState<string>(todayIso.slice(0, 7)); // YYYY-MM
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  const [filterNature, setFilterNature] = useState<'TOUT' | ComptabiliteNature>('TOUT');
  const [filterCategory, setFilterCategory] = useState<string>('TOUTES');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formNature, setFormNature] = useState<ComptabiliteNature>('RECETTE');
  const [formCategorie, setFormCategorie] = useState<ComptabiliteCategorie>('DIME');
  const [formDate, setFormDate] = useState<string>(todayIso);
  const [formMontant, setFormMontant] = useState<string>('');
  const [formLibelle, setFormLibelle] = useState<string>('');
  const [formModePaiement, setFormModePaiement] =
    useState<ComptabiliteTransaction['modePaiement']>('ESPECES');
  const [formCulteOrigine, setFormCulteOrigine] = useState<string>('1er Culte (07h30)');
  const [formTier, setFormTier] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const weekBounds = useMemo(() => getWeekBounds(selectedWeekAnchor), [selectedWeekAnchor]);

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([
      new Date().getFullYear() - 1,
      new Date().getFullYear(),
      new Date().getFullYear() + 1,
    ]);
    transactions.forEach((tx) => {
      const y = Number((tx.date || '').slice(0, 4));
      if (!Number.isNaN(y) && y > 2000) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [transactions]);

  const periodLabel = useMemo(() => {
    if (periodMode === 'SEMAINE') return weekBounds.label;
    if (periodMode === 'MOIS') {
      const [y, m] = selectedMonth.split('-').map(Number);
      return `${MONTHS_FR[(m || 1) - 1]} ${y}`;
    }
    if (periodMode === 'ANNEE') return `Année ${selectedYear}`;
    return 'Toutes les périodes';
  }, [periodMode, weekBounds, selectedMonth, selectedYear]);

  // Filter by selected period (Semaine / Mois / Année / Tout)
  const periodTransactions = useMemo(() => {
    return [...transactions]
      .filter((tx) => {
        if (!tx.date) return false;
        if (periodMode === 'SEMAINE') {
          return tx.date >= weekBounds.start && tx.date <= weekBounds.end;
        }
        if (periodMode === 'MOIS') {
          return tx.date.startsWith(selectedMonth);
        }
        if (periodMode === 'ANNEE') {
          return tx.date.startsWith(String(selectedYear));
        }
        return true;
      })
      .sort((a, b) => {
        const d = b.date.localeCompare(a.date);
        if (d !== 0) return d;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [transactions, periodMode, weekBounds, selectedMonth, selectedYear]);

  // Additional filters (nature, category, search) for the ledger table
  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodTransactions.filter((tx) => {
      if (filterNature !== 'TOUT' && tx.nature !== filterNature) return false;
      if (filterCategory !== 'TOUTES' && tx.categorie !== filterCategory) return false;
      if (!q) return true;
      const haystack = [
        tx.libelle,
        CATEGORY_LABELS[tx.categorie],
        tx.culteOuOrigine || '',
        tx.membreOuBeneficiaire || '',
        tx.notes || '',
        tx.date,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [periodTransactions, filterNature, filterCategory, searchQuery]);

  const totals = useMemo(() => computeTotals(periodTransactions), [periodTransactions]);

  // Comparative breakdown rows based on periodMode
  const comparativeRows = useMemo(() => {
    if (periodMode === 'ANNEE') {
      return MONTHS_FR.map((monthName, idx) => {
        const monthKey = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
        const items = transactions.filter((t) => (t.date || '').startsWith(monthKey));
        return {
          key: monthKey,
          label: monthName,
          count: items.length,
          ...computeTotals(items),
          onDrill: () => {
            setSelectedMonth(monthKey);
            setPeriodMode('MOIS');
          },
        };
      });
    }

    if (periodMode === 'MOIS') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      const weeksMap = new Map<
        string,
        { label: string; start: string; items: ComptabiliteTransaction[] }
      >();

      for (let day = 1; day <= lastDay; day += 1) {
        const iso = `${selectedMonth}-${String(day).padStart(2, '0')}`;
        const wb = getWeekBounds(iso);
        if (!weeksMap.has(wb.start)) {
          weeksMap.set(wb.start, { label: wb.label, start: wb.start, items: [] });
        }
      }

      periodTransactions.forEach((tx) => {
        const wb = getWeekBounds(tx.date);
        if (!weeksMap.has(wb.start)) {
          weeksMap.set(wb.start, { label: wb.label, start: wb.start, items: [] });
        }
        weeksMap.get(wb.start)!.items.push(tx);
      });

      return Array.from(weeksMap.values()).map((w) => ({
        key: w.start,
        label: w.label,
        count: w.items.length,
        ...computeTotals(w.items),
        onDrill: () => {
          setSelectedWeekAnchor(w.start);
          setPeriodMode('SEMAINE');
        },
      }));
    }

    if (periodMode === 'SEMAINE') {
      const monday = parseIsoDate(weekBounds.start);
      const rows = [];
      for (let i = 0; i < 7; i += 1) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const iso = toIsoDate(d);
        const items = periodTransactions.filter((t) => t.date === iso);
        rows.push({
          key: iso,
          label: d.toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
          }),
          count: items.length,
          ...computeTotals(items),
          onDrill: undefined as (() => void) | undefined,
        });
      }
      return rows;
    }

    // TOUT: group by year
    return availableYears.map((yr) => {
      const items = transactions.filter((t) => (t.date || '').startsWith(String(yr)));
      return {
        key: String(yr),
        label: `Année ${yr}`,
        count: items.length,
        ...computeTotals(items),
        onDrill: () => {
          setSelectedYear(yr);
          setPeriodMode('ANNEE');
        },
      };
    });
  }, [periodMode, selectedYear, selectedMonth, weekBounds, transactions, periodTransactions, availableYears]);

  const openCreateModal = (presetNature: ComptabiliteNature = 'RECETTE', presetCat?: ComptabiliteCategorie) => {
    setEditingId(null);
    setFormNature(presetNature);
    setFormCategorie(
      presetCat || (presetNature === 'RECETTE' ? 'DIME' : 'DEPENSE_FONCTIONNEMENT')
    );
    setFormDate(
      periodMode === 'MOIS' && !todayIso.startsWith(selectedMonth)
        ? `${selectedMonth}-01`
        : todayIso
    );
    setFormMontant('');
    setFormLibelle('');
    setFormModePaiement('ESPECES');
    setFormCulteOrigine(presetNature === 'RECETTE' ? '1er Culte (07h30)' : 'Caisse Centrale');
    setFormTier('');
    setFormNotes('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (tx: ComptabiliteTransaction) => {
    setEditingId(tx.id);
    setFormNature(tx.nature);
    setFormCategorie(tx.categorie);
    setFormDate(tx.date);
    setFormMontant(String(tx.montant));
    setFormLibelle(tx.libelle);
    setFormModePaiement(tx.modePaiement);
    setFormCulteOrigine(tx.culteOuOrigine || '');
    setFormTier(tx.membreOuBeneficiaire || '');
    setFormNotes(tx.notes || '');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(formMontant.replace(/\s+/g, '').replace(',', '.'));
    if (!formDate) {
      setFormError('Veuillez sélectionner une date.');
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Veuillez saisir un montant strictement positif.');
      return;
    }
    const cleanLibelle = formLibelle.trim() || CATEGORY_LABELS[formCategorie];

    setIsSubmitting(true);
    setFormError('');
    try {
      const payload: ComptabiliteTransaction = {
        id: editingId || `compta-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: formDate,
        nature: formNature,
        categorie: formCategorie,
        libelle: cleanLibelle,
        montant: Math.round(numericAmount),
        devise: 'FCFA',
        modePaiement: formModePaiement,
        culteOuOrigine: formCulteOrigine.trim() || undefined,
        membreOuBeneficiaire: formTier.trim() || undefined,
        notes: formNotes.trim() || undefined,
        enregistrePar: currentUser
          ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
          : 'Pasteur Samuel YOMO',
        createdAt: new Date().toISOString(),
      };
      await onSaveTransaction(payload, Boolean(editingId));
      setIsModalOpen(false);
      setFeedbackMsg(
        editingId
          ? `Écriture « ${payload.libelle} » mise à jour (${formatFcfa(payload.montant)}).`
          : `Écriture enregistrée : ${payload.libelle} (${formatFcfa(payload.montant)}).`
      );
      setTimeout(() => setFeedbackMsg(null), 4500);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Impossible d'enregistrer l'écriture.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const shiftWeek = (deltaDays: number) => {
    const d = parseIsoDate(selectedWeekAnchor);
    d.setDate(d.getDate() + deltaDays);
    setSelectedWeekAnchor(toIsoDate(d));
  };

  const shiftMonth = (deltaMonths: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1 + deltaMonths, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Nature',
      'Catégorie',
      'Libellé',
      'Montant (FCFA)',
      'Mode de paiement',
      'Culte / Origine',
      'Donateur / Bénéficiaire',
      'Notes',
      'Enregistré par',
    ];
    const escapeCsv = (v: string | number | undefined) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = filteredTransactions.map((tx) =>
      [
        tx.date,
        tx.nature === 'RECETTE' ? 'Recette' : 'Dépense',
        CATEGORY_LABELS[tx.categorie],
        tx.libelle,
        tx.nature === 'DEPENSE' ? -tx.montant : tx.montant,
        PAYMENT_LABELS[tx.modePaiement],
        tx.culteOuOrigine || '',
        tx.membreOuBeneficiaire || '',
        tx.notes || '',
        tx.enregistrePar,
      ]
        .map(escapeCsv)
        .join(';')
    );

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comptabilite-vases-${periodMode.toLowerCase()}-${todayIso}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleShareWhatsApp = () => {
    const text =
      `📊 *SERVICE COMPTABLE PASTORAL — VASES D'HONNEUR*\n` +
      `🗓️ *Période :* ${periodLabel}\n\n` +
      `• *Dîmes :* ${formatFcfa(totals.dimes)}\n` +
      `• *Offrandes :* ${formatFcfa(totals.offrandes)}\n` +
      `• *Dons & Libéralités :* ${formatFcfa(totals.dons)}\n` +
      `• *Actions de Grâce & Autres :* ${formatFcfa(totals.actionsGrace + totals.autresRecettes)}\n` +
      `✅ *Total Recettes :* ${formatFcfa(totals.totalRecettes)}\n` +
      `📤 *Dépenses effectuées :* ${formatFcfa(totals.depenses)}\n\n` +
      `💰 *SOLDE NET (${totals.solde >= 0 ? 'EXCÉDENT' : 'DÉFICIT'}) :* ${formatFcfa(totals.solde)}`;

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-5">
      {feedbackMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-[#0A3D36] px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs sm:text-sm font-bold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Workspace Header & Primary Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#C59A27]">
            Trésorerie & Gestion Financière Pastorale
          </p>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#0A3D36]">
            Service Comptable de l’Église
          </h2>
          <p className="text-xs text-slate-600">
            Enregistrement et suivi des dîmes, offrandes, dons, autres entrées et dépenses par semaine, mois et année.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredTransactions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Exporter CSV</span>
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-emerald-700" />
            <span>Partager Bilan</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('DEPENSE')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-black whitespace-nowrap cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
            <span>Enregistrer Dépense</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('RECETTE')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] text-white text-xs font-black whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E5B22F]" />
            <span>Nouvelle Écriture</span>
          </button>
        </div>
      </div>

      {/* Period Selector Bar: Semaine / Mois / Année / Tout */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
          {(
            [
              { id: 'SEMAINE', label: 'Semaine' },
              { id: 'MOIS', label: 'Mois' },
              { id: 'ANNEE', label: 'Année' },
              { id: 'TOUT', label: 'Tout' },
            ] as { id: PeriodMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setPeriodMode(mode.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                periodMode === mode.id
                  ? 'bg-[#0A3D36] text-white'
                  : 'text-slate-600 hover:text-[#0A3D36]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* Period Navigator */}
        <div className="flex flex-wrap items-center gap-2">
          {periodMode === 'SEMAINE' && (
            <>
              <button
                type="button"
                onClick={() => shiftWeek(-7)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                aria-label="Semaine précédente"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={selectedWeekAnchor}
                onChange={(e) => e.target.value && setSelectedWeekAnchor(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-slate-50"
              />
              <button
                type="button"
                onClick={() => shiftWeek(7)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                aria-label="Semaine suivante"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-[#0A3D36] ml-1">{weekBounds.label}</span>
            </>
          )}

          {periodMode === 'MOIS' && (
            <>
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                aria-label="Mois précédent"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-slate-50"
              />
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                aria-label="Mois suivant"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {periodMode === 'ANNEE' && (
            <div className="flex items-center gap-1.5">
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                    selectedYear === yr
                      ? 'bg-[#C59A27] text-slate-950'
                      : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}

          {periodMode === 'TOUT' && (
            <span className="text-xs font-bold text-slate-600">
              Historique complet ({transactions.length} écriture(s))
            </span>
          )}
        </div>
      </div>

      {/* 4-Column Financial KPI Strip (Single-Elevation, Tabular Numerals) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-semibold text-slate-500">Dîmes · {periodLabel}</p>
          <p className="text-xl font-black text-[#0A3D36] tabular-nums">
            {formatFcfa(totals.dimes)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {totals.totalRecettes > 0
              ? `${Math.round((totals.dimes / totals.totalRecettes) * 100)}% des recettes`
              : 'Aucune entrée sur la période'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-semibold text-slate-500">Offrandes, Dons & Autres</p>
          <p className="text-xl font-black text-emerald-700 tabular-nums">
            {formatFcfa(totals.offrandes + totals.dons + totals.actionsGrace + totals.autresRecettes)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums truncate">
            Offr. {Math.round(totals.offrandes).toLocaleString('fr-FR')} · Dons{' '}
            {Math.round(totals.dons).toLocaleString('fr-FR')} · Autres{' '}
            {Math.round(totals.actionsGrace + totals.autresRecettes).toLocaleString('fr-FR')}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-semibold text-slate-500">Dépenses effectuées</p>
          <p className="text-xl font-black text-rose-700 tabular-nums">
            {formatFcfa(totals.depenses)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {periodTransactions.filter((t) => t.nature === 'DEPENSE').length} sortie(s) enregistrée(s)
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500">Solde Net de la Période</p>
            <span
              className={`text-[11px] font-bold ${
                totals.solde >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {totals.solde >= 0 ? 'Excédent' : 'Déficit'}
            </span>
          </div>
          <p
            className={`text-xl font-black tabular-nums ${
              totals.solde >= 0 ? 'text-[#0A3D36]' : 'text-rose-700'
            }`}
          >
            {totals.solde >= 0 ? '+' : ''}
            {formatFcfa(totals.solde)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Total entrées : {formatFcfa(totals.totalRecettes)}
          </p>
        </div>
      </div>

      {/* Breakdown by Category + Comparative Table (Semaines / Mois / Jours) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Category Breakdown (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[#0A3D36]">Répartition par rubrique</h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {periodTransactions.length} opération(s)
            </span>
          </div>

          <div className="space-y-3">
            {[
              { label: 'Dîmes', amount: totals.dimes, nature: 'RECETTE' as const },
              { label: 'Offrandes', amount: totals.offrandes, nature: 'RECETTE' as const },
              { label: 'Dons & Libéralités', amount: totals.dons, nature: 'RECETTE' as const },
              {
                label: 'Actions de Grâce & Autres Recettes',
                amount: totals.actionsGrace + totals.autresRecettes,
                nature: 'RECETTE' as const,
              },
              { label: 'Dépenses effectuées', amount: totals.depenses, nature: 'DEPENSE' as const },
            ].map((row) => {
              const denominator =
                row.nature === 'DEPENSE'
                  ? Math.max(totals.totalRecettes, totals.depenses, 1)
                  : Math.max(totals.totalRecettes, 1);
              const pct = Math.min(100, Math.round((row.amount / denominator) * 100));
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{row.label}</span>
                    <span
                      className={`font-bold tabular-nums ${
                        row.nature === 'DEPENSE' ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {formatFcfa(row.amount)}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        row.nature === 'DEPENSE' ? 'bg-rose-500' : 'bg-[#0A3D36]'
                      }`}
                      style={{ width: `${row.amount > 0 ? Math.max(pct, 4) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Period Comparative Breakdown (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#0A3D36]">
              {periodMode === 'ANNEE'
                ? `Synthèse mensuelle ${selectedYear}`
                : periodMode === 'MOIS'
                ? `Détail par semaine · ${periodLabel}`
                : periodMode === 'SEMAINE'
                ? `Détail journalier · ${weekBounds.label}`
                : 'Synthèse par année'}
            </h3>
            <span className="text-xs text-slate-500">
              {periodMode === 'ANNEE' || periodMode === 'MOIS' || periodMode === 'TOUT'
                ? 'Cliquez sur une ligne pour ouvrir la période'
                : 'Lundi à Dimanche'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                  <th className="text-left px-4 py-2.5">Période</th>
                  <th className="text-right px-3 py-2.5">Dîmes</th>
                  <th className="text-right px-3 py-2.5">Offrandes</th>
                  <th className="text-right px-3 py-2.5">Dons / Autres</th>
                  <th className="text-right px-3 py-2.5">Dépenses</th>
                  <th className="text-right px-4 py-2.5">Solde</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparativeRows.map((row) => (
                  <tr
                    key={row.key}
                    onClick={row.onDrill}
                    className={`${
                      row.onDrill ? 'cursor-pointer hover:bg-emerald-50/40' : 'hover:bg-slate-50/60'
                    } transition-colors`}
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-800 capitalize whitespace-nowrap">
                      {row.label}
                      {row.count > 0 && (
                        <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                          ({row.count})
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                      {row.dimes > 0 ? Math.round(row.dimes).toLocaleString('fr-FR') : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                      {row.offrandes > 0 ? Math.round(row.offrandes).toLocaleString('fr-FR') : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                      {row.dons + row.actionsGrace + row.autresRecettes > 0
                        ? Math.round(row.dons + row.actionsGrace + row.autresRecettes).toLocaleString('fr-FR')
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">
                      {row.depenses > 0 ? Math.round(row.depenses).toLocaleString('fr-FR') : '—'}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                        row.solde > 0
                          ? 'text-emerald-700'
                          : row.solde < 0
                          ? 'text-rose-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {row.totalRecettes > 0 || row.depenses > 0
                        ? formatFcfa(row.solde)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Ledger / Journal of Transactions */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: 'TOUT', label: 'Toutes' },
                  { id: 'RECETTE', label: 'Recettes' },
                  { id: 'DEPENSE', label: 'Dépenses' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilterNature(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    filterNature === item.id
                      ? 'bg-white text-[#0A3D36] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0A3D36]"
            >
              <option value="TOUTES">Toutes les catégories</option>
              {[...RECETTE_CATEGORIES, ...DEPENSE_CATEGORIES].map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un libellé, membre, motif..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-xs"
            />
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Wallet className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-black text-slate-800">
                Aucune écriture comptable pour {periodLabel}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Enregistrez les dîmes, offrandes, dons, actions de grâce ou dépenses effectuées afin de suivre la situation financière de l’assemblée.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openCreateModal('RECETTE', 'DIME')}
                className="px-4 py-2 rounded-xl bg-[#0A3D36] text-white text-xs font-black cursor-pointer"
              >
                + Enregistrer une recette
              </button>
              <button
                type="button"
                onClick={() => openCreateModal('DEPENSE')}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
              >
                + Enregistrer une dépense
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-3 py-3">Rubrique</th>
                  <th className="text-left px-3 py-3">Libellé & Détails</th>
                  <th className="text-left px-3 py-3">Mode</th>
                  <th className="text-right px-4 py-3">Montant</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => {
                  const isExpense = tx.nature === 'DEPENSE';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums text-slate-700">
                        {new Date(`${tx.date}T00:00:00`).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            isExpense ? 'text-rose-700' : 'text-[#0A3D36]'
                          }`}
                        >
                          {CATEGORY_LABELS[tx.categorie]}
                        </span>
                      </td>
                      <td className="px-3 py-3 min-w-[200px]">
                        <p className="font-bold text-slate-900">{tx.libelle}</p>
                        {(tx.culteOuOrigine || tx.membreOuBeneficiaire || tx.notes) && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {[tx.culteOuOrigine, tx.membreOuBeneficiaire, tx.notes]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                        {PAYMENT_LABELS[tx.modePaiement]}
                      </td>
                      <td
                        className={`px-4 py-3 text-right whitespace-nowrap font-black tabular-nums ${
                          isExpense ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {isExpense ? '− ' : '+ '}
                        {formatFcfa(tx.montant)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0A3D36] hover:bg-slate-100 cursor-pointer"
                            title="Modifier"
                            aria-label="Modifier"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === tx.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteTransaction(tx.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Supprimer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Supprimer"
                              aria-label="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: NEW / EDIT ACCOUNTING ENTRY */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C59A27]">
                  Service Comptable Pastoral
                </p>
                <h3 className="text-lg font-black text-[#0A3D36]">
                  {editingId ? 'Modifier une écriture' : 'Nouvelle écriture comptable'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Nature Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setFormNature('RECETTE');
                    setFormCategorie('DIME');
                    if (formCulteOrigine === 'Caisse Centrale') {
                      setFormCulteOrigine('1er Culte (07h30)');
                    }
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    formNature === 'RECETTE'
                      ? 'bg-[#0A3D36] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4 text-[#E5B22F]" />
                  <span>Entrée (Recette)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormNature('DEPENSE');
                    setFormCategorie('DEPENSE_FONCTIONNEMENT');
                    setFormCulteOrigine('Caisse Centrale');
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    formNature === 'DEPENSE'
                      ? 'bg-rose-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Sortie (Dépense)</span>
                </button>
              </div>

              {/* Category selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">Rubrique *</label>
                <div className="flex flex-wrap gap-1.5">
                  {(formNature === 'RECETTE' ? RECETTE_CATEGORIES : DEPENSE_CATEGORIES).map(
                    (cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFormCategorie(cat.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          formCategorie === cat.id
                            ? formNature === 'DEPENSE'
                              ? 'bg-rose-700 border-rose-700 text-white'
                              : 'bg-[#0A3D36] border-[#0A3D36] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {cat.label}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Date + Montant */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">Date *</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">
                    Montant (FCFA) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={formMontant}
                    onChange={(e) => setFormMontant(e.target.value)}
                    placeholder="Ex : 150000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm font-black tabular-nums"
                  />
                </div>
              </div>

              {/* Libelle */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  Libellé / Description *
                </label>
                <input
                  type="text"
                  required
                  value={formLibelle}
                  onChange={(e) => setFormLibelle(e.target.value)}
                  placeholder={
                    formNature === 'RECETTE'
                      ? 'Ex : Offrandes ordinaires du 2ème culte'
                      : 'Ex : Facture électricité & sonorisation du temple'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm"
                />
              </div>

              {/* Mode de paiement + Origine */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">
                    Mode de règlement
                  </label>
                  <select
                    value={formModePaiement}
                    onChange={(e) =>
                      setFormModePaiement(
                        e.target.value as ComptabiliteTransaction['modePaiement']
                      )
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-xs font-semibold"
                  >
                    {PAYMENT_MODES.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">
                    {formNature === 'RECETTE' ? 'Culte / Provenance' : 'Service / Imputation'}
                  </label>
                  <input
                    type="text"
                    value={formCulteOrigine}
                    onChange={(e) => setFormCulteOrigine(e.target.value)}
                    placeholder="Ex : 1er Culte (07h30), Semaine..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Donateur / Bénéficiaire + Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">
                    {formNature === 'RECETTE'
                      ? 'Fidèle / Donateur (optionnel)'
                      : 'Bénéficiaire / Fournisseur (optionnel)'}
                  </label>
                  <input
                    type="text"
                    value={formTier}
                    onChange={(e) => setFormTier(e.target.value)}
                    placeholder="Nom ou anonyme"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">
                    Référence / Note (optionnel)
                  </label>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="N° reçu, facture, remarque..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-xs"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-5 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer ${
                    formNature === 'DEPENSE'
                      ? 'bg-rose-700 hover:bg-rose-800'
                      : 'bg-[#0A3D36] hover:bg-[#0D4D44]'
                  }`}
                >
                  {isSubmitting
                    ? 'Enregistrement...'
                    : editingId
                    ? 'Mettre à jour'
                    : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
