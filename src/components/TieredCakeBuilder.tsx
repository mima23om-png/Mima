import React, { useState, useRef } from 'react';
import { CakeFilling, CakeShape, CakeTierConfig, CakeTierRole, CustomCakeShapeOptionId } from '../types';
import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Sparkles, Star } from 'lucide-react';
import {
  TIERED_CAKE_RULE_ITEMS,
  getHalfFillingPrice,
  getLayeredOrTieredFillingLimit,
  getLayeredOrTieredFlavourLimit
} from '../utils/cakeRules';

export const TIERED_SHAPES: { id: CakeShape; label: string }[] = [
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'heart', label: 'Heart' },
  { id: 'oval', label: 'Oval' },
  { id: 'custom', label: 'Custom Shape' }
];

export const PRESET_CUSTOM_SHAPE_PILLS: string[] = [
  'Circle',
  'Square',
  'Rectangle',
  'Heart',
  'Oval',
  'Triangle',
  'Arch',
  'Number',
  'Star'
];

export const getTierRole = (tierIndex: number, totalTiers: number): CakeTierRole => {
  if (tierIndex === 0) return 'bottom';
  if (tierIndex === totalTiers - 1) return 'top';
  return 'middle';
};

export const getTierRoleLabel = (tierIndex: number, totalTiers: number): string => {
  const role = getTierRole(tierIndex, totalTiers);
  if (role === 'bottom') return `Tier ${tierIndex + 1} (Bottom)`;
  if (role === 'top') return `Tier ${tierIndex + 1} (Top)`;
  return `Tier ${tierIndex + 1}`;
};

export const getAllowedInchesForRole = (role: CakeTierRole): number[] => {
  if (role === 'bottom') return [8, 9, 10, 11, 12, 13, 14];
  return [6, 7, 8, 9, 10, 11, 12];
};

export const getAllowedLayersForRole = (role: CakeTierRole): number[] => {
  if (role === 'top') return [2, 3, 4];
  return [2, 3, 4, 5, 6];
};

export const getMaxFlavorsForTierLayers = (layers: number): number =>
  getLayeredOrTieredFlavourLimit(layers);

export const getMaxFillingsForTierLayers = (layers: number): number =>
  getLayeredOrTieredFillingLimit(layers);

export const formatTierSizeNotation = (tier: CakeTierConfig, shape: CakeShape): string => {
  if (shape === 'rectangle') {
    const w = tier.rectWidth || 8;
    const l = tier.rectLength || 12;
    return `size ${w}×${l}"${tier.layers}`;
  }
  return `size ${tier.inches}"${tier.layers}`;
};

const getDefaultInchesProgression = (tierIndex: number, totalTiers: number): number => {
  const role = getTierRole(tierIndex, totalTiers);
  if (role === 'bottom') {
    if (totalTiers >= 5) return 14;
    if (totalTiers >= 3) return 12;
    return 10;
  }
  if (role === 'top') {
    return totalTiers <= 2 ? 8 : 6;
  }
  const bottom = totalTiers >= 5 ? 14 : 12;
  const stepped = bottom - tierIndex * 2;
  return Math.max(6, Math.min(12, stepped));
};

const getDefaultLayersForRole = (role: CakeTierRole): number => {
  if (role === 'bottom') return 4;
  if (role === 'middle') return 3;
  return 2;
};

export const reconcileTiersForCount = (
  prevTiers: CakeTierConfig[],
  nextCount: number,
  globalRectWidth: number,
  globalRectLength: number
): CakeTierConfig[] => {
  const safeCount = Math.max(2, Math.min(6, nextCount));
  const result: CakeTierConfig[] = [];

  for (let i = 0; i < safeCount; i++) {
    const role = getTierRole(i, safeCount);
    const allowedInches = getAllowedInchesForRole(role);
    const allowedLayers = getAllowedLayersForRole(role);
    const existing = prevTiers[i];

    if (existing) {
      const clampedInches = allowedInches.includes(existing.inches)
        ? existing.inches
        : Math.max(allowedInches[0], Math.min(allowedInches[allowedInches.length - 1], existing.inches));
      const clampedLayers = allowedLayers.includes(existing.layers)
        ? existing.layers
        : Math.max(allowedLayers[0], Math.min(allowedLayers[allowedLayers.length - 1], existing.layers));
      const maxFlavs = getMaxFlavorsForTierLayers(clampedLayers);
      const maxFills = getMaxFillingsForTierLayers(clampedLayers);

      result.push({
        tierNumber: i + 1,
        role,
        inches: clampedInches,
        rectWidth: existing.rectWidth ?? Math.max(6, Math.min(10, globalRectWidth - (i > 0 ? 1 : 0))),
        rectLength:
          existing.rectLength ??
          Math.max(
            (existing.rectWidth ?? globalRectWidth) + 1,
            Math.min(30, globalRectLength - i * 2)
          ),
        layers: clampedLayers,
        flavors: (existing.flavors || []).slice(0, maxFlavs),
        fillings: (existing.fillings || []).slice(0, maxFills),
        extraHalfFilling: clampedLayers >= 4 ? existing.extraHalfFilling : undefined
      });
    } else {
      const defaultW = Math.max(6, Math.min(10, globalRectWidth - (i > 0 ? 1 : 0)));
      const defaultL = Math.max(defaultW + 1, Math.min(30, globalRectLength - i * 2));
      result.push({
        tierNumber: i + 1,
        role,
        inches: getDefaultInchesProgression(i, safeCount),
        rectWidth: defaultW,
        rectLength: defaultL,
        layers: getDefaultLayersForRole(role),
        flavors: [],
        fillings: [],
        extraHalfFilling: undefined
      });
    }
  }

  return result;
};

