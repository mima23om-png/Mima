import {
  BANANA_BREAD_FLAVORS,
  CAKE_FILLINGS,
  CAKE_SLICE_FLAVORS,
  CAKE_TUB_FLAVORS,
  INITIAL_DECORATIONS,
  INITIAL_MENU_ITEMS,
  PEPPERED_PROTEIN_ITEMS,
  SMALL_CHOPS_SIZES
} from '../data/initialData';
import {
  BakerySettings,
  CakeFilling,
  CartItem,
  InvoiceStage,
  MenuItem,
  Order,
  OrderSpecification,
  SpecialtyDecoration
} from '../types';
import { getOrderPaymentBreakdown, OrderPaymentBreakdown } from './paymentSchedule';
import { extractItemInspoPhotos, formatCandleSelectionSummary } from './imageUpload';
import {
  canAddExtraHalfFilling,
  getHalfFillingPrice
} from './cakeRules';
import { formatPlainColorPalette, sanitizeColorString } from './colorParser';

export interface BakedGoodBaseRow {
  description: string;
  quantity: number;
  unitAmount: number;
  amount: number;
}

export interface BakedGoodFlavorEntry {
  name: string;
  extraAmount?: number;
  thirdFlavorCharge?: number;
}

export interface BakedGoodFillingRow {
  name: string;
  quantity: number;
  unitAmount: number;
  amount: number;
}

export interface BakedGoodExtraEntry {
  name: string;
  quantity?: number;
  amount?: number;
  note?: string;
}

export interface BakedGoodInvoiceSection {
  id: string;
  productName: string;
  baseRows: BakedGoodBaseRow[];
  flavorsTitle: 'Flavours' | 'Flavour';
  flavors: BakedGoodFlavorEntry[];
  fillings: BakedGoodFillingRow[];
  extras: BakedGoodExtraEntry[];
  frosting?: string;
  colorTheme?: string;
  notes?: string;
  itemTotal: number;
}

export interface CustomCakeDetailRow {
  spec: string;
  selection: string;
}

export interface CustomCakeCostRow {
  description: string;
  amount: number;
  note?: string;
}

export interface CustomCakeBreakdownItem {
  name: string;
  quantity: number;
  unitAmount: number;
  amount: number;
  isQuotedPending?: boolean;
}

export interface CustomCakeCostStructure {
  cake: {
    shape: string;
    size: string;
    quantity: number;
    flavorsText: string;
    unitAmount: number;
    amount: number;
    subtotal: number;
  };
  fillings: {
    rows: CustomCakeBreakdownItem[];
    subtotal: number;
  };
  decorations: {
    rows: CustomCakeBreakdownItem[];
    subtotal: number;
  };
  extraRows: CustomCakeBreakdownItem[];
  totalQuantity: number;
  totalAmount: number;
}

export interface CustomCakeTierConfigCard {
  title: string;
  shape: string;
  dimensions: string;
  notation: string;
  layersLabel: string;
  flavors: string[];
}

export interface CustomCakeTierFillingCostRow {
  name: string;
  amount: number;
  isHalf?: boolean;
}

export interface CustomCakeTierFillingCostGroup {
  groupTitle: string;
  rows: CustomCakeTierFillingCostRow[];
  subtotal: number;
}

export interface CustomCakePricingSummary {
  baseCakePrice: number;
  interiorFillingsTotal: number;
  specialtyDecorationsTotal: number;
  additionalExtrasTotal: number;
  bakedGoodsTotal: number;
  rushFee: number;
  deliveryFee: number;
  discountsTotal: number;
  finalQuotation: number;
}

export interface CustomCakeInvoiceSection {
  id: string;
  cakeName: string;
  configSectionTitle: string;
  orderQuantityLabel: string;
  detailsRows: CustomCakeDetailRow[];
  tierConfigs: CustomCakeTierConfigCard[];
  interiorFillings: string[];
  tierFillingsCostGroups: CustomCakeTierFillingCostGroup[];
  totalFillingsAmount: number;
  frostingAndColors: string[];
  finishesAndPackaging: string[];
  designDirection?: string;
  inscription?: string;
  specialNotes?: string;
  hasReferencePhoto: boolean;
  costBreakdownRows: CustomCakeCostRow[];
  costStructure?: CustomCakeCostStructure;
  pricingSummary: CustomCakePricingSummary;
  customCakeSubtotal: number;
}

export interface InvoiceFulfillmentConfirmation {
  statusHeadline: string;
  confirmationLine: string;
  pickupCode?: string;
  pickupCodeUsed?: boolean;
  courierNote?: string;
}

export interface StructuredInvoiceViewModel {
  breakdown: OrderPaymentBreakdown;
  docRef: string;
  issuedDateFormatted: string;
  scheduledDateFormatted: string;
  scheduledDateAndTimeLabel: string;
  timeWindowLabel: string;
  bakedGoodsSections: BakedGoodInvoiceSection[];
  customCakeSections: CustomCakeInvoiceSection[];
  orderLevelExtras: { name: string; amount: number }[];
  fulfillmentConfirmation: InvoiceFulfillmentConfirmation;
  thankYouHeading: string;
  thankYouSignature: string;
  thankYouMessage: string;
}

export const DELIVERY_WINDOW_LABELS_READABLE: Record<string, string> = {
  morning: 'Morning (9:00 AM – 11:30 AM)',
  midday: 'Midday (12:30 PM – 3:00 PM)',
  afternoon: 'Midday (12:30 PM – 3:00 PM)',
  evening: 'Evening (4:30 PM – 7:00 PM)',
  custom: 'Custom Time'
};

