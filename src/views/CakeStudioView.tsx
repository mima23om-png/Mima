import React, { useState, useEffect } from 'react';
import { useBakery } from '../context/BakeryContext';
import {
  CustomCakeConfig,
  CustomCakeShapeOptionId,
  CakeShape,
  CakeTierConfig,
  DeliveryWindow,
  FulfillmentMethod,
  CandleSelection
} from '../types';
import {
  CAKE_FLAVORS,
  FROSTING_OPTIONS,
  SOCIAL_MEDIA_APPS
} from '../data/initialData';

import { parseColorPalette, sanitizeColorString } from '../utils/colorParser';
import { isCustomQuoteDecoration } from '../utils/customCakeSpec';
import { compressInspoImages, formatCandleSelectionSummary } from '../utils/imageUpload';
import { CelebrationCandlesConfigurator } from '../components/CelebrationCandlesConfigurator';
import { SpongeLayerIllustration } from '../components/CakeStructureIllustrations';
import {
  CatalogPhotoLightbox,
  CatalogPhotoThumb,
  EnlargedCatalogPhoto
} from '../components/CatalogPhotoThumb';
import { CakeFlavorOptionCard } from '../components/CakeFlavorOptionCard';
import {
  getBentoComboMediaKey,
  getCustomFlavorMediaKey,
  getFillingMediaKey
} from '../utils/catalogMedia';
import {
  TieredCakeBuilder,
  TIERED_SHAPES,
  formatTierSizeNotation,
  getTierRoleLabel,
  reconcileTiersForCount
} from '../components/TieredCakeBuilder';
import {
  LAYERED_CAKE_RULE_ITEMS,
  canAddExtraHalfFilling,
  flavorMatchesBestPairing,
  getHalfFillingPrice,
  getMatchedBestPairings,
  getMaxFillingsForCategory,
  getMaxFlavorsForCategory
} from '../utils/cakeRules';
import {
  checkDateAvailability,
  CUSTOM_CAKE_FILLED_MSG,
  formatTime24To12,
  getTodayOrderCounts,
  normalizeTimeTo24,
  toLocalIsoDate
} from '../utils/orderGuards';
import {
  Sparkles,
  Check,
  Upload,
  Info,
  ArrowRight,
  Send,
  Layers,
  Heart,
  Circle,
  Square,
  Clock,
  Truck,
  ShieldCheck,
  Star,
  AlertTriangle
} from 'lucide-react';

interface CakeStudioViewProps {
  setCurrentTab: (tab: string) => void;
}

export type CustomCakeCategory = 'bento' | 'bento_combo' | 'layered' | 'tiered';