interface TieredCakeBuilderProps {
  tiersCount: number;
  onChangeTiersCount: (count: number) => void;
  tiers: CakeTierConfig[];
  onChangeTiers: React.Dispatch<React.SetStateAction<CakeTierConfig[]>>;
  activeTierIndex: number;
  onChangeActiveTierIndex: (index: number) => void;
  shape: CakeShape;
  onChangeShape: (shape: CakeShape) => void;
  customShapeName: string;
  onChangeCustomShapeName: (name: string) => void;
  rectWidth: number;
  rectLength: number;
  rectWidthInput: string;
  rectLengthInput: string;
  rectDimensionNote: string | null;
  onRectWidthTyping: (raw: string) => void;
  onRectLengthTyping: (raw: string) => void;
  onApplyRectWidth: (val: number) => void;
  onApplyRectLength: (val: number) => void;
  isBakerFreestyle: boolean;
  onToggleFreestyle: () => void;
  availableFlavors: string[];
  shapeAvailability?: Record<CustomCakeShapeOptionId, boolean>;
  flavorAvailability?: Record<string, boolean>;
  cakeFillings: CakeFilling[];
  notify: (msg: string, type?: 'info' | 'success' | 'warning') => void;
}

export const TieredCakeBuilder: React.FC<TieredCakeBuilderProps> = ({
  tiersCount,
  onChangeTiersCount,
  tiers,
  onChangeTiers,
  activeTierIndex,
  onChangeActiveTierIndex,
  shape,
  onChangeShape,
  customShapeName,
  onChangeCustomShapeName,
  rectWidth,
  rectLength,
  rectWidthInput,
  rectLengthInput,
  rectDimensionNote,
  onRectWidthTyping,
  onRectLengthTyping,
  onApplyRectWidth,
  onApplyRectLength,
  isBakerFreestyle,
  onToggleFreestyle,
  availableFlavors,
  shapeAvailability,
  flavorAvailability,
  cakeFillings,
  notify
}) => {
  const [summaryOpen, setSummaryOpen] = useState<boolean>(true);
  const summaryRef = useRef<HTMLDivElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const safeActiveIndex = Math.max(0, Math.min(tiers.length - 1, activeTierIndex));

  const updateTierAt = (index: number, updater: (tier: CakeTierConfig) => CakeTierConfig) => {
    onChangeTiers((prev) => prev.map((t, i) => (i === index ? updater(t) : t)));
  };

  const handleToggleTierFlavor = (tierIdx: number, flavor: string) => {
    const tier = tiers[tierIdx];
    if (!tier) return;
    const isFlavorAvail = flavorAvailability?.[flavor] !== false;
    const maxFlavors = getMaxFlavorsForTierLayers(tier.layers);
    const exists = tier.flavors.includes(flavor);

    if (exists) {
      updateTierAt(tierIdx, (t) => ({
        ...t,
        flavors: t.flavors.filter((f) => f !== flavor)
      }));
      return;
    }

    if (!isFlavorAvail) {
      notify(`${flavor} is currently marked Not available.`, 'warning');
      return;
    }

    if (tier.flavors.length >= maxFlavors) {
      notify(
        `${getTierRoleLabel(tierIdx, tiers.length)} (${tier.layers} layers) allows up to ${maxFlavors} flavours.`,
        'warning'
      );
      return;
    }

    updateTierAt(tierIdx, (t) => ({
      ...t,
      flavors: [...t.flavors, flavor]
    }));
  };

  const handleToggleTierFilling = (tierIdx: number, fillingId: string) => {
    const tier = tiers[tierIdx];
    if (!tier) return;
    const filObjCheck = cakeFillings.find((f) => f.id === fillingId);
    const maxFillings = getMaxFillingsForTierLayers(tier.layers);
    const allowsExtraHalf = tier.layers >= 4;
    const isStandardSelected = tier.fillings.includes(fillingId);
    const isExtraHalfSelected = allowsExtraHalf && tier.extraHalfFilling === fillingId;

    if (isStandardSelected) {
      updateTierAt(tierIdx, (t) => ({
        ...t,
        fillings: t.fillings.filter((id) => id !== fillingId)
      }));
      return;
    }

    if (filObjCheck && filObjCheck.available === false) {
      notify(`${filObjCheck.name} filling is currently out of stock.`, 'warning');
      return;
    }

    if (isExtraHalfSelected && !isStandardSelected && tier.fillings.length >= maxFillings) {
      updateTierAt(tierIdx, (t) => ({
        ...t,
        extraHalfFilling: undefined
      }));
      return;
    }

    if (maxFillings === 1 && !allowsExtraHalf) {
      updateTierAt(tierIdx, (t) => ({
        ...t,
        fillings: [fillingId]
      }));
      return;
    }

    if (tier.fillings.length < maxFillings) {
      updateTierAt(tierIdx, (t) => ({
        ...t,
        fillings: [...t.fillings, fillingId]
      }));
      return;
    }

    if (allowsExtraHalf && !tier.extraHalfFilling) {
      const filObj = cakeFillings.find((f) => f.id === fillingId);
      const halfPrice = getHalfFillingPrice(filObj?.price || 0);
      updateTierAt(tierIdx, (t) => ({
        ...t,
        extraHalfFilling: fillingId
      }));
      notify(
        `Added ${filObj?.name || 'filling'} as your optional extra half filling at half price (+₦${halfPrice.toLocaleString()}).`,
        'success'
      );
      return;
    }

    notify(
      `${getTierRoleLabel(tierIdx, tiers.length)} (${tier.layers} layers) allows up to ${maxFillings} ${
        maxFillings === 1 ? 'filling' : 'fillings'
      }${allowsExtraHalf ? ' plus 1 optional extra half filling at half price' : ''}.`,
      'warning'
    );
  };

  const handleToggleTierExtraHalfFilling = (tierIdx: number, fillingId: string) => {
    const tier = tiers[tierIdx];
    if (!tier || tier.layers < 4) return;
    const filObjCheck = cakeFillings.find((f) => f.id === fillingId);
    if (tier.extraHalfFilling !== fillingId && filObjCheck && filObjCheck.available === false) {
      notify(`${filObjCheck.name} filling is currently out of stock.`, 'warning');
      return;
    }
    updateTierAt(tierIdx, (t) => ({
      ...t,
      extraHalfFilling: t.extraHalfFilling === fillingId ? undefined : fillingId
    }));
  };

  const handleClearTierFillings = (tierIdx: number) => {
    updateTierAt(tierIdx, (t) => ({ ...t, fillings: [], extraHalfFilling: undefined }));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    // Require clear horizontal intent so normal vertical page scrolling never gets hijacked
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0 && safeActiveIndex < tiers.length - 1) {
        onChangeActiveTierIndex(safeActiveIndex + 1);
      } else if (dx > 0 && safeActiveIndex > 0) {
        onChangeActiveTierIndex(safeActiveIndex - 1);
      }
    }
  };

  const jumpToTier = (idx: number) => {
    const clamped = Math.max(0, Math.min(tiers.length - 1, idx));
    onChangeActiveTierIndex(clamped);
    step2Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const totalFillingsSubtotal = tiers.reduce((sum, t) => {
    const tierFillCost = t.fillings.reduce((s, fId) => {
      const fil = cakeFillings.find((f) => f.id === fId);
      return s + (fil?.price || 0);
    }, 0);
    const extraHalfFil =
      t.layers >= 4 && t.extraHalfFilling
        ? cakeFillings.find((f) => f.id === t.extraHalfFilling)
        : undefined;
    const extraHalfCost = extraHalfFil ? getHalfFillingPrice(extraHalfFil.price) : 0;
    return sum + tierFillCost + extraHalfCost;
  }, 0);

  const normalizedGlobalShape = TIERED_SHAPES.some((s) => s.id === shape) ? shape : 'circle';

  return (
    <div className="space-y-8">
      {/* ===================================================================== */}
      {/* STEP 1 — NUMBER OF TIERS & GLOBAL SHAPE                               */}
      {/* ===================================================================== */}
      <div className="rounded-3xl bg-white border border-[#D8C4AC] p-5 sm:p-7 shadow-xs space-y-6">
        <div>
          <span className="text-[10px] uppercase font-mono tracking-widest text-[#4A0E17] font-semibold">
            STEP 1
          </span>
          <h3 className="text-xl font-serif font-bold text-[#2D161A]">
            Number of Tiers &amp; Global Shape
          </h3>
          <p className="text-xs text-[#735659] mt-0.5">
            Select how many structural tiers your celebration cake will stand on, then pick one profile applied across every tier.
          </p>
        </div>

        {/* Number of Tiers at top in properly fitted responsive grid (zero overflow) */}
        <div className="p-4 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#4A0E17]">
              Number of Tiers (2 to 6 Tiers):
            </label>
            <span className="font-mono text-[11px] font-bold text-[#4A0E17] tabular-nums">
              {tiersCount} Tiers Selected
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {[2, 3, 4, 5, 6].map((t) => {
              const active = tiersCount === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeTiersCount(t)}
                  className={`min-h-[44px] w-full px-2 py-2.5 rounded-2xl text-xs font-bold border transition text-center whitespace-nowrap ${
                    active
                      ? 'bg-[#4A0E17] text-white border-[#4A0E17] shadow-sm'
                      : 'bg-white text-[#2D161A] border-[#D8C4AC] hover:bg-[#EEE4DA]'
                  }`}
                >
                  {t} Tiers
                </button>
              );
            })}
          </div>
        </div>

        {/* Global Shape Selector — 2-column rounded pill-box grid */}
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-[#4A0E17] block">
              Global Cake Shape (Applies Across All {tiersCount} Tiers):
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs sm:text-sm">
            {TIERED_SHAPES.map((sh) => {
              const isShapeAvail = shapeAvailability?.[sh.id as CustomCakeShapeOptionId] !== false;
              const isSelected = normalizedGlobalShape === sh.id;
              return (
                <button
                  key={sh.id}
                  type="button"
                  disabled={!isShapeAvail}
                  onClick={() => {
                    if (isShapeAvail) onChangeShape(sh.id);
                  }}
                  className={`min-h-[46px] px-4 py-2.5 rounded-full border text-center transition flex flex-col items-center justify-center ${
                    !isShapeAvail
                      ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-65'
                      : isSelected
                      ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                      : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                  }`}
                >
                  <span>{sh.label}</span>
                  {!isShapeAvail && (
                    <span className="text-[10px] font-mono text-red-600 font-semibold leading-none mt-0.5">
                      Not available
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rectangle: Global Width & Length Inputs */}
        {normalizedGlobalShape === 'rectangle' && (
          <div className="p-4 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] space-y-3 text-xs animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-serif text-sm text-[#4A0E17]">
                Rectangle Base Dimensions (Width × Length)
              </strong>
              <span className="font-mono font-bold text-[#4A0E17] bg-white px-2.5 py-1 rounded-full border border-[#C8A49F] tabular-nums">
                {rectWidth} × {rectLength}"
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-[#4A0E17] block mb-1">
                  Width (Inches · 6–10&quot;):
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={[6, 7, 8, 9, 10].includes(rectWidth) ? rectWidth : 'custom'}
                    onChange={(e) => {
                      if (e.target.value !== 'custom') {
                        onApplyRectWidth(parseInt(e.target.value, 10));
                      }
                    }}
                    className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-bold text-[#2D161A]"
                  >
                    {[6, 7, 8, 9, 10].map((w) => (
                      <option key={w} value={w}>
                        {w}&quot;
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={rectWidthInput}
                    onChange={(e) => onRectWidthTyping(e.target.value)}
                    onBlur={() => onApplyRectWidth(parseInt(rectWidthInput, 10) || 6)}
                    placeholder="6–10"
                    aria-label="Width in inches"
                    className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-mono font-bold text-[#2D161A] focus:border-[#4A0E17] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-[#4A0E17] block mb-1">
                  Length (Inches · 7–30&quot;):
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={[7, 10, 12, 15, 18, 20, 24, 30].includes(rectLength) ? rectLength : 'custom'}
                    onChange={(e) => {
                      if (e.target.value !== 'custom') {
                        onApplyRectLength(parseInt(e.target.value, 10));
                      }
                    }}
                    className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-bold text-[#2D161A]"
                  >
                    {[7, 10, 12, 15, 18, 20, 24, 30]
                      .filter((l) => l > rectWidth)
                      .map((l) => (
                        <option key={l} value={l}>
                          {l}&quot;
                        </option>
                      ))}
                    <option value="custom">Custom ({rectLength}&quot;)</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={rectLengthInput}
                    onChange={(e) => onRectLengthTyping(e.target.value)}
                    onBlur={() =>
                      onApplyRectLength(
                        parseInt(rectLengthInput, 10) || Math.max(7, rectWidth + 1)
                      )
                    }
                    placeholder="7–30"
                    aria-label="Length in inches"
                    className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-mono font-bold text-[#2D161A] focus:border-[#4A0E17] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#735659]">
              Length stays strictly greater than Width. You can fine-tune individual tier dimensions below in Step 2.
            </p>
            {rectDimensionNote && (
              <p className="text-[11px] font-semibold text-[#4A0E17] bg-white px-3 py-1.5 rounded-lg border border-[#C8A49F]">
                {rectDimensionNote}
              </p>
            )}
          </div>
        )}

        {/* Custom Shape: Text Input + Quick-Select Preset Pills */}
        {normalizedGlobalShape === 'custom' && (
          <div className="p-4 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] space-y-3 text-xs animate-fadeIn">
            <label className="font-semibold text-[#4A0E17] block">
              Describe Your Custom Tiered Shape:
            </label>
            <input
              type="text"
              value={customShapeName}
              onChange={(e) => onChangeCustomShapeName(e.target.value)}
              placeholder="e.g. Hexagon & Circle mix, Number 30, Arch, Butterfly, Cushion..."
              className="w-full rounded-xl border border-[#C8A49F] bg-white p-3 text-xs text-[#2D161A] font-medium focus:border-[#4A0E17] focus:outline-none"
            />

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[#735659] block">
                Quick-Select Preset Shapes:
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_CUSTOM_SHAPE_PILLS.map((preset) => {
                  const isPicked =
                    customShapeName.trim().toLowerCase() === preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChangeCustomShapeName(preset)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                        isPicked
                          ? 'bg-[#4A0E17] text-white border-[#4A0E17] shadow-xs'
                          : 'bg-white text-[#2D161A] border-[#D8C4AC] hover:bg-[#EEE4DA]'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-[11px] text-[#735659]">
              Chef Mima will sculpt and structure all tiers in harmony with your custom profile.
            </p>
          </div>
        )}

        {/* Baker Freestyle Design Mode Toggle */}
        <div className="p-4 rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#4A0E17] shrink-0 mt-0.5" />
            <div>
              <strong className="font-serif font-bold text-sm text-[#2D161A] block">
                Let Chef Mima Freestyle the Design
              </strong>
              <p className="text-[11px] text-[#735659] mt-0.5">
                Prefer Chef Mima to bring her full creative flair, artistic piping, and flourishes to your tiered cake?
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleFreestyle}
            className={`min-h-[42px] px-4 py-2 rounded-full text-xs font-bold transition shrink-0 ${
              isBakerFreestyle
                ? 'bg-[#4A0E17] text-white shadow-xs'
                : 'bg-white border border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
            }`}
          >
            {isBakerFreestyle ? '✓ Freestyle Active' : '+ Choose Freestyle'}
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* STEP 2 — SWIPEABLE TIER-BY-TIER CUSTOMIZATION CARDS                   */}
      {/* ===================================================================== */}
      <div
        ref={step2Ref}
        className="rounded-3xl bg-white border border-[#D8C4AC] p-5 sm:p-7 shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-[10px] uppercase font-mono tracking-widest text-[#4A0E17] font-semibold">
              STEP 2
            </span>
            <h3 className="text-xl font-serif font-bold text-[#2D161A]">
              Customize Each Tier ({tiers.length} Tiers)
            </h3>
            <p className="text-xs text-[#735659] mt-0.5">
              Swipe left or right between tiers, or tap any tier tab to set size, layers, sponge flavours &amp; fillings.
            </p>
          </div>
          <span className="rounded-full bg-[#F6EFEA] border border-[#C8A49F] px-3 py-1 text-[11px] font-mono font-bold text-[#4A0E17] tabular-nums">
            {safeActiveIndex + 1} / {tiers.length}
          </span>
        </div>

        {/* Tier Navigation Tabs */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Cake tiers"
        >
          {tiers.map((tier, idx) => {
            const active = idx === safeActiveIndex;
            const hasFlavor = tier.flavors.length > 0;
            return (
              <button
                key={`tab_tier_${tier.tierNumber}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeActiveTierIndex(idx)}
                className={`min-h-[42px] px-3.5 py-2 rounded-full text-xs font-bold border transition whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#4A0E17] text-white border-[#4A0E17] shadow-sm'
                    : 'bg-[#F6EFEA] text-[#2D161A] border-[#D8C4AC] hover:bg-[#EEE4DA]'
                }`}
              >
                <span>{getTierRoleLabel(idx, tiers.length)}</span>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-mono tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : hasFlavor
                      ? 'bg-[#4A0E17]/10 text-[#4A0E17]'
                      : 'bg-white text-[#735659]'
                  }`}
                >
                  {hasFlavor ? `✓ ${tier.flavors.length}` : '0 flv'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Horizontal Swipeable Carousel Track */}
        <div
          className="overflow-hidden rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2]"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="flex items-start transition-transform duration-300 ease-out will-change-transform"
            style={{ transform: `translateX(-${safeActiveIndex * 100}%)` }}
          >
            {tiers.map((tier, idx) => {
              const role = getTierRole(idx, tiers.length);
              const roleLabel = getTierRoleLabel(idx, tiers.length);
              const allowedInches = getAllowedInchesForRole(role);
              const allowedLayers = getAllowedLayersForRole(role);
              const maxFlavors = getMaxFlavorsForTierLayers(tier.layers);
              const maxFillings = getMaxFillingsForTierLayers(tier.layers);
              const allowsExtraHalf = tier.layers >= 4;
              const sizeNotation = formatTierSizeNotation(tier, normalizedGlobalShape);
              const tierRectW = tier.rectWidth || rectWidth;
              const tierRectL = tier.rectLength || rectLength;

              return (
                <div
                  key={`card_tier_${tier.tierNumber}`}
                  className="w-full shrink-0 min-w-0 p-4 sm:p-6 space-y-6 box-border"
                >
                  {/* Card Header + Live Size Notation Pill */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3.5">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[#4A0E17] font-bold block">
                        {role === 'bottom'
                          ? 'Foundation Base · 8"–14" · 2–6 Layers'
                          : role === 'top'
                          ? 'Crown Tier · 6"–12" · 2–4 Layers'
                          : 'Center Structural Tier · 6"–12" · 2–6 Layers'}
                      </span>
                      <h4 className="font-serif text-lg sm:text-xl font-bold text-[#2D161A]">
                        {roleLabel}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#735659] hidden sm:inline">
                        Notation:
                      </span>
                      <span className="font-mono font-bold text-xs text-[#4A0E17] bg-white border border-[#C8A49F] rounded-full px-3.5 py-1.5 tabular-nums shadow-2xs">
                        {sizeNotation}
                      </span>
                    </div>
                  </div>

                  {/* A. Dimensions & Layers */}
                  <div className="space-y-3">
                    <h5 className="text-xs font-mono font-bold uppercase tracking-wider text-[#4A0E17]">
                      1. Dimensions &amp; Layers
                    </h5>

                    {normalizedGlobalShape === 'rectangle' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <label className="font-semibold text-[#4A0E17] block mb-1">
                            Width (6–10&quot;):
                          </label>
                          <select
                            value={tierRectW}
                            onChange={(e) => {
                              const nextW = parseInt(e.target.value, 10);
                              updateTierAt(idx, (t) => ({
                                ...t,
                                rectWidth: nextW,
                                rectLength:
                                  (t.rectLength || tierRectL) <= nextW
                                    ? Math.min(30, nextW + 1)
                                    : t.rectLength || tierRectL
                              }));
                            }}
                            className="w-full min-h-[44px] rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-bold text-[#2D161A]"
                          >
                            {[6, 7, 8, 9, 10].map((w) => (
                              <option key={w} value={w}>
                                {w} Inches
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="font-semibold text-[#4A0E17] block mb-1">
                            Length ({Math.max(7, tierRectW + 1)}–30&quot;):
                          </label>
                          <select
                            value={tierRectL}
                            onChange={(e) => {
                              const nextL = parseInt(e.target.value, 10);
                              updateTierAt(idx, (t) => ({ ...t, rectLength: nextL }));
                            }}
                            className="w-full min-h-[44px] rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-bold text-[#2D161A]"
                          >
                            {Array.from(
                              { length: 30 - Math.max(7, tierRectW + 1) + 1 },
                              (_, k) => Math.max(7, tierRectW + 1) + k
                            ).map((l) => (
                              <option key={l} value={l}>
                                {l} Inches
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="font-semibold text-[#4A0E17] block mb-1">
                            Layers Count:
                          </label>
                          <select
                            value={tier.layers}
                            onChange={(e) => {
                              const nextLayers = parseInt(e.target.value, 10);
                              const nextMaxFlavors = getMaxFlavorsForTierLayers(nextLayers);
                              const nextMaxFillings = getMaxFillingsForTierLayers(nextLayers);
                              updateTierAt(idx, (t) => ({
                                ...t,
                                layers: nextLayers,
                                flavors: t.flavors.slice(0, nextMaxFlavors),
                                fillings: t.fillings.slice(0, nextMaxFillings),
                                extraHalfFilling: nextLayers >= 4 ? t.extraHalfFilling : undefined
                              }));
                            }}
                            className="w-full min-h-[44px] rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-bold text-[#2D161A]"
                          >
                            {allowedLayers.map((l) => (
                              <option key={l} value={l}>
                                {l} Layers
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="font-semibold text-[#4A0E17] block mb-1">
                            Cake Size ({allowedInches[0]}&quot;–{allowedInches[allowedInches.length - 1]}&quot;):
                          </label>
                          <select
                            value={tier.inches}
                            onChange={(e) => {
                              const nextInches = parseInt(e.target.value, 10);
                              updateTierAt(idx, (t) => ({ ...t, inches: nextInches }));
                            }}
                            className="w-full min-h-[44px] rounded-xl border border-[#D8C4AC] bg-white px-3 py-2.5 text-xs font-bold text-[#2D161A]"
                          >
                            {allowedInches.map((inch) => (
                              <option key={inch} value={inch}>
                                {inch} Inches
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="font-semibold text-[#4A0E17] block mb-1">
                            Layers Count ({allowedLayers[0]}–{allowedLayers[allowedLayers.length - 1]} Layers):
                          </label>
                          <select
                            value={tier.layers}
                            onChange={(e) => {
                              const nextLayers = parseInt(e.target.value, 10);
                              const nextMaxFlavors = getMaxFlavorsForTierLayers(nextLayers);
                              const nextMaxFillings = getMaxFillingsForTierLayers(nextLayers);
                              updateTierAt(idx, (t) => ({
                                ...t,
                                layers: nextLayers,
                                flavors: t.flavors.slice(0, nextMaxFlavors),
                                fillings: t.fillings.slice(0, nextMaxFillings),
                                extraHalfFilling: nextLayers >= 4 ? t.extraHalfFilling : undefined
                              }));
                            }}
                            className="w-full min-h-[44px] rounded-xl border border-[#D8C4AC] bg-white px-3 py-2.5 text-xs font-bold text-[#2D161A]"
                          >
                            {allowedLayers.map((l) => (
                              <option key={l} value={l}>
                                {l} Layers
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* B. Cake Flavors (Multi-select per tier — 2-column rounded pill-boxes) */}
                  <div className="space-y-3 pt-2 border-t border-[#E6D9CD]">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="text-xs font-mono font-bold uppercase tracking-wider text-[#4A0E17]">
                          2. Cake Flavours (Up to {maxFlavors} for {tier.layers} Layers)
                        </h5>
                        <span className="rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums">
                          {tier.flavors.length} of {maxFlavors} selected
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#E6D9CD] bg-white/80 p-3 text-[11px] text-[#735659] space-y-1">
                        <p className="font-medium text-[#52393B]">
                          Each tier’s layers determine both its sponge flavour and interior filling allowance:
                        </p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
                          {TIERED_CAKE_RULE_ITEMS.map((rule) => (
                            <li key={rule.layersLabel}>
                              <strong className="text-[#4A0E17]">{rule.layersLabel}:</strong> {rule.summary}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs sm:text-sm">
                      {availableFlavors.map((flavor) => {
                        const isFlavorAvail = flavorAvailability?.[flavor] !== false;
                        const isSelected = tier.flavors.includes(flavor);
                        return (
                          <button
                            key={`tier_${tier.tierNumber}_flv_${flavor}`}
                            type="button"
                            disabled={!isFlavorAvail}
                            onClick={() => isFlavorAvail && handleToggleTierFlavor(idx, flavor)}
                            className={`min-h-[46px] px-3.5 py-2.5 rounded-full border text-center transition flex flex-col items-center justify-center ${
                              !isFlavorAvail
                                ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-65'
                                : isSelected
                                ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                                : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                            }`}
                          >
                            <span className="flex items-center justify-center gap-1.5 max-w-full">
                              {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              <span className="truncate">{flavor}</span>
                            </span>
                            {!isFlavorAvail && (
                              <span className="text-[10px] font-mono text-red-600 font-semibold leading-none mt-0.5">
                                Not available
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* C. Interior Fillings (Per tier — compact 2-column rounded pill-box grid) */}
                  <div className="space-y-3 pt-2 border-t border-[#E6D9CD]">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h5 className="text-xs font-mono font-bold uppercase tracking-wider text-[#4A0E17]">
                          3. Interior Fillings (Up to {maxFillings}{' '}
                          {maxFillings === 1 ? 'Filling' : 'Fillings'}
                          {allowsExtraHalf ? ' + Optional Half Filling' : ''})
                        </h5>
                        <p className="text-[11px] text-[#735659] mt-0.5">
                          {tier.layers === 2
                            ? `2-layer tier includes up to 1 interior filling for ${roleLabel}. `
                            : tier.layers === 3
                            ? `3-layer tier includes up to 2 interior fillings for ${roleLabel}. `
                            : tier.layers === 4
                            ? `4-layer tier includes up to 3 interior fillings, plus an optional 1 extra half filling of your choice at half price. `
                            : `${tier.layers}-layer tier includes up to 4 interior fillings, plus an optional 1 extra half filling of your choice at half price. `}
                          Best pairings for{' '}
                          {tier.flavors.length > 0 ? tier.flavors.join(' & ') : 'your tier sponge'} are subtly marked.
                        </p>
                      </div>
                      <span className="rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums shrink-0">
                        {tier.fillings.length} of {maxFillings} selected
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      {/* ✓ No Filling pill option right inside the 2-column grid */}
                      <button
                        type="button"
                        onClick={() => handleClearTierFillings(idx)}
                        className={`min-h-[56px] px-3.5 py-2.5 rounded-3xl border transition flex flex-col items-center justify-center text-center ${
                          tier.fillings.length === 0 && !tier.extraHalfFilling
                            ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                            : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                        }`}
                      >
                        <span className="text-xs leading-tight">✓ No Filling</span>
                        <span
                          className={`text-[10px] font-mono mt-0.5 ${
                            tier.fillings.length === 0 && !tier.extraHalfFilling
                              ? 'text-white/80'
                              : 'text-[#735659]'
                          }`}
                        >
                          Sponge only · ₦0
                        </span>
                      </button>

                      {cakeFillings.map((fil) => {
                        const isAvail = fil.available !== false;
                        const isSelected = tier.fillings.includes(fil.id);
                        const isExtraHalfOnly =
                          allowsExtraHalf && !isSelected && tier.extraHalfFilling === fil.id;
                        const matchedPairings =
                          fil.bestPairingFlavors?.filter((f) => tier.flavors.includes(f)) || [];
                        const isPairing = isAvail && matchedPairings.length > 0;
                        const halfAmt = getHalfFillingPrice(fil.price);

                        return (
                          <button
                            key={`tier_${tier.tierNumber}_fil_${fil.id}`}
                            type="button"
                            disabled={!isAvail}
                            onClick={() => isAvail && handleToggleTierFilling(idx, fil.id)}
                            className={`min-h-[56px] px-3 py-2.5 rounded-3xl border transition flex flex-col items-center justify-center text-center gap-0.5 ${
                              !isAvail
                                ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-60'
                                : isSelected || isExtraHalfOnly
                                ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                                : isPairing
                                ? 'bg-white text-[#2D161A] border-[#B98E89] font-medium hover:bg-[#F6EFEA]'
                                : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                            }`}
                          >
                            <span className="text-xs leading-snug line-clamp-2 flex items-center justify-center gap-1">
                              {(isSelected || isExtraHalfOnly) && (
                                <Check className="w-3 h-3 shrink-0" />
                              )}
                              <span>{fil.name}</span>
                            </span>
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                !isAvail
                                  ? 'text-red-600 font-semibold'
                                  : isSelected || isExtraHalfOnly
                                  ? 'text-white/90'
                                  : 'text-[#4A0E17] font-bold'
                              }`}
                            >
                              {!isAvail
                                ? 'Out of stock'
                                : isExtraHalfOnly
                                ? `Half Filling · +₦${halfAmt.toLocaleString()}`
                                : `+₦${fil.price.toLocaleString()}`}
                            </span>
                            {isPairing && (
                              <span
                                className={`inline-flex items-center gap-0.5 text-[9px] leading-none mt-0.5 ${
                                  isSelected || isExtraHalfOnly
                                    ? 'text-[#F6EFEA]/90'
                                    : 'text-[#7A2930]'
                                }`}
                              >
                                <Star className="w-2.5 h-2.5 fill-current shrink-0" />
                                <span>Best Pairing</span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Optional Extra Half Filling at Half Price (4, 5 & 6 Layer Tiers Only) */}
                    {allowsExtraHalf && (
                      <div className="mt-3 rounded-2xl border border-[#C8A49F] bg-white p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h6 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#4A0E17]">
                              Optional Extra Half Filling (Half Price)
                            </h6>
                            <p className="text-[11px] text-[#735659]">
                              {tier.layers === 4
                                ? 'For 4-layer tiers, you may add 1 extra half filling of your choice at half price.'
                                : `For ${tier.layers}-layer tiers, you may add 1 extra half filling of your choice at half price.`}
                            </p>
                          </div>
                          {tier.extraHalfFilling && (
                            <button
                              type="button"
                              onClick={() =>
                                updateTierAt(idx, (t) => ({ ...t, extraHalfFilling: undefined }))
                              }
                              className="text-[11px] font-bold text-[#4A0E17] underline shrink-0"
                            >
                              Clear Half Filling
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {cakeFillings.map((fil) => {
                            const isAvail = fil.available !== false;
                            const isPicked = tier.extraHalfFilling === fil.id;
                            const halfAmt = getHalfFillingPrice(fil.price);
                            return (
                              <button
                                key={`tier_${tier.tierNumber}_half_${fil.id}`}
                                type="button"
                                disabled={!isAvail}
                                onClick={() =>
                                  isAvail && handleToggleTierExtraHalfFilling(idx, fil.id)
                                }
                                className={`min-h-[46px] px-3 py-2 rounded-full border transition flex items-center justify-between gap-2 text-left ${
                                  !isAvail
                                    ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-60'
                                    : isPicked
                                    ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-xs'
                                    : 'bg-[#FBF7F2] text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                                }`}
                              >
                                <span className="truncate text-[11px] flex items-center gap-1">
                                  {isPicked && <Check className="w-3 h-3 shrink-0" />}
                                  <span className="truncate">{fil.name}</span>
                                </span>
                                <span
                                  className={`font-mono text-[10px] shrink-0 tabular-nums ${
                                    !isAvail
                                      ? 'text-red-600'
                                      : isPicked
                                      ? 'text-white/90'
                                      : 'text-[#4A0E17] font-bold'
                                  }`}
                                >
                                  {!isAvail ? 'Out' : `+₦${halfAmt.toLocaleString()}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Carousel Controls: Pagination Dots & Prev / Next Tier Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
          {/* Pagination Dots */}
          <div className="flex items-center gap-1.5" aria-label="Tier pagination">
            {tiers.map((tier, idx) => {
              const active = idx === safeActiveIndex;
              return (
                <button
                  key={`dot_tier_${tier.tierNumber}`}
                  type="button"
                  onClick={() => onChangeActiveTierIndex(idx)}
                  aria-label={`Go to ${getTierRoleLabel(idx, tiers.length)}`}
                  className={`h-2.5 rounded-full transition-all ${
                    active ? 'w-7 bg-[#4A0E17]' : 'w-2.5 bg-[#D8C4AC] hover:bg-[#B98E89]'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={safeActiveIndex === 0}
              onClick={() => onChangeActiveTierIndex(Math.max(0, safeActiveIndex - 1))}
              className="min-h-[44px] flex-1 sm:flex-initial px-4 py-2 rounded-full border border-[#D8C4AC] bg-white text-xs font-semibold text-[#2D161A] hover:bg-[#F6EFEA] disabled:opacity-40 disabled:cursor-not-allowed transition inline-flex items-center justify-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev Tier</span>
            </button>

            {safeActiveIndex < tiers.length - 1 ? (
              <button
                type="button"
                onClick={() => onChangeActiveTierIndex(safeActiveIndex + 1)}
                className="min-h-[44px] flex-1 sm:flex-initial px-5 py-2 rounded-full bg-[#4A0E17] hover:bg-[#34080C] text-white text-xs font-bold transition inline-flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>Next Tier →</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSummaryOpen(true);
                  summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }}
                className="min-h-[44px] flex-1 sm:flex-initial px-5 py-2 rounded-full bg-[#4A0E17] hover:bg-[#34080C] text-white text-xs font-bold transition inline-flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>View Tier Summary</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* STEP 3 — COLLAPSIBLE TIER SUMMARY & PRICING                           */}
      {/* ===================================================================== */}
      <div
        ref={summaryRef}
        className="rounded-3xl bg-white border border-[#D8C4AC] p-5 sm:p-7 shadow-xs space-y-4"
      >
        <button
          type="button"
          onClick={() => setSummaryOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div>
            <span className="text-[10px] uppercase font-mono tracking-widest text-[#4A0E17] font-semibold block">
              STEP 3
            </span>
            <h3 className="text-xl font-serif font-bold text-[#2D161A]">
              Tiered Cake Summary &amp; Fillings Subtotal
            </h3>
            <p className="text-xs text-[#735659] mt-0.5">
              {tiers.length} Tiers ·{' '}
              {normalizedGlobalShape === 'custom' && customShapeName.trim()
                ? `Custom (${customShapeName.trim()})`
                : TIERED_SHAPES.find((s) => s.id === normalizedGlobalShape)?.label || 'Circle'}{' '}
              · Fillings Add-On: <strong className="text-[#4A0E17]">+₦{totalFillingsSubtotal.toLocaleString()}</strong>
            </p>
          </div>
          <span className="w-9 h-9 rounded-full bg-[#F6EFEA] border border-[#C8A49F] flex items-center justify-center text-[#4A0E17] shrink-0">
            {summaryOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {summaryOpen && (
          <div className="space-y-3 pt-2 border-t border-[#D8C4AC]">
            <div className="space-y-2.5">
              {tiers.map((tier, idx) => {
                const roleLabel = getTierRoleLabel(idx, tiers.length);
                const notation = formatTierSizeNotation(tier, normalizedGlobalShape);
                const fillingObjects = tier.fillings
                  .map((fId) => cakeFillings.find((f) => f.id === fId))
                  .filter(Boolean) as CakeFilling[];
                const extraHalfObj =
                  tier.layers >= 4 && tier.extraHalfFilling
                    ? cakeFillings.find((f) => f.id === tier.extraHalfFilling)
                    : undefined;
                const extraHalfCost = extraHalfObj ? getHalfFillingPrice(extraHalfObj.price) : 0;
                const tierFillSubtotal =
                  fillingObjects.reduce((s, f) => s + (f.price || 0), 0) + extraHalfCost;

                return (
                  <div
                    key={`summary_tier_${tier.tierNumber}`}
                    className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <strong className="font-serif text-sm text-[#2D161A]">
                          {roleLabel}
                        </strong>
                        <span className="font-mono text-[11px] font-bold text-[#4A0E17] bg-white border border-[#C8A49F] rounded-full px-2.5 py-0.5 tabular-nums">
                          {notation}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[11px] font-bold text-[#4A0E17] tabular-nums">
                          {tierFillSubtotal > 0
                            ? `+₦${tierFillSubtotal.toLocaleString()} fillings`
                            : '₦0 fillings'}
                        </span>
                        <button
                          type="button"
                          onClick={() => jumpToTier(idx)}
                          className="text-[11px] font-bold text-[#4A0E17] underline hover:text-[#34080C]"
                        >
                          Edit
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#2D161A]">
                      <span className="text-[#735659] font-medium">Flavours:</span>{' '}
                      {tier.flavors.length > 0 ? (
                        <span className="font-semibold">{tier.flavors.join(', ')}</span>
                      ) : (
                        <span className="font-semibold text-[#4A0E17]">
                          None selected yet — tap Edit to choose
                        </span>
                      )}
                    </p>

                    <p className="text-[11px] text-[#2D161A]">
                      <span className="text-[#735659] font-medium">Fillings:</span>{' '}
                      {fillingObjects.length > 0 || extraHalfObj ? (
                        <span>
                          {[
                            ...fillingObjects.map(
                              (f) => `${f.name} (+₦${f.price.toLocaleString()})`
                            ),
                            ...(extraHalfObj
                              ? [
                                  `${extraHalfObj.name} — Half Filling at Half Price (+₦${extraHalfCost.toLocaleString()})`
                                ]
                              : [])
                          ].join(', ')}
                        </span>
                      ) : (
                        <span className="text-[#735659]">No Filling</span>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#EEE4DA] border border-[#C8A49F] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold text-[#2D161A] block">
                  Tiered Cake Base &amp; Structural Design: Quoted by Chef Mima
                </span>
                <span className="text-[11px] text-[#735659]">
                  Base sponge &amp; tier stacking price is itemized on your bespoke specification sheet after submission.
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                  Fillings Subtotal
                </span>
                <span className="font-mono text-sm font-bold text-[#4A0E17] tabular-nums">
                  {totalFillingsSubtotal > 0 ? `+₦${totalFillingsSubtotal.toLocaleString()}` : '₦0'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