export const formatInvoiceCurrency = (amount: number, includeDecimals = false): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₦${safe.toLocaleString('en-NG', {
    minimumFractionDigits: includeDecimals ? 2 : 0,
    maximumFractionDigits: 2
  })}`;
};

export const formatInvoiceNgn = (amount: number, showDecimalsWhenZero = false): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasCents = Math.abs(safe - Math.round(safe)) > 0.001;
  const useDecimals = hasCents || (showDecimalsWhenZero && safe === 0);
  return `₦${safe.toLocaleString('en-NG', {
    minimumFractionDigits: useDecimals ? 2 : 0,
    maximumFractionDigits: 2
  })}`;
};

const parseCurrencyInt = (raw?: string): number => {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : 0;
};

const extractFieldAfterPrefix = (details: string, prefixRegex: RegExp): string => {
  const parts = details.split(/\s*·\s*|\n/);
  for (const part of parts) {
    const trimmed = part.trim();
    const match = trimmed.match(prefixRegex);
    if (match) {
      return trimmed.slice(match[0].length).trim();
    }
  }
  return '';
};

const capitalize = (val: string): string =>
  val ? val.charAt(0).toUpperCase() + val.slice(1) : '';

const formatHumanDate = (rawDate: string, includeWeekday = false): string => {
  if (!rawDate) return '';
  try {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', {
        ...(includeWeekday ? { weekday: 'short' } : {}),
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    }
  } catch {
    // Fallback
  }
  return rawDate;
};

const buildCupcakeSection = (
  item: CartItem,
  menuCatalog: MenuItem[],
  fillingCatalog: CakeFilling[]
): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;

  if (item.invoiceMeta) {
    const meta = item.invoiceMeta;
    const flavors: BakedGoodFlavorEntry[] = (meta.flavors || []).map((f, idx, arr) => {
      const isThird = Boolean(
        f.isThirdFlavor ||
          (idx === 2 && (meta.thirdFlavorFee || 0) > 0 && idx === arr.length - 1)
      );
      return {
        name: f.name,
        extraAmount: !isThird && f.extraAmount && f.extraAmount > 0 ? f.extraAmount * qty : undefined,
        thirdFlavorCharge:
          isThird && meta.thirdFlavorFee && meta.thirdFlavorFee > 0
            ? meta.thirdFlavorFee * qty
            : undefined
      };
    });
    const fillings: BakedGoodFillingRow[] = (meta.fillings || []).map((f) => {
      const fQty = (f.quantity || 1) * qty;
      const fSub = (f.totalAmount || f.unitAmount * (f.quantity || 1)) * qty;
      const fUnit = f.unitAmount || (fQty > 0 ? Math.round(fSub / fQty) : fSub);
      return {
        name: f.name,
        quantity: fQty,
        unitAmount: fUnit,
        amount: fSub
      };
    });
    const extras: BakedGoodExtraEntry[] = (meta.extras || []).map((ex) => ({
      name: ex.name,
      quantity: ex.quantity ? ex.quantity * qty : undefined,
      amount: ex.amount ? ex.amount * qty : undefined,
      note: ex.note
    }));
    const knownExtrasSum =
      fillings.reduce((s, r) => s + r.amount, 0) +
      flavors.reduce((s, f) => s + (f.extraAmount || 0) + (f.thirdFlavorCharge || 0), 0) +
      extras.reduce((s, e) => s + (e.amount || 0), 0);
    const calculatedBase = Math.max(0, itemTotal - knownExtrasSum);
    const baseAmount =
      meta.baseUnitAmount !== undefined &&
      Math.abs(meta.baseUnitAmount * qty + knownExtrasSum - itemTotal) <= 1
        ? meta.baseUnitAmount * qty
        : calculatedBase;
    const baseUnitAmount = qty > 0 ? Math.round(baseAmount / qty) : baseAmount;

    return {
      id: item.id,
      productName: item.name,
      baseRows: [
        {
          description: meta.baseDescription || item.name,
          quantity: qty,
          unitAmount: baseUnitAmount,
          amount: baseAmount
        }
      ],
      flavorsTitle: flavors.length === 1 ? 'Flavour' : 'Flavours',
      flavors,
      fillings,
      extras,
      frosting: meta.frosting,
      colorTheme: sanitizeColorString(meta.colorTheme) || undefined,
      itemTotal
    };
  }

  // Legacy string parser for Gourmet Cupcakes
  const details = item.details || '';
  const sizeMatch = details.match(/(Mini Size|Big Size)/i);
  const packMatch = details.match(/Pack of (\d+)/i);
  const sizeLabel = sizeMatch ? capitalize(sizeMatch[1]) : '';
  const packSize = packMatch ? parseInt(packMatch[1], 10) : 6;
  const packFactor = packSize >= 12 ? Math.round(packSize / 6) : 1;

  const baseDescParts = [
    sizeLabel || undefined,
    packMatch ? `Pack of ${packSize}` : undefined
  ].filter(Boolean);
  const baseDescription = baseDescParts.length > 0 ? baseDescParts.join(' – ') : item.name;

  // Flavors + optional 3rd flavor fee
  const rawFlavorsField = extractFieldAfterPrefix(details, /^Flavors?\s*(?:\(\d+\))?:\s*/i);
  const thirdFeeMatch = rawFlavorsField.match(/\(Includes\s*\+₦?([\d,]+)\s*3rd\s*flavor\s*fee\)/i);
  const parsedThirdFlavorFee = thirdFeeMatch ? parseCurrencyInt(thirdFeeMatch[1]) : 0;
  const cleanedFlavorStr = rawFlavorsField
    .replace(/\(Includes[^)]*\)/gi, '')
    .trim();
  const flavorNames = cleanedFlavorStr
    ? cleanedFlavorStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // Fillings + parsed cost
  const rawFillingsField = extractFieldAfterPrefix(
    details,
    /^Fillings?\s*(?:\(\d+\s*\/\s*\d+\))?:\s*/i
  );
  const parsedFillings: BakedGoodFillingRow[] = [];
  let fillingsUnitTotal = 0;

  if (rawFillingsField && !/^unfilled$/i.test(rawFillingsField) && !/^none$/i.test(rawFillingsField)) {
    const costMatch = rawFillingsField.match(/\(\+₦?([\d,]+)\)\s*$/);
    const parsedFillingsFeeTotal = costMatch ? parseCurrencyInt(costMatch[1]) : 0;
    const fillingNamesOnly = rawFillingsField.replace(/\(\+₦?[\d,]+\)\s*$/, '').trim();
    const fillingParts = fillingNamesOnly
      .split(/\s*\+\s*|\s*,\s*/)
      .map((s) => s.trim())
      .filter(Boolean);

    const resolvedCatalogAmounts = fillingParts.map((name) => {
      const matched =
        fillingCatalog.find((f) => f.name.toLowerCase() === name.toLowerCase()) ||
        CAKE_FILLINGS.find((f) => f.name.toLowerCase() === name.toLowerCase());
      const unitAmt = Math.round((matched?.price || 1500) * packFactor);
      return { name: matched?.name || name, unitAmt };
    });

    const catalogSum = resolvedCatalogAmounts.reduce((s, r) => s + r.unitAmt, 0);
    if (parsedFillingsFeeTotal > 0 && catalogSum > 0 && parsedFillingsFeeTotal !== catalogSum) {
      // Proportionally align to exact historical fillings charge recorded in details
      let running = 0;
      resolvedCatalogAmounts.forEach((r, idx) => {
        const amt =
          idx === resolvedCatalogAmounts.length - 1
            ? Math.max(0, parsedFillingsFeeTotal - running)
            : Math.round((r.unitAmt / catalogSum) * parsedFillingsFeeTotal);
        running += amt;
        const fQty = packFactor * qty;
        const fSub = amt * qty;
        parsedFillings.push({
          name: r.name,
          quantity: fQty,
          unitAmount: fQty > 0 ? Math.round(fSub / fQty) : fSub,
          amount: fSub
        });
      });
      fillingsUnitTotal = parsedFillingsFeeTotal;
    } else {
      resolvedCatalogAmounts.forEach((r) => {
        const fQty = packFactor * qty;
        const fSub = r.unitAmt * qty;
        parsedFillings.push({
          name: r.name,
          quantity: fQty,
          unitAmount: fQty > 0 ? Math.round(fSub / fQty) : fSub,
          amount: fSub
        });
      });
      fillingsUnitTotal = catalogSum;
    }
  }

  // Resolve flavor surcharges only when they fit cleanly alongside catalog base
  const cupMenu =
    menuCatalog.find((m) => m.id === 'item_cupcakes') ||
    INITIAL_MENU_ITEMS.find((m) => m.id === 'item_cupcakes');
  const candidateSurcharges = flavorNames.map((fl, idx) =>
    idx >= 2 && parsedThirdFlavorFee > 0 ? 0 : cupMenu?.priceMatrix?.[`flavor_${fl}`] ?? 0
  );
  const candidateSurchargeSum = candidateSurcharges.reduce((s, n) => s + n, 0);
  const remainingAfterFillingsAndThird = Math.max(
    0,
    (item.unitPrice || 0) - fillingsUnitTotal - parsedThirdFlavorFee
  );

  const catalogBaseKey =
    sizeLabel && packSize ? `${sizeLabel} · ${packSize}` : '';
  const expectedCatalogBase = catalogBaseKey
    ? cupMenu?.priceMatrix?.[catalogBaseKey]
    : undefined;

  const useFlavorSurcharges =
    candidateSurchargeSum > 0 &&
    remainingAfterFillingsAndThird >= candidateSurchargeSum + (expectedCatalogBase ? expectedCatalogBase * 0.5 : 2000);

  const flavorSurchargeAppliedSum = useFlavorSurcharges ? candidateSurchargeSum : 0;
  const baseUnitAmount = Math.max(0, remainingAfterFillingsAndThird - flavorSurchargeAppliedSum);

  const flavors: BakedGoodFlavorEntry[] = flavorNames.map((name, idx) => ({
    name,
    extraAmount:
      useFlavorSurcharges && candidateSurcharges[idx] > 0 && !(idx >= 2 && parsedThirdFlavorFee > 0)
        ? candidateSurcharges[idx] * qty
        : undefined,
    thirdFlavorCharge:
      idx === flavorNames.length - 1 && parsedThirdFlavorFee > 0
        ? parsedThirdFlavorFee * qty
        : undefined
  }));

  const frosting = extractFieldAfterPrefix(details, /^Frosting:\s*/i) || undefined;
  const rawColorTheme = extractFieldAfterPrefix(details, /^Colou?r Theme:\s*/i);
  const colorTheme = sanitizeColorString(rawColorTheme) || undefined;
  const rawExtraNotes = extractFieldAfterPrefix(details, /^Extra Custom Requests:\s*/i);
  const cleanExtraNotes = rawExtraNotes
    ? rawExtraNotes.replace(/\(extra fees confirmed by baker\)/i, '').replace(/^"|"$/g, '').trim()
    : '';

  const extras: BakedGoodExtraEntry[] = cleanExtraNotes
    ? [{ name: 'Custom Request Note', note: cleanExtraNotes }]
    : [];

  return {
    id: item.id,
    productName: item.name,
    baseRows: [
      {
        description: baseDescription,
        quantity: qty,
        unitAmount: baseUnitAmount,
        amount: baseUnitAmount * qty
      }
    ],
    flavorsTitle: flavors.length === 1 ? 'Flavour' : 'Flavours',
    flavors,
    fillings: parsedFillings,
    extras,
    frosting,
    colorTheme,
    itemTotal
  };
};

const buildBananaBreadSection = (
  item: CartItem,
  menuCatalog: MenuItem[]
): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;
  const details = item.details || '';

  const packMatch = details.match(/Pack of (\d+)\s*\(([^)]+)\)/i);
  const bbMenu =
    menuCatalog.find((m) => m.id === 'item_mini_banana_bread') ||
    INITIAL_MENU_ITEMS.find((m) => m.id === 'item_mini_banana_bread');

  if (packMatch) {
    const packNum = packMatch[1];
    const inner = packMatch[2];
    const parts = inner.split(',').map((s) => s.trim()).filter(Boolean);
    const parsedRows: { description: string; count: number; catalogUnit: number }[] = [];

    parts.forEach((p) => {
      const m = p.match(/^(\d+)\s*x\s*(.+)$/i);
      if (m) {
        const count = parseInt(m[1], 10);
        const flName = m[2].trim();
        const seed = BANANA_BREAD_FLAVORS.find((b) => b.name.toLowerCase() === flName.toLowerCase());
        const unit =
          (seed && bbMenu?.priceMatrix?.[seed.id]) ??
          bbMenu?.priceMatrix?.[flName] ??
          seed?.pricePerLoaf ??
          0;
        parsedRows.push({ description: `${flName} Loaf`, count, catalogUnit: unit });
      }
    });

    if (parsedRows.length > 0) {
      const catalogSum = parsedRows.reduce((s, r) => s + r.count * r.catalogUnit, 0);
      const baseRows: BakedGoodBaseRow[] = parsedRows.map((r, idx) => {
        let unitLineAmt = r.count * r.catalogUnit;
        if (catalogSum !== item.unitPrice && catalogSum > 0) {
          if (idx === parsedRows.length - 1) {
            const prevSum = parsedRows
              .slice(0, idx)
              .reduce((s, prev) => s + Math.round(((prev.count * prev.catalogUnit) / catalogSum) * item.unitPrice), 0);
            unitLineAmt = Math.max(0, item.unitPrice - prevSum);
          } else {
            unitLineAmt = Math.round(((r.count * r.catalogUnit) / catalogSum) * item.unitPrice);
          }
        }
        const rowQty = r.count * qty;
        const rowSub = unitLineAmt * qty;
        const rowUnit =
          catalogSum === item.unitPrice
            ? r.catalogUnit
            : rowQty > 0
            ? Math.round(rowSub / rowQty)
            : rowSub;
        return {
          description: r.description,
          quantity: rowQty,
          unitAmount: rowUnit,
          amount: rowSub
        };
      });

      return {
        id: item.id,
        productName: `${item.name} (Pack of ${packNum})`,
        baseRows,
        flavorsTitle: 'Flavours',
        flavors: [],
        fillings: [],
        extras: [],
        itemTotal
      };
    }
  }

  return {
    id: item.id,
    productName: item.name,
    baseRows: [
      {
        description: details || item.name,
        quantity: qty,
        unitAmount: item.unitPrice || 0,
        amount: itemTotal
      }
    ],
    flavorsTitle: 'Flavours',
    flavors: [],
    fillings: [],
    extras: [],
    itemTotal
  };
};

const buildSlicesOrTubsSection = (
  item: CartItem,
  menuCatalog: MenuItem[]
): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;
  const details = item.details || '';
  const isTub = item.name.toLowerCase().includes('tub');
  const menuObj =
    menuCatalog.find((m) => m.id === (isTub ? 'item_cake_tubs' : 'item_cake_slices')) ||
    INITIAL_MENU_ITEMS.find((m) => m.id === (isTub ? 'item_cake_tubs' : 'item_cake_slices'));
  const seeds = isTub ? CAKE_TUB_FLAVORS : CAKE_SLICE_FLAVORS;

  const cleanWithoutFrosting = details.split('·')[0] || details;
  const colonIdx = cleanWithoutFrosting.indexOf(':');
  const breakdownStr = colonIdx >= 0 ? cleanWithoutFrosting.slice(colonIdx + 1) : cleanWithoutFrosting;
  const parts = breakdownStr.split(',').map((s) => s.trim()).filter(Boolean);
  const frosting = extractFieldAfterPrefix(details, /^Frosting:\s*/i) || undefined;

  const parsedRows: { description: string; count: number; catalogUnit: number }[] = [];
  parts.forEach((p) => {
    const m = p.match(/^(\d+)\s*[x×]\s*(.+)$/i);
    if (m) {
      const count = parseInt(m[1], 10);
      const label = m[2].trim();
      const seed = seeds.find((s) => s.name.toLowerCase() === label.toLowerCase());
      const unit =
        (seed && menuObj?.priceMatrix?.[seed.id]) ??
        menuObj?.priceMatrix?.[label] ??
        seed?.price ??
        0;
      parsedRows.push({ description: label, count, catalogUnit: unit });
    }
  });

  if (parsedRows.length > 0) {
    const catalogSum = parsedRows.reduce((s, r) => s + r.count * r.catalogUnit, 0);
    const baseRows: BakedGoodBaseRow[] = parsedRows.map((r, idx) => {
      let unitLineAmt = r.count * r.catalogUnit;
      if (catalogSum !== item.unitPrice && catalogSum > 0) {
        if (idx === parsedRows.length - 1) {
          const prevSum = parsedRows
            .slice(0, idx)
            .reduce((s, prev) => s + Math.round(((prev.count * prev.catalogUnit) / catalogSum) * item.unitPrice), 0);
          unitLineAmt = Math.max(0, item.unitPrice - prevSum);
        } else {
          unitLineAmt = Math.round(((r.count * r.catalogUnit) / catalogSum) * item.unitPrice);
        }
      }
      const rowQty = r.count * qty;
      const rowSub = unitLineAmt * qty;
      const rowUnit =
        catalogSum === item.unitPrice
          ? r.catalogUnit
          : rowQty > 0
          ? Math.round(rowSub / rowQty)
          : rowSub;
      return {
        description: r.description,
        quantity: rowQty,
        unitAmount: rowUnit,
        amount: rowSub
      };
    });

    return {
      id: item.id,
      productName: item.name,
      baseRows,
      flavorsTitle: 'Flavours',
      flavors: [],
      fillings: [],
      extras: [],
      frosting,
      itemTotal
    };
  }

  return {
    id: item.id,
    productName: item.name,
    baseRows: [
      {
        description: cleanWithoutFrosting.trim() || item.name,
        quantity: qty,
        unitAmount: item.unitPrice || 0,
        amount: itemTotal
      }
    ],
    flavorsTitle: 'Flavours',
    flavors: [],
    fillings: [],
    extras: [],
    frosting,
    itemTotal
  };
};

const buildChinChinSection = (
  item: CartItem,
  menuCatalog: MenuItem[] = INITIAL_MENU_ITEMS
): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;
  const details = item.details || '';
  const nameLower = item.name.toLowerCase();

  if (nameLower.includes('sachet') || nameLower.includes('(pack)')) {
    return {
      id: item.id,
      productName: 'Crunchy Artisan Chin Chin',
      baseRows: [
        {
          description: 'Chin Chin Sachet',
          quantity: qty,
          unitAmount: item.unitPrice || 0,
          amount: itemTotal
        }
      ],
      flavorsTitle: 'Flavours',
      flavors: [],
      fillings: [],
      extras: [],
      itemTotal
    };
  }

  if (nameLower.includes('bottle')) {
    return {
      id: item.id,
      productName: 'Crunchy Artisan Chin Chin',
      baseRows: [
        {
          description: 'Chin Chin Bottle',
          quantity: qty,
          unitAmount: item.unitPrice || 0,
          amount: itemTotal
        }
      ],
      flavorsTitle: 'Flavours',
      flavors: [],
      fillings: [],
      extras: [],
      itemTotal
    };
  }

  const chinCatalog =
    menuCatalog.find((m) => m.id === 'item_chin_chin') ||
    INITIAL_MENU_ITEMS.find((m) => m.id === 'item_chin_chin');
  const catalogPackPrice = chinCatalog?.priceMatrix?.['Pack'] ?? 1500;
  const catalogBottlePrice = chinCatalog?.priceMatrix?.['Bottle'] ?? 4000;

  // Split ONLY between quantity items (never inside formatted currency numbers like ₦1,500)
  const parts = details
    .split(/(?:,\s*(?=\d+\s*[x×])|[·;\n])+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const baseRows: BakedGoodBaseRow[] = [];

  parts.forEach((p) => {
    const m = p.match(
      /^(\d+)\s*[x×]\s*([^(]+?)(?:\s*\((?:₦|NGN)?\s*([\d,]+)\s*(?:ea|each)?\))?$/i
    );
    if (m) {
      const count = parseInt(m[1], 10);
      const rawLabel = m[2].trim();
      const isPackOrSachet = /^(?:pack|sachet)$/i.test(rawLabel);
      const isBottle = /^bottle$/i.test(rawLabel);
      const label = isPackOrSachet ? 'Sachet' : isBottle ? 'Bottle' : rawLabel;
      const parsedEa = m[3] ? parseCurrencyInt(m[3]) : 0;
      const ea =
        parsedEa > 0
          ? parsedEa
          : isPackOrSachet
          ? catalogPackPrice
          : isBottle
          ? catalogBottlePrice
          : 0;
      if (ea > 0) {
        baseRows.push({
          description: `Chin Chin ${label}`,
          quantity: count * qty,
          unitAmount: ea,
          amount: count * ea * qty
        });
      }
    }
  });

  const parsedSum = baseRows.reduce((s, r) => s + r.amount, 0);
  if (baseRows.length === 0 || Math.abs(parsedSum - itemTotal) > 5) {
    return {
      id: item.id,
      productName: 'Crunchy Artisan Chin Chin',
      baseRows: [
        {
          description: details || item.name,
          quantity: qty,
          unitAmount: item.unitPrice || 0,
          amount: itemTotal
        }
      ],
      flavorsTitle: 'Flavours',
      flavors: [],
      fillings: [],
      extras: [],
      itemTotal
    };
  }

  return {
    id: item.id,
    productName: 'Crunchy Artisan Chin Chin',
    baseRows,
    flavorsTitle: 'Flavours',
    flavors: [],
    fillings: [],
    extras: [],
    itemTotal
  };
};

const buildSmallChopsOrProteinSection = (
  item: CartItem,
  menuCatalog: MenuItem[]
): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;
  const details = item.details || '';
  const isProtein = item.name.toLowerCase().includes('protein');

  let bodyStr = details;
  let portionPrefix = '';
  if (isProtein) {
    const mPortion = details.match(/^([A-Z]+)\s+Portions?:\s*(.+)$/i);
    if (mPortion) {
      portionPrefix = `${mPortion[1].toUpperCase()} Portions`;
      bodyStr = mPortion[2];
    }
  }

  const scMenu = menuCatalog.find((m) => m.id === 'item_small_chops');
  const prMenu = menuCatalog.find((m) => m.id === 'item_peppered_protein');

  const parts = bodyStr.split(',').map((s) => s.trim()).filter(Boolean);
  const parsedRows: { description: string; count: number; catalogUnit: number }[] = [];

  parts.forEach((p) => {
    const m = p.match(/^(\d+)\s*[x×]\s*(.+)$/i);
    if (m) {
      const count = parseInt(m[1], 10);
      const rawLabel = m[2].trim();
      let unit = 0;
      if (isProtein) {
        const szMatch = rawLabel.match(/\((MIDI|TRAY)\)/i);
        const sz = (szMatch ? szMatch[1].toLowerCase() : 'midi') as 'midi' | 'tray';
        const cleanName = rawLabel.replace(/\s*\((MIDI|TRAY)\)\s*/i, '').trim();
        const seed = PEPPERED_PROTEIN_ITEMS.find((x) => x.name.toLowerCase() === cleanName.toLowerCase());
        unit = seed
          ? prMenu?.priceMatrix?.[`${seed.id}_${sz}`] ?? (sz === 'tray' ? seed.trayPrice : seed.midiPrice)
          : 0;
      } else {
        const seed = SMALL_CHOPS_SIZES.find((s) => s.name.toLowerCase() === rawLabel.toLowerCase());
        unit = seed ? scMenu?.priceMatrix?.[seed.name] ?? seed.price : 0;
      }
      parsedRows.push({ description: rawLabel, count, catalogUnit: unit });
    }
  });

  if (parsedRows.length > 0 && parsedRows.every((r) => r.catalogUnit > 0)) {
    const catalogSum = parsedRows.reduce((s, r) => s + r.count * r.catalogUnit, 0);
    const baseRows: BakedGoodBaseRow[] = parsedRows.map((r, idx) => {
      let unitLineAmt = r.count * r.catalogUnit;
      if (catalogSum !== item.unitPrice && catalogSum > 0) {
        if (idx === parsedRows.length - 1) {
          const prevSum = parsedRows
            .slice(0, idx)
            .reduce((s, prev) => s + Math.round(((prev.count * prev.catalogUnit) / catalogSum) * item.unitPrice), 0);
          unitLineAmt = Math.max(0, item.unitPrice - prevSum);
        } else {
          unitLineAmt = Math.round(((r.count * r.catalogUnit) / catalogSum) * item.unitPrice);
        }
      }
      const rowQty = r.count * qty;
      const rowSub = unitLineAmt * qty;
      const rowUnit =
        catalogSum === item.unitPrice
          ? r.catalogUnit
          : rowQty > 0
          ? Math.round(rowSub / rowQty)
          : rowSub;
      return {
        description: r.description,
        quantity: rowQty,
        unitAmount: rowUnit,
        amount: rowSub
      };
    });

    return {
      id: item.id,
      productName: portionPrefix ? `${item.name} (${portionPrefix})` : item.name,
      baseRows,
      flavorsTitle: 'Flavours',
      flavors: [],
      fillings: [],
      extras: [],
      itemTotal
    };
  }

  return {
    id: item.id,
    productName: portionPrefix ? `${item.name} (${portionPrefix})` : item.name,
    baseRows: [
      {
        description: bodyStr || item.name,
        quantity: qty,
        unitAmount: item.unitPrice || 0,
        amount: itemTotal
      }
    ],
    flavorsTitle: 'Flavours',
    flavors: [],
    fillings: [],
    extras: [],
    itemTotal
  };
};

const buildPlainCakeSection = (
  item: CartItem,
  fillingCatalog: CakeFilling[]
): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;
  const details = item.details || '';

  const parts = details.split('·').map((s) => s.trim());
  const shapeText = parts[0] || '';
  const sizeText = parts[1] && parts[1].includes('"') ? parts[1] : '';
  const flavorName = extractFieldAfterPrefix(details, /^Flavou?r:\s*/i);
  const rawFillings = extractFieldAfterPrefix(details, /^Fillings?:\s*/i)
    .replace(/\(No frosting\)/i, '')
    .trim();

  const fillings: BakedGoodFillingRow[] = [];
  let fillingsUnitSum = 0;

  if (rawFillings && !/^none$/i.test(rawFillings)) {
    const fNames = rawFillings.split(',').map((s) => s.trim()).filter(Boolean);
    fNames.forEach((fName) => {
      const matched =
        fillingCatalog.find((f) => f.name.toLowerCase() === fName.toLowerCase()) ||
        CAKE_FILLINGS.find((f) => f.name.toLowerCase() === fName.toLowerCase());
      const unitAmt = matched?.price || 1500;
      fillingsUnitSum += unitAmt;
      fillings.push({
        name: matched?.name || fName,
        quantity: qty,
        unitAmount: unitAmt,
        amount: unitAmt * qty
      });
    });
  }

  const baseUnit = Math.max(0, (item.unitPrice || 0) - fillingsUnitSum);
  const baseDesc = [shapeText, sizeText].filter(Boolean).join(' – ') || item.name;

  return {
    id: item.id,
    productName: item.name,
    baseRows: [
      {
        description: `${baseDesc} Sponge`,
        quantity: qty,
        unitAmount: baseUnit,
        amount: baseUnit * qty
      }
    ],
    flavorsTitle: 'Flavour',
    flavors: flavorName ? [{ name: flavorName }] : [],
    fillings,
    extras: [],
    frosting: 'Unfrosted (Plain Cake)',
    itemTotal
  };
};

const buildCakeLoafSection = (item: CartItem): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;
  const details = item.details || '';
  const sizeMatch = details.match(/Size\s+\d+"?/i);
  const flavorName = extractFieldAfterPrefix(details, /^Flavou?r:\s*/i)
    .replace(/\(Custom Selection\)/i, '')
    .trim();

  return {
    id: item.id,
    productName: item.name,
    baseRows: [
      {
        description: sizeMatch ? `${sizeMatch[0]} Cake Loaf` : item.name,
        quantity: qty,
        unitAmount: item.unitPrice || 0,
        amount: itemTotal
      }
    ],
    flavorsTitle: 'Flavour',
    flavors: flavorName ? [{ name: flavorName }] : [],
    fillings: [],
    extras: [],
    itemTotal
  };
};

const buildGenericBakedGoodSection = (item: CartItem): BakedGoodInvoiceSection => {
  const qty = Math.max(1, item.quantity || 1);
  const itemTotal = (item.unitPrice || 0) * qty;
  const details = item.details || '';

  const flavorName = extractFieldAfterPrefix(details, /^Flavou?r:\s*/i);
  let descText = details;
  if (flavorName) {
    descText = details
      .split('·')
      .map((s) => s.trim())
      .filter((s) => !/^Flavou?r:/i.test(s))
      .join(' · ');
  }

  // Pie packages often look like "Pack of 6 Meatpies · Pack of 6"
  if (details.includes('· Pack of ')) {
    descText = details.split('·')[0].trim();
  }

  return {
    id: item.id,
    productName: item.name,
    baseRows: [
      {
        description: descText || item.name,
        quantity: qty,
        unitAmount: item.unitPrice || 0,
        amount: itemTotal
      }
    ],
    flavorsTitle: 'Flavour',
    flavors: flavorName ? [{ name: flavorName }] : [],
    fillings: [],
    extras: [],
    itemTotal
  };
};

export const decomposeBakedGoodItem = (
  item: CartItem,
  menuCatalog: MenuItem[] = INITIAL_MENU_ITEMS,
  fillingCatalog: CakeFilling[] = CAKE_FILLINGS
): BakedGoodInvoiceSection => {
  const nameLower = item.name.toLowerCase();
  if (item.invoiceMeta || nameLower.includes('cupcake')) {
    return buildCupcakeSection(item, menuCatalog, fillingCatalog);
  }
  if (nameLower.includes('banana bread')) {
    return buildBananaBreadSection(item, menuCatalog);
  }
  if (nameLower.includes('cake slice') || nameLower.includes('cake tub')) {
    return buildSlicesOrTubsSection(item, menuCatalog);
  }
  if (nameLower.includes('chin chin')) {
    return buildChinChinSection(item, menuCatalog);
  }
  if (nameLower.includes('small chops') || nameLower.includes('peppered protein')) {
    return buildSmallChopsOrProteinSection(item, menuCatalog);
  }
  if (nameLower.includes('plain cake')) {
    return buildPlainCakeSection(item, fillingCatalog);
  }
  if (nameLower.includes('cake loaf')) {
    return buildCakeLoafSection(item);
  }
  return buildGenericBakedGoodSection(item);
};

const CAKE_TYPE_LABELS: Record<string, string> = {
  bento: 'Bento Cake',
  bento_combo: 'Bento Cake Combo',
  layered: 'Layered Cake',
  tiered: 'Tiered Celebration Cake'
};

const formatAmpersandList = (items: string[]): string => {
  const clean = items.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} & ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')} & ${clean[clean.length - 1]}`;
};

