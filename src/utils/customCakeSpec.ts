import { CAKE_FILLINGS, DEFAULT_ACRYLIC_BOX_PRICES, INITIAL_DECORATIONS } from '../data/initialData';
import {
  BakerySettings,
  CakeFilling,
  CartItem,
  CustomCakeAvailabilitySettings,
  Order,
  SpecificationLineItem,
  SpecialtyDecoration
} from '../types';
import { formatCandleSelectionSummary } from './imageUpload';
import { canAddExtraHalfFilling, getHalfFillingPrice } from './cakeRules';

export interface PricedSpecComponent {
  id: string;
  name: string;
  price: number;
  pricingMode?: 'fixed' | 'sized_box' | 'custom_quote';
}

export interface ExtractedCakeSpecSummary {
  hasCustomCake: boolean;
  customCakeItem?: CartItem;
  bakedGoodsItems: CartItem[];
  categoryHeading: string;
  shapeSizeLabel: string;
  flavors: string[];
  frostingType?: string;
  frostingPrice?: number;
  flavorBreakdown?: PricedSpecComponent[];
  flavorsTotal?: number;
  fillingBreakdown: PricedSpecComponent[];
  fillingsTotal: number;
  decorationBreakdown: PricedSpecComponent[];
  decorationsTotal: number;
}

const capitalizeWord = (val: string): string =>
  val ? val.charAt(0).toUpperCase() + val.slice(1) : '';

export const isCustomQuoteDecoration = (dec?: { id?: string; pricingMode?: string }): boolean => {
  if (!dec) return false;
  if (dec.id === 'decor_acrylic_box' || dec.pricingMode === 'sized_box') return false;
  if (dec.pricingMode === 'fixed') return false;
  return true;
};

export const getAcrylicBoxLookupKey = (item: CartItem): string => {
  const cfg = item.customCakeConfig;
  if (!cfg) return 'Round / Square 6"';
  if (cfg.cakeType === 'bento') {
    return `Bento ${cfg.inches === 5 ? '5" Box' : '4" Mini Box'}`;
  }
  if (cfg.cakeType === 'bento_combo') {
    return 'Bento + Cupcakes Combo';
  }
  if (cfg.shape === 'rectangle' && cfg.rectLength) {
    const maxDim = Math.min(10, Math.max(cfg.rectWidth || 6, cfg.rectLength));
    return `Round / Square ${maxDim}"`;
  }
  return `Round / Square ${cfg.inches || 6}"`;
};

const parseFieldFromDetails = (details: string, prefix: string): string => {
  const lines = (details || '').split('\n');
  const match = lines.find((line) => line.trim().toLowerCase().startsWith(prefix.toLowerCase()));
  if (!match) return '';
  return match.slice(match.indexOf(':') + 1).trim();
};

