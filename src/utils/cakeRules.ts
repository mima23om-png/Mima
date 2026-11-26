export type CakeBuilderCategory = 'bento' | 'bento_combo' | 'layered' | 'tiered';

/**
 * Layer-to-flavour allowance for Layered & Tiered cakes:
 * - 1 layer  -> 1 flavour
 * - 2 layers -> 2 flavours
 * - 3 layers -> 3 flavours
 * - 4 layers -> 4 flavours
 * - 5-6 layers -> up to 5 flavours
 */
export const getLayeredOrTieredFlavourLimit = (layers: number): number => {
  if (layers <= 1) return 1;
  if (layers === 2) return 2;
  if (layers === 3) return 3;
  if (layers === 4) return 4;
  return 5;
};

/**
 * Layer-to-filling allowance for Layered & Tiered cakes:
 * - 1 layer  -> 0 fillings (no filling)
 * - 2 layers -> 1 filling
 * - 3 layers -> 2 fillings
 * - 4 layers -> 3 fillings (+ optional 1 extra half filling at half price)
 * - 5-6 layers -> 4 fillings (+ optional 1 extra half filling at half price)
 */
export const getLayeredOrTieredFillingLimit = (layers: number): number => {
  if (layers <= 1) return 0;
  if (layers === 2) return 1;
  if (layers === 3) return 2;
  if (layers === 4) return 3;
  return 4;
};

export const canAddExtraHalfFilling = (
  cakeType: CakeBuilderCategory,
  layers: number
): boolean => (cakeType === 'layered' || cakeType === 'tiered') && layers >= 4;

export const getHalfFillingPrice = (fullPrice: number): number =>
  Math.round((fullPrice || 0) / 2);

export const getMaxFlavorsForCategory = (
  cakeType: CakeBuilderCategory,
  layers: number
): number => {
  if (cakeType === 'bento') return Math.min(3, Math.max(1, layers));
  if (cakeType === 'bento_combo') return Math.min(2, Math.max(1, layers));
  return getLayeredOrTieredFlavourLimit(layers);
};

export const getMaxFillingsForCategory = (
  cakeType: CakeBuilderCategory,
  layers: number
): number => {
  if (layers <= 1) return 0;
  if (cakeType === 'bento') return 3;
  if (cakeType === 'bento_combo') return 1;
  return getLayeredOrTieredFillingLimit(layers);
};

export const LAYERED_CAKE_RULE_ITEMS: { layersLabel: string; summary: string }[] = [
  { layersLabel: '1 Layer', summary: '1 cake flavour · No filling (sponge only)' },
  { layersLabel: '2 Layers', summary: 'Up to 2 cake flavours · 1 interior filling' },
  { layersLabel: '3 Layers', summary: 'Up to 3 cake flavours · 2 interior fillings' },
  {
    layersLabel: '4 Layers',
    summary: 'Up to 4 cake flavours · 3 interior fillings (+ optional 1 extra half filling at half price)'
  },
  {
    layersLabel: '5–6 Layers',
    summary: 'Up to 5 cake flavours · 4 interior fillings (+ optional 1 extra half filling at half price)'
  }
];

export const TIERED_CAKE_RULE_ITEMS: { layersLabel: string; summary: string }[] = [
  { layersLabel: '2 Layers', summary: 'Up to 2 cake flavours · 1 interior filling' },
  { layersLabel: '3 Layers', summary: 'Up to 3 cake flavours · 2 interior fillings' },
  {
    layersLabel: '4 Layers',
    summary: 'Up to 4 cake flavours · 3 interior fillings (+ optional 1 extra half filling at half price)'
  },
  {
    layersLabel: '5–6 Layers',
    summary: 'Up to 5 cake flavours · 4 interior fillings (+ optional 1 extra half filling at half price)'
  }
];

export const getMatchedBestPairings = (
  selectedFlavors: string[],
  pairingFlavors?: string[]
): string[] => {
  if (!pairingFlavors || pairingFlavors.length === 0 || selectedFlavors.length === 0) return [];
  return pairingFlavors.filter((bp) => {
    const lowerBp = bp.toLowerCase();
    return selectedFlavors.some((selFl) => {
      const lowerSel = selFl.toLowerCase();
      return lowerSel === lowerBp || lowerSel.includes(lowerBp);
    });
  });
};

export const flavorMatchesBestPairing = (
  selectedFlavors: string[],
  pairingFlavors?: string[]
): boolean => getMatchedBestPairings(selectedFlavors, pairingFlavors).length > 0;