const parsePricedTokenList = (rawBody: string): CustomCakeBreakdownItem[] => {
  if (!rawBody.trim()) return [];
  // Split commas outside parentheses so formatted numbers like (₦1,500) remain intact
  const tokens = rawBody
    .split(/,(?![^(]*\))/)
    .map((t) => t.trim())
    .filter(Boolean);

  return tokens.map((token) => {
    const priceMatch = token.match(/\(\s*₦?([\d,]+)\s*\)\s*$/);
    const rawNamePart = priceMatch ? token.slice(0, priceMatch.index).trim() : token;
    const rawAmount = priceMatch ? parseCurrencyInt(priceMatch[1]) : 0;
    const qtyPrefixMatch = rawNamePart.match(/^(\d+)\s*[x×]\s*(.+)$/i);
    const parsedQty = qtyPrefixMatch ? Math.max(1, parseInt(qtyPrefixMatch[1], 10)) : 1;
    const cleanName = qtyPrefixMatch ? qtyPrefixMatch[2].trim() : rawNamePart || token;
    const unitAmt = parsedQty > 1 && rawAmount > 0 ? Math.round(rawAmount / parsedQty) : rawAmount;
    return {
      name: cleanName,
      quantity: parsedQty,
      unitAmount: unitAmt,
      amount: rawAmount
    };
  });
};

