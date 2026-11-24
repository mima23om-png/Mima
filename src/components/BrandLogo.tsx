import React, { useState } from 'react';
import emblemSrc from '../assets/images/mima_chic_logo_1794937029031.jpg';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'framed' | 'seal';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-10 h-10 rounded-xl',
  md: 'w-12 h-12 rounded-2xl',
  lg: 'w-16 h-16 rounded-2xl',
  xl: 'w-20 h-20 rounded-full'
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  variant = 'framed',
  className = ''
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const shapeClass =
    variant === 'seal'
      ? `${SIZE_CLASSES[size].replace(/rounded-\S+/g, 'rounded-full')}`
      : SIZE_CLASSES[size];

  return (
    <div
      className={`relative overflow-hidden bg-[#EEE4DA] border border-[#D8C4AC] ring-1 ring-[#C8A49F]/30 shadow-sm flex items-center justify-center shrink-0 ${shapeClass} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={emblemSrc}
          alt="Mima's Pantry & Bake Studio Monogram"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[1.08] select-none"
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          className="w-full h-full p-1"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M44 42a16 16 0 0 1-18 3"
            stroke="#C8A49F"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <circle cx="38" cy="39" r="1.5" fill="#D8C4AC" />
          <path
            d="M19 42V22h3.5l8.5 14 8.5-14H43v20"
            stroke="#4D0E13"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 36c4 8 15 11 26 2l8-11c2-2.5 5-.5 3 2.5L41 39"
            stroke="#4D0E13"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
};
