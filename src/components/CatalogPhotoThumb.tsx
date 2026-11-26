import React, { useEffect, useState } from 'react';
import { ImagePlus, Trash2, X, ZoomIn } from 'lucide-react';
import { compressCatalogImageFile } from '../utils/imageUpload';

export interface EnlargedCatalogPhoto {
  url: string;
  title: string;
  subtitle?: string;
}

interface CatalogPhotoThumbProps {
  src?: string;
  alt: string;
  sizeClassName?: string;
  onEnlarge: () => void;
  insideInteractiveControl?: boolean;
}

/**
 * Compact clickable thumbnail used beside flavour, filling, product, and Bento combo options.
 * Uses a span[role="button"] when nested inside a selection <button> to keep DOM valid and
 * stop click propagation so enlarging the photo never accidentally toggles selection.
 */
export const CatalogPhotoThumb: React.FC<CatalogPhotoThumbProps> = ({
  src,
  alt,
  sizeClassName = 'w-9 h-9',
  onEnlarge,
  insideInteractiveControl = false
}) => {
  if (!src) return null;

  const handleOpen = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onEnlarge();
  };

  const sharedClass = `${sizeClassName} relative rounded-lg overflow-hidden border border-[#C8A49F]/80 bg-[#FBF7F2] shrink-0 group cursor-zoom-in block shadow-2xs`;

  const innerContent = (
    <>
      <img
        src={src}
        alt={alt}
        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
      />
      <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
        <ZoomIn className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100 transition drop-shadow" />
      </span>
    </>
  );

  if (insideInteractiveControl) {
    return (
      <span
        role="button"
        tabIndex={0}
        aria-label={`Enlarge ${alt} photo`}
        title="Tap to enlarge photo"
        onClick={handleOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleOpen(e);
          }
        }}
        className={sharedClass}
      >
        {innerContent}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-label={`Enlarge ${alt} photo`}
      title="Tap to enlarge photo"
      onClick={handleOpen}
      className={sharedClass}
    >
      {innerContent}
    </button>
  );
};

interface CatalogPhotoLightboxProps {
  photo: EnlargedCatalogPhoto | null;
  onClose: () => void;
}

export const CatalogPhotoLightbox: React.FC<CatalogPhotoLightboxProps> = ({
  photo,
  onClose
}) => {
  useEffect(() => {
    if (!photo) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [photo, onClose]);

  if (!photo) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={photo.title}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-[#FBF7F2] border border-[#D8C4AC] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#D8C4AC] bg-white">
          <div className="min-w-0">
            <h4 className="font-serif font-bold text-base text-[#2D161A] truncate">
              {photo.title}
            </h4>
            {photo.subtitle && (
              <p className="text-[11px] text-[#735659] truncate">{photo.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo preview"
            className="w-8 h-8 rounded-full border border-[#D8C4AC] bg-[#FBF7F2] hover:bg-[#EEE4DA] text-[#4A0E17] flex items-center justify-center shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-[#F6EFEA]/60 flex items-center justify-center">
          <img
            src={photo.url}
            alt={photo.title}
            className="max-h-[70vh] w-auto max-w-full rounded-2xl object-contain border border-[#D8C4AC] bg-white shadow-xs"
          />
        </div>
      </div>
    </div>
  );
};

interface AdminOptionPhotoControlProps {
  label: string;
  imageUrl?: string;
  onUpload: (dataUrl: string) => Promise<void> | void;
  onRemove: () => Promise<void> | void;
  onPreview?: (photo: EnlargedCatalogPhoto) => void;
  compact?: boolean;
}

export const AdminOptionPhotoControl: React.FC<AdminOptionPhotoControlProps> = ({
  label,
  imageUrl,
  onUpload,
  onRemove,
  onPreview,
  compact = false
}) => {
  const [busy, setBusy] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const compressed = await compressCatalogImageFile(file);
      if (compressed) {
        await onUpload(compressed);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border border-[#D8C4AC]/80 bg-white/90 ${
        compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {imageUrl ? (
          <button
            type="button"
            onClick={() => onPreview?.({ url: imageUrl, title: label })}
            title="Preview photo"
            className="w-9 h-9 rounded-lg overflow-hidden border border-[#C8A49F] shrink-0 relative group cursor-zoom-in"
          >
            <img src={imageUrl} alt={label} className="w-full h-full object-cover" />
          </button>
        ) : (
          <div className="w-9 h-9 rounded-lg border border-dashed border-[#C8A49F] bg-[#FBF7F2] flex items-center justify-center text-[#9A6B66] shrink-0">
            <ImagePlus className="w-4 h-4" />
          </div>
        )}
        <div className="min-w-0">
          <span className="text-[11px] font-semibold text-[#2D161A] block truncate">
            {imageUrl ? 'Photo uploaded' : 'No photo yet'}
          </span>
          <span className="text-[10px] text-[#735659] block truncate">
            {label}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <label
          className={`rounded-lg border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#EEE4DA] text-[#4D0E13] font-bold transition cursor-pointer ${
            compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1 text-[11px]'
          } ${busy ? 'opacity-50 pointer-events-none' : ''}`}
        >
          {busy ? 'Saving...' : imageUrl ? 'Change' : 'Upload'}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
        {imageUrl && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onRemove();
              } finally {
                setBusy(false);
              }
            }}
            title={`Remove ${label} photo`}
            className="p-1 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-50 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