export const CakeStudioView: React.FC<CakeStudioViewProps> = ({ setCurrentTab }) => {
  const {
    menuItems,
    decorations,
    cakeFillings,
    acrylicBoxStock,
    acrylicBoxPrices,
    orders,
    blockedSlots,
    bookingLimits,
    candleSettings,
    customCakeAvailability,
    isBakeryOpen,
    currentClient,
    customerAuthEmail,
    createCustomCakeOrder,
    setActiveOrderSearch,
    studioTaglines,
    bakerySettings,
    catalogMedia,
    notify
  } = useBakery();

  const [enlargedPhoto, setEnlargedPhoto] = useState<EnlargedCatalogPhoto | null>(null);

  const studioAvailableFlavors = React.useMemo(() => {
    const customPlain = menuItems.find((m) => m.id === 'item_plain_cakes')?.flavorOptions || [];
    const customCup = menuItems.find((m) => m.id === 'item_cupcakes')?.flavorOptions || [];
    return Array.from(new Set([...CAKE_FLAVORS, ...customPlain, ...customCup]));
  }, [menuItems]);

  // 1. CAKE SUBTYPE CATEGORY
  const ALL_CATEGORIES: CustomCakeCategory[] = ['bento', 'bento_combo', 'layered', 'tiered'];
  const availableCategories = ALL_CATEGORIES.filter(
    (catId) => customCakeAvailability.categories?.[catId] !== false
  );
  const hasAnyAvailableCategory = availableCategories.length > 0;
  const [cakeCategory, setCakeCategory] = useState<CustomCakeCategory>(
    () => availableCategories[0] || 'bento'
  );

  // Bento Combo Cupcake package count (4, 6, 8) + per-flavor cupcake allocation (zero prefill)
  const [bentoCupcakesCount, setBentoCupcakesCount] = useState<number>(4);
  const [bentoCupcakeFlavorCounts, setBentoCupcakeFlavorCounts] = useState<Record<string, number>>({});

  // Tiered cake tiers (2, 3, 4, 5, 6) + swipeable per-tier configuration
  const [tiersCount, setTiersCount] = useState<number>(2);
  const [tiersConfig, setTiersConfig] = useState<CakeTierConfig[]>(() =>
    reconcileTiersForCount([], 2, 8, 12)
  );
  const [activeTierIndex, setActiveTierIndex] = useState<number>(0);

  // 2. SHAPE & DIMENSIONS
  const [shape, setShape] = useState<CakeShape>('circle');
  const [customShapeName, setCustomShapeName] = useState<string>('');
  const [isBakerFreestyle, setIsBakerFreestyle] = useState<boolean>(false);
  const [inches, setInches] = useState<number>(4);
  const [rectWidth, setRectWidth] = useState<number>(6);
  const [rectLength, setRectLength] = useState<number>(10);
  const [rectWidthInput, setRectWidthInput] = useState<string>('6');
  const [rectLengthInput, setRectLengthInput] = useState<string>('10');
  const [rectDimensionNote, setRectDimensionNote] = useState<string | null>(null);
  const [layers, setLayers] = useState<number>(2);

  // Lead time: standard (48h+) vs express (<48h)
  const [leadTime, setLeadTime] = useState<'standard' | 'express'>('standard');

  const handleChangeTiersCount = (nextCount: number) => {
    setTiersCount(nextCount);
    setTiersConfig((prev) => reconcileTiersForCount(prev, nextCount, rectWidth, rectLength));
    setActiveTierIndex((prevIdx) => Math.max(0, Math.min(nextCount - 1, prevIdx)));
  };

  // Auto-switch to first available cake category if active category is marked Not Available
  useEffect(() => {
    if (
      customCakeAvailability.categories?.[cakeCategory] === false &&
      availableCategories.length > 0
    ) {
      setCakeCategory(availableCategories[0]);
    }
  }, [cakeCategory, customCakeAvailability.categories]);

  // Synchronize shape & inches when cake category switches
  useEffect(() => {
    if (cakeCategory === 'bento') {
      if (shape !== 'circle' && shape !== 'heart') setShape('circle');
      if (inches !== 4 && inches !== 5) setInches(4);
      if (layers > 4) setLayers(2);
    } else if (cakeCategory === 'bento_combo') {
      if (shape !== 'circle' && shape !== 'heart') setShape('circle');
      if (inches !== 4 && inches !== 5) setInches(4);
      if (layers > 2) setLayers(2);
    } else if (cakeCategory === 'layered') {
      if (inches < 6) setInches(8);
      if (layers < 2) setLayers(4);
    } else if (cakeCategory === 'tiered') {
      if (!TIERED_SHAPES.some((s) => s.id === shape)) setShape('circle');
      if (inches < 8) setInches(10);
      setTiersConfig((prev) => reconcileTiersForCount(prev, tiersCount, rectWidth, rectLength));
    }
  }, [cakeCategory]);

  const syncBottomTierRectangle = (nextW: number, nextL: number) => {
    if (cakeCategory !== 'tiered') return;
    setTiersConfig((prev) =>
      prev.map((tier, idx) => {
        if (idx === 0) {
          return { ...tier, rectWidth: nextW, rectLength: nextL };
        }
        return tier;
      })
    );
  };

  const applyRectWidth = (val: number) => {
    const clampedW = Math.max(6, Math.min(10, val));
    setRectWidth(clampedW);
    setRectWidthInput(String(clampedW));
    let resolvedL = rectLength;
    if (rectLength <= clampedW) {
      resolvedL = Math.min(30, clampedW + 1);
      setRectLength(resolvedL);
      setRectLengthInput(String(resolvedL));
      setRectDimensionNote(`Length must always be strictly greater than width — adjusted length to ${resolvedL}".`);
    } else {
      setRectDimensionNote(null);
    }
    syncBottomTierRectangle(clampedW, resolvedL);
  };

  const applyRectLength = (val: number) => {
    const minLen = Math.max(7, rectWidth + 1);
    const clampedL = Math.max(minLen, Math.min(30, val));
    setRectLength(clampedL);
    setRectLengthInput(String(clampedL));
    if (val <= rectWidth || val < 7 || val > 30) {
      setRectDimensionNote(`Length adjusted to ${clampedL}" (must be ${minLen}–30" and greater than ${rectWidth}" width).`);
    } else {
      setRectDimensionNote(null);
    }
    syncBottomTierRectangle(rectWidth, clampedL);
  };

  const handleRectWidthTyping = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    setRectWidthInput(digits);
    const parsed = parseInt(digits, 10);
    if (!isNaN(parsed) && parsed >= 6 && parsed <= 10) {
      setRectWidth(parsed);
      let resolvedL = rectLength;
      if (rectLength <= parsed) {
        resolvedL = Math.min(30, parsed + 1);
        setRectLength(resolvedL);
        setRectLengthInput(String(resolvedL));
        setRectDimensionNote(`Length adjusted to ${resolvedL}" so it stays greater than ${parsed}" width.`);
      } else {
        setRectDimensionNote(null);
      }
      syncBottomTierRectangle(parsed, resolvedL);
    }
  };

  const handleRectLengthTyping = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    setRectLengthInput(digits);
    const parsed = parseInt(digits, 10);
    if (!isNaN(parsed) && parsed >= 7 && parsed <= 30 && parsed > rectWidth) {
      setRectLength(parsed);
      setRectDimensionNote(null);
      syncBottomTierRectangle(rectWidth, parsed);
    }
  };

  // 3. CAKE FLAVORS & FILLINGS (Zero prefill — client picks explicitly)
  // Rules:
  // - Bento Cake: 1–4 layers, max 3 cake flavors, max 3 fillings
  // - Bento Cake Combo: 1–2 layers, max 2 cake flavors, max 1 filling + per-flavor cupcake count
  // - Layered / Tiered: 1L=1 flv/0 fil, 2L=2 flv/1 fil, 3L=3 flv/2 fil, 4L=4 flv/3 fil (+½ opt), 5-6L=5 flv/4 fil (+½ opt)
  const maxFlavors = getMaxFlavorsForCategory(cakeCategory, layers);
  const maxFillings = getMaxFillingsForCategory(cakeCategory, layers);
  const allowsExtraHalfFilling = canAddExtraHalfFilling(cakeCategory, layers);

  const [selectedFlavors, setSelectedFlavors] = useState<string[]>([]);
  const [selectedFillings, setSelectedFillings] = useState<string[]>([]);
  const [extraHalfFilling, setExtraHalfFilling] = useState<string>('');

  const totalAllocatedCupcakes = React.useMemo(
    () => Object.values(bentoCupcakeFlavorCounts).reduce((sum, n) => sum + n, 0),
    [bentoCupcakeFlavorCounts]
  );

  const handleSelectBentoCupcakesCount = (nextCount: number) => {
    setBentoCupcakesCount(nextCount);
    setBentoCupcakeFlavorCounts((prev) => {
      let running = 0;
      const trimmed: Record<string, number> = {};
      for (const [flv, qty] of Object.entries(prev)) {
        if (qty <= 0 || running >= nextCount) continue;
        const allow = Math.min(qty, nextCount - running);
        if (allow > 0) {
          trimmed[flv] = allow;
          running += allow;
        }
      }
      return trimmed;
    });
  };

  const adjustCupcakeFlavorCount = (flavor: string, delta: number) => {
    if (!selectedFlavors.includes(flavor)) return;
    setBentoCupcakeFlavorCounts((prev) => {
      const current = prev[flavor] || 0;
      const nextVal = Math.max(0, current + delta);
      if (delta > 0) {
        const currentTotal = Object.values(prev).reduce((s, n) => s + n, 0);
        if (currentTotal >= bentoCupcakesCount) {
          notify(
            `All ${bentoCupcakesCount} cupcakes in your combo are assigned. Decrease another flavor first or increase combo count.`,
            'warning'
          );
          return prev;
        }
      }
      const next = { ...prev };
      if (nextVal <= 0) {
        delete next[flavor];
      } else {
        next[flavor] = nextVal;
      }
      return next;
    });
  };

  // Keep selected flavors & fillings valid when layers or category changes
  useEffect(() => {
    setSelectedFlavors((prev) => (prev.length > maxFlavors ? prev.slice(0, maxFlavors) : prev));
    if (maxFillings === 0) {
      setSelectedFillings([]);
    } else if (Number.isFinite(maxFillings)) {
      setSelectedFillings((prev) => (prev.length > maxFillings ? prev.slice(0, maxFillings) : prev));
    }
    if (!allowsExtraHalfFilling && extraHalfFilling) {
      setExtraHalfFilling('');
    }
  }, [layers, cakeCategory, maxFlavors, maxFillings, allowsExtraHalfFilling, extraHalfFilling]);

  // Prune any combo cupcake allocation for cake flavors the client deselected
  useEffect(() => {
    setBentoCupcakeFlavorCounts((prev) => {
      let changed = false;
      const pruned: Record<string, number> = {};
      for (const [flv, qty] of Object.entries(prev)) {
        if (selectedFlavors.includes(flv) && qty > 0) {
          pruned[flv] = qty;
        } else if (qty > 0) {
          changed = true;
        }
      }
      return changed ? pruned : prev;
    });
  }, [selectedFlavors]);

  // Keep shape, flavours, and fillings synced with live Owner Availability controls
  useEffect(() => {
    const allowedShapesForCat: CakeShape[] =
      cakeCategory === 'bento' || cakeCategory === 'bento_combo'
        ? ['circle', 'heart']
        : ['circle', 'square', 'rectangle', 'heart', 'oval', 'custom'];

    if (
      !allowedShapesForCat.includes(shape) ||
      customCakeAvailability.shapes[shape as CustomCakeShapeOptionId] === false
    ) {
      const nextAvailShape = allowedShapesForCat.find(
        (sh) => customCakeAvailability.shapes[sh as CustomCakeShapeOptionId] !== false
      );
      if (nextAvailShape && nextAvailShape !== shape) {
        setShape(nextAvailShape);
      }
    }

    setSelectedFlavors((prev) => {
      const filtered = prev.filter((f) => customCakeAvailability.flavors[f] !== false);
      return filtered.length === prev.length ? prev : filtered;
    });

    const isFillingAvail = (fId: string) => {
      const found = cakeFillings.find((f) => f.id === fId);
      return found ? found.available !== false : true;
    };

    setSelectedFillings((prev) => {
      const filtered = prev.filter(isFillingAvail);
      return filtered.length === prev.length ? prev : filtered;
    });

    if (extraHalfFilling && !isFillingAvail(extraHalfFilling)) {
      setExtraHalfFilling('');
    }

    setTiersConfig((prev) => {
      let changed = false;
      const next = prev.map((tier) => {
        const nextFlv = tier.flavors.filter((f) => customCakeAvailability.flavors[f] !== false);
        const nextFil = tier.fillings.filter(isFillingAvail);
        const nextHalf =
          tier.extraHalfFilling && !isFillingAvail(tier.extraHalfFilling)
            ? undefined
            : tier.extraHalfFilling;
        if (
          nextFlv.length !== tier.flavors.length ||
          nextFil.length !== tier.fillings.length ||
          nextHalf !== tier.extraHalfFilling
        ) {
          changed = true;
          return { ...tier, flavors: nextFlv, fillings: nextFil, extraHalfFilling: nextHalf };
        }
        return tier;
      });
      return changed ? next : prev;
    });
  }, [cakeCategory, shape, customCakeAvailability, cakeFillings, extraHalfFilling]);

  const toggleCakeFlavor = (flavor: string) => {
    if (selectedFlavors.includes(flavor)) {
      setSelectedFlavors((prev) => prev.filter((f) => f !== flavor));
      return;
    }

    if (customCakeAvailability.flavors[flavor] === false) {
      notify(`${flavor} is currently marked Not available.`, 'warning');
      return;
    }

    if (maxFlavors === 1) {
      setSelectedFlavors([flavor]);
      return;
    }

    if (selectedFlavors.length >= maxFlavors) {
      const catLabel =
        cakeCategory === 'bento'
          ? 'Bento cake'
          : cakeCategory === 'bento_combo'
          ? 'Bento combo'
          : `${layers} layer cake`;
      notify(`${catLabel} (${layers}L) allows up to ${maxFlavors} flavors.`, 'warning');
      return;
    }

    setSelectedFlavors((prev) => [...prev, flavor]);
  };

  const toggleCakeFilling = (fillingId: string) => {
    if (layers === 1 || maxFillings === 0) return;
    if (selectedFillings.includes(fillingId)) {
      setSelectedFillings((prev) => prev.filter((id) => id !== fillingId));
      return;
    }
    const filObjCheck = cakeFillings.find((f) => f.id === fillingId);
    if (filObjCheck && filObjCheck.available === false) {
      notify(`${filObjCheck.name} filling is currently out of stock.`, 'warning');
      return;
    }
    if (allowsExtraHalfFilling && extraHalfFilling === fillingId) {
      setExtraHalfFilling('');
      return;
    }
    if (maxFillings === 1 && !allowsExtraHalfFilling) {
      setSelectedFillings([fillingId]);
      return;
    }
    if (selectedFillings.length < maxFillings) {
      setSelectedFillings((prev) => [...prev, fillingId]);
      return;
    }
    if (allowsExtraHalfFilling) {
      const filObj = cakeFillings.find((f) => f.id === fillingId);
      const halfPrice = getHalfFillingPrice(filObj?.price || 0);
      setExtraHalfFilling(fillingId);
      notify(
        `Selected ${filObj?.name || 'filling'} as half filling at 50% off (+₦${halfPrice.toLocaleString()}).`,
        'success'
      );
      return;
    }
    const catLabel =
      cakeCategory === 'bento'
        ? 'Bento cake'
        : cakeCategory === 'bento_combo'
        ? 'Bento combo'
        : `${layers}-layer cake`;
    notify(
      `${catLabel} allows up to ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}.`,
      'warning'
    );
  };

  // 4. FROSTING TYPE - STRICTLY ONLY American Buttercream or Whipped Cream (synced with Owner availability)
  const cupcakeMenuConfig = menuItems.find((m) => m.id === 'item_cupcakes');
  const isButtercreamAvail =
    customCakeAvailability.frostingAvailability?.['American Buttercream'] !== false &&
    cupcakeMenuConfig?.optionAvailability?.['frosting_American Buttercream'] !== false &&
    cupcakeMenuConfig?.optionAvailability?.['American Buttercream'] !== false;
  const isWhippedCreamAvail =
    customCakeAvailability.frostingAvailability?.['Whipped Cream'] !== false &&
    cupcakeMenuConfig?.optionAvailability?.['frosting_Whipped Cream'] !== false &&
    cupcakeMenuConfig?.optionAvailability?.['Whipped Cream'] !== false;
  const [frostingType, setFrostingType] = useState<'American Buttercream' | 'Whipped Cream'>('American Buttercream');

  useEffect(() => {
    if (frostingType === 'American Buttercream' && !isButtercreamAvail && isWhippedCreamAvail) {
      setFrostingType('Whipped Cream');
    } else if (frostingType === 'Whipped Cream' && !isWhippedCreamAvail && isButtercreamAvail) {
      setFrostingType('American Buttercream');
    }
  }, [frostingType, isButtercreamAvail, isWhippedCreamAvail]);

  // 5. COLORS: Strictly empty until client picks or types (e.g. purple, blue, red -> 🟣🔵🔴)
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [customColorText, setCustomColorText] = useState<string>('');

  // 6. LETTERING & SOCIAL & LOGISTICS (Zero prefill)
  const [messageOnCake, setMessageOnCake] = useState<string>('');
  const [inspoPhotoUrls, setInspoPhotoUrls] = useState<string[]>([]);
  const [specialNotes, setSpecialNotes] = useState<string>('');
  const [dispatchChannelPreference, setDispatchChannelPreference] = useState<'thread' | 'whatsapp' | 'social'>('thread');
  const [socialPlatform, setSocialPlatform] = useState<string>(SOCIAL_MEDIA_APPS[0]);
  const [socialHandle, setSocialHandle] = useState<string>('');

  // 7. SPECIALTY LUXE DECORATIONS (Zero prefill)
  const [selectedDecorations, setSelectedDecorations] = useState<string[]>([]);
  const [candleSelection, setCandleSelection] = useState<CandleSelection>({
    types: [],
    numberText: '',
    colors: [],
    customColor: ''
  });

  // Client Details & Submission Modal (Zero prefill)
  const [showConsultationModal, setShowConsultationModal] = useState(false);
  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('');
  const [clientEmail, setClientEmail] = useState<string>(
    currentClient?.email || customerAuthEmail || ''
  );
  const [fulfillmentMethod, setFulfillmentMethod] = useState<FulfillmentMethod>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');

  const todayCounts = React.useMemo(
    () => getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits),
    [orders, blockedSlots, bookingLimits]
  );
  const isCustomDailyBlocked = todayCounts.isCustomCakeIntakeBlocked;

  const getTurnaroundDateIso = (mode: 'standard' | 'express') =>
    toLocalIsoDate(new Date(Date.now() + 86400000 * (mode === 'express' ? 1 : 2)));

  const [scheduledDate, setScheduledDate] = useState<string>(() => getTurnaroundDateIso('standard'));
  const [deliveryWindow, setDeliveryWindow] = useState<DeliveryWindow>('midday');
  const [customTime, setCustomTime] = useState<string>('');

  useEffect(() => {
    setScheduledDate(getTurnaroundDateIso(leadTime));
  }, [leadTime]);

  useEffect(() => {
    if (leadTime === 'standard' && !todayCounts.is48hAvailable && todayCounts.is24hAvailable) {
      setLeadTime('express');
    } else if (leadTime === 'express' && !todayCounts.is24hAvailable && todayCounts.is48hAvailable) {
      setLeadTime('standard');
    }
  }, [leadTime, todayCounts.is48hAvailable, todayCounts.is24hAvailable]);

  const scheduledAvailability = React.useMemo(
    () =>
      checkDateAvailability({
        isoDate: scheduledDate,
        category: 'custom_cake',
        fulfillmentMethod,
        orders,
        blockedSlots,
        deliveryWindow,
        customTime: deliveryWindow === 'custom' ? customTime : undefined,
        leadTime,
        limits: bookingLimits
      }),
    [scheduledDate, fulfillmentMethod, orders, blockedSlots, deliveryWindow, customTime, leadTime, bookingLimits]
  );

  const normalizedCustomInput24 = normalizeTimeTo24(customTime);
  const isCustomTimeBlockedOnDate =
    deliveryWindow === 'custom' &&
    Boolean(normalizedCustomInput24) &&
    scheduledAvailability.blockedCustomTimes.some(
      (t) => normalizeTimeTo24(t) === normalizedCustomInput24
    );

  const showToast = (msg: string, type: 'info' | 'success' | 'warning' = 'success') => {
    notify(msg, type);
  };

  const tieredBottomTier = tiersConfig[0];
  const effectiveInchesForBox =
    cakeCategory === 'tiered' && tieredBottomTier
      ? shape === 'rectangle'
        ? Math.max(tieredBottomTier.rectWidth || rectWidth, tieredBottomTier.rectLength || rectLength)
        : tieredBottomTier.inches
      : shape === 'rectangle'
      ? Math.max(rectWidth, rectLength)
      : inches;

  const activeAcrylicKey =
    cakeCategory === 'bento'
      ? `Bento ${inches === 5 ? '5" Box' : '4" Mini Box'}`
      : cakeCategory === 'bento_combo'
      ? 'Bento + Cupcakes Combo'
      : cakeCategory === 'tiered' && tieredBottomTier
      ? `Round / Square ${Math.min(10, effectiveInchesForBox)}"`
      : shape === 'rectangle' && rectLength <= 10
      ? `Round / Square ${Math.min(10, Math.max(rectWidth, rectLength))}"`
      : `Round / Square ${inches}"`;

  const isAcrylicBoxStockAvailable =
    effectiveInchesForBox <= 10 &&
    (acrylicBoxStock[activeAcrylicKey] !== undefined ? acrylicBoxStock[activeAcrylicKey] : true);

  // Auto remove acrylic box if inches > 10 or size out of stock
  useEffect(() => {
    if (!isAcrylicBoxStockAvailable && selectedDecorations.includes('decor_acrylic_box')) {
      setSelectedDecorations((prev) => prev.filter((id) => id !== 'decor_acrylic_box'));
      showToast(
        effectiveInchesForBox > 10
          ? 'Acrylic Box removed: Clear acrylic box is strictly available up to 10" cakes.'
          : `Acrylic Box removed: ${activeAcrylicKey} is currently marked Out of Stock.`,
        'warning'
      );
    }
  }, [inches, rectWidth, rectLength, shape, cakeCategory, isAcrylicBoxStockAvailable, effectiveInchesForBox]);

  // Color selection toggle (syncs swatch buttons with customColorText)
  const SWATCH_PALETTE = [
    { name: 'Red 🔴', keyword: 'Red', emoji: '🔴', hex: '#DC2626' },
    { name: 'Blue 🔵', keyword: 'Blue', emoji: '🔵', hex: '#2563EB' },
    { name: 'Deep Blue 🔷', keyword: 'Deep Blue', emoji: '🔵', hex: '#1E3A8A' },
    { name: 'Purple 🟣', keyword: 'Purple', emoji: '🟣', hex: '#7C3AED' },
    { name: 'Lavender 🪻', keyword: 'Lavender', emoji: '🪻', hex: '#A78BFA' },
    { name: 'Gray 🩶', keyword: 'Gray', emoji: '🩶', hex: '#6B7280' },
    { name: 'Black ⚫', keyword: 'Black', emoji: '⚫', hex: '#1C1917' },
    { name: 'Brown 🟤', keyword: 'Brown', emoji: '🟤', hex: '#78350F' },
    { name: 'White ⚪', keyword: 'White', emoji: '⚪', hex: '#FDFBF7' },
    { name: 'Pink 🌸', keyword: 'Pink', emoji: '🩷', hex: '#F472B6' },
    { name: 'Yellow 🟡', keyword: 'Yellow', emoji: '🟡', hex: '#D97706' },
    { name: 'Green 🟢', keyword: 'Green', emoji: '🟢', hex: '#15803D' }
  ];

  const toggleColor = (colorName: string) => {
    const isAlready = selectedColors.includes(colorName);
    const next = isAlready
      ? selectedColors.filter((c) => c !== colorName)
      : [...selectedColors, colorName];
    setSelectedColors(next);
    const cleanText = next
      .map((c) => c.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim())
      .join(', ');
    setCustomColorText(cleanText);
  };

  const handleCustomColorInput = (val: string) => {
    setCustomColorText(val);
    const lower = val.toLowerCase();
    const matchedSwatches = SWATCH_PALETTE.filter((s) =>
      lower.includes(s.keyword.toLowerCase())
    ).map((s) => s.name);
    setSelectedColors(matchedSwatches);
  };

  const activeColorTokens = parseColorPalette(
    customColorText.trim() || selectedColors.join(', ')
  );

  // Decoration toggle
  const toggleDecoration = (decId: string) => {
    if (decId === 'decor_acrylic_box' && !isAcrylicBoxStockAvailable) {
      showToast(
        effectiveInchesForBox > 10
          ? 'Clear acrylic cake boxes are strictly available for cakes up to 10 inches.'
          : `Clear acrylic cake box (${activeAcrylicKey}) is currently Out of Stock.`,
        'warning'
      );
      return;
    }
    if (selectedDecorations.includes(decId)) {
      setSelectedDecorations(selectedDecorations.filter((d) => d !== decId));
    } else {
      setSelectedDecorations([...selectedDecorations, decId]);
    }
  };

  // Photo Upload (Supports multiple compressed reference photos, max 5)
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const next = await compressInspoImages(files, inspoPhotoUrls, 5);
    if (next.length > inspoPhotoUrls.length) {
      showToast(
        `${next.length - inspoPhotoUrls.length} inspiration photo${
          next.length - inspoPhotoUrls.length > 1 ? 's' : ''
        } uploaded!`
      );
    }
    setInspoPhotoUrls(next);
    e.target.value = '';
  };

  const plainColorNames = activeColorTokens.map((t) => t.label).filter(Boolean);
  const plainColorText = sanitizeColorString(customColorText) || plainColorNames.join(', ');

  // Active unique flavors and fillings (combines per-tier choices when cakeCategory === 'tiered')
  const tieredUniqueFlavors = React.useMemo(
    () => Array.from(new Set(tiersConfig.flatMap((t) => t.flavors))),
    [tiersConfig]
  );
  const tieredAllFillings = React.useMemo(
    () => tiersConfig.flatMap((t) => t.fillings),
    [tiersConfig]
  );
  const tieredFillingsSubtotal = React.useMemo(
    () =>
      tiersConfig.reduce((sum, t) => {
        const tierStd = t.fillings.reduce((s, fId) => {
          const fil = cakeFillings.find((f) => f.id === fId);
          return s + (fil?.price || 0);
        }, 0);
        const halfFil =
          t.layers >= 4 && t.extraHalfFilling
            ? cakeFillings.find((f) => f.id === t.extraHalfFilling)
            : undefined;
        return sum + tierStd + (halfFil ? getHalfFillingPrice(halfFil.price) : 0);
      }, 0),
    [tiersConfig, cakeFillings]
  );

  const uniqueFlavors = cakeCategory === 'tiered' ? tieredUniqueFlavors : selectedFlavors;
  const uniqueFillings =
    cakeCategory === 'tiered' ? tieredAllFillings : layers === 1 ? [] : selectedFillings;

  const cupcakeBreakdownList = Object.entries(bentoCupcakeFlavorCounts)
    .filter(([, count]) => count > 0)
    .map(([flavor, count]) => `${count}× ${flavor}`);

  const activeTierInches =
    cakeCategory === 'tiered'
      ? shape === 'rectangle'
        ? tiersConfig[0]?.rectLength || rectLength
        : tiersConfig[0]?.inches || 10
      : shape === 'rectangle'
      ? rectLength
      : inches;
  const activeTotalLayers =
    cakeCategory === 'tiered'
      ? tiersConfig.reduce((sum, t) => sum + t.layers, 0)
      : layers;

  const currentConfig: CustomCakeConfig = {
    cakeType: cakeCategory,
    tiersCount: cakeCategory === 'tiered' ? tiersCount : undefined,
    tiers: cakeCategory === 'tiered' ? tiersConfig : undefined,
    bentoCupcakesCount: cakeCategory === 'bento_combo' ? bentoCupcakesCount : undefined,
    bentoCupcakeFlavorCounts:
      cakeCategory === 'bento_combo' ? bentoCupcakeFlavorCounts : undefined,
    shape,
    inches: activeTierInches,
    rectWidth:
      shape === 'rectangle'
        ? cakeCategory === 'tiered'
          ? tiersConfig[0]?.rectWidth || rectWidth
          : rectWidth
        : undefined,
    rectLength:
      shape === 'rectangle'
        ? cakeCategory === 'tiered'
          ? tiersConfig[0]?.rectLength || rectLength
          : rectLength
        : undefined,
    layers: activeTotalLayers,
    flavors: uniqueFlavors,
    fillings: uniqueFillings,
    extraHalfFilling: allowsExtraHalfFilling && extraHalfFilling ? extraHalfFilling : undefined,
    frostingType,
    frostingColor: plainColorText,
    selectedColors: plainColorNames,
    customColorsDescription: plainColorText,
    customShapeName: shape === 'custom' ? customShapeName : undefined,
    isBakerFreestyle,
    clientSocialPlatform: dispatchChannelPreference === 'social' ? socialPlatform : undefined,
    clientSocialHandle: dispatchChannelPreference === 'social' ? socialHandle.trim() : undefined,
    messageOnCake,
    inspoPhotoUrl: inspoPhotoUrls[0],
    inspoPhotoUrls: inspoPhotoUrls.length > 0 ? inspoPhotoUrls : undefined,
    candleSelection: selectedDecorations.includes('decor_candles') ? candleSelection : undefined,
    specialDeliveryNotes: specialNotes,
    decorations: selectedDecorations,
    estimatedPrice: 0 // Priced solely by Chef Mima on specification!
  };

  // Direct Submission to OrderTrackView (Bypasses basket, ₦0 upfront)
  const handleSubmitCustomCakeOrder = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isBakeryOpen) {
      showToast('Bakery is currently closed. Custom cake orders cannot go through right now.', 'warning');
      return;
    }

    if (customCakeAvailability.categories?.[cakeCategory] === false) {
      const catLabel = studioTaglines.customCakeCategories[cakeCategory]?.label || cakeCategory;
      showToast(`${catLabel} is currently marked Not available.`, 'warning');
      return;
    }

    if (customCakeAvailability.shapes[shape as CustomCakeShapeOptionId] === false) {
      showToast(`Selected cake shape (${shape}) is currently marked Not available.`, 'warning');
      return;
    }

    const unavailablePickedFlavor = uniqueFlavors.find(
      (f) => customCakeAvailability.flavors[f] === false
    );
    if (unavailablePickedFlavor) {
      showToast(`${unavailablePickedFlavor} is currently marked Not available.`, 'warning');
      return;
    }

    const isSelectedFrostingAvail =
      frostingType === 'American Buttercream' ? isButtercreamAvail : isWhippedCreamAvail;
    if (!isSelectedFrostingAvail) {
      showToast(`${frostingType} frosting is currently marked Not available.`, 'warning');
      return;
    }

    if (dispatchChannelPreference === 'social' && !socialHandle.trim()) {
      showToast(`Please enter your ${socialPlatform} username/handle so Chef Mima can message you.`, 'warning');
      return;
    }

    if (isCustomDailyBlocked) {
      showToast(CUSTOM_CAKE_FILLED_MSG, 'warning');
      return;
    }

    if (cakeCategory === 'tiered') {
      const missingIdx = tiersConfig.findIndex((t) => t.flavors.length === 0);
      if (missingIdx !== -1) {
        setActiveTierIndex(missingIdx);
        setShowConsultationModal(false);
        showToast(
          `Please select at least 1 cake flavour for ${getTierRoleLabel(missingIdx, tiersConfig.length)} in Step 2.`,
          'warning'
        );
        return;
      }
    } else if (selectedFlavors.length === 0) {
      showToast('Please select at least 1 cake sponge flavor in Step 3.', 'warning');
      return;
    }

    if (cakeCategory === 'bento_combo' && totalAllocatedCupcakes !== bentoCupcakesCount) {
      showToast(
        `Please allocate cake flavors for all ${bentoCupcakesCount} cupcakes in your Bento Combo (${totalAllocatedCupcakes}/${bentoCupcakesCount} assigned).`,
        'warning'
      );
      return;
    }

    if (shape === 'custom' && !customShapeName.trim() && !isBakerFreestyle) {
      showToast('Please specify your custom shape name or enable Baker Freestyle.', 'warning');
      return;
    }

    if (deliveryWindow === 'custom' && !customTime.trim()) {
      showToast('Please pick or write out your exact custom time needed.', 'warning');
      return;
    }

    if (!scheduledAvailability.available) {
      showToast(
        scheduledAvailability.reason || CUSTOM_CAKE_FILLED_MSG,
        'warning'
      );
      return;
    }

    if (!clientName.trim() || !clientPhone.trim()) {
      showToast('Please enter your full name and phone number.', 'warning');
      return;
    }

    if (dispatchChannelPreference === 'social' && !socialHandle.trim()) {
      showToast(`Please enter your ${socialPlatform} username/handle so we can send your specifications and dispatch details.`, 'warning');
      return;
    }

    if (fulfillmentMethod === 'delivery' && !deliveryAddress.trim()) {
      showToast(`Please enter your delivery address in ${bakerySettings.location}.`, 'warning');
      return;
    }

    const shapeLabel =
      shape === 'custom' && customShapeName.trim()
        ? `Custom (${customShapeName.trim()})`
        : shape.charAt(0).toUpperCase() + shape.slice(1);
    const categoryTitle =
      cakeCategory === 'bento'
        ? 'Bento Cake'
        : cakeCategory === 'bento_combo'
        ? `Bento Cake Combo (+${bentoCupcakesCount} Cupcakes)`
        : cakeCategory === 'tiered'
        ? `${tiersCount}-Tier Celebration Cake`
        : `Custom ${shapeLabel} Layered Cake`;

    const fillingNames = [
      ...uniqueFillings
        .map((fId) => cakeFillings.find((f) => f.id === fId)?.name)
        .filter(Boolean),
      ...(allowsExtraHalfFilling && extraHalfFilling
        ? [
            (() => {
              const halfFil = cakeFillings.find((f) => f.id === extraHalfFilling);
              return halfFil ? `${halfFil.name} (Half Filling · Half Price)` : null;
            })()
          ].filter(Boolean)
        : [])
    ] as string[];

    const decorNames = selectedDecorations
      .map((dId) => {
        const dec = decorations.find((d) => d.id === dId);
        if (!dec) return null;
        if (dId === 'decor_acrylic_box') {
          const sizePrice = acrylicBoxPrices[activeAcrylicKey] ?? dec.price;
          return `${dec.name} (${activeAcrylicKey} · ₦${sizePrice.toLocaleString()})`;
        }
        if (dId === 'decor_candles') {
          const candleSummary = formatCandleSelectionSummary(candleSelection);
          return candleSummary ? `${dec.name} (${candleSummary})` : dec.name;
        }
        return dec.name;
      })
      .filter(Boolean) as string[];

    const dimensionDisplay = shape === 'rectangle'
      ? `${rectWidth} × ${rectLength}" (Width × Length)`
      : `${inches}"`;

    const sizeNotation = shape === 'rectangle'
      ? `${rectWidth}×${rectLength}"${layers}`
      : `${inches}"${layers}`;

    const windowLabelMap: Record<DeliveryWindow, string> = {
      morning: 'Morning Window (9:00 AM – 11:30 AM)',
      midday: 'Midday Window (12:30 PM – 3:00 PM)',
      afternoon: 'Midday Window (12:30 PM – 3:00 PM)',
      evening: 'Evening Window (4:30 PM – 7:00 PM)',
      custom: `Custom Time: ${customTime.trim()}`
    };

    const resolvedColorText =
      sanitizeColorString(customColorText) ||
      activeColorTokens.map((t) => t.label).join(', ');

    const tieredHeaderLine =
      cakeCategory === 'tiered'
        ? `${categoryTitle} · Global Shape: ${shapeLabel} · ${tiersConfig
            .map((t, idx) => `${getTierRoleLabel(idx, tiersConfig.length)}: ${formatTierSizeNotation(t, shape)}`)
            .join(' | ')}`
        : `${categoryTitle} · ${shapeLabel} · ${dimensionDisplay} (${layers} ${layers === 1 ? 'layer' : 'layers'})`;

    const perTierDetailLines =
      cakeCategory === 'tiered'
        ? tiersConfig.map((tier, idx) => {
            const roleLbl = getTierRoleLabel(idx, tiersConfig.length);
            const notation = formatTierSizeNotation(tier, shape);
            const tierFillNames = [
              ...tier.fillings
                .map((fId) => cakeFillings.find((f) => f.id === fId)?.name)
                .filter(Boolean),
              ...(tier.layers >= 4 && tier.extraHalfFilling
                ? [
                    (() => {
                      const halfFil = cakeFillings.find((f) => f.id === tier.extraHalfFilling);
                      return halfFil ? `${halfFil.name} (Half Filling · Half Price)` : null;
                    })()
                  ].filter(Boolean)
                : [])
            ] as string[];
            return `${roleLbl}: ${notation} (${tier.layers} layers) · Flavors: ${tier.flavors.join(', ')}${
              tierFillNames.length > 0 ? ` · Fillings: ${tierFillNames.join(', ')}` : ' · No Filling'
            }`;
          })
        : [`Size: ${sizeNotation}`, `Flavors: ${uniqueFlavors.join(', ')}`];

    // Include ONLY items the client explicitly picked (never inject unpicked defaults)
    const detailLines = [
      tieredHeaderLine,
      ...perTierDetailLines,
      ...(cakeCategory === 'bento_combo' && cupcakeBreakdownList.length > 0
        ? [`Combo Cupcakes (${bentoCupcakesCount} pcs): ${cupcakeBreakdownList.join(', ')}`]
        : []),
      `Frosting: ${frostingType}`,
      ...(cakeCategory !== 'tiered' && fillingNames.length > 0
        ? [`Fillings: ${fillingNames.join(', ')}`]
        : []),
      ...(decorNames.length > 0 ? [`Specialty decorations: ${decorNames.join(', ')}`] : []),
      ...(resolvedColorText ? [`Colours: ${resolvedColorText}`] : []),
      ...(isBakerFreestyle ? ['Design Mode: Baker Freestyle authorized'] : []),
      ...(messageOnCake.trim() ? [`Lettering: "${messageOnCake.trim()}"`] : []),
      ...(inspoPhotoUrls.length > 0
        ? [`Inspiration photo${inspoPhotoUrls.length > 1 ? `s (${inspoPhotoUrls.length})` : ''} attached`]
        : []),
      ...(specialNotes.trim() ? [`Notes: ${specialNotes.trim()}`] : []),
      `Time Needed: ${windowLabelMap[deliveryWindow]}`
    ];
    const itemDetails = detailLines.join('\n');

    const newOrder = createCustomCakeOrder({
      customerName: clientName.trim(),
      customerPhone: clientPhone.trim(),
      customerEmail: clientEmail.trim() || undefined,
      customerSocial: dispatchChannelPreference === 'social' ? socialHandle.trim() : '',
      customerSocialPlatform: dispatchChannelPreference === 'social' ? socialPlatform : 'WhatsApp',
      dispatchChannelPreference,
      fulfillmentMethod,
      deliveryAddress: fulfillmentMethod === 'delivery' ? deliveryAddress.trim() : 'Pickup at Studio Hub',
      scheduledDate,
      deliveryWindow,
      customTime: deliveryWindow === 'custom' ? customTime.trim() : undefined,
      isPriorityRush: leadTime === 'express',
      isExpress24h: leadTime === 'express',
      subtotal: 0,
      deliveryFee: 0,
      items: [
        {
          id: 'item_custom_' + Date.now(),
          type: 'custom_cake',
          name: categoryTitle,
          category: 'Custom Cake',
          details: itemDetails,
          quantity: 1,
          unitPrice: 0,
          inspoImageUrl: inspoPhotoUrls[0],
          inspoImageUrls: inspoPhotoUrls.length > 0 ? inspoPhotoUrls : undefined,
          customCakeConfig: currentConfig
        }
      ]
    });

    if (!newOrder) return;

    setActiveOrderSearch(newOrder.orderNumber);
    setShowConsultationModal(false);
    showToast(`Order ${newOrder.orderNumber} initiated! Redirecting to negotiation thread...`);
    setCurrentTab('track');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Helper to check if a filling is best paired with currently active sponge flavors
  const getPairingNote = (filling: typeof cakeFillings[number]) => {
    const matched = getMatchedBestPairings(uniqueFlavors, filling.bestPairingFlavors);
    if (matched.length > 0) {
      return `⭐ Best Pairing with ${matched.join(' & ')} Sponge`;
    }
    return null;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {!isBakeryOpen && (
        <div className="rounded-2xl bg-red-50 border-2 border-red-300 p-4 flex items-start gap-3 text-xs text-red-900">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong className="block text-sm text-red-950">Bakery Is Currently Closed · Custom Cake Requests Paused</strong>
            <p className="mt-0.5 leading-relaxed">
              You may browse cake options, but custom cake specifications cannot be submitted until Chef Mima reopens the studio.
            </p>
          </div>
        </div>
      )}

      {isBakeryOpen && isCustomDailyBlocked && (
        <div className="rounded-3xl bg-[#34080C] text-white p-6 border-2 border-[#C8A49F] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 text-xs sm:text-sm">
            <AlertTriangle className="w-6 h-6 text-[#C8A49F] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#C8A49F] block">
                Limited Daily Custom Cake Slots Filled
              </span>
              <strong className="text-base sm:text-lg font-serif text-[#F6EFEA] block">
                {CUSTOM_CAKE_FILLED_MSG}
              </strong>
              <p className="text-xs text-[#EEE4DA]/85 leading-relaxed">
                Our limited daily custom cake slots are filled for today. Fresh studio slots open tomorrow morning for 48-hour+ or 24-hour bookings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentTab('menu')}
            className="rounded-xl bg-[#EEE4DA] hover:bg-white text-[#34080C] px-4 py-2.5 text-xs font-bold transition shrink-0"
          >
            Browse Bakehouse Menu
          </button>
        </div>
      )}

      {isBakeryOpen && !hasAnyAvailableCategory && (
        <div className="rounded-3xl bg-[#34080C] text-white p-6 border-2 border-[#C8A49F] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 text-xs sm:text-sm">
            <AlertTriangle className="w-6 h-6 text-[#C8A49F] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#C8A49F] block">
                Custom Cake Options Temporarily Unavailable
              </span>
              <strong className="text-base sm:text-lg font-serif text-[#F6EFEA] block">
                All custom cake categories are currently marked Not Available.
              </strong>
              <p className="text-xs text-[#EEE4DA]/85 leading-relaxed">
                Chef Mima has temporarily paused custom cake categories. Explore our fresh weekly Bakehouse Menu &amp; Pre-orders in the meantime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentTab('menu')}
            className="rounded-xl bg-[#EEE4DA] hover:bg-white text-[#34080C] px-4 py-2.5 text-xs font-bold transition shrink-0"
          >
            Browse Bakehouse Menu
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="space-y-4 border-b border-[#D8C4AC] pb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="min-w-0">
            <span className="text-xs uppercase tracking-[0.22em] font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar mb-1.5">
              {studioTaglines.customCakeStudioTagline}
            </span>
            <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#2D161A] text-balance">
              Design Your Celebration Cake
            </h1>
            <p className="text-xs sm:text-sm text-[#735659] mt-1.5 max-w-2xl leading-relaxed max-h-24 overflow-y-auto pr-1">
              {studioTaglines.customCakeStudioDescription}
            </p>
          </div>

          {/* Cake Category Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {ALL_CATEGORIES.map((catId) => {
              const isCatAvail = customCakeAvailability.categories?.[catId] !== false;
              const isSelected = cakeCategory === catId && isCatAvail;
              return (
                <button
                  key={catId}
                  type="button"
                  disabled={!isCatAvail}
                  onClick={() => isCatAvail && setCakeCategory(catId)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 text-center ${
                    !isCatAvail
                      ? 'bg-gray-100 border border-gray-200 text-gray-400 cursor-not-allowed opacity-65'
                      : isSelected
                      ? 'bg-[#4D0E13] text-white shadow-xs'
                      : 'bg-white border border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
                  }`}
                >
                  <span className={!isCatAvail ? 'line-through' : ''}>
                    {studioTaglines.customCakeCategories[catId]?.label || catId}
                  </span>
                  {!isCatAvail && (
                    <span className="block text-[9px] font-mono text-red-600 font-semibold leading-none mt-1">
                      Not available
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {hasAnyAvailableCategory && studioTaglines.customCakeCategories[cakeCategory]?.tagline && (
          <div className="rounded-xl bg-[#F6EFEA]/80 border border-[#E6D2CE] px-4 py-2.5 text-xs text-[#34080C] max-h-24 overflow-y-auto pr-2">
            <strong className="font-serif text-[#4D0E13] mr-1.5">
              {studioTaglines.customCakeCategories[cakeCategory].label}:
            </strong>
            <span>{studioTaglines.customCakeCategories[cakeCategory].tagline}</span>
          </div>
        )}
      </div>

      {/* Studio Workspace Layout */}
      <div
        aria-disabled={isCustomDailyBlocked || !hasAnyAvailableCategory}
        className={`grid grid-cols-1 lg:grid-cols-12 gap-10 items-start transition ${
          isCustomDailyBlocked || !hasAnyAvailableCategory ? 'pointer-events-none opacity-55 select-none' : ''
        }`}
      >
        {/* Left Column: Active Configuration Summary Card (single bottom CTA) */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4">
          {/* ACTIVE CONFIGURATION CARD */}
          <div className="rounded-3xl bg-[#34080C] text-white p-6 shadow-xl space-y-4 border border-[#4D0E13]">
            <div className="flex items-center justify-between border-b border-[#4D0E13] pb-3">
              <span className="text-[11px] font-mono tracking-widest uppercase text-[#C8A49F] font-bold">
                ACTIVE CONFIGURATION
              </span>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#4D0E13] text-[#F6EFEA] border border-[#C8A49F]/40 tabular-nums">
                {cakeCategory === 'tiered'
                  ? `${tiersCount} Tiers · ${
                      shape === 'custom' && customShapeName.trim()
                        ? customShapeName.trim()
                        : shape.charAt(0).toUpperCase() + shape.slice(1)
                    }`
                  : shape === 'rectangle'
                  ? `${rectWidth} × ${rectLength}" · ${layers}L`
                  : `size ${inches}" · ${layers}L`}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {cakeCategory === 'tiered' && (
                <div className="rounded-2xl bg-[#3D0A0F] border border-[#9A6B66]/60 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#C8A49F]">
                    <span>Per-Tier Architecture</span>
                    <span>
                      {tieredFillingsSubtotal > 0
                        ? `+₦${tieredFillingsSubtotal.toLocaleString()} fillings`
                        : 'Base Quoted'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {tiersConfig.map((tier, idx) => (
                      <div
                        key={`sidebar_tier_${tier.tierNumber}`}
                        className="flex items-baseline justify-between gap-2 text-[11px] border-t border-[#4D0E13] pt-1 first:border-t-0 first:pt-0"
                      >
                        <span className="text-[#C8A49F] shrink-0">
                          {getTierRoleLabel(idx, tiersConfig.length)} ·{' '}
                          <span className="font-mono text-[#F6EFEA]">
                            {formatTierSizeNotation(tier, shape)}
                          </span>
                        </span>
                        <span className="text-white font-semibold text-right truncate">
                          {tier.flavors.length > 0 ? tier.flavors.join(', ') : 'Pick flavour'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#C8A49F]/80">Color / Shade:</span>
                <span className="font-semibold text-[#F6EFEA] text-right inline-flex items-center justify-end gap-1.5 flex-wrap">
                  {activeColorTokens.length > 0 ? (
                    <>
                      <span className="inline-flex items-center gap-1">
                        {activeColorTokens.map((t, idx) => (
                          <svg
                            key={`${t.label}_${idx}`}
                            width="10"
                            height="10"
                            viewBox="0 0 10 10"
                            className="shrink-0"
                            aria-hidden="true"
                          >
                            <circle
                              cx="5"
                              cy="5"
                              r="4.5"
                              fill={t.hex}
                              stroke="rgba(255,255,255,0.45)"
                              strokeWidth="0.8"
                            />
                          </svg>
                        ))}
                      </span>
                      <span>{activeColorTokens.map((t) => t.label).join(', ')}</span>
                    </>
                  ) : (
                    'Not selected yet'
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#C8A49F]/80">Frosting:</span>
                <span className="font-semibold text-white text-right">
                  {frostingType}
                </span>
              </div>

              {cakeCategory !== 'tiered' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C8A49F]/85">Sponges ({uniqueFlavors.length}/{maxFlavors}):</span>
                  <span className="font-semibold text-white text-right">
                    {uniqueFlavors.length > 0 ? uniqueFlavors.join(', ') : 'None selected yet'}
                  </span>
                </div>
              )}

              {cakeCategory === 'bento_combo' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C8A49F]/85">
                    Cupcakes ({totalAllocatedCupcakes}/{bentoCupcakesCount}):
                  </span>
                  <span className="font-semibold text-[#C8A49F] text-right">
                    {cupcakeBreakdownList.length > 0
                      ? cupcakeBreakdownList.join(', ')
                      : 'Assign in Step 3'}
                  </span>
                </div>
              )}

              {cakeCategory !== 'tiered' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C8A49F]/85">
                    Fillings ({uniqueFillings.length}
                    {Number.isFinite(maxFillings) && maxFillings > 0 ? `/${maxFillings}` : ''}
                    {allowsExtraHalfFilling && extraHalfFilling ? ' + ½' : ''}):
                  </span>
                  <span className="font-semibold text-white text-right">
                    {uniqueFillings.length > 0 || (allowsExtraHalfFilling && extraHalfFilling)
                      ? [
                          ...uniqueFillings
                            .map((fId) => cakeFillings.find((f) => f.id === fId)?.name)
                            .filter(Boolean),
                          ...(allowsExtraHalfFilling && extraHalfFilling
                            ? [
                                (() => {
                                  const halfObj = cakeFillings.find((f) => f.id === extraHalfFilling);
                                  return halfObj ? `${halfObj.name} (Half Filling)` : null;
                                })()
                              ].filter(Boolean)
                            : [])
                        ].join(', ')
                      : 'None selected'}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#C8A49F]/80">Specialty Finishes:</span>
                <span className="font-semibold text-[#C8A49F] text-right">
                  {selectedDecorations.length > 0
                    ? selectedDecorations
                        .map((dId) => decorations.find((d) => d.id === dId)?.name)
                        .filter(Boolean)
                        .join(', ')
                    : 'None selected'}
                </span>
              </div>
            </div>

            {/* Active Color Palette: Displays ONLY picked/written colors */}
            <div className="p-3.5 rounded-2xl bg-[#3D0A0F] border border-[#9A6B66] space-y-2">
              <span className="text-[#C8A49F] block text-[10px] uppercase tracking-wider">
                Active Cake Palette (Your Picks):
              </span>
              {activeColorTokens.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {activeColorTokens.map((tok, i) => (
                    <span
                      key={`${tok.label}_${i}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#34080C] border border-[#C8A49F]/35 text-xs font-semibold text-white"
                    >
                      <svg viewBox="0 0 14 14" className="w-3 h-3 shrink-0" aria-hidden="true">
                        <circle cx="7" cy="7" r="6" fill={tok.hex} stroke="#D8C4AC" strokeWidth="1.2" />
                      </svg>
                      <span>{tok.label}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-[#C8A49F]/70 italic">
                  Pick swatches or type colors in Step 5
                </span>
              )}
            </div>

            {/* Chef Specification Notice - Single bottom submit button handles request */}
            <div className="pt-2 border-t border-[#4D0E13]">
              <div className="flex items-start gap-2.5 text-[11px] text-[#EEE4DA] bg-[#3D0A0F] p-3 rounded-xl border border-[#9A6B66]">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#C8A49F]" />
                <p>
                  <strong>Chef Mima's Sole Pricing Workflow:</strong> Custom cakes are not sent to the basket. Complete all steps and tap Place Custom Cake Request below to start your private specification thread.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Step-by-Step Customization */}
        <div className="lg:col-span-7 space-y-8">
          {cakeCategory === 'tiered' ? (
            <TieredCakeBuilder
              tiersCount={tiersCount}
              onChangeTiersCount={handleChangeTiersCount}
              tiers={tiersConfig}
              onChangeTiers={setTiersConfig}
              activeTierIndex={activeTierIndex}
              onChangeActiveTierIndex={setActiveTierIndex}
              shape={shape}
              onChangeShape={setShape}
              customShapeName={customShapeName}
              onChangeCustomShapeName={setCustomShapeName}
              rectWidth={rectWidth}
              rectLength={rectLength}
              isBakerFreestyle={isBakerFreestyle}
              onToggleFreestyle={() => setIsBakerFreestyle((v) => !v)}
              availableFlavors={studioAvailableFlavors}
              flavorTaglines={studioTaglines.customCakeFlavorTaglines}
              shapeAvailability={customCakeAvailability.shapes}
              flavorAvailability={customCakeAvailability.flavors}
              cakeFillings={cakeFillings}
              catalogMedia={catalogMedia}
              notify={showToast}
            />
          ) : (
            <>
          {/* STEP 1: SHAPE — Circle or Any Shape */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-7 shadow-xs space-y-4">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold">
                STEP 1
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Shape — Circle or Any Shape
              </h3>
              <p className="text-xs text-[#735659]">
                {cakeCategory === 'bento' || cakeCategory === 'bento_combo'
                  ? 'Bento cakes are crafted in signature Circle or Heart shapes.'
                  : 'Select your geometric profile for tall single-tier and grand multi-tier cakes.'}
              </p>
            </div>

            <div
              className={`grid gap-2.5 text-xs font-medium ${
                cakeCategory === 'bento' || cakeCategory === 'bento_combo'
                  ? 'grid-cols-2 max-w-md'
                  : 'grid-cols-2 sm:grid-cols-3'
              }`}
            >
              {(cakeCategory === 'bento' || cakeCategory === 'bento_combo'
                ? (['circle', 'heart'] as CakeShape[])
                : (['circle', 'square', 'rectangle', 'heart', 'oval', 'custom'] as CakeShape[])
              ).map((sh) => {
                const isShapeAvail =
                  customCakeAvailability.shapes[sh as CustomCakeShapeOptionId] !== false;
                const isSelected = shape === sh;
                const label = sh === 'custom' ? 'Custom Shape' : sh.charAt(0).toUpperCase() + sh.slice(1);
                const isSignatureBento =
                  isShapeAvail &&
                  (cakeCategory === 'bento' || cakeCategory === 'bento_combo') &&
                  (sh === 'circle' || sh === 'heart');

                return (
                  <button
                    key={sh}
                    type="button"
                    disabled={!isShapeAvail}
                    onClick={() => {
                      if (isShapeAvail) setShape(sh);
                    }}
                    className={`py-3.5 px-3 rounded-2xl border text-center transition capitalize font-medium ${
                      !isShapeAvail
                        ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-65'
                        : isSelected
                        ? 'bg-[#4D0E13] text-white border-[#4D0E13] font-bold shadow-md'
                        : 'bg-white border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
                    }`}
                  >
                    <span>{label}</span>
                    {!isShapeAvail ? (
                      <span className="block text-[9px] font-mono text-red-600 font-semibold tracking-tight normal-case mt-0.5">
                        Not available
                      </span>
                    ) : isSignatureBento ? (
                      <span className="block text-[9px] opacity-75 font-normal tracking-tight">
                        Signature
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Custom Shape Text Input Space */}
            {shape === 'custom' && (
              <div className="p-4 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] space-y-2 animate-fadeIn">
                <label className="font-semibold text-[#4D0E13] block text-xs">
                  Specify Your Custom Sculpted Shape:
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={customShapeName}
                  onChange={(e) => setCustomShapeName(e.target.value)}
                  placeholder="e.g. Number 30, Acoustic Guitar, Teddy Bear, Handbag, Arch, Star, Cloud..."
                  className="w-full rounded-xl border border-[#C8A49F] bg-white p-3 text-xs text-[#2D161A] font-medium focus:border-[#4D0E13] focus:outline-none shadow-xs"
                />
                <p className="text-[11px] text-[#735659]">
                  Chef Mima will sculpt and carve this custom shape structure by hand.
                </p>
              </div>
            )}

            {/* Baker Freestyle Design Mode Toggle */}
            <div className="p-4 rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#4D0E13] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-serif font-bold text-sm text-[#2D161A] block">
                    Let Chef Mima Freestyle the Design
                  </strong>
                  <p className="text-[11px] text-[#735659] mt-0.5">
                    Prefer Chef Mima to bring her full creative flair, artistic piping, and flourishes to your cake?
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsBakerFreestyle(!isBakerFreestyle)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition shrink-0 ${
                  isBakerFreestyle
                    ? 'bg-[#4D0E13] text-white shadow-xs'
                    : 'bg-white border border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
                }`}
              >
                {isBakerFreestyle ? '✓ Freestyle Active' : '+ Choose Freestyle'}
              </button>
            </div>
          </div>

          {/* STEP 2: INCHES (or Width x Length for Rectangle) & LAYERS */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-7 shadow-xs space-y-5">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold">
                STEP 2
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Dimensions &amp; Layers
              </h3>
            </div>

            {shape === 'rectangle' ? (
              <div className="space-y-4">
                {/* Quick Width x Length Presets matching studio guide */}
                <div className="p-4 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[#4D0E13] font-serif text-sm">
                      Rectangle Cake Measurements (Width × Length — shorter side first)
                    </strong>
                    <span className="font-mono font-bold text-[#4D0E13] bg-white px-2.5 py-1 rounded-lg border border-[#C8A49F] tabular-nums">
                      Display: {rectWidth} × {rectLength}"
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {[
                      { w: 6, l: 7 },
                      { w: 6, l: 10 },
                      { w: 7, l: 12 },
                      { w: 8, l: 15 },
                      { w: 10, l: 20 },
                      { w: 10, l: 30 }
                    ].map((preset) => {
                      const active = rectWidth === preset.w && rectLength === preset.l;
                      return (
                        <button
                          key={`${preset.w}x${preset.l}`}
                          type="button"
                          onClick={() => {
                            setRectWidth(preset.w);
                            setRectWidthInput(String(preset.w));
                            setRectLength(preset.l);
                            setRectLengthInput(String(preset.l));
                            setRectDimensionNote(null);
                          }}
                          className={`px-3 py-1.5 rounded-xl font-mono font-bold text-xs border transition tabular-nums ${
                            active
                              ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                              : 'bg-white text-[#2D161A] border-[#C8A49F] hover:bg-[#EEE4DA]'
                          }`}
                        >
                          {preset.w} × {preset.l}"
                        </button>
                      );
                    })}
                  </div>

                  {/* Width & Length Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-1">
                        1. Width (6–10"):
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={[6, 7, 8, 9, 10].includes(rectWidth) ? rectWidth : 'custom'}
                          onChange={(e) => {
                            if (e.target.value !== 'custom') {
                              applyRectWidth(parseInt(e.target.value, 10));
                            }
                          }}
                          className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2 text-xs font-bold text-[#2D161A]"
                        >
                          {[6, 7, 8, 9, 10].map((w) => (
                            <option key={w} value={w}>{w}"</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={rectWidthInput}
                          onChange={(e) => handleRectWidthTyping(e.target.value)}
                          onBlur={() => applyRectWidth(parseInt(rectWidthInput, 10) || 6)}
                          placeholder="6–10"
                          aria-label="Width in inches (6 to 10)"
                          className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2 text-xs font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-1">
                        2. Length (7–30"):
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={[7, 10, 12, 15, 18, 20, 24, 30].includes(rectLength) ? rectLength : 'custom'}
                          onChange={(e) => {
                            if (e.target.value !== 'custom') {
                              applyRectLength(parseInt(e.target.value, 10));
                            }
                          }}
                          className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2 text-xs font-bold text-[#2D161A]"
                        >
                          {[7, 10, 12, 15, 18, 20, 24, 30].filter((l) => l > rectWidth).map((l) => (
                            <option key={l} value={l}>{l}"</option>
                          ))}
                          <option value="custom">Custom ({rectLength}")</option>
                        </select>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={rectLengthInput}
                          onChange={(e) => handleRectLengthTyping(e.target.value)}
                          onBlur={() => applyRectLength(parseInt(rectLengthInput, 10) || Math.max(7, rectWidth + 1))}
                          placeholder="7–30"
                          aria-label="Length in inches (7 to 30)"
                          className="w-1/2 rounded-xl border border-[#C8A49F] bg-white p-2 text-xs font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Sponge Layers (Visual Selector) */}
                  <div className="pt-1">
                    <label className="font-semibold text-[#4D0E13] block mb-2">
                      3. Sponge Layers ({rectWidth} × {rectLength}" · {layers}L):
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(cakeCategory === 'bento_combo'
                        ? [1, 2]
                        : cakeCategory === 'bento'
                        ? [1, 2, 3, 4]
                        : [1, 2, 3, 4, 5, 6]
                      ).map((l) => {
                        const activeLayer = layers === l;
                        return (
                          <button
                            key={`rect_l_${l}`}
                            type="button"
                            onClick={() => setLayers(l)}
                            className={`px-3 py-2 rounded-2xl border transition flex items-center gap-2.5 text-left ${
                              activeLayer
                                ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                                : 'bg-white text-[#2D161A] border-[#C8A49F] hover:bg-[#EEE4DA]'
                            }`}
                          >
                            <SpongeLayerIllustration
                              layers={l}
                              variant={cakeCategory === 'layered' ? 'layered' : 'bento'}
                              selected={activeLayer}
                              className="w-11 h-9 shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="font-bold text-xs block leading-tight">
                                {l} {l === 1 ? 'Layer' : 'Layers'}
                              </span>
                              {l === 1 && (
                                <span
                                  className={`text-[10px] block leading-tight mt-0.5 ${
                                    activeLayer ? 'text-white/80' : 'text-[#735659]'
                                  }`}
                                >
                                  Single sponge
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[11px] text-[#735659]">
                    Important: Length must always be strictly greater than Width. All dimensions display as <strong>Width × Length</strong> ({rectWidth} × {rectLength}").
                  </p>
                  {rectDimensionNote && (
                    <p className="text-[11px] font-semibold text-[#4D0E13] bg-white px-3 py-1.5 rounded-lg border border-[#C8A49F]">
                      {rectDimensionNote}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Inches */}
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">
                    Cake Size (Inches):
                  </label>
                  <select
                    value={inches}
                    onChange={(e) => setInches(parseInt(e.target.value, 10))}
                    className="w-full sm:w-64 rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-bold text-[#2D161A]"
                  >
                    {(cakeCategory === 'bento' || cakeCategory === 'bento_combo'
                      ? [4, 5]
                      : [6, 7, 8, 9, 10, 11, 12, 14]
                    ).map((inch) => (
                      <option key={inch} value={inch}>
                        {inch} Inches
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sponge Layers (Visual Selector) */}
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-2">
                    Sponge Layers ({cakeCategory === 'bento_combo' ? '1–2 Layers Max' : cakeCategory === 'bento' ? '1–4 Layers' : '1–6 Layers'}):
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(cakeCategory === 'bento_combo'
                      ? [1, 2]
                      : cakeCategory === 'bento'
                      ? [1, 2, 3, 4]
                      : [1, 2, 3, 4, 5, 6]
                    ).map((l) => {
                      const activeLayer = layers === l;
                      return (
                        <button
                          key={`std_l_${l}`}
                          type="button"
                          onClick={() => setLayers(l)}
                          className={`px-3 py-2.5 rounded-2xl border transition flex items-center gap-2.5 text-left ${
                            activeLayer
                              ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                              : 'bg-white text-[#2D161A] border-[#D8C4AC] hover:bg-[#F6EFEA]'
                          }`}
                        >
                          <SpongeLayerIllustration
                            layers={l}
                            variant={cakeCategory === 'layered' ? 'layered' : 'bento'}
                            selected={activeLayer}
                            className="w-11 h-9 shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-xs block leading-tight">
                              {l} {l === 1 ? 'Layer' : 'Layers'}
                            </span>
                            {l === 1 && (
                              <span
                                className={`text-[10px] block leading-tight mt-0.5 ${
                                  activeLayer ? 'text-white/80' : 'text-[#735659]'
                                }`}
                              >
                                Single sponge
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Formatted Size Notation Pill (matches IMG_4095) */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#735659]">
              <span>Formatted Size Notation:</span>
              <span className="font-mono font-bold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] rounded-xl px-4 py-1.5 tabular-nums">
                {shape === 'rectangle'
                  ? `size ${rectWidth}×${rectLength}"${layers}`
                  : `size ${inches}"${layers}`}
              </span>
            </div>

            {/* Bento Combo Cupcake Count Option */}
            {cakeCategory === 'bento_combo' && (
              <div className="p-4 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] text-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold text-[#4D0E13] block">
                    Bento &amp; Cupcakes Package Count (1–2 Layers · Max 2 Flavors · 1 Filling):
                  </label>
                  <span className="font-mono text-[11px] font-bold text-[#4D0E13]">
                    {totalAllocatedCupcakes}/{bentoCupcakesCount} cupcakes assigned
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[4, 6, 8].map((count) => {
                    const comboImg = catalogMedia[getBentoComboMediaKey(count)];
                    const activeCombo = bentoCupcakesCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => handleSelectBentoCupcakesCount(count)}
                        className={`px-3 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2.5 text-left ${
                          activeCombo
                            ? 'bg-[#4D0E13] text-white shadow-xs'
                            : 'bg-white border border-[#C8A49F] text-[#2D161A] hover:bg-[#EEE4DA]'
                        }`}
                      >
                        {comboImg && (
                          <CatalogPhotoThumb
                            src={comboImg}
                            alt={`Bento + ${count} Cupcakes`}
                            sizeClassName="w-9 h-9"
                            insideInteractiveControl
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: comboImg,
                                title: `Bento + ${count} Cupcakes`,
                                subtitle: 'Bento Cake & Cupcakes Combo'
                              })
                            }
                          />
                        )}
                        <span>Bento + {count} Cupcakes</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* STEP 3: CAKE FLAVORS & ARTISANAL FILLINGS (New Pill-Box Build, Non-Swipeable) */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-5 sm:p-7 shadow-xs space-y-6">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#4A0E17] font-semibold">
                STEP 3
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Cake Flavours &amp; Artisanal Fillings
              </h3>
            </div>

            {/* Flavor Selection Card (2-column rounded pill-boxes, active #4A0E17) */}
            <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-mono font-bold tracking-wider uppercase text-[#4A0E17]">
                    CAKE FLAVOURS (UP TO {maxFlavors} {maxFlavors === 1 ? 'FLAVOUR' : 'FLAVOURS'} FOR {layers}{' '}
                    {layers === 1 ? 'LAYER' : 'LAYERS'})
                  </h4>
                  <span className="inline-block rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums">
                    {selectedFlavors.length} of {maxFlavors} selected
                  </span>
                </div>

                {cakeCategory === 'layered' ? (
                  <div className="rounded-xl border border-[#E6D9CD] bg-white/80 p-3 text-xs text-[#735659] leading-relaxed space-y-1.5">
                    <p className="font-medium text-[#52393B]">
                      Each cake layer may feature a different sponge flavour. Your total layer count sets both your flavour and interior filling allowance:
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-medium text-[#52393B]">
                      {LAYERED_CAKE_RULE_ITEMS.map((rule) => (
                        <li key={rule.layersLabel}>
                          <strong className="text-[#4A0E17]">{rule.layersLabel}:</strong> {rule.summary}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-xs text-[#735659] leading-relaxed">
                    {cakeCategory === 'bento'
                      ? `Bento Cake (1–4 layers) allows up to 3 cake flavours & up to 3 fillings (${layers} ${layers === 1 ? 'layer' : 'layers'} = max ${maxFlavors} ${maxFlavors === 1 ? 'flavour' : 'flavours'}).`
                      : `Bento Cake Combo (1–2 layers) allows up to 2 cake flavours & max 1 filling (${layers} ${layers === 1 ? 'layer' : 'layers'} = max ${maxFlavors} ${maxFlavors === 1 ? 'flavour' : 'flavours'}).`}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {studioAvailableFlavors.map((flavor) => {
                  const isFlavorAvail = customCakeAvailability.flavors[flavor] !== false;
                  const isSelected = selectedFlavors.includes(flavor);
                  const flavorImg = catalogMedia[getCustomFlavorMediaKey(flavor)];
                  return (
                    <CakeFlavorOptionCard
                      key={flavor}
                      flavor={flavor}
                      tagline={studioTaglines.customCakeFlavorTaglines[flavor]}
                      selected={isSelected}
                      available={isFlavorAvail}
                      imageUrl={flavorImg}
                      onSelect={() => isFlavorAvail && toggleCakeFlavor(flavor)}
                      onEnlargeImage={() =>
                        flavorImg &&
                        setEnlargedPhoto({
                          url: flavorImg,
                          title: flavor,
                          subtitle:
                            studioTaglines.customCakeFlavorTaglines[flavor] ||
                            'Custom Cake Sponge Flavour'
                        })
                      }
                    />
                  );
                })}
              </div>

              {/* Active Flavors Summary */}
              <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/70 p-3.5 text-xs space-y-0.5">
                <p className="text-[#2D161A]">
                  <strong className="font-bold">Active Flavours on Cake:</strong>{' '}
                  <span>
                    {selectedFlavors.length > 0
                      ? selectedFlavors.join(' • ')
                      : 'None selected yet — tap flavour(s) above'}
                  </span>
                </p>
                <p className="text-[#735659]">
                  ({selectedFlavors.length} {selectedFlavors.length === 1 ? 'flavour' : 'flavours'} selected)
                </p>
              </div>
            </div>

            {/* BENTO COMBO: PER-FLAVOR CUPCAKE COUNT ALLOCATOR (Restricted strictly to picked Bento flavors) */}
            {cakeCategory === 'bento_combo' && (
              <div className="rounded-2xl border-2 border-[#C8A49F] bg-[#F6EFEA]/70 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-serif font-bold text-base text-[#2D161A]">
                      Cupcake Flavor Distribution ({bentoCupcakesCount} Cupcakes) *
                    </h4>
                    <p className="text-xs text-[#735659] mt-0.5">
                      Cupcakes can only carry the cake flavor(s) already picked for your Bento Cake above — no extra cake flavors ({totalAllocatedCupcakes} of {bentoCupcakesCount} assigned).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-block rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-xs font-bold text-[#4D0E13] tabular-nums">
                      {totalAllocatedCupcakes} / {bentoCupcakesCount} assigned
                    </span>
                    {totalAllocatedCupcakes > 0 && (
                      <button
                        type="button"
                        onClick={() => setBentoCupcakeFlavorCounts({})}
                        className="text-[11px] font-bold text-[#4D0E13] underline hover:text-[#34080C]"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {selectedFlavors.length === 0 ? (
                  <div className="rounded-xl bg-white border border-dashed border-[#C8A49F] p-4 text-xs text-[#4D0E13] font-medium">
                    Pick your Bento cake flavor(s) above first — your {bentoCupcakesCount} combo cupcakes will only allow those exact flavor(s).
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {selectedFlavors.map((flavor) => {
                      const count = bentoCupcakeFlavorCounts[flavor] || 0;
                      const remaining = bentoCupcakesCount - totalAllocatedCupcakes;
                      return (
                        <div
                          key={`cupcake_${flavor}`}
                          className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
                            count > 0
                              ? 'border-2 border-[#4D0E13] bg-white shadow-xs'
                              : 'border-[#D8C4AC] bg-white/90'
                          }`}
                        >
                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (remaining > 0) adjustCupcakeFlavorCount(flavor, 1);
                              }}
                              className="text-left font-semibold text-[#2D161A] truncate"
                            >
                              {flavor}
                            </button>
                            {remaining > 0 && (
                              <button
                                type="button"
                                onClick={() => adjustCupcakeFlavorCount(flavor, remaining)}
                                className="rounded-md bg-[#F6EFEA] border border-[#C8A49F] px-1.5 py-0.5 text-[10px] font-bold text-[#4D0E13] hover:bg-[#C8A49F]/40 shrink-0"
                              >
                                +{remaining}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => adjustCupcakeFlavorCount(flavor, -1)}
                              disabled={count === 0}
                              aria-label={`Decrease ${flavor} cupcakes`}
                              className="w-7 h-7 rounded-lg border border-[#C8A49F] bg-[#F6EFEA] text-[#34080C] font-bold disabled:opacity-35 hover:bg-[#C8A49F]/40 transition"
                            >
                              -
                            </button>
                            <span className="w-6 text-center font-mono font-bold text-[#4D0E13] tabular-nums">
                              {count}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustCupcakeFlavorCount(flavor, 1)}
                              disabled={remaining <= 0}
                              aria-label={`Increase ${flavor} cupcakes`}
                              className="w-7 h-7 rounded-lg bg-[#4D0E13] text-white font-bold disabled:opacity-35 hover:bg-[#34080C] transition"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="rounded-xl bg-white border border-[#C8A49F] px-3.5 py-2.5 text-xs text-[#2D161A]">
                  <strong className="text-[#4D0E13]">Combo Cupcake Summary:</strong>{' '}
                  {cupcakeBreakdownList.length > 0 ? (
                    <span className="font-semibold">{cupcakeBreakdownList.join(' • ')}</span>
                  ) : (
                    <span className="text-[#735659]">
                      {selectedFlavors.length > 0
                        ? `Tap + next to ${selectedFlavors.join(' or ')} above to assign your ${bentoCupcakesCount} cupcakes.`
                        : 'Select your Bento cake flavor(s) above first.'}
                    </span>
                  )}
                  {selectedFlavors.length > 0 && totalAllocatedCupcakes < bentoCupcakesCount && (
                    <span className="block text-[11px] text-[#4D0E13] font-semibold mt-0.5">
                      {bentoCupcakesCount - totalAllocatedCupcakes} more cupcake(s) left to assign.
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* ARTISANAL FILLINGS SECTION (2-Column Pill-Box Grid matching Tiered Builder) */}
            {layers === 1 ? (
              <div className="rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] p-4 text-xs text-[#735659]">
                Single-layer (1L) cakes feature 1 cake flavour only with no interior filling. Increase layers to 2 or more to add fillings between sponges.
              </div>
            ) : (
              <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#4A0E17]">
                      Interior Fillings
                      {Number.isFinite(maxFillings) &&
                        ` (Up to ${maxFillings} ${maxFillings === 1 ? 'Filling' : 'Fillings'}${
                          allowsExtraHalfFilling ? ' + Half Filling (50% Off)' : ''
                        })`}
                    </h4>
                    <p className="text-[11px] text-[#735659] mt-0.5">
                      {cakeCategory === 'bento'
                        ? `Bento Cake allows up to 3 fillings (${selectedFillings.length} of 3 selected). `
                        : cakeCategory === 'bento_combo'
                        ? `Bento Cake Combo allows max 1 filling (${selectedFillings.length} of 1 selected). `
                        : layers === 2
                        ? '2-layer cake includes up to 1 interior filling. '
                        : layers === 3
                        ? '3-layer cake includes up to 2 interior fillings. '
                        : layers === 4
                        ? '4-layer cake includes up to 3 full fillings — tap a 4th filling right here to add it as a half filling at half price. '
                        : `${layers}-layer cake includes up to 4 full fillings — tap a 5th filling right here to add it as a half filling at half price. `}
                      Best pairings for {selectedFlavors.length > 0 ? selectedFlavors.join(' & ') : 'your sponge'} are subtly marked.
                    </p>
                  </div>
                  <span className="inline-block rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums shrink-0">
                    {selectedFillings.length} of {maxFillings} selected
                    {allowsExtraHalfFilling && extraHalfFilling ? ' + ½ Half' : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {/* ✓ No Filling pill option inline in the 2-column grid */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFillings([]);
                      setExtraHalfFilling('');
                    }}
                    className={`min-h-[56px] px-3.5 py-2.5 rounded-3xl border transition flex flex-col items-center justify-center text-center ${
                      selectedFillings.length === 0 && !extraHalfFilling
                        ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                        : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                    }`}
                  >
                    <span className="text-xs leading-tight">✓ No Filling</span>
                    <span
                      className={`text-[10px] font-mono mt-0.5 ${
                        selectedFillings.length === 0 && !extraHalfFilling
                          ? 'text-white/80'
                          : 'text-[#735659]'
                      }`}
                    >
                      Sponge only · ₦0
                    </span>
                  </button>

                  {cakeFillings.map((fil) => {
                    const isAvail = fil.available !== false;
                    const isSelected = selectedFillings.includes(fil.id);
                    const isExtraHalfOnly =
                      allowsExtraHalfFilling && !isSelected && extraHalfFilling === fil.id;
                    const isHalfMode =
                      allowsExtraHalfFilling && selectedFillings.length >= maxFillings && !isSelected;
                    const isPairing =
                      isAvail && flavorMatchesBestPairing(uniqueFlavors, fil.bestPairingFlavors);
                    const halfAmt = getHalfFillingPrice(fil.price);
                    const filImg = catalogMedia[getFillingMediaKey(fil.id)];

                    return (
                      <button
                        key={fil.id}
                        type="button"
                        disabled={!isAvail}
                        onClick={() => {
                          if (isAvail) toggleCakeFilling(fil.id);
                        }}
                        className={`min-h-[60px] px-3 py-2.5 rounded-3xl border transition flex items-center gap-2.5 text-left ${
                          !isAvail
                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-60'
                            : isSelected || isExtraHalfOnly
                            ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                            : isPairing
                            ? 'bg-white text-[#2D161A] border-[#B98E89] font-medium hover:bg-[#F6EFEA]'
                            : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                        }`}
                      >
                        {filImg && (
                          <CatalogPhotoThumb
                            src={filImg}
                            alt={fil.name}
                            sizeClassName="w-9 h-9"
                            insideInteractiveControl
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: filImg,
                                title: fil.name,
                                subtitle: fil.description
                              })
                            }
                          />
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                          <span className="text-xs leading-snug line-clamp-2 flex items-center gap-1">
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
                            {!isAvail ? (
                              'Out of stock'
                            ) : isExtraHalfOnly || isHalfMode ? (
                              <>
                                <span className="line-through opacity-65 mr-1">
                                  ₦{fil.price.toLocaleString()}
                                </span>
                                <span>Half · +₦{halfAmt.toLocaleString()}</span>
                              </>
                            ) : (
                              `+₦${fil.price.toLocaleString()}`
                            )}
                          </span>
                          {isPairing && (
                            <span
                              className={`inline-flex items-center gap-0.5 text-[9px] leading-none mt-0.5 ${
                                isSelected || isExtraHalfOnly ? 'text-[#F6EFEA]/90' : 'text-[#7A2930]'
                              }`}
                            >
                              <Star className="w-2.5 h-2.5 fill-current shrink-0" />
                              <span>Best Pairing</span>
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
            </>
          )}

          {/* STEP 4: FROSTING & FINISH (STRICTLY ONLY AMERICAN BUTTERCREAM & WHIPPED CREAM) */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-7 shadow-xs space-y-4">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold">
                STEP 4
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Frosting & Finish
              </h3>
              <p className="text-xs text-[#735659]">
                Select your luxury finish. We exclusively offer artisanal American Buttercream and Whipped Cream for custom celebration cakes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                {
                  id: 'American Buttercream' as const,
                  name: 'American Buttercream',
                  desc:
                    customCakeAvailability.frostingDescriptions?.['American Buttercream'] ||
                    'Velvety standard buttercream with rich, smooth piping stability',
                  price:
                    customCakeAvailability.frostingPrices?.['American Buttercream'] ??
                    cupcakeMenuConfig?.priceMatrix?.['frosting_American Buttercream'] ??
                    0,
                  avail: isButtercreamAvail
                },
                {
                  id: 'Whipped Cream' as const,
                  name: 'Whipped Cream',
                  desc:
                    customCakeAvailability.frostingDescriptions?.['Whipped Cream'] ||
                    'Light dairy whipped coat, airy and subtly sweet',
                  price:
                    customCakeAvailability.frostingPrices?.['Whipped Cream'] ??
                    cupcakeMenuConfig?.priceMatrix?.['frosting_Whipped Cream'] ??
                    0,
                  avail: isWhippedCreamAvail
                }
              ].map((fr) => {
                const isSelected = frostingType === fr.id && fr.avail;
                return (
                  <button
                    key={fr.id}
                    type="button"
                    disabled={!fr.avail}
                    onClick={() => setFrostingType(fr.id)}
                    className={`p-4 rounded-2xl border text-left transition ${
                      !fr.avail
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : isSelected
                        ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] text-[#4D0E13] font-bold shadow-xs'
                        : 'border-[#D8C4AC] bg-white text-[#2D161A] hover:bg-[#EEE4DA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className={`font-serif text-sm ${!fr.avail ? 'line-through text-gray-400' : 'text-[#2D161A]'}`}>
                        {fr.name}
                      </span>
                      {!fr.avail ? (
                        <span className="rounded bg-red-100 text-red-700 px-2 py-0.5 text-[10px] font-bold shrink-0">
                          Not available
                        </span>
                      ) : (
                        <span className="rounded bg-[#EEE4DA] border border-[#D8C4AC] px-2 py-0.5 text-[10px] font-mono font-bold text-[#4D0E13] shrink-0 tabular-nums">
                          {fr.price > 0 ? `+₦${fr.price.toLocaleString()}` : 'Included · ₦0'}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#735659] font-normal leading-relaxed block">
                      {!fr.avail ? 'Currently marked Not available by the baker' : fr.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 5: CURATED PALETTE — DISPLAYS ONLY PICKED OR WRITTEN COLORS (e.g. 🟣🔵🔴) */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-7 shadow-xs space-y-5">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold">
                STEP 5
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Colors &amp; Curated Palette
              </h3>
              <p className="text-xs text-[#735659]">
                Pick swatches below or write out ANY custom colors at all (for example: <strong>gray, deep blue, dusty rose, sage green</strong>) — every shade you write will appear accurately.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
              {SWATCH_PALETTE.map((c) => {
                const isSelected = selectedColors.includes(c.name);
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => toggleColor(c.name)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-1.5 transition ${
                      isSelected
                        ? 'border-[#4D0E13] bg-[#F6EFEA] text-[#4D0E13] font-bold shadow-xs'
                        : 'border-[#D8C4AC] bg-white text-[#2D161A] hover:bg-[#EEE4DA]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs truncate">
                      <svg viewBox="0 0 14 14" className="w-3 h-3 shrink-0" aria-hidden="true">
                        <circle cx="7" cy="7" r="6" fill={c.hex} stroke="#D8C4AC" strokeWidth="1.2" />
                      </svg>
                      <span className="truncate">{c.keyword}</span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#4D0E13] shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-[#4D0E13] block">
                  Custom Color Space (Write any colors — gray, deep blue, emerald, champagne, etc.):
                </label>
                {customColorText && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomColorText('');
                      setSelectedColors([]);
                    }}
                    className="text-[10px] font-semibold text-[#4D0E13] underline"
                  >
                    Clear Colors
                  </button>
                )}
              </div>

              <input
                type="text"
                value={customColorText}
                onChange={(e) => handleCustomColorInput(e.target.value)}
                placeholder="Type any color(s) at all (e.g. gray, deep blue, rose gold, burgundy)..."
                className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] font-medium focus:border-[#4D0E13] focus:outline-none"
              />

              {/* Displays STRICTLY ONLY the client's selected / custom typed colors */}
              <div className="pt-1 space-y-2">
                <span className="text-[11px] text-[#735659] block">
                  Your Selected Color Palette:
                </span>
                {activeColorTokens.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {activeColorTokens.map((tok, i) => (
                      <span
                        key={`${tok.label}_${i}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#D8C4AC] px-2.5 py-1 text-xs font-semibold text-[#2D161A]"
                      >
                        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                          <circle cx="8" cy="8" r="7" fill={tok.hex} stroke="#D8C4AC" strokeWidth="1.2" />
                        </svg>
                        <span>{tok.label}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] italic text-[#9D8580]">
                    No colors picked yet — tap swatches above or write any custom color names.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* STEP 6: SPECIALTY LUXE DECORATIONS */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-7 shadow-xs space-y-4">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold">
                STEP 6
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Specialty Luxe Finishes & Accents
              </h3>
              <p className="text-xs text-[#735659]">
                Clear acrylic box is strictly available up to 10" cakes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              {decorations
                .filter((d) => d.activeInStudio)
                .map((dec) => {
                  const isSelected = selectedDecorations.includes(dec.id);
                  const isAcrylicBox = dec.id === 'decor_acrylic_box';
                  const isAcrylicUnavailable =
                    isAcrylicBox && !isAcrylicBoxStockAvailable;
                  const isOverMaxSize =
                    dec.maxInches !== undefined && effectiveInchesForBox > dec.maxInches;
                  const isUnavailable = isOverMaxSize || isAcrylicUnavailable;
                  const displayPrice = isAcrylicBox
                    ? acrylicBoxPrices[activeAcrylicKey] ?? dec.price
                    : dec.price;

                  return (
                    <div
                      key={dec.id}
                      onClick={() => {
                        if (!isUnavailable) toggleDecoration(dec.id);
                      }}
                      className={`rounded-2xl border p-4 transition flex flex-col justify-between ${
                        isUnavailable
                          ? 'opacity-55 cursor-not-allowed bg-gray-50 border-gray-200'
                          : isSelected
                          ? 'cursor-pointer border-[#4D0E13] bg-[#F6EFEA] shadow-xs'
                          : 'cursor-pointer border-[#D8C4AC] bg-white hover:bg-[#EEE4DA]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{dec.icon}</span>
                            <strong className="font-serif font-bold text-sm text-[#2D161A]">
                              {dec.name}
                            </strong>
                          </div>
                          <span className="font-mono font-bold text-[#4D0E13] shrink-0 tabular-nums">
                            {isOverMaxSize
                              ? 'Max 10"'
                              : isCustomQuoteDecoration(dec)
                              ? 'Quoted individually'
                              : `+₦${displayPrice.toLocaleString()}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#735659] leading-relaxed">
                          {dec.description}
                        </p>
                        {isAcrylicBox && !isOverMaxSize && (
                          <p className="text-[10px] font-mono font-semibold text-[#4D0E13] mt-1">
                            Sized for: {activeAcrylicKey}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 pt-2 border-t border-[#D8C4AC]">
                        {isUnavailable ? (
                          <span className="text-[10px] font-semibold text-red-700">
                            {isOverMaxSize
                              ? `⚠️ Unavailable for ${effectiveInchesForBox}" (Max 10" Box)`
                              : `⚠️ Out of Stock for ${activeAcrylicKey}`}
                          </span>
                        ) : (
                          <span
                            className={`inline-block font-bold text-[10px] uppercase tracking-wider ${
                              isSelected ? 'text-[#4D0E13]' : 'text-[#735659]'
                            }`}
                          >
                            {isSelected ? '✓ Selected Finish' : '+ Tap to Add'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {selectedDecorations.includes('decor_candles') && (
              <CelebrationCandlesConfigurator
                selection={candleSelection}
                onChange={setCandleSelection}
                candleSettings={candleSettings}
              />
            )}
          </div>

          {/* STEP 7: LETTERING, PHOTO INSPIRATION & SOCIAL CONTACT */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-7 shadow-xs space-y-4">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold">
                STEP 7
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Cake Lettering &amp; Inspiration Photos
              </h3>
              <p className="text-xs text-[#735659]">
                Provide your custom inscription, inspiration photos, and special notes for Chef Mima.
              </p>
            </div>

            <div className="space-y-3 text-xs pt-1">
              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">
                  Message on Cake or Custom Cake Topper:
                </label>
                <input
                  type="text"
                  value={messageOnCake}
                  onChange={(e) => setMessageOnCake(e.target.value)}
                  placeholder="e.g. Happy Birthday!"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] font-serif italic text-base focus:border-[#4D0E13] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">
                  Inspiration Photos (Optional — Up to 5 Photos for Bento, Combo, Layered &amp; Tiered Cakes):
                </label>
                {inspoPhotoUrls.length > 0 && (
                  <div className="rounded-xl border border-[#C8A49F] bg-[#F6EFEA] p-3 mb-2 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#4D0E13]">
                        {inspoPhotoUrls.length} / 5 Inspo Photo{inspoPhotoUrls.length > 1 ? 's' : ''} Attached ✓
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspoPhotoUrls([])}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#C8A49F] text-[11px] font-bold text-[#4D0E13] hover:bg-[#EEE4DA]"
                      >
                        Clear All
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {inspoPhotoUrls.map((url, idx) => (
                        <div key={idx} className="relative">
                          <img
                            src={url}
                            alt={`Cake inspiration preview ${idx + 1}`}
                            className="w-16 h-16 rounded-lg object-cover border border-[#4D0E13]/30"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setInspoPhotoUrls((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#4D0E13] text-white text-[10px] font-bold flex items-center justify-center shadow"
                            title="Remove photo"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {inspoPhotoUrls.length < 5 && (
                  <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C8A49F] p-4 bg-[#F6EFEA]/60 hover:bg-[#F6EFEA] cursor-pointer transition">
                    <Upload className="w-4 h-4 text-[#4D0E13]" />
                    <span className="text-xs font-medium text-[#2D161A]">
                      {inspoPhotoUrls.length > 0
                        ? `Add More Inspiration Photos (${inspoPhotoUrls.length}/5)`
                        : 'Upload Cake Inspiration Photos (PNG, JPG · Up to 5)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">
                  Special Notes or Dietary Instructions:
                </label>
                <textarea
                  rows={2}
                  value={specialNotes}
                  onChange={(e) => setSpecialNotes(e.target.value)}
                  placeholder="e.g. Less sweet, extra chocolate piping, dietary allergies..."
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
            </div>

            {/* DAILY 48H+ / 24H TURNAROUND & TIME NEEDED BREAKDOWN (NO CALENDAR, ZERO NUMERIC CAPS) */}
            <div className="pt-4 border-t border-[#D8C4AC] space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold block">
                    Daily Bookings · 48h+ Standard or 24h Express
                  </span>
                  <h4 className="font-serif font-bold text-base text-[#2D161A]">
                    Turnaround Speed &amp; Time Needed
                  </h4>
                </div>
                <span className="font-mono text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13]">
                  {isCustomDailyBlocked ? 'Slots Filled Today' : 'Limited Slots Open'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!todayCounts.is48hAvailable}
                  onClick={() => setLeadTime('standard')}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    !todayCounts.is48hAvailable
                      ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                      : leadTime === 'standard'
                      ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] shadow-xs'
                      : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs text-[#2D161A]">48 Hours Standard Booking</strong>
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                        !todayCounts.is48hAvailable
                          ? 'bg-red-50 border-red-200 text-red-600'
                          : 'bg-white border-[#C8A49F] text-[#4D0E13]'
                      }`}
                    >
                      {!todayCounts.is48hAvailable ? 'Filled' : 'Standard 48h+'}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#735659] block mt-1">
                    {!todayCounts.is48hAvailable
                      ? 'Today’s 48h+ slots are filled'
                      : `Ready in 48 hours · ${new Date(`${getTurnaroundDateIso('standard')}T12:00:00`).toLocaleDateString('en-GB', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short'
                        })}`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!todayCounts.is24hAvailable}
                  onClick={() => setLeadTime('express')}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    !todayCounts.is24hAvailable
                      ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                      : leadTime === 'express'
                      ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] shadow-xs'
                      : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-xs text-[#2D161A]">24 Hours Express Booking</strong>
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                        !todayCounts.is24hAvailable
                          ? 'bg-red-50 border-red-200 text-red-600'
                          : 'bg-white border-[#C8A49F] text-[#4D0E13]'
                      }`}
                    >
                      {!todayCounts.is24hAvailable ? 'Filled' : 'Express 24h'}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#735659] block mt-1">
                    {!todayCounts.is24hAvailable
                      ? 'Today’s 24h express slots are filled'
                      : `Priority rush cake · ${new Date(`${getTurnaroundDateIso('express')}T12:00:00`).toLocaleDateString('en-GB', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short'
                        })}`}
                  </span>
                </button>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold text-[#4D0E13] block">
                    {fulfillmentMethod === 'pickup' ? 'Pickup' : 'Delivery'} Time Needed Breakdown *:
                  </label>
                  <button
                    type="button"
                    onClick={() => setDeliveryWindow('custom')}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                      deliveryWindow === 'custom'
                        ? 'bg-[#4D0E13] text-white shadow-xs'
                        : 'border border-[#4D0E13] bg-[#F6EFEA] text-[#4D0E13] hover:bg-[#C8A49F]/40'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {deliveryWindow === 'custom' ? '✓ Specific Time Picker Active' : '+ Pick Exact Time'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'morning' as const, label: 'Morning Window', hours: '9:00 AM – 11:30 AM', desc: 'Morning Dispatch / Pickup' },
                    { id: 'midday' as const, label: 'Midday Window', hours: '12:30 PM – 3:00 PM', desc: 'Afternoon Events' },
                    { id: 'evening' as const, label: 'Evening Window', hours: '4:30 PM – 7:00 PM', desc: 'Evening Dispatch' }
                  ].map((slot) => {
                    const isBlockedWin = scheduledAvailability.blockedWindows.includes(slot.id);
                    const active = deliveryWindow === slot.id && !isBlockedWin;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={isBlockedWin}
                        onClick={() => setDeliveryWindow(slot.id)}
                        className={`p-3 rounded-xl border text-left transition ${
                          isBlockedWin
                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                            : active
                            ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] shadow-xs'
                            : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <strong className="text-xs text-[#2D161A]">{slot.label}</strong>
                          {isBlockedWin ? (
                            <span className="font-mono text-[9px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                              Slot Filled
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] font-bold text-[#4D0E13] bg-white px-1.5 py-0.5 rounded border border-[#C8A49F]">
                              {slot.hours}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#735659] mt-0.5">{slot.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {deliveryWindow === 'custom' && (
                  <div className="p-3.5 rounded-xl bg-[#F6EFEA] border-2 border-[#4D0E13] space-y-2">
                    <label className="font-bold text-[#4D0E13] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Select Exact {fulfillmentMethod === 'pickup' ? 'Pickup' : 'Delivery'} Time *:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <input
                        type="time"
                        value={normalizeTimeTo24(customTime).match(/^\d{2}:\d{2}$/) ? normalizeTimeTo24(customTime) : ''}
                        onChange={(e) => {
                          const val24 = e.target.value;
                          setCustomTime(val24 ? formatTime24To12(val24) : '');
                        }}
                        className="w-full rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={customTime}
                        onChange={(e) => setCustomTime(e.target.value)}
                        placeholder="Or write exact time (e.g. 2:30 PM)"
                        className="w-full rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-semibold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                      />
                    </div>
                    {isCustomTimeBlockedOnDate && (
                      <p className="text-[11px] text-red-700 font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {formatTime24To12(customTime)} is unavailable on {scheduledDate}. Please pick another time.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* BOTTOM ACTION BAR - NO BASKET OPTION, SPECIFICATION QUOTE */}
          <div className="rounded-3xl bg-[#F6EFEA] border border-[#C8A49F] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-[#4D0E13] uppercase tracking-wider block">
                Ready to send your cake request?
              </span>
              <span className="text-xl sm:text-2xl font-serif font-bold text-[#2D161A] block mt-0.5">
                Bespoke Specification &amp; Quote
              </span>
              <p className="text-xs text-[#735659] mt-1 max-w-md">
                ₦0 charged upfront. Goes straight to your negotiation thread with Chef Mima to agree on itemized pricing.
              </p>
            </div>

            <button
              type="button"
              disabled={!isBakeryOpen || isCustomDailyBlocked}
              onClick={() => {
                if (!isBakeryOpen) {
                  showToast('Bakery is currently closed. Custom cake orders cannot go through right now.', 'warning');
                  return;
                }
                if (isCustomDailyBlocked) {
                  showToast(CUSTOM_CAKE_FILLED_MSG, 'warning');
                  return;
                }
                if (cakeCategory === 'tiered') {
                  const missingIdx = tiersConfig.findIndex((t) => t.flavors.length === 0);
                  if (missingIdx !== -1) {
                    setActiveTierIndex(missingIdx);
                    showToast(
                      `Please select at least 1 sponge flavour for ${getTierRoleLabel(missingIdx, tiersConfig.length)} in Step 2 first.`,
                      'warning'
                    );
                    return;
                  }
                } else if (selectedFlavors.length === 0) {
                  showToast('Please select at least 1 sponge flavor in Step 3 first.', 'warning');
                  return;
                }
                if (cakeCategory === 'bento_combo' && totalAllocatedCupcakes !== bentoCupcakesCount) {
                  showToast(
                    `Please assign flavors to all ${bentoCupcakesCount} cupcakes in Step 3 (${totalAllocatedCupcakes}/${bentoCupcakesCount} assigned).`,
                    'warning'
                  );
                  return;
                }
                setShowConsultationModal(true);
              }}
              className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:opacity-50 disabled:cursor-not-allowed text-white px-8 py-3.5 text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm shrink-0"
            >
              <Send className="w-4 h-4 text-[#C8A49F]" />
              {!isBakeryOpen
                ? 'Bakery Closed · Orders Paused'
                : isCustomDailyBlocked
                ? 'Today Filled · Come Back Tomorrow'
                : 'Place Custom Cake Request'}
            </button>
          </div>
        </div>
      </div>

      {/* REQUEST CONSULTATION MODAL */}
      {showConsultationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl rounded-2xl bg-[#EEE4DA] border border-[#C8A49F] p-6 shadow-2xl text-[#2D161A] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 border-b border-[#D8C4AC] pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#2D161A]">
                  Custom Cake Order Request
                </h3>
                <p className="text-xs text-[#735659]">
                  ₦0 upfront. Sent directly to Chef Mima for your bespoke specification proposal.
                </p>
              </div>
              <button
                onClick={() => setShowConsultationModal(false)}
                className="text-[#735659] hover:text-[#2D161A]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitCustomCakeOrder} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">Your Full Name *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">Phone Number (WhatsApp) *</label>
                  <input
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="Enter WhatsApp phone number"
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">
                  Email Address (For Automatic Status Updates)
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="yourname@example.com (optional)"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
                <span className="text-[10px] text-[#735659] block mt-0.5">
                  Optional — receive automatic email alerts when Chef Mima sends your spec, invoice, or status updates.
                </span>
              </div>

              <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] p-3.5 space-y-2.5">
                <label className="font-semibold text-[#4D0E13] block">
                  Where should Chef Mima send your Specifications &amp; Dispatch / Pickup Details? *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'thread' as const, label: 'Bakers’ Thread', hint: 'Notified when baker messages' },
                    { id: 'whatsapp' as const, label: 'WhatsApp', hint: 'Direct WhatsApp chat' },
                    { id: 'social' as const, label: 'Social Media App', hint: 'App + username' }
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setDispatchChannelPreference(ch.id)}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        dispatchChannelPreference === ch.id
                          ? 'border-2 border-[#4D0E13] bg-white shadow-xs'
                          : 'border-[#D8C4AC] bg-white/70 hover:bg-white'
                      }`}
                    >
                      <strong className="block text-[11px] text-[#2D161A]">{ch.label}</strong>
                      <span className="text-[10px] text-[#735659]">{ch.hint}</span>
                    </button>
                  ))}
                </div>

                {dispatchChannelPreference === 'thread' && (
                  <p className="text-[11px] text-[#4D0E13] bg-white rounded-lg px-3 py-2 border border-[#D8C4AC]">
                    You’ll be notified right on your Track Order Bakers’ Thread whenever Chef Mima drops a message, specification, or dispatch update.
                  </p>
                )}

                {dispatchChannelPreference === 'social' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-1">
                        Social Media App *:
                      </label>
                      <select
                        value={socialPlatform}
                        onChange={(e) => setSocialPlatform(e.target.value)}
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-medium text-[#2D161A]"
                      >
                        {SOCIAL_MEDIA_APPS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-1">
                        Username / Handle *:
                      </label>
                      <input
                        type="text"
                        required
                        value={socialHandle}
                        onChange={(e) => setSocialHandle(e.target.value)}
                        placeholder="@your_username *"
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-mono text-[#2D161A]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Turnaround (48h / 24h) & Time Window Breakdown (No Calendar) */}
              <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#4D0E13]">Booking Turnaround (48h / 24h):</span>
                  <span className="font-mono text-[10px] font-bold text-[#4D0E13]">
                    {leadTime === 'express' ? '24h Express' : '48h Standard'} ({scheduledDate})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!todayCounts.is48hAvailable}
                    onClick={() => setLeadTime('standard')}
                    className={`py-2 px-3 rounded-xl border text-[11px] font-bold transition ${
                      !todayCounts.is48hAvailable
                        ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                        : leadTime === 'standard'
                        ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                        : 'bg-white border-[#D8C4AC] text-[#2D161A]'
                    }`}
                  >
                    48h+ Standard {!todayCounts.is48hAvailable ? '(Filled)' : ''}
                  </button>
                  <button
                    type="button"
                    disabled={!todayCounts.is24hAvailable}
                    onClick={() => setLeadTime('express')}
                    className={`py-2 px-3 rounded-xl border text-[11px] font-bold transition ${
                      !todayCounts.is24hAvailable
                        ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                        : leadTime === 'express'
                        ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                        : 'bg-white border-[#D8C4AC] text-[#2D161A]'
                    }`}
                  >
                    24h Express {!todayCounts.is24hAvailable ? '(Filled)' : ''}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(['morning', 'midday', 'evening', 'custom'] as const).map((win) => {
                    const isBlockedWin =
                      win !== 'custom' && scheduledAvailability.blockedWindows.includes(win);
                    return (
                      <button
                        key={win}
                        type="button"
                        disabled={isBlockedWin}
                        onClick={() => setDeliveryWindow(win)}
                        className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold transition ${
                          isBlockedWin
                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                            : deliveryWindow === win
                            ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                            : 'bg-white border-[#D8C4AC] text-[#2D161A]'
                        }`}
                      >
                        {isBlockedWin
                          ? `${win === 'morning' ? 'Morning' : win === 'midday' ? 'Midday' : 'Evening'} (Filled)`
                          : win === 'morning'
                          ? 'Morning (9:00–11:30)'
                          : win === 'midday'
                          ? 'Midday (12:30–3:00)'
                          : win === 'evening'
                          ? 'Evening (4:30–7:00)'
                          : '+ Exact Time'}
                      </button>
                    );
                  })}
                </div>

                {deliveryWindow === 'custom' && (
                  <input
                    type="text"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    placeholder="Write exact time (e.g. 2:30 PM)"
                    className="w-full rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-semibold text-[#2D161A]"
                  />
                )}
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Fulfillment Method:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfillmentMethod('delivery')}
                    className={`py-2 rounded-xl border font-bold text-xs ${
                      fulfillmentMethod === 'delivery'
                        ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                        : 'bg-white border-[#D8C4AC] text-[#2D161A]'
                    }`}
                  >
                    Courier Delivery ({bakerySettings.location})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillmentMethod('pickup')}
                    className={`py-2 rounded-xl border font-bold text-xs ${
                      fulfillmentMethod === 'pickup'
                        ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                        : 'bg-white border-[#D8C4AC] text-[#2D161A]'
                    }`}
                  >
                    Bakery Studio Pickup
                  </button>
                </div>
              </div>

              {fulfillmentMethod === 'delivery' && (
                <div className="space-y-1.5">
                  <label className="font-semibold text-[#4D0E13] block">Delivery Address in {bakerySettings.location}:</label>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={`e.g. Street address or landmark in ${bakerySettings.location}`}
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                  />
                  <div className="p-2.5 bg-white rounded-xl border border-[#C8A49F] text-[11px] text-[#735659]">
                    <strong>Delivery Logistics Fee Notice:</strong> Courier delivery rate is not fixed upfront; it is calculated based on exact dispatch distance across {bakerySettings.location} upon dispatch.
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[#D8C4AC] flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowConsultationModal(false)}
                  className="w-1/3 rounded-xl border border-[#D8C4AC] bg-white py-2.5 font-medium text-[#2D161A] hover:bg-[#F6EFEA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isBakeryOpen || isCustomDailyBlocked || !scheduledAvailability.available}
                  className="w-2/3 rounded-xl bg-[#4D0E13] py-2.5 font-bold text-white hover:bg-[#3D0A0F] disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-1.5"
                >
                  <Send className="w-4 h-4 text-[#C8A49F]" />
                  {!isBakeryOpen
                    ? 'Bakery Closed · Cannot Submit'
                    : isCustomDailyBlocked || !scheduledAvailability.available
                    ? 'Today Filled · Come Back Tomorrow'
                    : 'Send Cake Request to Chef Mima'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CatalogPhotoLightbox
        photo={enlargedPhoto}
        onClose={() => setEnlargedPhoto(null)}
      />
    </div>
  );
};
