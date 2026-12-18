import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  MapPin,
  Play,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Maximize2,
  ShieldCheck,
  RefreshCw,
  Lock,
} from 'lucide-react';
import {
  DepartmentItem,
  GalerieEvenement,
  GalerieMediaItem,
  PastorDelegation,
  UserProfile,
} from '../../types';
import {
  blobToDataUrl,
  exportGalerieArchiveBundle,
  getMediaBlobFromVault,
  getVaultMediaCount,
  prepareImageForPermanentStorage,
  saveMediaBlobToVault,
  syncEventsToServer,
} from '../../utils/galerieVault';
import {
  buildGalerieAuthHeaders,
  getGalerieMediaAccess,
} from '../../utils/galeriePermissions';

interface VasesGalerieViewProps {
  evenements: GalerieEvenement[];
  currentUser: UserProfile | null;
  departments: DepartmentItem[];
  activeDelegation?: PastorDelegation | null;
  onSaveEvenement: (evt: GalerieEvenement) => void;
  onAppendMediaToEvenement: (eventId: string, newMedia: GalerieMediaItem[], updatedEvent?: GalerieEvenement) => void;
  onDeleteMediaFromEvenement: (eventId: string, mediaId: string) => void;
  onDeleteEvenement: (eventId: string) => void;
  onBackToHome?: () => void;
  onOpenAuth?: () => void;
}

interface PendingUploadFile {
  localId: string;
  file: File;
  previewUrl: string;
  type: 'IMAGE' | 'VIDEO';
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function formatEventDateFr(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getDownloadHref(item: GalerieMediaItem): string {
  if (item.storedFileName) {
    return `/api/galerie/download/${encodeURIComponent(item.storedFileName)}?name=${encodeURIComponent(item.fileName || 'media')}`;
  }
  return item.backupDataUrl || item.url;
}

const PersistentGalerieImage: React.FC<{
  item?: GalerieMediaItem | null;
  fallbackUrl?: string;
  alt: string;
  className?: string;
  onClick?: () => void;
  disableSaveActions?: boolean;
}> = ({ item, fallbackUrl, alt, className = '', onClick, disableSaveActions = false }) => {
  const initialSrc = item?.url || fallbackUrl || item?.backupDataUrl || '';
  const [src, setSrc] = useState(initialSrc);
  const [stage, setStage] = useState(0); // 0: primary url, 1: /api/galerie/media/:id, 2: IndexedDB blob, 3: backupDataUrl, 4: failed
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSrc(item?.url || fallbackUrl || item?.backupDataUrl || '');
    setStage(0);
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [item?.id, item?.url, item?.backupDataUrl, fallbackUrl]);

  const handleImageError = async () => {
    if (stage === 0 && item?.id && !initialSrc.startsWith(`/api/galerie/media/`)) {
      setStage(1);
      setSrc(`/api/galerie/media/${encodeURIComponent(item.id)}`);
      return;
    }
    if (stage <= 1 && item?.id) {
      setStage(2);
      const blob = await getMediaBlobFromVault(item.id);
      if (blob) {
        const objUrl = URL.createObjectURL(blob);
        objectUrlRef.current = objUrl;
        setSrc(objUrl);
        return;
      }
    }
    if (stage <= 2 && item?.backupDataUrl && item.backupDataUrl !== src) {
      setStage(3);
      setSrc(item.backupDataUrl);
      return;
    }
    setStage(4);
  };

  if (!src || stage >= 4) {
    return (
      <div
        onClick={onClick}
        className={`w-full h-full bg-slate-100 flex flex-col items-center justify-center p-4 text-center text-slate-500 ${onClick ? 'cursor-pointer' : ''}`}
      >
        <ImageIcon className="w-8 h-8 text-slate-400 mb-1" />
        <span className="text-xs font-semibold truncate max-w-full">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={!disableSaveActions}
      onContextMenu={disableSaveActions ? (e) => e.preventDefault() : undefined}
      onError={handleImageError}
      onClick={onClick}
      className={`${className}${disableSaveActions ? ' select-none' : ''}`}
    />
  );
};

const EVENT_CATEGORIES = [
  'Culte Spécial',
  'Convention',
  'Louange & Adoration',
  'Séminaire & Formation',
  'Jeunesse',
  "Familles d'Honneur",
  'Évangélisation',
  'Cœur d’Honneur',
  'Autre',
];

export const VasesGalerieView: React.FC<VasesGalerieViewProps> = ({
  evenements,
  currentUser,
  departments,
  activeDelegation,
  onSaveEvenement,
  onAppendMediaToEvenement,
  onDeleteMediaFromEvenement,
  onDeleteEvenement,
  onBackToHome,
  onOpenAuth,
}) => {
  const galerieAccess = useMemo(
    () => getGalerieMediaAccess(currentUser, departments, activeDelegation),
    [currentUser, departments, activeDelegation]
  );
  const canManageAndDownload = galerieAccess.canUploadAndDownload;
  const authHeaders = useMemo(
    () => buildGalerieAuthHeaders(currentUser, activeDelegation),
    [currentUser, activeDelegation]
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('TOUT');
  const [openEventId, setOpenEventId] = useState<string | null>(null);
  const [mediaFilter, setMediaFilter] = useState<'TOUT' | 'IMAGE' | 'VIDEO'>('TOUT');
  const [boxSearchQuery, setBoxSearchQuery] = useState('');

  // Create / Register Event Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [titre, setTitre] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [lieu, setLieu] = useState("Temple Porte des Cieux — Vases d'Honneur");
  const [categorie, setCategorie] = useState('Culte Spécial');
  const [description, setDescription] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingUploadFile[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [formError, setFormError] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [isDraggingCreate, setIsDraggingCreate] = useState(false);

  // Add more media to existing open box
  const [isAddingMore, setIsAddingMore] = useState(false);
  const [addMoreProgress, setAddMoreProgress] = useState('');
  const addMoreInputRef = useRef<HTMLInputElement | null>(null);
  const createFileInputRef = useRef<HTMLInputElement | null>(null);

  // Lightbox state
  const [lightboxMediaId, setLightboxMediaId] = useState<string | null>(null);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);
  const [confirmDeleteMediaId, setConfirmDeleteMediaId] = useState<string | null>(null);
  const [vaultMediaCount, setVaultMediaCount] = useState<number>(0);
  const [isExportingArchive, setIsExportingArchive] = useState(false);
  const [isSyncingPending, setIsSyncingPending] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getVaultMediaCount().then(setVaultMediaCount).catch(() => {});
  }, [evenements]);

  const openEvent = useMemo(
    () => evenements.find((e) => e.id === openEventId) || null,
    [evenements, openEventId]
  );

  // Totals across archive
  const archiveStats = useMemo(() => {
    let totalPhotos = 0;
    let totalVideos = 0;
    evenements.forEach((evt) => {
      evt.media.forEach((m) => {
        if (m.type === 'VIDEO') totalVideos += 1;
        else totalPhotos += 1;
      });
    });
    return {
      totalBoxes: evenements.length,
      totalPhotos,
      totalVideos,
    };
  }, [evenements]);

  // Search filter across all event boxes
  const filteredEvenements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evenements.filter((evt) => {
      if (selectedCategory !== 'TOUT' && evt.categorie !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        evt.titre,
        evt.date,
        formatEventDateFr(evt.date),
        evt.lieu || '',
        evt.categorie || '',
        evt.description || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [evenements, searchQuery, selectedCategory]);

  // Filtered media inside opened event box
  const openEventMedia = useMemo(() => {
    if (!openEvent) return [];
    const q = boxSearchQuery.trim().toLowerCase();
    return openEvent.media.filter((item) => {
      if (mediaFilter !== 'TOUT' && item.type !== mediaFilter) return false;
      if (!q) return true;
      return `${item.fileName} ${item.title || ''}`.toLowerCase().includes(q);
    });
  }, [openEvent, mediaFilter, boxSearchQuery]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxMediaId) return -1;
    return openEventMedia.findIndex((m) => m.id === lightboxMediaId);
  }, [lightboxMediaId, openEventMedia]);

  const lightboxItem = lightboxIndex >= 0 ? openEventMedia[lightboxIndex] : null;

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (!lightboxItem) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxMediaId(null);
      } else if (e.key === 'ArrowRight' && openEventMedia.length > 1) {
        const nextIdx = (lightboxIndex + 1) % openEventMedia.length;
        setLightboxMediaId(openEventMedia[nextIdx].id);
      } else if (e.key === 'ArrowLeft' && openEventMedia.length > 1) {
        const prevIdx = (lightboxIndex - 1 + openEventMedia.length) % openEventMedia.length;
        setLightboxMediaId(openEventMedia[prevIdx].id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxItem, lightboxIndex, openEventMedia]);

