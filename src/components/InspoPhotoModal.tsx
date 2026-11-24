import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Image as ImageIcon, X } from 'lucide-react';
import { OrderInspoPhotoEntry, saveImageFile, saveMultipleImageFiles } from '../utils/imageUpload';

interface InspoPhotoModalProps {
  orderNumber: string;
  photos: OrderInspoPhotoEntry[];
  initialIndex?: number;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

export const InspoPhotoModal: React.FC<InspoPhotoModalProps> = ({
  orderNumber,
  photos,
  initialIndex = 0,
  onClose,
  onSaved
}) => {
  const safeInitial =
    initialIndex >= 0 && initialIndex < photos.length ? initialIndex : 0;
  const [activeIndex, setActiveIndex] = useState(safeInitial);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActiveIndex(safeInitial);
  }, [safeInitial, photos.length]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && photos.length > 1) {
        setActiveIndex((prev) => (prev + 1) % photos.length);
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, photos.length]);

  const current = photos[activeIndex];
  if (!current) return null;

  const handleSaveCurrent = async () => {
    setSaving(true);
    try {
      const result = await saveImageFile(
        current.url,
        `${orderNumber}-inspo-${activeIndex + 1}`
      );
      if (result === 'downloaded') {
        onSaved?.(`Saved ${orderNumber}-inspo-${activeIndex + 1} to your device.`);
      } else if (result === 'shared') {
        onSaved?.('Opened Share / Save Image sheet for your device.');
      } else {
        onSaved?.('Unable to save this image automatically.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const count = await saveMultipleImageFiles(photos, `${orderNumber}-inspo`);
      if (count > 0) {
        onSaved?.(`Saved ${count} inspo picture${count > 1 ? 's' : ''} from ${orderNumber}.`);
      } else {
        onSaved?.('Unable to save inspo pictures.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl rounded-3xl bg-[#FBF7F2] border border-[#D8C4AC] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#4D0E13] text-[#F6EFEA]">
          <div className="min-w-0">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#C8A49F] block">
              {orderNumber} · Client Inspo Picture {activeIndex + 1} of {photos.length}
            </span>
            <strong className="font-serif text-sm sm:text-base font-bold text-white block truncate">
              {current.itemName}
            </strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspo photo viewer"
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Image Preview Stage */}
        <div className="relative flex-1 bg-[#2D161A] flex items-center justify-center p-3 sm:p-5 min-h-[260px] overflow-hidden">
          <img
            src={current.url}
            alt={`${current.itemName} inspiration ${activeIndex + 1}`}
            className="max-h-[60vh] w-auto max-w-full object-contain rounded-xl shadow-lg bg-white/5"
          />

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length)
                }
                aria-label="Previous inspiration photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/20 transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % photos.length)}
                aria-label="Next inspiration photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/20 transition"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Multi-photo Thumbnail Strip */}
        {photos.length > 1 && (
          <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-[#EEE4DA] border-t border-[#D8C4AC] overflow-x-auto no-scrollbar">
            {photos.map((photo, idx) => (
              <button
                key={`modal-thumb-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition ${
                  idx === activeIndex
                    ? 'border-[#4D0E13] ring-2 ring-[#4D0E13]/30'
                    : 'border-[#D8C4AC] opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={photo.url}
                  alt={`Thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        {/* Modal Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 bg-white border-t border-[#D8C4AC] text-xs">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#735659]">
            <ImageIcon className="w-3.5 h-3.5 text-[#4D0E13]" />
            High-clarity studio preview
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveCurrent()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:opacity-60 text-white px-4 py-2 font-bold transition shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-[#C8A49F]" />
              {saving ? 'Saving...' : 'Save Picture'}
            </button>
            {photos.length > 1 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAll()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#EEE4DA] disabled:opacity-60 text-[#4D0E13] px-3.5 py-2 font-bold transition"
              >
                <Download className="w-3.5 h-3.5" />
                Save All ({photos.length})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#F6EFEA] text-[#52393B] px-3.5 py-2 font-semibold transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