export const extractCakeSpecSummary = (
  order: Order,
  cakeFillings: CakeFilling[] = CAKE_FILLINGS,
  decorations: SpecialtyDecoration[] = INITIAL_DECORATIONS,
  acrylicBoxPrices: Record<string, number> = DEFAULT_ACRYLIC_BOX_PRICES,
  customCakeAvailability?: CustomCakeAvailabilitySettings
): ExtractedCakeSpecSummary => {
  const customCakeItem = order.items.find(
    (item) => item.type === 'custom_cake' || Boolean(item.customCakeConfig)
  );
  const bakedGoodsItems = order.items.filter((item) => item !== customCakeItem);

  if (!customCakeItem) {
    return {
      hasCustomCake: false,
      bakedGoodsItems,
      categoryHeading: 'Baked Goods Order Specifications',
      shapeSizeLabel: '',
      flavors: [],
      fillingBreakdown: [],
      fillingsTotal: 0,
      decorationBreakdown: [],
      decorationsTotal: 0
    };
  }

  const cfg = customCakeItem.customCakeConfig;
  const detailsText = customCakeItem.details || '';

  const categoryHeading =
    cfg?.cakeType === 'bento'
      ? 'Custom Bento Cake Specifications'
      : cfg?.cakeType === 'bento_combo'
      ? 'Custom Bento Combo Specifications'
      : cfg?.cakeType === 'tiered'
      ? 'Custom Tiered Cake Specifications'
      : cfg?.cakeType === 'layered'
      ? 'Custom Layered Cake Specifications'
      : `${customCakeItem.name} Specifications`;

  let shapeSizeLabel = '';
  if (cfg) {
    const rawShape =
      cfg.shape === 'custom' && cfg.customShapeName?.trim()
        ? cfg.customShapeName.trim()
        : capitalizeWord(cfg.shape || 'circle');
    if (cfg.cakeType === 'tiered' && cfg.tiers?.length) {
      const perTierSizes = cfg.tiers.map((t, idx) => {
        const roleTag = idx === 0 ? 'Bottom' : idx === cfg.tiers!.length - 1 ? 'Top' : `Tier ${t.tierNumber}`;
        const sz =
          cfg.shape === 'rectangle' && t.rectWidth && t.rectLength
            ? `${t.rectWidth}×${t.rectLength}"${t.layers}`
            : `${t.inches}"${t.layers}`;
        return `Tier ${t.tierNumber} (${roleTag}): size ${sz}`;
      });
      shapeSizeLabel = `${rawShape}, ${cfg.tiers.length} Tiers (${perTierSizes.join(' · ')})`;
    } else {
      const sizeNotation =
        cfg.shape === 'rectangle' && cfg.rectWidth && cfg.rectLength
          ? `${cfg.rectWidth}×${cfg.rectLength}"${cfg.layers}`
          : `${cfg.inches}"${cfg.layers}`;
      shapeSizeLabel = `${rawShape}, size ${sizeNotation}`;
    }
  } else {
    const parsedSize = parseFieldFromDetails(detailsText, 'Size:');
    if (parsedSize) {
      shapeSizeLabel = `Size ${parsedSize}`;
    }
  }

  const flavors =
    cfg?.cakeType === 'tiered' && cfg.tiers?.length
      ? Array.from(new Set(cfg.tiers.flatMap((t) => t.flavors)))
      : cfg?.flavors?.length
      ? cfg.flavors
      : parseFieldFromDetails(detailsText, 'Flavors:')
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s && s.toLowerCase() !== 'none');

  const frostingType =
    cfg?.frostingType || parseFieldFromDetails(detailsText, 'Frosting:') || undefined;

  const allFillingsCatalog = cakeFillings.length > 0 ? cakeFillings : CAKE_FILLINGS;
  const allDecorCatalog = decorations.length > 0 ? decorations : INITIAL_DECORATIONS;

  // Resolve fillings by ID first (per-tier for tiered cakes), else parse names from details
  const fillingBreakdown: PricedSpecComponent[] = [];
  if (cfg?.cakeType === 'tiered' && cfg.tiers?.length) {
    cfg.tiers.forEach((tier, idx) => {
      const tierLbl =
        idx === 0
          ? 'Tier 1 (Bottom)'
          : idx === cfg.tiers!.length - 1
          ? `Tier ${tier.tierNumber} (Top)`
          : `Tier ${tier.tierNumber}`;
      (tier.fillings || []).forEach((fIdOrName) => {
        const matched =
          allFillingsCatalog.find((f) => f.id === fIdOrName) ||
          CAKE_FILLINGS.find((f) => f.id === fIdOrName) ||
          allFillingsCatalog.find((f) => f.name.toLowerCase() === fIdOrName.toLowerCase());
        fillingBreakdown.push({
          id: `${tier.tierNumber}_${matched?.id || fIdOrName}`,
          name: `${tierLbl}: ${matched?.name || fIdOrName}`,
          price: matched?.price || 0
        });
      });
      if (tier.layers >= 4 && tier.extraHalfFilling) {
        const halfMatched =
          allFillingsCatalog.find((f) => f.id === tier.extraHalfFilling) ||
          CAKE_FILLINGS.find((f) => f.id === tier.extraHalfFilling) ||
          allFillingsCatalog.find(
            (f) => f.name.toLowerCase() === tier.extraHalfFilling!.toLowerCase()
          );
        const halfPrice = getHalfFillingPrice(halfMatched?.price || 0);
        fillingBreakdown.push({
          id: `${tier.tierNumber}_half_${halfMatched?.id || tier.extraHalfFilling}`,
          name: `${tierLbl}: ${halfMatched?.name || tier.extraHalfFilling} (Half Filling · Half Price)`,
          price: halfPrice
        });
      }
    });
  } else if (cfg && (cfg.fillings?.length || cfg.extraHalfFilling)) {
    (cfg.fillings || []).forEach((fIdOrName) => {
      const matched =
        allFillingsCatalog.find((f) => f.id === fIdOrName) ||
        CAKE_FILLINGS.find((f) => f.id === fIdOrName) ||
        allFillingsCatalog.find((f) => f.name.toLowerCase() === fIdOrName.toLowerCase());
      fillingBreakdown.push({
        id: matched?.id || fIdOrName,
        name: matched?.name || fIdOrName,
        price: matched?.price || 0
      });
    });
    if (cfg.extraHalfFilling && canAddExtraHalfFilling(cfg.cakeType, cfg.layers)) {
      const halfMatched =
        allFillingsCatalog.find((f) => f.id === cfg.extraHalfFilling) ||
        CAKE_FILLINGS.find((f) => f.id === cfg.extraHalfFilling) ||
        allFillingsCatalog.find(
          (f) => f.name.toLowerCase() === cfg.extraHalfFilling!.toLowerCase()
        );
      fillingBreakdown.push({
        id: `half_${halfMatched?.id || cfg.extraHalfFilling}`,
        name: `${halfMatched?.name || cfg.extraHalfFilling} (Half Filling · Half Price)`,
        price: getHalfFillingPrice(halfMatched?.price || 0)
      });
    }
  } else {
    const parsedFillings = parseFieldFromDetails(detailsText, 'Fillings:');
    if (parsedFillings && parsedFillings.toLowerCase() !== 'none') {
      parsedFillings
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((fName) => {
          const matched =
            allFillingsCatalog.find((f) => f.name.toLowerCase() === fName.toLowerCase()) ||
            CAKE_FILLINGS.find((f) => f.name.toLowerCase() === fName.toLowerCase());
          fillingBreakdown.push({
            id: matched?.id || fName,
            name: matched?.name || fName,
            price: matched?.price || 0
          });
        });
    }
  }

  // Resolve specialty decorations by ID first, else parse names from details
  const decorationBreakdown: PricedSpecComponent[] = [];
  const acrylicKey = getAcrylicBoxLookupKey(customCakeItem);
  const resolveDecorPrice = (dIdOrName: string): PricedSpecComponent => {
    const matched =
      allDecorCatalog.find((d) => d.id === dIdOrName) ||
      INITIAL_DECORATIONS.find((d) => d.id === dIdOrName) ||
      allDecorCatalog.find((d) => d.name.toLowerCase() === dIdOrName.toLowerCase()) ||
      INITIAL_DECORATIONS.find((d) => d.name.toLowerCase() === dIdOrName.toLowerCase());

    if (!matched) {
      return { id: dIdOrName, name: dIdOrName, price: 0, pricingMode: 'fixed' };
    }

    const isAcrylic = matched.id === 'decor_acrylic_box';
    const isCustomQuote = isCustomQuoteDecoration(matched);
    const price = isAcrylic
      ? acrylicBoxPrices[acrylicKey] ?? DEFAULT_ACRYLIC_BOX_PRICES[acrylicKey] ?? matched.price
      : isCustomQuote
      ? Math.max(0, matched.price || 0)
      : matched.price;

    let displayName = isAcrylic ? `${matched.name} (${acrylicKey})` : matched.name;
    if (matched.id === 'decor_candles' && cfg?.candleSelection) {
      const candleText = formatCandleSelectionSummary(cfg.candleSelection);
      if (candleText) {
        displayName = `${matched.name} (${candleText})`;
      }
    }

    return {
      id: matched.id,
      name: displayName,
      price,
      pricingMode: isAcrylic ? 'sized_box' : isCustomQuote ? 'custom_quote' : 'fixed'
    };
  };

  if (cfg?.decorations?.length) {
    cfg.decorations.forEach((dId) => {
      decorationBreakdown.push(resolveDecorPrice(dId));
    });
  } else {
    const parsedDecor = parseFieldFromDetails(detailsText, 'Specialty decorations:');
    if (parsedDecor && parsedDecor.toLowerCase() !== 'none') {
      parsedDecor
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((dName) => {
          decorationBreakdown.push(resolveDecorPrice(dName));
        });
    }
  }

  const fillingsTotal = fillingBreakdown.reduce((sum, f) => sum + (f.price || 0), 0);
  const decorationsTotal = decorationBreakdown.reduce((sum, d) => sum + (d.price || 0), 0);
  const flavorBreakdown: PricedSpecComponent[] = [];
  const flavorsTotal = 0;
  const frostingPrice = frostingType
    ? Math.max(0, customCakeAvailability?.frostingPrices?.[frostingType] ?? 0)
    : 0;

  return {
    hasCustomCake: true,
    customCakeItem,
    bakedGoodsItems,
    categoryHeading,
    shapeSizeLabel,
    flavors,
    frostingType,
    frostingPrice,
    flavorBreakdown,
    flavorsTotal,
    fillingBreakdown,
    fillingsTotal,
    decorationBreakdown,
    decorationsTotal
  };
};