const mergeDuplicateBreakdownItems = (rows: CustomCakeBreakdownItem[]): CustomCakeBreakdownItem[] => {
  const merged: CustomCakeBreakdownItem[] = [];
  rows.forEach((r) => {
    const existing = merged.find(
      (m) =>
        m.name.toLowerCase() === r.name.toLowerCase() &&
        Boolean(m.isQuotedPending) === Boolean(r.isQuotedPending) &&
        m.unitAmount === r.unitAmount
    );
    if (existing) {
      existing.quantity += r.quantity;
      existing.amount += r.amount;
    } else {
      merged.push({ ...r });
    }
  });
  return merged;
};

const reconcileGroupRows = (
  rows: CustomCakeBreakdownItem[],
  targetSubtotal: number,
  qty: number,
  adjustmentLabel: string
): CustomCakeBreakdownItem[] => {
  if (rows.length === 0) return rows;
  const parsedSum = rows.reduce((s, r) => s + r.amount, 0);
  if (Math.abs(parsedSum - targetSubtotal) <= 1) {
    return mergeDuplicateBreakdownItems(rows);
  }
  if (qty > 1 && Math.abs(parsedSum * qty - targetSubtotal) <= qty) {
    const scaled = rows.map((r) => ({
      ...r,
      quantity: r.quantity * qty,
      amount: r.amount * qty
    }));
    return mergeDuplicateBreakdownItems(scaled);
  }
  if (parsedSum === 0 && targetSubtotal > 0 && rows.length === 1) {
    const singleQty = Math.max(1, rows[0].quantity * qty);
    return [
      {
        ...rows[0],
        quantity: singleQty,
        unitAmount: singleQty > 0 ? Math.round(targetSubtotal / singleQty) : targetSubtotal,
        amount: targetSubtotal,
        isQuotedPending: false
      }
    ];
  }
  const merged = mergeDuplicateBreakdownItems(rows);
  const diff = targetSubtotal - parsedSum;
  if (diff !== 0) {
    return [
      ...merged,
      { name: adjustmentLabel, quantity: 1, unitAmount: diff, amount: diff }
    ];
  }
  return merged;
};