  // Cleanup object URLs when unmounting or clearing
  useEffect(() => {
    return () => {
      pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [pendingFiles]);

  const addFilesToQueue = (filesList: FileList | File[]) => {
    const incoming = Array.from(filesList);
    const valid: PendingUploadFile[] = [];
    let rejectedCount = 0;

    incoming.forEach((file) => {
      const isVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|mov|webm|mkv|avi|m4v|3gp)$/i.test(file.name);
      const isImage =
        file.type.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp|gif|avif|heic)$/i.test(file.name);
      if (!isVideo && !isImage) {
        rejectedCount += 1;
        return;
      }
      valid.push({
        localId: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        type: isVideo ? 'VIDEO' : 'IMAGE',
      });
    });

    if (rejectedCount > 0) {
      setFormError(`${rejectedCount} fichier(s) ignoré(s) : seuls les formats image et vidéo sont acceptés.`);
    } else {
      setFormError('');
    }
    if (valid.length > 0) {
      setPendingFiles((prev) => [...prev, ...valid]);
    }
  };

  const removePendingFile = (localId: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.localId !== localId);
    });
  };

  const uploadSingleMediaFile = async (file: File): Promise<GalerieMediaItem> => {
    if (!canManageAndDownload) {
      throw new Error(
        'Ajout réservé au Pasteur, au Responsable de la Com et aux membres du département Communication.'
      );
    }
    const isVideo =
      file.type.startsWith('video/') ||
      /\.(mp4|mov|webm|mkv|avi|m4v|3gp)$/i.test(file.name);
    const mediaId = `galm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    let uploadTargetFile: File = file;
    let backupDataUrl = '';
    if (!isVideo) {
      const prepared = await prepareImageForPermanentStorage(file);
      uploadTargetFile = prepared.uploadFile;
      backupDataUrl = prepared.backupDataUrl;
    }

    // 1. Sauvegarder immédiatement dans le coffre permanent IndexedDB du navigateur
    await saveMediaBlobToVault(mediaId, uploadTargetFile, {
      fileName: file.name,
      mimeType: uploadTargetFile.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
    });

    // 2. Envoyer sur le serveur Vases Connect (disque + archive permanente JSON)
    try {
      const res = await fetch('/api/galerie/upload', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': uploadTargetFile.type || 'application/octet-stream',
          'x-mime-type': uploadTargetFile.type || 'application/octet-stream',
          'x-file-name': encodeURIComponent(uploadTargetFile.name || file.name),
          'x-media-id': mediaId,
        },
        body: uploadTargetFile,
      });
      const data = await res.json();
      if (res.status === 403) {
        throw new Error(
          data?.error ||
            'Accès refusé : seuls le Pasteur, le Responsable de la Com et les membres de la Com peuvent ajouter des médias.'
        );
      }
      if (res.ok && data?.media) {
        const uploaded = data.media as GalerieMediaItem;
        if (uploaded.storedFileName) {
          await saveMediaBlobToVault(uploaded.id, uploadTargetFile, {
            storedFileName: uploaded.storedFileName,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType,
          });
        }
        return {
          ...uploaded,
          backupDataUrl: backupDataUrl || undefined,
          pendingSync: false,
        };
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Accès refusé')) {
        throw err;
      }
      // Fallback offline / hors-ligne : média déjà protégé dans IndexedDB
    }

    const fallbackUrl =
      backupDataUrl ||
      (uploadTargetFile.size <= 3 * 1024 * 1024
        ? await blobToDataUrl(uploadTargetFile).catch(() => '')
        : '');

    return {
      id: mediaId,
      type: isVideo ? 'VIDEO' : 'IMAGE',
      url: fallbackUrl || `/api/galerie/media/${mediaId}`,
      storedFileName: `${mediaId}${isVideo ? '.mp4' : '.jpg'}`,
      fileName: file.name,
      mimeType: uploadTargetFile.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
      sizeBytes: uploadTargetFile.size,
      backupDataUrl: fallbackUrl || undefined,
      pendingSync: true,
      createdAt: new Date().toISOString(),
    };
  };

  const handleSubmitNewEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAndDownload) {
      setFormError(
        'Ajout réservé au Pasteur, au Responsable de la Com et aux membres du département Communication.'
      );
      return;
    }
    const cleanTitre = titre.trim();
    if (!cleanTitre) {
      setFormError("Veuillez saisir le titre ou nom de l'événement.");
      return;
    }
    if (!date) {
      setFormError("Veuillez choisir la date de l'événement.");
      return;
    }
    if (pendingFiles.length === 0) {
      setFormError('Veuillez importer au moins une image ou une vidéo pour cette boîte.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    const uploadedItems: GalerieMediaItem[] = [];

    try {
      for (let i = 0; i < pendingFiles.length; i += 1) {
        const p = pendingFiles[i];
        setUploadProgressText(`Sauvegarde permanente ${i + 1} / ${pendingFiles.length} : ${p.file.name}`);
        const mediaItem = await uploadSingleMediaFile(p.file);
        uploadedItems.push(mediaItem);
      }

      setUploadProgressText('Finalisation de la boîte événement...');
      const firstImage = uploadedItems.find((m) => m.type === 'IMAGE');
      const evtId = `galevt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const localEvt: GalerieEvenement = {
        id: evtId,
        titre: cleanTitre,
        date,
        lieu: lieu.trim() || undefined,
        categorie,
        description: description.trim() || undefined,
        coverUrl: firstImage?.url || uploadedItems[0]?.url,
        media: uploadedItems,
        createdBy: currentUser
          ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
          : activeDelegation?.nomBeneficiaire || 'Équipe Communication',
        createdByPhoto: currentUser?.photoUrl,
        createdAt: new Date().toISOString(),
      };

      let savedEvt: GalerieEvenement = localEvt;
      let syncedToServer = false;
      try {
        const saveRes = await fetch('/api/galerie', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify(localEvt),
        });
        const saveData = await saveRes.json();
        if (saveRes.ok && saveData?.evenement) {
          savedEvt = saveData.evenement as GalerieEvenement;
          syncedToServer = true;
        }
      } catch {
        // Offline resilient: savedEvt stays saved locally in IndexedDB & localStorage
      }

      onSaveEvenement(savedEvt);

      pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setPendingFiles([]);
      setTitre('');
      setDescription('');
      setIsCreateOpen(false);
      setOpenEventId(savedEvt.id);
      getVaultMediaCount().then(setVaultMediaCount).catch(() => {});
      setFeedbackBanner(
        syncedToServer
          ? `Boîte « ${savedEvt.titre} » enregistrée définitivement (${uploadedItems.length} média(s) sur serveur + coffre local).`
          : `Boîte « ${savedEvt.titre} » protégée dans le coffre local (${uploadedItems.length} média(s)) — synchro serveur automatique au prochain accès.`
      );
      setTimeout(() => setFeedbackBanner(null), 6000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    } finally {
      setIsSaving(false);
      setUploadProgressText('');
    }
  };

  const handleAddMoreFilesToOpenEvent = async (filesList: FileList | null) => {
    if (!canManageAndDownload) {
      setFeedbackBanner(
        'Ajout réservé au Pasteur, au Responsable de la Com et aux membres du département Communication.'
      );
      setTimeout(() => setFeedbackBanner(null), 4500);
      return;
    }
    if (!filesList || filesList.length === 0 || !openEvent) return;
    const files = Array.from(filesList).filter((file) => {
      const isVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|mov|webm|mkv|avi|m4v|3gp)$/i.test(file.name);
      const isImage =
        file.type.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp|gif|avif|heic)$/i.test(file.name);
      return isVideo || isImage;
    });
    if (files.length === 0) return;

    setIsAddingMore(true);
    const uploaded: GalerieMediaItem[] = [];
    try {
      for (let i = 0; i < files.length; i += 1) {
        setAddMoreProgress(`Sauvegarde ${i + 1} / ${files.length}...`);
        const item = await uploadSingleMediaFile(files[i]);
        uploaded.push(item);
      }

      let serverEvent: GalerieEvenement | undefined;
      try {
        const res = await fetch(`/api/galerie/${encodeURIComponent(openEvent.id)}/media`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({ media: uploaded }),
        });
        const data = await res.json();
        if (res.ok && data?.evenement) {
          serverEvent = data.evenement as GalerieEvenement;
        }
      } catch {
        // Offline resilient fallback
      }

      onAppendMediaToEvenement(openEvent.id, uploaded, serverEvent);
      getVaultMediaCount().then(setVaultMediaCount).catch(() => {});
      setFeedbackBanner(`${uploaded.length} média(s) sauvegardé(s) définitivement dans « ${openEvent.titre} ».`);
      setTimeout(() => setFeedbackBanner(null), 5000);
    } catch (err) {
      setFeedbackBanner(err instanceof Error ? err.message : 'Erreur lors de l’ajout des fichiers.');
      setTimeout(() => setFeedbackBanner(null), 4500);
    } finally {
      setIsAddingMore(false);
      setAddMoreProgress('');
      if (addMoreInputRef.current) addMoreInputRef.current.value = '';
    }
  };

  const triggerDownload = async (item: GalerieMediaItem) => {
    if (!canManageAndDownload) {
      setFeedbackBanner(
        'Téléchargement réservé au Pasteur, au Responsable de la Com et aux membres du département Communication.'
      );
      setTimeout(() => setFeedbackBanner(null), 4500);
      return;
    }

    let href = '';
    let revokeLater = false;
    const localBlob = await getMediaBlobFromVault(item.id);
    const shouldUseLocalOnly =
      item.pendingSync ||
      !item.storedFileName ||
      (typeof navigator !== 'undefined' && !navigator.onLine);

    if (shouldUseLocalOnly) {
      if (localBlob) {
        href = URL.createObjectURL(localBlob);
        revokeLater = true;
      } else if (item.backupDataUrl) {
        href = item.backupDataUrl;
      }
    } else if (item.storedFileName) {
      try {
        const res = await fetch(getDownloadHref(item), { headers: authHeaders });
        if (res.status === 403) {
          const errData = await res.json().catch(() => null);
          setFeedbackBanner(
            errData?.error ||
              'Téléchargement réservé au Pasteur, au Responsable de la Com et aux membres de la Com.'
          );
          setTimeout(() => setFeedbackBanner(null), 4500);
          return;
        }
        if (res.ok) {
          const blob = await res.blob();
          href = URL.createObjectURL(blob);
          revokeLater = true;
        }
      } catch {
        // Fallback to local vault below if offline
      }
    }

    if (!href) {
      if (localBlob) {
        href = URL.createObjectURL(localBlob);
        revokeLater = true;
      } else if (item.backupDataUrl) {
        href = item.backupDataUrl;
      } else {
        setFeedbackBanner('Fichier temporairement indisponible pour le téléchargement.');
        setTimeout(() => setFeedbackBanner(null), 4000);
        return;
      }
    }

    const a = document.createElement('a');
    a.href = href;
    a.download = item.fileName || `vases-galerie-${item.id}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (revokeLater) {
      setTimeout(() => URL.revokeObjectURL(href), 2000);
    }
  };

  const handleExportArchive = async () => {
    if (!canManageAndDownload || evenements.length === 0 || isExportingArchive) return;
    setIsExportingArchive(true);
    try {
      const blob = await exportGalerieArchiveBundle(evenements);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vases-galerie-archive-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2500);
      setFeedbackBanner('Archive complète Vases Galerie exportée avec toutes les photos.');
      setTimeout(() => setFeedbackBanner(null), 5000);
    } finally {
      setIsExportingArchive(false);
    }
  };

  const handleRestoreArchiveFile = async (file: File) => {
    if (!canManageAndDownload) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const list: GalerieEvenement[] = Array.isArray(parsed?.evenements)
        ? parsed.evenements
        : Array.isArray(parsed)
        ? parsed
        : [];
      if (list.length === 0) {
        setFeedbackBanner('Ce fichier archive ne contient aucun événement valide.');
        return;
      }
      for (const evt of list) {
        for (const m of evt.media || []) {
          if (m.backupDataUrl && m.backupDataUrl.startsWith('data:')) {
            try {
              const resp = await fetch(m.backupDataUrl);
              const blob = await resp.blob();
              await saveMediaBlobToVault(m.id, blob, {
                storedFileName: m.storedFileName,
                fileName: m.fileName,
                mimeType: m.mimeType || 'image/jpeg',
              });
            } catch {}
          }
        }
        onSaveEvenement(evt);
      }
      const synced = await syncEventsToServer(list, authHeaders);
      if (synced) {
        synced.forEach((evt) => onSaveEvenement(evt));
      }
      setFeedbackBanner(`${list.length} boîte(s) d’événement restaurée(s) et enregistrée(s) définitivement.`);
      setTimeout(() => setFeedbackBanner(null), 5000);
    } catch {
      setFeedbackBanner('Fichier archive illisible ou corrompu.');
      setTimeout(() => setFeedbackBanner(null), 4500);
    }
  };

  const pendingSyncCount = useMemo(
    () => evenements.reduce((acc, e) => acc + e.media.filter((m) => m.pendingSync).length, 0),
    [evenements]
  );

  const handleManualSyncPending = async () => {
    if (!canManageAndDownload || isSyncingPending || evenements.length === 0) return;
    setIsSyncingPending(true);
    try {
      const synced = await syncEventsToServer(evenements, authHeaders);
      if (synced) {
        synced.forEach((evt) => onSaveEvenement(evt));
        setFeedbackBanner('Toutes les images sont synchronisées et sauvegardées sur le serveur.');
      } else {
        setFeedbackBanner('Serveur temporairement inaccessible — vos photos restent protégées localement.');
      }
      setTimeout(() => setFeedbackBanner(null), 4500);
    } finally {
      setIsSyncingPending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 pb-24 space-y-6">
      {/* Feedback banner */}
      {feedbackBanner && (
        <div className="bg-emerald-50 border border-emerald-300 text-[#0A3D36] px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs sm:text-sm font-bold shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Editorial Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              {onBackToHome && !openEvent && (
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#0A3D36] hover:text-white text-[#0A3D36] text-xs font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#C59A27]" />
                  <span>Accueil</span>
                </button>
              )}
              {openEvent && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenEventId(null);
                    setMediaFilter('TOUT');
                    setBoxSearchQuery('');
                    setConfirmDeleteMediaId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#0A3D36] hover:text-white text-[#0A3D36] text-xs font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#C59A27]" />
                  <span>Toutes les boîtes</span>
                </button>
              )}
              <span className="text-[11px] font-black uppercase tracking-widest text-[#C59A27]">
                Archives Visuelles de l’Église
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0A3D36]">
              {openEvent ? openEvent.titre : 'Vases Galerie'}
            </h1>

            {openEvent ? (
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                {formatEventDateFr(openEvent.date)}
                {openEvent.lieu ? ` · ${openEvent.lieu}` : ''}
                {` · ${openEvent.media.filter((m) => m.type === 'IMAGE').length} image(s) · ${openEvent.media.filter((m) => m.type === 'VIDEO').length} vidéo(s)`}
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Boîte d’archivage officielle des cultes, conventions et rassemblements. L’ajout et le téléchargement des photos et vidéos sont strictement réservés au Pasteur, au Responsable de la Communication et aux membres de la Communication.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canManageAndDownload ? (
              openEvent ? (
                <>
                  <input
                    ref={addMoreInputRef}
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    className="hidden"
                    onChange={(e) => handleAddMoreFilesToOpenEvent(e.target.files)}
                  />
                  <button
                    type="button"
                    disabled={isAddingMore}
                    onClick={() => addMoreInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] disabled:opacity-60 text-white text-xs sm:text-sm font-black shadow-xs transition-all cursor-pointer"
                  >
                    {isAddingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#E5B22F]" />
                        <span>{addMoreProgress || 'Ajout...'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-[#E5B22F]" />
                        <span>Ajouter photos / vidéos</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setIsCreateOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] text-white text-xs sm:text-sm font-black shadow-sm transition-all active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#E5B22F]" />
                  <span>Enregistrer un événement</span>
                </button>
              )
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
                  <Lock className="w-3.5 h-3.5 text-[#C59A27]" />
                  <span>Consultation seule · Ajout & téléchargement réservés à la Com & Pasteur</span>
                </span>
                {!currentUser && onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-3.5 py-2 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] text-white text-xs font-black cursor-pointer"
                  >
                    Se connecter
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Metrics summary bar & Backup Controls */}
        {!openEvent && (
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
              <span>
                <strong className="font-black text-[#0A3D36]">{archiveStats.totalBoxes}</strong> boîte(s)
                <span className="mx-2 text-slate-300">·</span>
                <strong className="font-black text-[#0A3D36]">{archiveStats.totalPhotos}</strong> photo(s)
                <span className="mx-2 text-slate-300">·</span>
                <strong className="font-black text-[#0A3D36]">{archiveStats.totalVideos}</strong> vidéo(s)
              </span>

              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {canManageAndDownload && galerieAccess.roleLabel
                    ? `Accès autorisé (${galerieAccess.roleLabel}) · Stockage permanent (${vaultMediaCount > 0 ? `${vaultMediaCount} en coffre local + serveur` : 'Serveur + Coffre local'})`
                    : 'Stockage permanent protégé'}
                </span>
              </span>

              {canManageAndDownload && pendingSyncCount > 0 && (
                <button
                  type="button"
                  disabled={isSyncingPending}
                  onClick={handleManualSyncPending}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncingPending ? 'animate-spin' : ''}`} />
                  <span>Synchroniser {pendingSyncCount} média(s)</span>
                </button>
              )}

              {canManageAndDownload && (
                <>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleRestoreArchiveFile(file);
                      e.target.value = '';
                    }}
                  />
                  {evenements.length > 0 && (
                    <button
                      type="button"
                      disabled={isExportingArchive}
                      onClick={handleExportArchive}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                      title="Télécharger une copie de sauvegarde complète de la galerie"
                    >
                      <Download className="w-3 h-3 text-[#0A3D36]" />
                      <span>{isExportingArchive ? 'Export...' : 'Sauvegarde (.json)'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => restoreInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                    title="Restaurer une sauvegarde Vases Galerie (.json)"
                  >
                    <UploadCloud className="w-3 h-3 text-[#C59A27]" />
                    <span>Restaurer</span>
                  </button>
                </>
              )}
            </div>

            {/* Search bar across event boxes */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Taper le nom ou la date d’un événement..."
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-xs sm:text-sm text-slate-800 placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Category tabs when browsing boxes */}
      {!openEvent && evenements.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['TOUT', ...EVENT_CATEGORIES].map((cat) => {
            const count =
              cat === 'TOUT'
                ? evenements.length
                : evenements.filter((e) => e.categorie === cat).length;
            if (cat !== 'TOUT' && count === 0) return null;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0A3D36] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-[#0A3D36]/40 hover:text-[#0A3D36]'
                }`}
              >
                {cat === 'TOUT' ? `Tous les événements (${count})` : `${cat} (${count})`}
              </button>
            );
          })}
        </div>
      )}

      {/* VIEW 1: GRID OF EVENT GALLERY BOXES */}
      {!openEvent && (
        <>
          {searchQuery.trim() && (
            <div className="flex items-center justify-between text-xs text-slate-600 px-1">
              <span>
                Résultats pour <strong className="text-[#0A3D36]">« {searchQuery} »</strong> : {filteredEvenements.length} boîte(s) trouvée(s)
              </span>
              {filteredEvenements.length === 1 && (
                <button
                  type="button"
                  onClick={() => setOpenEventId(filteredEvenements[0].id)}
                  className="font-black text-[#0A3D36] hover:text-[#C59A27] underline cursor-pointer"
                >
                  Ouvrir cette boîte →
                </button>
              )}
            </div>
          )}

          {filteredEvenements.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#F4F7F6] border border-slate-200 mx-auto flex items-center justify-center text-[#0A3D36]">
                <FolderOpen className="w-8 h-8 text-[#C59A27]" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="text-lg font-black text-[#0A3D36]">
                  {evenements.length === 0
                    ? 'La boîte Vases Galerie est prête'
                    : 'Aucune boîte ne correspond à cette recherche'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  {evenements.length === 0
                    ? 'Créez le premier événement avec son titre, sa date, puis importez toutes ses photos et vidéos.'
                    : 'Essayez un autre mot-clé ou enregistrez directement cet événement dans Vases Galerie.'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Afficher toutes les boîtes
                  </button>
                )}
                {canManageAndDownload && (
                  <button
                    type="button"
                    onClick={() => {
                      if (searchQuery.trim() && !titre) setTitre(searchQuery.trim());
                      setIsCreateOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] text-white text-xs font-black cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#E5B22F]" />
                    <span>Enregistrer un événement</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredEvenements.map((evt) => {
                const photoCount = evt.media.filter((m) => m.type === 'IMAGE').length;
                const videoCount = evt.media.filter((m) => m.type === 'VIDEO').length;
                const firstImg = evt.media.find((m) => m.type === 'IMAGE');
                const firstVid = evt.media.find((m) => m.type === 'VIDEO');
                const coverSrc = firstImg?.url || evt.coverUrl;

                return (
                  <div
                    key={evt.id}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-[#0A3D36]/50 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div
                      onClick={() => setOpenEventId(evt.id)}
                      className="cursor-pointer"
                    >
                      {/* Cover preview */}
                      <div className="relative aspect-[16/10] bg-[#0A3D36] overflow-hidden">
                        {firstImg || coverSrc ? (
                          <PersistentGalerieImage
                            item={firstImg}
                            fallbackUrl={coverSrc}
                            alt={evt.titre}
                            disableSaveActions={!canManageAndDownload}
                            className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                          />
                        ) : firstVid ? (
                          <div className="w-full h-full relative bg-slate-900 flex items-center justify-center">
                            <video
                              src={firstVid.url}
                              preload="metadata"
                              muted
                              controlsList={!canManageAndDownload ? 'nodownload noplaybackrate' : undefined}
                              disablePictureInPicture={!canManageAndDownload}
                              onContextMenu={!canManageAndDownload ? (e) => e.preventDefault() : undefined}
                              className="w-full h-full object-cover opacity-80"
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-white bg-black/30">
                              <div className="w-11 h-11 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center border border-white/40">
                                <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                              </div>
                              <span className="text-[11px] font-bold tracking-wide">Vidéo d’événement</span>
                            </div>
                          </div>
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#0A3D36] to-[#135E54] flex flex-col items-center justify-center text-white/90 p-4 text-center">
                            <FolderOpen className="w-9 h-9 text-[#E5B22F] mb-2" />
                            <span className="text-xs font-bold line-clamp-1">{evt.titre}</span>
                          </div>
                        )}

                        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/25 to-transparent pointer-events-none" />
                        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[11px] font-bold">
                          <span className="truncate">{evt.categorie || 'Événement'}</span>
                          <span>{formatEventDateFr(evt.date)}</span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 space-y-2">
                        <h3 className="text-base font-black text-[#0A3D36] leading-snug line-clamp-2 group-hover:text-[#135E54]">
                          {evt.titre}
                        </h3>

                        {evt.description && (
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {evt.description}
                          </p>
                        )}

                        <p className="text-xs font-semibold text-slate-500 pt-1">
                          {photoCount} image(s) · {videoCount} vidéo(s)
                          {evt.lieu ? ` · ${evt.lieu}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => setOpenEventId(evt.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[#E5B22F]" />
                        <span>Ouvrir la boîte</span>
                      </button>

                      {canManageAndDownload && (
                        confirmDeleteEventId === evt.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteEvenement(evt.id);
                                setConfirmDeleteEventId(null);
                              }}
                              className="px-2.5 py-2 rounded-xl bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Supprimer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEventId(null)}
                              className="px-2 py-2 rounded-xl bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEventId(evt.id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Supprimer cette boîte d’événement"
                            aria-label="Supprimer cette boîte d’événement"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* VIEW 2: INSIDE AN OPEN EVENT GALLERY BOX */}
      {openEvent && (
        <div className="space-y-5">
          {openEvent.description && (
            <div className="bg-white rounded-2xl border border-slate-200 px-5 py-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {openEvent.description}
            </div>
          )}

          {/* Filter & Search inside the box */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'TOUT', label: `Tout (${openEvent.media.length})` },
                {
                  id: 'IMAGE',
                  label: `Images (${openEvent.media.filter((m) => m.type === 'IMAGE').length})`,
                },
                {
                  id: 'VIDEO',
                  label: `Vidéos (${openEvent.media.filter((m) => m.type === 'VIDEO').length})`,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMediaFilter(tab.id as 'TOUT' | 'IMAGE' | 'VIDEO')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    mediaFilter === tab.id
                      ? 'bg-[#0A3D36] text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-[#0A3D36]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={boxSearchQuery}
                onChange={(e) => setBoxSearchQuery(e.target.value)}
                placeholder="Fouiller par nom de fichier..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-xs text-slate-800"
              />
            </div>
          </div>

          {/* Media Grid */}
          {openEventMedia.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
              <ImageIcon className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                Aucun média dans cette vue.
              </p>
              {canManageAndDownload && (
                <button
                  type="button"
                  onClick={() => addMoreInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A3D36] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#E5B22F]" />
                  <span>Importer des images ou vidéos</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {openEventMedia.map((item) => {
                const isVideo = item.type === 'VIDEO';

                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div className="relative aspect-[4/3] bg-slate-950 overflow-hidden">
                      {isVideo ? (
                        <video
                          src={item.url}
                          controls
                          preload="metadata"
                          controlsList={!canManageAndDownload ? 'nodownload noplaybackrate' : undefined}
                          disablePictureInPicture={!canManageAndDownload}
                          onContextMenu={!canManageAndDownload ? (e) => e.preventDefault() : undefined}
                          className="w-full h-full object-contain bg-black"
                        />
                      ) : (
                        <PersistentGalerieImage
                          item={item}
                          alt={item.fileName}
                          disableSaveActions={!canManageAndDownload}
                          onClick={() => setLightboxMediaId(item.id)}
                          className="w-full h-full object-cover cursor-pointer group-hover:scale-103 transition-transform duration-300"
                        />
                      )}

                      {/* Top-right expand to lightbox button */}
                      <button
                        type="button"
                        onClick={() => setLightboxMediaId(item.id)}
                        className="absolute top-2.5 right-2.5 p-2 rounded-xl bg-black/65 hover:bg-black/85 text-white transition-colors cursor-pointer"
                        title="Ouvrir en grand écran"
                        aria-label="Ouvrir en grand écran"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Media Metadata & Download Action */}
                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate" title={item.fileName}>
                          {item.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {isVideo ? 'Vidéo' : 'Photo'}
                          {item.sizeBytes ? ` · ${formatFileSize(item.sizeBytes)}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canManageAndDownload ? (
                          <button
                            type="button"
                            onClick={() => triggerDownload(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] text-white text-xs font-bold transition-colors cursor-pointer"
                            title={`Télécharger ${item.fileName}`}
                          >
                            <Download className="w-3.5 h-3.5 text-[#E5B22F]" />
                            <span>Télécharger</span>
                          </button>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-[11px] font-bold"
                            title="Téléchargement réservé au Pasteur, au Responsable de la Com et aux membres de la Com"
                          >
                            <Lock className="w-3 h-3 text-[#C59A27]" />
                            <span>Lecture seule</span>
                          </span>
                        )}

                        {canManageAndDownload && (
                          confirmDeleteMediaId === item.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteMediaFromEvenement(openEvent.id, item.id);
                                setConfirmDeleteMediaId(null);
                              }}
                              className="px-2.5 py-2 rounded-xl bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Confirmer
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMediaId(item.id)}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Retirer ce média"
                              aria-label="Retirer ce média"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL: CREATE & SAVE NEW EVENT GALLERY BOX */}
      {canManageAndDownload && isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="sticky top-0 z-10 bg-white border-b border-slate-100 px-5 sm:px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-[#C59A27]">
                  Nouvelle Boîte d’Événement
                </p>
                <h2 className="text-lg sm:text-xl font-black text-[#0A3D36]">
                  Enregistrer dans Vases Galerie
                </h2>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsCreateOpen(false)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewEvent} className="p-5 sm:p-6 space-y-5">
              {formError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Titre ou nom de l’événement *
                  </label>
                  <input
                    type="text"
                    value={titre}
                    onChange={(e) => setTitre(e.target.value)}
                    placeholder="Ex : Convention Nationale Vases d’Honneur 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm text-slate-900"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Date de l’événement *
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm text-slate-900"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Catégorie
                  </label>
                  <select
                    value={categorie}
                    onChange={(e) => setCategorie(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm text-slate-900"
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Lieu (optionnel)
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={lieu}
                      onChange={(e) => setLieu(e.target.value)}
                      placeholder="Ex : Temple Porte des Cieux"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Description ou souvenir marquant (optionnel)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Résumé rapide de ce moment fort pour faciliter les recherches futures..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0A3D36] focus:outline-none text-sm text-slate-900 resize-none"
                />
              </div>

              {/* Multi-file Image & Video Dropzone */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Importer les images et vidéos *
                  </label>
                  {pendingFiles.length > 0 && (
                    <span className="text-xs font-bold text-[#0A3D36]">
                      {pendingFiles.filter((p) => p.type === 'IMAGE').length} photo(s) ·{' '}
                      {pendingFiles.filter((p) => p.type === 'VIDEO').length} vidéo(s)
                    </span>
                  )}
                </div>

                <input
                  ref={createFileInputRef}
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addFilesToQueue(e.target.files);
                    e.target.value = '';
                  }}
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingCreate(true);
                  }}
                  onDragLeave={() => setIsDraggingCreate(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingCreate(false);
                    if (e.dataTransfer.files) addFilesToQueue(e.dataTransfer.files);
                  }}
                  onClick={() => createFileInputRef.current?.click()}
                  className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                    isDraggingCreate
                      ? 'border-[#0A3D36] bg-emerald-50/70'
                      : 'border-slate-300 bg-slate-50 hover:border-[#0A3D36] hover:bg-emerald-50/30'
                  }`}
                >
                  <UploadCloud className="w-9 h-9 text-[#C59A27] mx-auto mb-2" />
                  <p className="text-sm font-black text-[#0A3D36]">
                    Cliquez ou glissez-déposez vos photos et vidéos ici
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Sélection multiple acceptée (JPG, PNG, WEBP, MP4, MOV, WEBM...)
                  </p>
                </div>

                {/* Preview list of selected files */}
                {pendingFiles.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 max-h-60 overflow-y-auto pr-1">
                    {pendingFiles.map((item) => (
                      <div
                        key={item.localId}
                        className="relative rounded-xl border border-slate-200 bg-slate-50 overflow-hidden group"
                      >
                        <div className="aspect-[4/3] bg-slate-900 flex items-center justify-center">
                          {item.type === 'IMAGE' ? (
                            <img
                              src={item.previewUrl}
                              alt={item.file.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-white p-2 text-center">
                              <Film className="w-6 h-6 text-[#E5B22F] mb-1" />
                              <span className="text-[10px] font-bold">VIDÉO</span>
                            </div>
                          )}
                        </div>
                        <div className="px-2 py-1.5 bg-white">
                          <p className="text-[10px] font-bold text-slate-800 truncate">
                            {item.file.name}
                          </p>
                          <p className="text-[9px] text-slate-500">
                            {formatFileSize(item.file.size)}
                          </p>
                        </div>
                        {!isSaving && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removePendingFile(item.localId);
                            }}
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/70 text-white hover:bg-rose-600 cursor-pointer"
                            aria-label="Retirer ce fichier"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {isSaving && uploadProgressText && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#0A3D36] flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#C59A27] shrink-0" />
                  <span className="truncate">{uploadProgressText}</span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A3D36] hover:bg-[#0D4D44] disabled:opacity-60 text-white text-xs sm:text-sm font-black shadow-xs cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#E5B22F]" />
                      <span>Enregistrement en cours...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#E5B22F]" />
                      <span>Enregistrer la boîte événement</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULLSCREEN LIGHTBOX VIEWER FOR IMAGES & VIDEOS */}
      {lightboxItem && openEvent && (
        <div
          className="fixed inset-0 z-50 bg-[#050505]/95 flex flex-col justify-between p-3 sm:p-6"
          onClick={() => setLightboxMediaId(null)}
        >
          {/* Top Bar */}
          <div
            className="flex items-center justify-between gap-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#E5B22F] truncate">
                {openEvent.titre} · {formatEventDateFr(openEvent.date)}
              </p>
              <h3 className="text-sm sm:text-base font-black truncate">
                {lightboxItem.fileName}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canManageAndDownload && (
                <button
                  type="button"
                  onClick={() => triggerDownload(lightboxItem)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C59A27] hover:bg-[#d8ab30] text-slate-950 text-xs font-black cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightboxMediaId(null)}
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Fermer la visionneuse"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Media */}
          <div
            className="relative flex-1 flex items-center justify-center my-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {openEventMedia.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const prevIdx =
                    (lightboxIndex - 1 + openEventMedia.length) % openEventMedia.length;
                  setLightboxMediaId(openEventMedia[prevIdx].id);
                }}
                className="absolute left-1 sm:left-3 z-10 p-2.5 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 cursor-pointer"
                aria-label="Média précédent"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {lightboxItem.type === 'VIDEO' ? (
              <video
                key={lightboxItem.id}
                src={lightboxItem.url}
                controls
                autoPlay
                controlsList={!canManageAndDownload ? 'nodownload noplaybackrate' : undefined}
                disablePictureInPicture={!canManageAndDownload}
                onContextMenu={!canManageAndDownload ? (e) => e.preventDefault() : undefined}
                className="max-h-[75vh] max-w-full rounded-2xl shadow-2xl bg-black"
              />
            ) : (
              <PersistentGalerieImage
                item={lightboxItem}
                alt={lightboxItem.fileName}
                disableSaveActions={!canManageAndDownload}
                className="max-h-[75vh] max-w-full object-contain rounded-2xl shadow-2xl"
              />
            )}

            {openEventMedia.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const nextIdx = (lightboxIndex + 1) % openEventMedia.length;
                  setLightboxMediaId(openEventMedia[nextIdx].id);
                }}
                className="absolute right-1 sm:right-3 z-10 p-2.5 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 cursor-pointer"
                aria-label="Média suivant"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Bottom Counter */}
          <div
            className="text-center text-xs text-slate-300 font-semibold"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxIndex + 1} / {openEventMedia.length}
            {lightboxItem.sizeBytes ? ` · ${formatFileSize(lightboxItem.sizeBytes)}` : ''}
          </div>
        </div>
      )}
    </div>
  );
};