export const buildDefaultCustomSpecLines = (
  order: Order,
  cakeFillings: CakeFilling[] = CAKE_FILLINGS,
  decorations: SpecialtyDecoration[] = INITIAL_DECORATIONS,
  acrylicBoxPrices: Record<string, number> = DEFAULT_ACRYLIC_BOX_PRICES,
  overrideBaseCost?: number,
  customCakeAvailability?: CustomCakeAvailabilitySettings
): { lines: SpecificationLineItem[]; baseCost: number; summary: ExtractedCakeSpecSummary } => {
  const summary = extractCakeSpecSummary(
    order,
    cakeFillings,
    decorations,
    acrylicBoxPrices,
    customCakeAvailability
  );

  if (!summary.hasCustomCake || !summary.customCakeItem) {
    const lines: SpecificationLineItem[] = order.items.map((item, idx) => ({
      id: `line_init_${item.id}_${idx}`,
      description: `${item.quantity} × ${item.name}${item.unitPrice === 0 ? ' (Chef Bespoke Quote)' : ''}`,
      amount: item.unitPrice > 0 ? item.unitPrice * item.quantity : 0
    }));
    return { lines, baseCost: lines[0]?.amount || 0, summary };
  }

  const customItem = summary.customCakeItem;
  const qtyPrefix = customItem.quantity > 1 ? `${customItem.quantity} × ` : '';
  const initialBaseCost =
    overrideBaseCost !== undefined
      ? Math.max(0, overrideBaseCost)
      : customItem.unitPrice > 0
      ? customItem.unitPrice * customItem.quantity
      : 0;

  const flavorText =
    summary.flavors.length > 0 ? summary.flavors.join(', ') : customItem.name;
  const shapePrefix = summary.shapeSizeLabel ? `${summary.shapeSizeLabel} · ` : '';

  const lines: SpecificationLineItem[] = [
    {
      id: `line_flavors_base_${customItem.id}`,
      description: `${qtyPrefix}${shapePrefix}Flavors: ${flavorText}`,
      amount: initialBaseCost
    }
  ];


  if (summary.frostingType && summary.frostingPrice && summary.frostingPrice > 0) {
    lines.push({
      id: `line_frosting_${customItem.id}`,
      description: `Frosting - ${summary.frostingType}`,
      amount: summary.frostingPrice * (customItem.quantity || 1)
    });
  }

  if (summary.fillingBreakdown.length > 0) {
    const fillingsDesc = summary.fillingBreakdown
      .map((f) => `${f.name} (₦${f.price.toLocaleString()})`)
      .join(', ');
    lines.push({
      id: `line_fillings_${customItem.id}`,
      description: `Fillings - ${fillingsDesc}`,
      amount: summary.fillingsTotal * (customItem.quantity || 1)
    });
  }

  const pricedDecorations = summary.decorationBreakdown.filter(
    (d) => d.pricingMode !== 'custom_quote' || d.price > 0
  );
  const customQuoteDecorations = summary.decorationBreakdown.filter(
    (d) => d.pricingMode === 'custom_quote' && d.price === 0
  );

  if (pricedDecorations.length > 0) {
    const decorDesc = pricedDecorations
      .map((d) => `${d.name} (₦${d.price.toLocaleString()})`)
      .join(', ');
    const pricedTotal = pricedDecorations.reduce((s, d) => s + (d.price || 0), 0);
    lines.push({
      id: `line_decor_${customItem.id}`,
      description: `Specialty decorations - ${decorDesc}`,
      amount: pricedTotal * (customItem.quantity || 1)
    });
  }

  customQuoteDecorations.forEach((d, idx) => {
    lines.push({
      id: `line_decor_quote_${d.id}_${idx}`,
      description: `${d.name} (Quoted by size, complexity & quantity)`,
      amount: 0
    });
  });

  summary.bakedGoodsItems.forEach((item, idx) => {
    lines.push({
      id: `line_baked_${item.id}_${idx}`,
      description: `${item.quantity} × ${item.name}`,
      amount: item.unitPrice > 0 ? item.unitPrice * item.quantity : 0
    });
  });

  return { lines, baseCost: initialBaseCost, summary };
};