const buildCustomCakeCostStructure = (params: {
  rawLines: { id: string; description: string; amount: number }[];
  customCakeSubtotal: number;
  shapeLabel: string;
  sizeLabel: string;
  flavorsList: string[];
  quantity: number;
  fallbackFillings: string[];
  fallbackDecorations: string[];
  fillingCatalog: CakeFilling[];
  decorationCatalog: SpecialtyDecoration[];
}): CustomCakeCostStructure | undefined => {
  const {
    rawLines,
    customCakeSubtotal,
    shapeLabel,
    sizeLabel,
    flavorsList,
    quantity,
    fallbackFillings,
    fallbackDecorations,
    fillingCatalog,
    decorationCatalog
  } = params;

  if (rawLines.length === 0 && customCakeSubtotal <= 0) {
    return undefined;
  }

  let cakeBaseAmount = 0;
  let parsedBaseShape = '';
  let parsedBaseSize = '';
  let parsedBaseFlavors: string[] = [];

  const fillingsRows: CustomCakeBreakdownItem[] = [];
  let fillingsSubtotal = 0;

  const decorationsRows: CustomCakeBreakdownItem[] = [];
  let decorationsSubtotal = 0;

  const extraRows: CustomCakeBreakdownItem[] = [];

  rawLines.forEach((li) => {
    const desc = (li.description || '').trim();
    const amt = li.amount || 0;
    const isFillingLine =
      li.id.startsWith('line_fillings_') || /^fillings?\s*[-:]/i.test(desc);
    const isDecorLine =
      li.id.startsWith('line_decor_') ||
      /^specialty decorations?\s*[-:]/i.test(desc) ||
      /\(Quoted by size/i.test(desc);
    const isBaseLine =
      !isFillingLine &&
      !isDecorLine &&
      (li.id.startsWith('line_flavors_base_') || /flavou?rs?:/i.test(desc) || /^bespoke custom cake/i.test(desc));

    if (isFillingLine) {
      const cleaned = desc.replace(/^fillings?\s*[-:]\s*/i, '').trim();
      const parsed = parsePricedTokenList(cleaned).map((item) => {
        if (item.amount > 0) return item;
        const matched =
          fillingCatalog.find((f) => f.name.toLowerCase() === item.name.toLowerCase()) ||
          CAKE_FILLINGS.find((f) => f.name.toLowerCase() === item.name.toLowerCase());
        const unit = matched?.price || 0;
        return {
          name: item.name,
          quantity: item.quantity,
          unitAmount: unit,
          amount: unit * item.quantity
        };
      });
      const reconciled = reconcileGroupRows(parsed, amt, quantity, 'Filling Adjustment');
      fillingsRows.push(...reconciled);
      fillingsSubtotal += amt;
    } else if (isDecorLine) {
      if (/^specialty decorations?\s*[-:]/i.test(desc)) {
        const cleaned = desc.replace(/^specialty decorations?\s*[-:]\s*/i, '').trim();
        const parsed = parsePricedTokenList(cleaned).map((item) => {
          if (item.amount > 0) return item;
          const matched =
            decorationCatalog.find((d) => d.name.toLowerCase() === item.name.toLowerCase()) ||
            INITIAL_DECORATIONS.find((d) => d.name.toLowerCase() === item.name.toLowerCase());
          const unit = matched?.price || 0;
          return {
            name: item.name,
            quantity: item.quantity,
            unitAmount: unit,
            amount: unit * item.quantity
          };
        });
        const reconciled = reconcileGroupRows(parsed, amt, quantity, 'Decoration Adjustment');
        decorationsRows.push(...reconciled);
        decorationsSubtotal += amt;
      } else {
        const cleanNameRaw = desc.replace(/\s*\(Quoted by size[^)]*\)\s*/i, '').trim() || desc;
        const qtyMatch = cleanNameRaw.match(/^(\d+)\s*[x×]\s*(.+)$/i);
        const decQty = qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : quantity;
        const cleanName = qtyMatch ? qtyMatch[2].trim() : cleanNameRaw;
        decorationsRows.push({
          name: cleanName,
          quantity: decQty,
          unitAmount: amt === 0 ? 0 : decQty > 0 ? Math.round(amt / decQty) : amt,
          amount: amt,
          isQuotedPending: amt === 0
        });
        decorationsSubtotal += amt;
      }
    } else if (isBaseLine) {
      cakeBaseAmount += amt;
      const flMatch = desc.match(/flavou?rs?:\s*(.+)$/i);
      if (flMatch && flMatch[1]) {
        parsedBaseFlavors = flMatch[1]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      const beforeFlavors = desc.split(/flavou?rs?:/i)[0].replace(/^\d+\s*×\s*/, '').replace(/[·\s]+$/, '').trim();
      if (beforeFlavors) {
        const szMatch = beforeFlavors.match(/size\s+(.+)$/i);
        if (szMatch) {
          const rawSz = szMatch[1].trim();
          const compactMatch = rawSz.match(/^(\d+(?:\s*[×x]\s*\d+)?)"(\d+)$/);
          parsedBaseSize = compactMatch
            ? `${compactMatch[1].replace(/x/i, '×')}” (${compactMatch[2]} Layers)`
            : rawSz;
        }
        const shapePart = beforeFlavors.split(/,?\s*size\s+/i)[0].trim();
        if (shapePart) parsedBaseShape = shapePart;
      }
    } else {
      const qtyMatch = desc.match(/^(\d+)\s*[x×]\s*(.+)$/i);
      const exQty = qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : 1;
      const exName = qtyMatch ? qtyMatch[2].trim() : desc;
      extraRows.push({
        name: exName,
        quantity: exQty,
        unitAmount: exQty > 0 ? Math.round(amt / exQty) : amt,
        amount: amt
      });
    }
  });

  // Fallback rows from cake configuration if spec had a single total line without separated lines
  if (fillingsRows.length === 0 && fallbackFillings.length > 0 && fillingsSubtotal > 0) {
    const rawFallback: CustomCakeBreakdownItem[] = fallbackFillings.map((fName) => {
      const matched =
        fillingCatalog.find((f) => f.name.toLowerCase() === fName.toLowerCase()) ||
        CAKE_FILLINGS.find((f) => f.name.toLowerCase() === fName.toLowerCase());
      const unit = matched?.price || 0;
      return { name: fName, quantity: quantity, unitAmount: unit, amount: unit * quantity };
    });
    fillingsRows.push(...mergeDuplicateBreakdownItems(rawFallback));
  }
  if (decorationsRows.length === 0 && fallbackDecorations.length > 0 && decorationsSubtotal > 0) {
    fallbackDecorations.forEach((dName) => {
      decorationsRows.push({
        name: dName,
        quantity: quantity,
        unitAmount: 0,
        amount: 0,
        isQuotedPending: true
      });
    });
  }

  const accountedSum =
    cakeBaseAmount +
    fillingsSubtotal +
    decorationsSubtotal +
    extraRows.reduce((s, r) => s + r.amount, 0);

  if (customCakeSubtotal > accountedSum) {
    const diff = customCakeSubtotal - accountedSum;
    if (cakeBaseAmount === 0) {
      cakeBaseAmount = diff;
    } else {
      extraRows.push({
        name: 'Bespoke Specification Adjustment',
        quantity: 1,
        unitAmount: diff,
        amount: diff
      });
    }
  }

  const finalShape = shapeLabel || parsedBaseShape || 'Custom';
  const finalSize = sizeLabel || parsedBaseSize || 'Standard Size';
  const finalFlavors =
    flavorsList.length > 0
      ? formatAmpersandList(flavorsList)
      : parsedBaseFlavors.length > 0
      ? formatAmpersandList(parsedBaseFlavors)
      : 'Custom Sponge';
  const cakeUnitAmount = quantity > 0 ? Math.round(cakeBaseAmount / quantity) : cakeBaseAmount;

  return {
    cake: {
      shape: finalShape,
      size: finalSize,
      quantity,
      flavorsText: finalFlavors,
      unitAmount: cakeUnitAmount,
      amount: cakeUnitAmount,
      subtotal: cakeBaseAmount
    },
    fillings: {
      rows: fillingsRows,
      subtotal: fillingsSubtotal
    },
    decorations: {
      rows: decorationsRows,
      subtotal: decorationsSubtotal
    },
    extraRows,
    totalQuantity: quantity,
    totalAmount: customCakeSubtotal > 0 ? customCakeSubtotal : accountedSum
  };
};

export const buildCustomCakeSections = (
  order: Order,
  breakdown: OrderPaymentBreakdown,
  activeSpec: OrderSpecification | undefined,
  fillingCatalog: CakeFilling[] = CAKE_FILLINGS,
  decorationCatalog: SpecialtyDecoration[] = INITIAL_DECORATIONS
): CustomCakeInvoiceSection[] => {
  const customCakeItems = (order.items || []).filter((i) => i.type === 'custom_cake');
  const bakedGoodsItems = (order.items || []).filter((i) => i.type !== 'custom_cake');

  const rawCustomLineItems = activeSpec?.lineItems?.length
    ? activeSpec.lineItems.filter((li) => {
        const lower = li.description.toLowerCase();
        if (bakedGoodsItems.length > 0) {
          return !bakedGoodsItems.some((bg) => lower.includes(bg.name.toLowerCase()));
        }
        return true;
      })
    : [];

  let costBreakdownRows: CustomCakeCostRow[] = rawCustomLineItems.map((li) => ({
    description: li.description,
    amount: li.amount || 0,
    note:
      li.amount === 0 && li.description.toLowerCase().includes('quoted by size')
        ? 'Included in bespoke quote'
        : undefined
  }));

  if (breakdown.isSpecIssued && breakdown.customCakeSubtotal > 0) {
    const lineSum = costBreakdownRows.reduce((s, r) => s + r.amount, 0);
    if (costBreakdownRows.length === 0) {
      costBreakdownRows = [
        {
          description: 'Bespoke Custom Cake Craft, Baking & Design',
          amount: breakdown.customCakeSubtotal
        }
      ];
    } else if (lineSum < breakdown.customCakeSubtotal) {
      const diff = breakdown.customCakeSubtotal - lineSum;
      costBreakdownRows.push({
        description: lineSum === 0 ? 'Bespoke Custom Cake Base & Craftsmanship' : 'Bespoke Specification Adjustment',
        amount: diff
      });
    }
  }

  if (customCakeItems.length === 0 && (costBreakdownRows.length > 0 || breakdown.customCakeSubtotal > 0)) {
    const fallbackStruct = buildCustomCakeCostStructure({
      rawLines: rawCustomLineItems.map((l) => ({ id: l.id, description: l.description, amount: l.amount || 0 })),
      customCakeSubtotal: breakdown.customCakeSubtotal,
      shapeLabel: 'Custom',
      sizeLabel: 'Bespoke Quote',
      flavorsList: [],
      quantity: 1,
      fallbackFillings: [],
      fallbackDecorations: [],
      fillingCatalog,
      decorationCatalog
    });
    return [
      {
        id: 'custom_cake_spec',
        cakeName: 'Bespoke Custom Cake',
        configSectionTitle: '02 — TIER CONFIGURATION',
        orderQuantityLabel: '1x Bespoke Custom Cake',
        detailsRows: [],
        tierConfigs: [],
        interiorFillings: [],
        tierFillingsCostGroups: [],
        totalFillingsAmount: fallbackStruct?.fillings.subtotal || 0,
        frostingAndColors: [],
        finishesAndPackaging: [],
        hasReferencePhoto: false,
        costBreakdownRows,
        costStructure: fallbackStruct,
        pricingSummary: {
          baseCakePrice: fallbackStruct?.cake.subtotal ?? breakdown.customCakeSubtotal,
          interiorFillingsTotal: fallbackStruct?.fillings.subtotal ?? 0,
          specialtyDecorationsTotal: fallbackStruct?.decorations.subtotal ?? 0,
          additionalExtrasTotal:
            (fallbackStruct?.extraRows.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0) ?? 0) +
            (order.extraCharges || []).filter((e) => (e.amount || 0) > 0).reduce((s, e) => s + e.amount, 0),
          bakedGoodsTotal: breakdown.bakedGoodsSubtotal,
          rushFee: breakdown.rushFee,
          deliveryFee: breakdown.deliveryFee,
          discountsTotal:
            Math.abs(fallbackStruct?.extraRows.filter((r) => r.amount < 0).reduce((s, r) => s + r.amount, 0) ?? 0) +
            Math.abs((order.extraCharges || []).filter((e) => (e.amount || 0) < 0).reduce((s, e) => s + e.amount, 0)),
          finalQuotation: breakdown.totalOrderAmount
        },
        customCakeSubtotal: breakdown.customCakeSubtotal
      }
    ];
  }

  return customCakeItems.map((cakeItem, index) => {
    const cfg = cakeItem.customCakeConfig;
    const detailsRows: CustomCakeDetailRow[] = [];
    const interiorFillings: string[] = [];
    const frostingAndColors: string[] = [];
    const finishesAndPackaging: string[] = [];
    let designDirection: string | undefined;
    let inscription: string | undefined;
    let specialNotes: string | undefined;
    let extractedShape = '';
    let extractedSize = '';
    let extractedFlavors: string[] = [];

    if (cfg) {
      detailsRows.push({
        spec: 'Cake Type',
        selection: CAKE_TYPE_LABELS[cfg.cakeType] || cakeItem.name
      });

      const panShape =
        cfg.shape === 'custom' && cfg.customShapeName?.trim()
          ? `Custom (${cfg.customShapeName.trim()})`
          : capitalize(cfg.shape || 'circle');
      extractedShape = panShape;
      detailsRows.push({ spec: 'Pan Shape', selection: panShape });

      if (cfg.cakeType === 'tiered' && cfg.tiers?.length) {
        const tierNotations = cfg.tiers.map((t, idx) => {
          const roleLbl =
            idx === 0
              ? 'Bottom'
              : idx === cfg.tiers!.length - 1
              ? 'Top'
              : `Tier ${t.tierNumber}`;
          const dim =
            cfg.shape === 'rectangle' && t.rectWidth && t.rectLength
              ? `${t.rectWidth}” × ${t.rectLength}”`
              : `${t.inches}”`;
          return `T${t.tierNumber} (${roleLbl}): ${dim} · ${t.layers}L`;
        });
        extractedSize = `${cfg.tiers.length} Tiers (${tierNotations.join(' · ')})`;
        detailsRows.push({
          spec: 'Tiers & Sizes',
          selection: tierNotations.join(' | ')
        });

        cfg.tiers.forEach((t, idx) => {
          const roleLbl =
            idx === 0
              ? `Tier 1 (Bottom)`
              : idx === cfg.tiers!.length - 1
              ? `Tier ${t.tierNumber} (Top)`
              : `Tier ${t.tierNumber}`;
          const notation =
            cfg.shape === 'rectangle' && t.rectWidth && t.rectLength
              ? `size ${t.rectWidth}×${t.rectLength}"${t.layers}`
              : `size ${t.inches}"${t.layers}`;
          detailsRows.push({
            spec: roleLbl,
            selection: `${notation} · Flavours: ${t.flavors.join(', ') || 'Custom'}`
          });

          const tierFillNames = [
            ...(t.fillings || []).map((fId) => {
              const matched =
                fillingCatalog.find((f) => f.id === fId) ||
                CAKE_FILLINGS.find((f) => f.id === fId) ||
                fillingCatalog.find((f) => f.name.toLowerCase() === fId.toLowerCase());
              return matched?.name || fId;
            }),
            ...(t.layers >= 4 && t.extraHalfFilling
              ? [
                  (() => {
                    const halfMatched =
                      fillingCatalog.find((f) => f.id === t.extraHalfFilling) ||
                      CAKE_FILLINGS.find((f) => f.id === t.extraHalfFilling) ||
                      fillingCatalog.find(
                        (f) => f.name.toLowerCase() === t.extraHalfFilling!.toLowerCase()
                      );
                    return `${halfMatched?.name || t.extraHalfFilling} (Half Filling · Half Price)`;
                  })()
                ]
              : [])
          ];
          if (tierFillNames.length > 0) {
            interiorFillings.push(`${roleLbl}: ${tierFillNames.join(', ')}`);
          }
        });

        extractedFlavors = Array.from(new Set(cfg.tiers.flatMap((t) => t.flavors)));
      } else {
        const sizeText =
          cfg.shape === 'rectangle' && cfg.rectWidth && cfg.rectLength
            ? `${cfg.rectWidth}” × ${cfg.rectLength}”`
            : `${cfg.inches}” Diameter`;
        const breakdownSizeText =
          cfg.shape === 'rectangle' && cfg.rectWidth && cfg.rectLength
            ? `${cfg.rectWidth}” × ${cfg.rectLength}” (${cfg.layers} ${cfg.layers === 1 ? 'Layer' : 'Layers'})`
            : cfg.cakeType === 'tiered' && cfg.tiersCount
            ? `${cfg.inches}” (${cfg.tiersCount} Tiers · ${cfg.layers} Layers)`
            : `${cfg.inches}” × ${cfg.layers} ${cfg.layers === 1 ? 'Layer' : 'Layers'}`;
        extractedSize = breakdownSizeText;
        detailsRows.push({ spec: 'Size', selection: sizeText });

        detailsRows.push({
          spec: cfg.cakeType === 'tiered' && cfg.tiersCount ? 'Tiers & Layers' : 'Layers',
          selection:
            cfg.cakeType === 'tiered' && cfg.tiersCount
              ? `${cfg.tiersCount} Tiers (${cfg.layers} Sponge Layers)`
              : `${cfg.layers} ${cfg.layers === 1 ? 'Layer' : 'Layers'}`
        });

        if (cfg.flavors?.length) {
          extractedFlavors = cfg.flavors;
          detailsRows.push({
            spec: 'Sponge Flavours',
            selection: cfg.flavors.join(', ')
          });
        }

        if (
          cfg.bentoCupcakeFlavorCounts &&
          Object.values(cfg.bentoCupcakeFlavorCounts).some((n) => n > 0)
        ) {
          const cupList = Object.entries(cfg.bentoCupcakeFlavorCounts)
            .filter(([, n]) => n > 0)
            .map(([flv, n]) => `${n}× ${flv}`)
            .join(', ');
          detailsRows.push({
            spec: `Combo Cupcakes (${cfg.bentoCupcakesCount || ''} pcs)`,
            selection: cupList
          });
        }

        (cfg.fillings || []).forEach((fId) => {
          const matched =
            fillingCatalog.find((f) => f.id === fId) ||
            CAKE_FILLINGS.find((f) => f.id === fId) ||
            fillingCatalog.find((f) => f.name.toLowerCase() === fId.toLowerCase());
          interiorFillings.push(matched?.name || fId);
        });
        if (cfg.extraHalfFilling && canAddExtraHalfFilling(cfg.cakeType, cfg.layers)) {
          const halfMatched =
            fillingCatalog.find((f) => f.id === cfg.extraHalfFilling) ||
            CAKE_FILLINGS.find((f) => f.id === cfg.extraHalfFilling) ||
            fillingCatalog.find(
              (f) => f.name.toLowerCase() === cfg.extraHalfFilling!.toLowerCase()
            );
          interiorFillings.push(
            `${halfMatched?.name || cfg.extraHalfFilling} (Half Filling · Half Price)`
          );
        }
      }

      if (cfg.frostingType) {
        frostingAndColors.push(`Frosting Finish: ${cfg.frostingType}`);
      }
      const colorText = formatPlainColorPalette(
        cfg.customColorsDescription,
        cfg.colorPaletteDescription,
        cfg.selectedColors,
        cfg.frostingColor
      );
      if (colorText) {
        frostingAndColors.push(`Colours: ${colorText}`);
      }

      (cfg.decorations || []).forEach((dId) => {
        const matched =
          decorationCatalog.find((d) => d.id === dId) ||
          INITIAL_DECORATIONS.find((d) => d.id === dId);
        let label = matched?.name || dId;
        if (dId === 'decor_candles' && cfg.candleSelection) {
          const candleText = formatCandleSelectionSummary(cfg.candleSelection);
          if (candleText) label = `${label} (${candleText})`;
        }
        finishesAndPackaging.push(label);
      });

      if (cfg.isBakerFreestyle) {
        designDirection = 'Baker Freestyle – Artistic Design Authorised';
      }
      if (cfg.messageOnCake?.trim()) {
        inscription = cfg.messageOnCake.trim();
      }
      if (cfg.specialDeliveryNotes?.trim()) {
        specialNotes = cfg.specialDeliveryNotes.trim();
      }
    } else if (cakeItem.details) {
      // Fallback parse from details lines when customCakeConfig isn't attached
      const lines = cakeItem.details.split('\n').map((l) => l.trim()).filter(Boolean);
      lines.forEach((line) => {
        const idx = line.indexOf(':');
        if (idx > 0) {
          const k = line.slice(0, idx).trim();
          const v = line.slice(idx + 1).trim();
          if (/^fillings?/i.test(k)) {
            v.split(',').forEach((x) => {
              if (x.trim() && !/^none$/i.test(x.trim())) interiorFillings.push(x.trim());
            });
          } else if (/^frosting/i.test(k)) {
            frostingAndColors.push(`Frosting Finish: ${v}`);
          } else if (/^colou?rs?/i.test(k)) {
            const cleanCol = sanitizeColorString(v);
            if (cleanCol) frostingAndColors.push(`Colours: ${cleanCol}`);
          } else if (/decorations?|finishes/i.test(k)) {
            v.split(',').forEach((x) => {
              if (x.trim() && !/^none$/i.test(x.trim())) finishesAndPackaging.push(x.trim());
            });
          } else if (/lettering|inscription/i.test(k)) {
            inscription = v.replace(/^"|"$/g, '');
          } else if (/design mode/i.test(k)) {
            designDirection = v;
          } else if (/^shape$/i.test(k)) {
            extractedShape = v;
            detailsRows.push({ spec: k, selection: v });
          } else if (/^size$/i.test(k)) {
            extractedSize = v;
            detailsRows.push({ spec: k, selection: v });
          } else if (/^flavou?rs?$/i.test(k)) {
            extractedFlavors = v.split(',').map((s) => s.trim()).filter(Boolean);
            detailsRows.push({ spec: k, selection: v });
          } else if (!/time needed/i.test(k)) {
            detailsRows.push({ spec: k, selection: v });
          }
        }
      });
    }

    const typeLabel =
      (cfg && CAKE_TYPE_LABELS[cfg.cakeType]) || cakeItem.name;
    const qty = Math.max(1, cakeItem.quantity || 1);

    const costStructure =
      index === 0
        ? buildCustomCakeCostStructure({
            rawLines: rawCustomLineItems.map((l) => ({
              id: l.id,
              description: l.description,
              amount: l.amount || 0
            })),
            customCakeSubtotal: breakdown.customCakeSubtotal,
            shapeLabel: extractedShape,
            sizeLabel: extractedSize,
            flavorsList: extractedFlavors,
            quantity: qty,
            fallbackFillings: interiorFillings,
            fallbackDecorations: finishesAndPackaging,
            fillingCatalog,
            decorationCatalog
          })
        : undefined;

    // Build Section 02: Tier Configuration cards (or single cake configuration)
    const tierConfigs: CustomCakeTierConfigCard[] = [];
    const rawTierFillingGroups: CustomCakeTierFillingCostGroup[] = [];

    const lookupFilling = (fId: string) =>
      fillingCatalog.find((f) => f.id === fId) ||
      CAKE_FILLINGS.find((f) => f.id === fId) ||
      fillingCatalog.find((f) => f.name.toLowerCase() === fId.toLowerCase()) ||
      CAKE_FILLINGS.find((f) => f.name.toLowerCase() === fId.toLowerCase());

    if (cfg) {
      const panShape =
        cfg.shape === 'custom' && cfg.customShapeName?.trim()
          ? `Custom (${cfg.customShapeName.trim()})`
          : capitalize(cfg.shape || 'circle');

      if (cfg.cakeType === 'tiered' && cfg.tiers?.length) {
        const totalTiers = cfg.tiers.length;
        cfg.tiers.forEach((t, tIdx) => {
          const roleTitle =
            tIdx === 0
              ? 'Tier 1 — Bottom'
              : tIdx === totalTiers - 1
              ? `Tier ${t.tierNumber} — Top`
              : `Tier ${t.tierNumber} — Middle`;
          const dimensions =
            cfg.shape === 'rectangle' && t.rectWidth && t.rectLength
              ? `${t.rectWidth}” × ${t.rectLength}”`
              : `${t.inches}” Diameter`;
          const notation =
            cfg.shape === 'rectangle' && t.rectWidth && t.rectLength
              ? `size ${t.rectWidth}×${t.rectLength}"${t.layers}`
              : `size ${t.inches}"${t.layers}`;
          tierConfigs.push({
            title: roleTitle,
            shape: panShape,
            dimensions,
            notation,
            layersLabel: `${t.layers} ${t.layers === 1 ? 'Layer' : 'Layers'}`,
            flavors: t.flavors?.length ? t.flavors : ['Custom Sponge']
          });

          const tierRows: CustomCakeTierFillingCostRow[] = (t.fillings || []).map((fId) => {
            const matched = lookupFilling(fId);
            return {
              name: matched?.name || fId,
              amount: (matched?.price || 1500) * qty
            };
          });
          if (t.layers >= 4 && t.extraHalfFilling) {
            const halfMatched = lookupFilling(t.extraHalfFilling);
            const halfPrice = getHalfFillingPrice(halfMatched?.price || 1500) * qty;
            tierRows.push({
              name: `${halfMatched?.name || t.extraHalfFilling} (Half Filling · Half Price)`,
              amount: halfPrice,
              isHalf: true
            });
          }
          if (tierRows.length > 0) {
            rawTierFillingGroups.push({
              groupTitle: roleTitle,
              rows: tierRows,
              subtotal: tierRows.reduce((s, r) => s + r.amount, 0)
            });
          }
        });
      } else {
        const dimensions =
          cfg.shape === 'rectangle' && cfg.rectWidth && cfg.rectLength
            ? `${cfg.rectWidth}” × ${cfg.rectLength}”`
            : `${cfg.inches}” Diameter`;
        const notation =
          cfg.shape === 'rectangle' && cfg.rectWidth && cfg.rectLength
            ? `size ${cfg.rectWidth}×${cfg.rectLength}"${cfg.layers}`
            : `size ${cfg.inches}"${cfg.layers}`;
        tierConfigs.push({
          title: typeLabel,
          shape: panShape,
          dimensions,
          notation,
          layersLabel: `${cfg.layers} ${cfg.layers === 1 ? 'Layer' : 'Layers'}`,
          flavors: cfg.flavors?.length ? cfg.flavors : ['Custom Sponge']
        });

        const singleRows: CustomCakeTierFillingCostRow[] = (cfg.fillings || []).map((fId) => {
          const matched = lookupFilling(fId);
          return {
            name: matched?.name || fId,
            amount: (matched?.price || 1500) * qty
          };
        });
        if (cfg.extraHalfFilling && canAddExtraHalfFilling(cfg.cakeType, cfg.layers)) {
          const halfMatched = lookupFilling(cfg.extraHalfFilling);
          const halfPrice = getHalfFillingPrice(halfMatched?.price || 1500) * qty;
          singleRows.push({
            name: `${halfMatched?.name || cfg.extraHalfFilling} (Half Filling · Half Price)`,
            amount: halfPrice,
            isHalf: true
          });
        }
        if (singleRows.length > 0) {
          rawTierFillingGroups.push({
            groupTitle: 'Selected Interior Fillings',
            rows: singleRows,
            subtotal: singleRows.reduce((s, r) => s + r.amount, 0)
          });
        }
      }
    } else {
      // Legacy fallback without CustomCakeConfig
      if (detailsRows.length > 0) {
        tierConfigs.push({
          title: typeLabel,
          shape: extractedShape || 'Custom',
          dimensions: extractedSize || 'Standard Size',
          notation: '',
          layersLabel: '',
          flavors: extractedFlavors.length > 0 ? extractedFlavors : ['Custom Sponge']
        });
      }
      if (costStructure && costStructure.fillings.rows.length > 0) {
        rawTierFillingGroups.push({
          groupTitle: 'Selected Interior Fillings',
          rows: costStructure.fillings.rows.map((r) => ({
            name: r.name,
            amount: r.amount
          })),
          subtotal: costStructure.fillings.subtotal
        });
      } else if (interiorFillings.length > 0) {
        const rows = interiorFillings.map((fName) => {
          const matched = lookupFilling(fName);
          return { name: matched?.name || fName, amount: (matched?.price || 0) * qty };
        });
        rawTierFillingGroups.push({
          groupTitle: 'Selected Interior Fillings',
          rows,
          subtotal: rows.reduce((s, r) => s + r.amount, 0)
        });
      }
    }

    // Reconcile Section 03 fillings totals with Chef's spec costStructure.fillings.subtotal when issued
    const specFillingsTarget = costStructure?.fillings.subtotal ?? 0;
    const rawFillingsSum = rawTierFillingGroups.reduce((s, g) => s + g.subtotal, 0);
    let tierFillingsCostGroups = rawTierFillingGroups;
    let totalFillingsAmount = rawFillingsSum;

    if (specFillingsTarget > 0) {
      totalFillingsAmount = specFillingsTarget;
      if (rawTierFillingGroups.length === 1) {
        const onlyGroup = rawTierFillingGroups[0];
        if (Math.abs(onlyGroup.subtotal - specFillingsTarget) > 1 && costStructure?.fillings.rows.length) {
          tierFillingsCostGroups = [
            {
              groupTitle: onlyGroup.groupTitle,
              rows: costStructure.fillings.rows.map((r) => ({
                name: r.name,
                amount: r.amount,
                isHalf: /half filling/i.test(r.name)
              })),
              subtotal: specFillingsTarget
            }
          ];
        }
      } else if (rawTierFillingGroups.length > 1 && Math.abs(rawFillingsSum - specFillingsTarget) > 1 && rawFillingsSum > 0) {
        const diff = specFillingsTarget - rawFillingsSum;
        tierFillingsCostGroups = rawTierFillingGroups.map((g, idx) =>
          idx === rawTierFillingGroups.length - 1
            ? {
                ...g,
                rows: [
                  ...g.rows,
                  { name: 'Fillings Quote Adjustment', amount: diff }
                ],
                subtotal: Math.max(0, g.subtotal + diff)
              }
            : g
        );
      }
    }

    // Section 07: Stacked Pricing Summary
    const positiveCustomExtras =
      costStructure?.extraRows.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0) ?? 0;
    const negativeCustomExtras =
      costStructure?.extraRows.filter((r) => r.amount < 0).reduce((s, r) => s + r.amount, 0) ?? 0;
    const orderPositiveExtras = (order.extraCharges || [])
      .filter((ex) => (ex.amount || 0) > 0)
      .reduce((s, ex) => s + ex.amount, 0);
    const orderDiscounts = (order.extraCharges || [])
      .filter((ex) => (ex.amount || 0) < 0)
      .reduce((s, ex) => s + ex.amount, 0);

    const pricingSummary: CustomCakePricingSummary = {
      baseCakePrice: costStructure?.cake.subtotal ?? (breakdown.isSpecIssued ? breakdown.customCakeSubtotal : 0),
      interiorFillingsTotal: costStructure ? costStructure.fillings.subtotal : totalFillingsAmount,
      specialtyDecorationsTotal: costStructure?.decorations.subtotal ?? 0,
      additionalExtrasTotal: positiveCustomExtras + orderPositiveExtras,
      bakedGoodsTotal: index === 0 ? breakdown.bakedGoodsSubtotal : 0,
      rushFee: index === 0 ? breakdown.rushFee : 0,
      deliveryFee: index === 0 ? breakdown.deliveryFee : 0,
      discountsTotal: Math.abs(negativeCustomExtras) + Math.abs(orderDiscounts),
      finalQuotation: index === 0 ? breakdown.totalOrderAmount : breakdown.customCakeSubtotal
    };

    const resolvedCakeName =
      cakeItem.name?.trim() && !/custom cake/i.test(cakeItem.name.trim())
        ? cakeItem.name.trim()
        : `${typeLabel}${
            cfg?.shape === 'custom' && cfg.customShapeName?.trim()
              ? ` · ${cfg.customShapeName.trim()}`
              : ''
          }`;

    const configSectionTitle =
      cfg?.cakeType === 'bento' || (!cfg && /bento cake(?!\s*combo)/i.test(cakeItem.name || ''))
        ? '02 — BENTO CONFIGURATION'
        : cfg?.cakeType === 'bento_combo' || (!cfg && /bento.*combo/i.test(cakeItem.name || ''))
        ? '02 — BENTO COMBO CONFIGURATION'
        : cfg?.cakeType === 'layered' || (!cfg && /layered/i.test(cakeItem.name || ''))
        ? '02 — LAYERED CAKE CONFIGURATION'
        : '02 — TIER CONFIGURATION';

    return {
      id: cakeItem.id,
      cakeName: resolvedCakeName,
      configSectionTitle,
      orderQuantityLabel: `${qty}x ${typeLabel}`,
      detailsRows,
      tierConfigs,
      interiorFillings,
      tierFillingsCostGroups,
      totalFillingsAmount,
      frostingAndColors,
      finishesAndPackaging,
      designDirection,
      inscription,
      specialNotes,
      hasReferencePhoto: extractItemInspoPhotos(cakeItem).length > 0,
      costBreakdownRows: index === 0 ? costBreakdownRows : [],
      costStructure,
      pricingSummary,
      customCakeSubtotal: breakdown.customCakeSubtotal
    };
  });
};

