import React, { useRef, useState } from 'react';
import { Camera, Upload, Trash2, User } from 'lucide-react';
import { compressImageFile } from '../../utils/imageUpload';

interface PhotoUploaderProps {
  photoUrl: string;
  onChange: (newPhotoUrl: string) => void;
  label?: string;
  helperText?: string;
  compact?: boolean;
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({
  photoUrl,
  onChange,
  label = 'Photo de profil (optionnelle)',
  helperText = 'JPG, PNG ou WEBP depuis votre téléphone ou ordinateur',
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsProcessing(true);
    try {
      const compressed = await compressImageFile(file, 420, 0.82);
      onChange(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de charger cette photo.'
      );
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-2">
      {label && (
        <label className="font-bold text-slate-700 block text-xs">
          {label}
        </label>
      )}

      <div
        className={`flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white ${
          compact ? 'p-2.5' : 'p-3.5'
        }`}
      >
        <div
          className={`relative shrink-0 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center ${
            compact ? 'w-14 h-14' : 'w-16 h-16 sm:w-20 sm:h-20'
          }`}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt="Aperçu de la photo du membre"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-400">
              <User className="w-6 h-6" />
            </div>
          )}

          {isProcessing && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0A3D36] hover:bg-[#135E54] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {photoUrl ? (
                <>
                  <Camera className="w-3.5 h-3.5 text-[#E5B22F]" />
                  <span>Changer ma photo</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5 text-[#E5B22F]" />
                  <span>Ajouter ma photo</span>
                </>
              )}
            </button>

            {photoUrl && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
                title="Retirer la photo"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Retirer</span>
              </button>
            )}
          </div>

          {helperText && (
            <p className="text-[11px] text-slate-500 truncate">{helperText}</p>
          )}

          {errorMsg && (
            <p className="text-[11px] text-rose-600 font-semibold">{errorMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
};