export const buildFormattedSpecShareText = (params: {
  order: Order;
  summary: ExtractedCakeSpecSummary;
  specLines: SpecificationLineItem[];
  specTotal: number;
  deliveryFee: number;
  bakerySettings: BakerySettings;
  clientNotes?: string;
}): string => {
  const { order, summary, specLines, specTotal, deliveryFee, bakerySettings, clientNotes } = params;
  const rushFee = order.rushFee || 0;
  const grandTotal = specTotal + rushFee + deliveryFee;

  const lines: string[] = [
    `${bakerySettings.bakeryName.toUpperCase()} · ORDER SPECIFICATION`,
    `Order Ref: ${order.orderNumber}`,
    `Client: ${order.customerName}`,
    ''
  ];

  if (summary.hasCustomCake) {
    lines.push(summary.categoryHeading);
    if (summary.shapeSizeLabel) lines.push(summary.shapeSizeLabel);
  }

  specLines.forEach((line) => {
    lines.push(`• ${line.description} — ₦${(line.amount || 0).toLocaleString()}`);
  });

  if (rushFee > 0) {
    lines.push(`• Express 24h Priority Rush — ₦${rushFee.toLocaleString()}`);
  }

  if (order.fulfillmentMethod === 'pickup') {
    lines.push('• Pickup: ₦0 (Studio Pickup)');
  } else if (deliveryFee > 0) {
    lines.push(`• Dispatch Delivery Fee: ₦${deliveryFee.toLocaleString()}`);
  } else {
    lines.push('• Dispatch Delivery Fee: ₦0 (Courier service charge depends on client upon dispatch)');
  }

  lines.push('');
  lines.push(`Total Cake / Spec Cost: ₦${grandTotal.toLocaleString()}`);

  if (clientNotes?.trim()) {
    lines.push(`Chef's Note: ${clientNotes.trim()}`);
  }

  lines.push('');
  lines.push(
    `Track & Confirm online or message back with your choice! — Chef Mima (${bakerySettings.bakeryName})`
  );

  return lines.join('\n');
};