export const buildFulfillmentConfirmation = (
  order: Order,
  breakdown: OrderPaymentBreakdown,
  bakerySettings: BakerySettings,
  scheduledDateFormatted: string,
  timeWindowLabel: string
): InvoiceFulfillmentConfirmation => {
  const isPickup = order.fulfillmentMethod === 'pickup';
  const isProofAttached = order.status === 'payment_proof_received';

  const statusHeadline = breakdown.isFullyPaid
    ? '100% Paid & Verified.'
    : isProofAttached
    ? 'Transfer Proof Received — Pending Studio Verification.'
    : 'Awaiting Payment Verification.';

  if (isPickup) {
    const confirmationLine = breakdown.isFullyPaid
      ? `Your order is confirmed for pickup at ${bakerySettings.location}.`
      : `Once payment is verified, your order is scheduled for pickup at ${bakerySettings.location}.`;
    return {
      statusHeadline,
      confirmationLine,
      pickupCode: order.pickupCode,
      pickupCodeUsed: Boolean(order.pickupCodeUsed)
    };
  }

  const destination = order.deliveryAddress?.trim() || bakerySettings.location;
  const confirmationLine = breakdown.isFullyPaid
    ? `Your order is confirmed for courier delivery to ${destination} on ${scheduledDateFormatted} (${timeWindowLabel}).`
    : `Once payment is verified, your order is scheduled for courier delivery to ${destination} on ${scheduledDateFormatted} (${timeWindowLabel}).`;

  const riderPart = order.dispatchRiderPhone ? `Dispatch Rider: ${order.dispatchRiderPhone}. ` : '';
  const feePart =
    order.courierFeeNote?.trim() ||
    'Courier logistics fee is independent and settled directly with the dispatch rider.';

  return {
    statusHeadline,
    confirmationLine,
    courierNote: `${riderPart}${feePart}`
  };
};

