import React from 'react';

interface SpongeLayerIllustrationProps {
  layers: number;
  variant?: 'bento' | 'layered';
  selected?: boolean;
  className?: string;
}

/**
 * Architectural horizontal sponge-layer illustration for Bento (1-4) and Layered/Tiered (1-6) cakes.
 * Clearly shows distinct horizontal sponge bars with filling bands between adjacent layers.
 * Strictly represents sponge layers inside one cake or tier — never structural tiers.
 */
export const SpongeLayerIllustration: React.FC<SpongeLayerIllustrationProps> = ({
  layers,
  variant = 'layered',
  selected = false,
  className = 'w-14 h-12'
}) => {
  const count = Math.max(1, Math.min(6, Math.round(layers)));
  const isBento = variant === 'bento';

  const cakeWidth = isBento ? 36 : 46;
  const x = (64 - cakeWidth) / 2;
  const spongeHeight = count <= 2 ? 7 : count <= 4 ? 5.2 : 4.2;
  const fillingHeight = count >= 5 ? 1.8 : 2.2;
  const totalContentHeight =
    count * spongeHeight + Math.max(0, count - 1) * fillingHeight;

  // Position cleanly near the bottom base line (y=47)
  const baseLineY = 47;
  const topY = baseLineY - totalContentHeight;

  const outlineColor = selected ? '#FBF7F2' : '#4A0E17';
  const boardColor = selected ? '#D8C4AC' : '#8D5B56';
  const spongeFill = selected ? '#F6E6D2' : '#EFE0CE';
  const spongeStroke = selected ? '#E2C3A3' : '#C9A88D';
  const fillingColor = selected ? '#9E3342' : '#6A1924';
  const frostShellBg = selected ? 'rgba(255,255,255,0.12)' : '#FBF7F2';

  return (
    <svg
      viewBox="0 0 64 52"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Slim presentation cake board */}
      <rect
        x={x - 4}
        y={baseLineY + 1}
        width={cakeWidth + 8}
        height={2.4}
        rx={1.2}
        fill={boardColor}
      />

      {/* Outer icing / cake body frame */}
      <rect
        x={x - 1.5}
        y={topY - 2}
        width={cakeWidth + 3}
        height={totalContentHeight + 3}
        rx={isBento ? 5 : 3.5}
        fill={frostShellBg}
        stroke={outlineColor}
        strokeWidth="1.35"
      />

      {/* Top buttercream crown highlight */}
      <path
        d={`M ${x + 1.5} ${topY - 0.5} H ${x + cakeWidth - 1.5}`}
        stroke={selected ? '#FBF7F2' : '#C8A49F'}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Horizontal sponge blocks + interior filling bands */}
      {Array.from({ length: count }).map((_, idx) => {
        const spongeY = topY + idx * (spongeHeight + fillingHeight);
        return (
          <React.Fragment key={idx}>
            <rect
              x={x + 0.8}
              y={spongeY}
              width={cakeWidth - 1.6}
              height={spongeHeight}
              rx={1.2}
              fill={spongeFill}
              stroke={spongeStroke}
              strokeWidth="0.65"
            />
            {idx < count - 1 && (
              <rect
                x={x + 1.4}
                y={spongeY + spongeHeight + 0.3}
                width={cakeWidth - 2.8}
                height={Math.max(1.2, fillingHeight - 0.5)}
                rx={0.7}
                fill={fillingColor}
              />
            )}
          </React.Fragment>
        );
      })}
    </svg>
  );
};

interface TieredCakeSilhouetteProps {
  tiers: number;
  selected?: boolean;
  className?: string;
}

/**
 * Progressive stepped structural tier silhouette (2-6 tiers).
 * Bottom tier is strictly widest, each higher tier progressively narrower, top tier smallest.
 * Subtle thin horizontal guide lines inside each tier represent interior sponge layers without dominating.
 */
export const TieredCakeSilhouette: React.FC<TieredCakeSilhouetteProps> = ({
  tiers,
  selected = false,
  className = 'w-16 h-14'
}) => {
  const count = Math.max(2, Math.min(6, Math.round(tiers)));
  const viewWidth = 72;
  const baseLineY = 56;

  // Height of each structural tier shrinks gently so 6 tiers fit gracefully inside viewBox
  const tierHeight = count <= 3 ? 11.5 : count === 4 ? 9.5 : count === 5 ? 8 : 6.9;
  const maxBottomWidth = 54;
  const minTopWidth = count >= 5 ? 16 : 20;
  const stepReduction = (maxBottomWidth - minTopWidth) / Math.max(1, count - 1);

  const outlineColor = selected ? '#FBF7F2' : '#4A0E17';
  const tierFill = selected ? '#F5E8DA' : '#F3E5D5';
  const tierSeparator = selected ? '#A65460' : '#8A2B38';
  const spongeHairline = selected ? '#B98E89' : '#B98E89';
  const boardColor = selected ? '#D8C4AC' : '#6F2A33';

  return (
    <svg
      viewBox="0 0 72 62"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Slim pedestal / cake drum */}
      <rect
        x={6}
        y={baseLineY + 1}
        width={60}
        height={2.8}
        rx={1.4}
        fill={boardColor}
      />

      {/* Stack tiers from bottom (i = 0, widest) upward to top (i = count - 1, narrowest) */}
      {Array.from({ length: count }).map((_, bottomIndex) => {
        const width = maxBottomWidth - bottomIndex * stepReduction;
        const x = (viewWidth - width) / 2;
        const y = baseLineY - (bottomIndex + 1) * tierHeight;

        return (
          <g key={bottomIndex}>
            <rect
              x={x}
              y={y}
              width={width}
              height={tierHeight}
              rx={1.8}
              fill={tierFill}
              stroke={outlineColor}
              strokeWidth="1.25"
            />
            {/* Subtle interior sponge markings (fine horizontal bands inside each tier) */}
            <line
              x1={x + 2.5}
              y1={y + tierHeight * 0.36}
              x2={x + width - 2.5}
              y2={y + tierHeight * 0.36}
              stroke={spongeHairline}
              strokeWidth="0.65"
              strokeOpacity="0.5"
              strokeDasharray="2 1.2"
            />
            <line
              x1={x + 2.5}
              y1={y + tierHeight * 0.68}
              x2={x + width - 2.5}
              y2={y + tierHeight * 0.68}
              stroke={spongeHairline}
              strokeWidth="0.65"
              strokeOpacity="0.5"
              strokeDasharray="2 1.2"
            />
            {/* Tier seam ribbon between tiers */}
            {bottomIndex > 0 && (
              <line
                x1={x + 0.8}
                y1={y + tierHeight}
                x2={x + width - 0.8}
                y2={y + tierHeight}
                stroke={tierSeparator}
                strokeWidth="1.15"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};
