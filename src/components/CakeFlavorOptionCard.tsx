import React from 'react';
import { Check } from 'lucide-react';
import { CatalogPhotoThumb } from './CatalogPhotoThumb';

interface CakeFlavorOptionCardProps {
  flavor: string;
  tagline?: string;
  priceLabel?: string | null;
  selected: boolean;
  available: boolean;
  unavailableLabel?: string;
  imageUrl?: string;
  compact?: boolean;
  onSelect: () => void;
  onEnlargeImage?: () => void;
}

export const CakeFlavorOptionCard: React.FC<CakeFlavorOptionCardProps> = ({
  flavor,
  tagline,
  priceLabel,
  selected,
  available,
  unavailableLabel = 'Not available',
  imageUrl,
  compact = false,
  onSelect,
  onEnlargeImage
}) => {
  return (
    <button
      type="button"
      disabled={!available}
      onClick={onSelect}
      className={`w-full rounded-2xl border transition flex items-center justify-center gap-2 text-center ${
        compact ? 'min-h-[58px] px-2.5 py-2' : 'min-h-[74px] px-3 py-3'
      } ${
        !available
          ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-65'
          : selected
          ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
          : 'bg-white text-[#2D161A] border-[#D8C4AC] hover:bg-[#F6EFEA]'
      }`}
    >
      {imageUrl && (
        <CatalogPhotoThumb
          src={imageUrl}
          alt={flavor}
          sizeClassName={compact ? 'w-7 h-7' : 'w-8 h-8 sm:w-9 sm:h-9'}
          insideInteractiveControl
          onEnlarge={() => onEnlargeImage?.()}
        />
      )}

      <div className="min-w-0 flex-1 flex flex-col items-center justify-center text-center gap-0.5">
        <span
          className={`font-semibold leading-snug inline-flex items-center justify-center gap-1 max-w-full ${
            compact ? 'text-xs' : 'text-[13px] sm:text-sm'
          }`}
        >
          {selected && available && <Check className="w-3.5 h-3.5 shrink-0" />}
          <span className={`truncate ${!available ? 'line-through' : ''}`}>{flavor}</span>
        </span>

        {!available ? (
          <span className="text-[10px] font-semibold text-red-600 leading-tight">
            {unavailableLabel}
          </span>
        ) : tagline ? (
          <span
            className={`text-[11px] font-normal leading-tight line-clamp-1 max-w-full ${
              selected ? 'text-white/80' : 'text-[#735659]'
            }`}
          >
            {tagline}
          </span>
        ) : null}

        {available && priceLabel && (
          <span
            className={`text-[11px] font-mono font-bold tabular-nums leading-tight mt-0.5 ${
              selected ? 'text-white/95' : 'text-[#4D0E13]'
            }`}
          >
            {priceLabel}
          </span>
        )}
      </div>
    </button>
  );
};