export const buildStructuredInvoiceData = (params: {
  order: Order;
  specification?: OrderSpecification;
  docType: 'invoice' | 'specification';
  stage: InvoiceStage;
  bakerySettings: BakerySettings;
  menuItems?: MenuItem[];
  cakeFillings?: CakeFilling[];
  decorations?: SpecialtyDecoration[];
}): StructuredInvoiceViewModel => {
  const {
    order,
    specification,
    docType,
    stage,
    bakerySettings,
    menuItems = INITIAL_MENU_ITEMS,
    cakeFillings = CAKE_FILLINGS,
    decorations = INITIAL_DECORATIONS
  } = params;

  const activeSpecInput = specification || order.specification;
  const breakdown = getOrderPaymentBreakdown(order, activeSpecInput);
  const activeSpec = breakdown.isSpecIssued ? activeSpecInput : undefined;

  const cleanOrderNum = order.orderNumber.replace(/^MIMA-/, '');
  const stageSuffix =
    docType === 'invoice' && breakdown.isSplitPayment
      ? stage === 'initial'
        ? '-P1'
        : '-P2'
      : '';
  const docRef =
    docType === 'specification'
      ? `SPEC-${cleanOrderNum}`
      : `INV-${cleanOrderNum}${stageSuffix}`;

  const issuedDateFormatted = formatHumanDate(order.createdAt, false);
  const scheduledDateFormatted = formatHumanDate(order.scheduledDate, true);
  const timeWindowLabel = order.customTime
    ? `${order.customTime} (${DELIVERY_WINDOW_LABELS_READABLE[order.deliveryWindow] || 'Custom Time'})`
    : DELIVERY_WINDOW_LABELS_READABLE[order.deliveryWindow] || 'Scheduled Bakehouse Window';

  const scheduledDateAndTimeLabel = `${scheduledDateFormatted} · ${timeWindowLabel}`;

  const bakedGoodsItems = (order.items || []).filter((i) => i.type !== 'custom_cake');
  const rawBakedGoodsSections = bakedGoodsItems.map((item) =>
    decomposeBakedGoodItem(item, menuItems, cakeFillings)
  );

  // Consolidate multiple Crunchy Artisan Chin Chin rows (Sachet & Bottle) cleanly under one section table
  const bakedGoodsSections: BakedGoodInvoiceSection[] = [];
  rawBakedGoodsSections.forEach((sec) => {
    if (sec.productName === 'Crunchy Artisan Chin Chin') {
      const existing = bakedGoodsSections.find(
        (s) => s.productName === 'Crunchy Artisan Chin Chin'
      );
      if (existing) {
        existing.baseRows = [...existing.baseRows, ...sec.baseRows];
        existing.itemTotal += sec.itemTotal;
        return;
      }
    }
    bakedGoodsSections.push(sec);
  });

  const customCakeSections = buildCustomCakeSections(
    order,
    breakdown,
    activeSpec,
    cakeFillings,
    decorations
  );

  const orderLevelExtras = (order.extraCharges || [])
    .filter((ex) => (ex.amount || 0) > 0)
    .map((ex) => ({ name: ex.name, amount: ex.amount }));

  const fulfillmentConfirmation = buildFulfillmentConfirmation(
    order,
    breakdown,
    bakerySettings,
    scheduledDateFormatted,
    timeWindowLabel
  );

  const thankYouHeading = 'THANK YOU FOR YOUR ORDER 🤍';
  const thankYouSignature = 'Chef Mima';
  const thankYouMessage = breakdown.isBakedGoodsOnly
    ? 'Thank you for choosing us, buttercup! We hope you savour every bite and enjoy your baked delights as much as we enjoyed preparing them for you. We look forward to being part of more of your special moments and serving you again soon!'
    : 'Made with feeling, fine ingredients and a little love in every detail.';

  return {
    breakdown,
    docRef,
    issuedDateFormatted,
    scheduledDateFormatted,
    scheduledDateAndTimeLabel,
    timeWindowLabel,
    bakedGoodsSections,
    customCakeSections,
    orderLevelExtras,
    fulfillmentConfirmation,
    thankYouHeading,
    thankYouSignature,
    thankYouMessage
  };
};
