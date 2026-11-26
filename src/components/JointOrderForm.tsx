import React, { useState } from 'react';
import { useBakery } from '../context/BakeryContext';
import { CandleSelection, CartItem, CustomCakeCategoryId, CustomCakeConfig, CustomCakeShapeOptionId, DeliveryWindow, FulfillmentMethod, Order } from '../types';
import { CAKE_FLAVORS, SOCIAL_MEDIA_APPS } from '../data/initialData';
import {
  canAcceptOrder,
  checkDateAvailability,
  CUSTOM_CAKE_FILLED_MSG,
  findNextAvailableDate,
  getSingleWeekThuToSatDates,
  getTodayOrderCounts
} from '../utils/orderGuards';
import { compressImageDataUrl } from '../utils/trackSecurity';
import { DateTimeSchedulePicker } from './DateTimeSchedulePicker';
import confetti from 'canvas-confetti';
import {
  Truck,
  Building,
  Info,
  CheckCircle2,
  Sparkles,
  Copy,
  Check,
  Upload,
  Clock,
  Calendar,
  AlertTriangle,
  Star
} from 'lucide-react';

import { parseColorPalette, sanitizeColorString } from '../utils/colorParser';
import { isCustomQuoteDecoration } from '../utils/customCakeSpec';
import { compressInspoImages } from '../utils/imageUpload';
import { CelebrationCandlesConfigurator } from './CelebrationCandlesConfigurator';
import {
  LAYERED_CAKE_RULE_ITEMS,
  TIERED_CAKE_RULE_ITEMS,
  canAddExtraHalfFilling,
  flavorMatchesBestPairing,
  getHalfFillingPrice,
  getMaxFillingsForCategory,
  getMaxFlavorsForCategory
} from '../utils/cakeRules';
import { SpongeLayerIllustration, TieredCakeSilhouette } from './CakeStructureIllustrations';
import {
  CatalogPhotoLightbox,
  CatalogPhotoThumb,
  EnlargedCatalogPhoto
} from './CatalogPhotoThumb';
import {
  getBentoComboMediaKey,
  getCustomFlavorMediaKey,
  getFillingMediaKey
} from '../utils/catalogMedia';
import { CakeFlavorOptionCard } from './CakeFlavorOptionCard';

interface JointOrderFormProps {
  isJointOrder: boolean;
  setIsJointOrder: (v: boolean) => void;
  cart: CartItem[];
  cartTotal: number;
  onOrderPlaced: (order: Order, meta: { fullName: string; exactDate: string }) => void;
}

export const JointOrderForm: React.FC<JointOrderFormProps> = ({
  isJointOrder,
  setIsJointOrder,
  cart,
  cartTotal,
  onOrderPlaced
}) => {
  const {
    menuItems,
    decorations,
    cakeFillings,
    acrylicBoxStock,
    acrylicBoxPrices,
    hasCustomCakeInCart,
    orders,
    blockedSlots,
    bookingLimits,
    candleSettings,
    customCakeAvailability,
    createOrder,
    createJointOrder,
    isBakeryOpen,
    currentClient,
    customerAuthEmail,
    bakerySettings,
    studioTaglines,
    catalogMedia,
    notify
  } = useBakery();

  const [enlargedPhoto, setEnlargedPhoto] = useState<EnlargedCatalogPhoto | null>(null);

  const studioAvailableFlavors = React.useMemo(() => {
    const customPlain = menuItems.find((m) => m.id === 'item_plain_cakes')?.flavorOptions || [];
    const customCup = menuItems.find((m) => m.id === 'item_cupcakes')?.flavorOptions || [];
    return Array.from(new Set([...CAKE_FLAVORS, ...customPlain, ...customCup]));
  }, [menuItems]);

  // Joint Order State (Mirrors Cake Studio fonts & card UX, zero custom shape on Joint Orders)
  const ALL_JOINT_CATEGORIES: { id: CustomCakeCategoryId; label: string }[] = [
    { id: 'bento', label: 'Bento Cake' },
    { id: 'bento_combo', label: 'Bento Combo' },
    { id: 'layered', label: 'Layered Cake' },
    { id: 'tiered', label: 'Tiered Cake' }
  ];
  const availableJointCategories = ALL_JOINT_CATEGORIES.filter(
    (c) => customCakeAvailability.categories?.[c.id] !== false
  ).map((c) => c.id);
  const hasAnyAvailableJointCategory = availableJointCategories.length > 0;
  const [jointCakeCategory, setJointCakeCategory] = useState<CustomCakeCategoryId>(
    () => availableJointCategories[0] || 'bento'
  );
  const [jointTiersCount, setJointTiersCount] = useState<number>(2);
  const [jointBentoCupcakesCount, setJointBentoCupcakesCount] = useState<number>(4);
  const [jointCupcakeFlavorCounts, setJointCupcakeFlavorCounts] = useState<Record<string, number>>({});
  const [jointShape, setJointShape] = useState<string>('circle');
  const [jointInches, setJointInches] = useState<number>(4);
  const [jointRectWidth, setJointRectWidth] = useState<number>(6);
  const [jointRectLength, setJointRectLength] = useState<number>(10);
  const [jointRectWidthInput, setJointRectWidthInput] = useState<string>('6');
  const [jointRectLengthInput, setJointRectLengthInput] = useState<string>('10');
  const [jointRectNote, setJointRectNote] = useState<string | null>(null);
  const [jointLayers, setJointLayers] = useState<number>(2);
  const [jointFlavors, setJointFlavors] = useState<string[]>([]);
  const [jointFillings, setJointFillings] = useState<string[]>([]);
  const [jointExtraHalfFilling, setJointExtraHalfFilling] = useState<string>('');
  const cupcakesMenuCfg = menuItems.find((m) => m.id === 'item_cupcakes');
  const isJointButtercreamAvail =
    customCakeAvailability.frostingAvailability?.['American Buttercream'] !== false &&
    cupcakesMenuCfg?.optionAvailability?.['frosting_American Buttercream'] !== false &&
    cupcakesMenuCfg?.optionAvailability?.['American Buttercream'] !== false;
  const isJointWhippedAvail =
    customCakeAvailability.frostingAvailability?.['Whipped Cream'] !== false &&
    cupcakesMenuCfg?.optionAvailability?.['frosting_Whipped Cream'] !== false &&
    cupcakesMenuCfg?.optionAvailability?.['Whipped Cream'] !== false;

  const [jointFrosting, setJointFrosting] = useState<'American Buttercream' | 'Whipped Cream'>('American Buttercream');

  React.useEffect(() => {
    if (jointFrosting === 'American Buttercream' && !isJointButtercreamAvail && isJointWhippedAvail) {
      setJointFrosting('Whipped Cream');
    } else if (jointFrosting === 'Whipped Cream' && !isJointWhippedAvail && isJointButtercreamAvail) {
      setJointFrosting('American Buttercream');
    }
  }, [jointFrosting, isJointButtercreamAvail, isJointWhippedAvail]);

  React.useEffect(() => {
    if (!hasAnyAvailableJointCategory && isJointOrder) {
      setIsJointOrder(false);
    } else if (
      customCakeAvailability.categories?.[jointCakeCategory] === false &&
      availableJointCategories.length > 0
    ) {
      setJointCakeCategory(availableJointCategories[0]);
    }
  }, [jointCakeCategory, customCakeAvailability.categories, hasAnyAvailableJointCategory, isJointOrder]);
  const [jointColor, setJointColor] = useState<string>('');
  const [jointMessage, setJointMessage] = useState<string>('');
  const [jointIsFreestyle, setJointIsFreestyle] = useState<boolean>(false);
  const [jointInspoPhotoUrls, setJointInspoPhotoUrls] = useState<string[]>([]);
  const [jointWantsAcrylicBox, setJointWantsAcrylicBox] = useState<boolean>(false);
  const [jointSelectedDecorations, setJointSelectedDecorations] = useState<string[]>([]);
  const [jointCandleSelection, setJointCandleSelection] = useState<CandleSelection>({
    types: [],
    numberText: '',
    colors: [],
    customColor: ''
  });

  const jointColorTokens = parseColorPalette(jointColor);

  const jointEffectiveMaxInches =
    jointShape === 'rectangle' ? Math.max(jointRectWidth, jointRectLength) : jointInches;
  const jointAcrylicKey =
    jointCakeCategory === 'bento'
      ? `Bento ${jointInches === 5 ? '5" Box' : '4" Mini Box'}`
      : jointCakeCategory === 'bento_combo'
      ? 'Bento + Cupcakes Combo'
      : jointShape === 'rectangle' && jointRectLength <= 10
      ? `Round / Square ${Math.min(10, Math.max(jointRectWidth, jointRectLength))}"`
      : `Round / Square ${jointInches}"`;
  const jointAcrylicAvailable =
    jointEffectiveMaxInches <= 10 &&
    (acrylicBoxStock[jointAcrylicKey] !== undefined ? acrylicBoxStock[jointAcrylicKey] : true);
  const jointAcrylicPrice = acrylicBoxPrices[jointAcrylicKey] ?? 4500;

  React.useEffect(() => {
    if (!jointAcrylicAvailable && jointWantsAcrylicBox) {
      setJointWantsAcrylicBox(false);
    }
  }, [jointAcrylicAvailable, jointWantsAcrylicBox]);

  const jointMaxFlavors = getMaxFlavorsForCategory(jointCakeCategory, jointLayers);
  const jointMaxFillings = getMaxFillingsForCategory(jointCakeCategory, jointLayers);
  const jointAllowsExtraHalf = canAddExtraHalfFilling(jointCakeCategory, jointLayers);

  const jointTotalAllocatedCupcakes = React.useMemo(
    () => Object.values(jointCupcakeFlavorCounts).reduce((sum, n) => sum + n, 0),
    [jointCupcakeFlavorCounts]
  );

  const handleSelectJointBentoCupcakesCount = (nextCount: number) => {
    setJointBentoCupcakesCount(nextCount);
    setJointCupcakeFlavorCounts((prev) => {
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

  const adjustJointCupcakeFlavorCount = (flavor: string, delta: number) => {
    if (!jointFlavors.includes(flavor)) return;
    setJointCupcakeFlavorCounts((prev) => {
      const current = prev[flavor] || 0;
      const nextVal = Math.max(0, current + delta);
      if (delta > 0) {
        const total = Object.values(prev).reduce((s, n) => s + n, 0);
        if (total >= jointBentoCupcakesCount) {
          notify(`All ${jointBentoCupcakesCount} cupcakes in your combo are assigned. Decrease another flavor first.`, 'warning');
          return prev;
        }
      }
      const next = { ...prev };
      if (nextVal <= 0) delete next[flavor];
      else next[flavor] = nextVal;
      return next;
    });
  };

  React.useEffect(() => {
    setJointFlavors((prev) => (prev.length > jointMaxFlavors ? prev.slice(0, jointMaxFlavors) : prev));
    if (jointMaxFillings === 0) {
      setJointFillings([]);
    } else if (Number.isFinite(jointMaxFillings)) {
      setJointFillings((prev) => (prev.length > jointMaxFillings ? prev.slice(0, jointMaxFillings) : prev));
    }
    if (!jointAllowsExtraHalf && jointExtraHalfFilling) {
      setJointExtraHalfFilling('');
    }
  }, [jointLayers, jointCakeCategory, jointMaxFlavors, jointMaxFillings, jointAllowsExtraHalf, jointExtraHalfFilling]);

  React.useEffect(() => {
    setJointCupcakeFlavorCounts((prev) => {
      let changed = false;
      const pruned: Record<string, number> = {};
      for (const [flv, qty] of Object.entries(prev)) {
        if (jointFlavors.includes(flv) && qty > 0) {
          pruned[flv] = qty;
        } else if (qty > 0) {
          changed = true;
        }
      }
      return changed ? pruned : prev;
    });
  }, [jointFlavors]);

  React.useEffect(() => {
    const allowedShapes =
      jointCakeCategory === 'bento' || jointCakeCategory === 'bento_combo'
        ? ['circle', 'heart']
        : ['circle', 'square', 'rectangle', 'heart', 'oval'];

    if (
      !allowedShapes.includes(jointShape) ||
      customCakeAvailability.shapes[jointShape as CustomCakeShapeOptionId] === false
    ) {
      const nextAvailShape = allowedShapes.find(
        (sh) => customCakeAvailability.shapes[sh as CustomCakeShapeOptionId] !== false
      );
      if (nextAvailShape && nextAvailShape !== jointShape) {
        setJointShape(nextAvailShape);
      }
    }

    setJointFlavors((prev) => {
      const filtered = prev.filter((f) => customCakeAvailability.flavors[f] !== false);
      return filtered.length === prev.length ? prev : filtered;
    });

    const isFillingAvail = (fId: string) => {
      const found = cakeFillings.find((f) => f.id === fId);
      return found ? found.available !== false : true;
    };

    setJointFillings((prev) => {
      const filtered = prev.filter(isFillingAvail);
      return filtered.length === prev.length ? prev : filtered;
    });

    if (jointExtraHalfFilling && !isFillingAvail(jointExtraHalfFilling)) {
      setJointExtraHalfFilling('');
    }
  }, [jointCakeCategory, jointShape, customCakeAvailability, cakeFillings, jointExtraHalfFilling]);

  const toggleJointFlavor = (flavor: string) => {
    if (jointFlavors.includes(flavor)) {
      setJointFlavors((prev) => prev.filter((f) => f !== flavor));
      return;
    }
    if (customCakeAvailability.flavors[flavor] === false) {
      notify(`${flavor} is currently marked Not available.`, 'warning');
      return;
    }
    if (jointMaxFlavors === 1) {
      setJointFlavors([flavor]);
      return;
    }
    if (jointFlavors.length >= jointMaxFlavors) {
      notify(`${jointLayers} layer cake allows up to ${jointMaxFlavors} flavors.`, 'warning');
      return;
    }
    setJointFlavors((prev) => [...prev, flavor]);
  };

  const toggleJointFilling = (fillingId: string) => {
    if (jointLayers === 1 || jointMaxFillings === 0) return;
    if (jointFillings.includes(fillingId)) {
      setJointFillings((prev) => prev.filter((id) => id !== fillingId));
      return;
    }
    const filObjCheck = cakeFillings.find((f) => f.id === fillingId);
    if (filObjCheck && filObjCheck.available === false) {
      notify(`${filObjCheck.name} filling is currently out of stock.`, 'warning');
      return;
    }
    if (jointAllowsExtraHalf && jointExtraHalfFilling === fillingId) {
      setJointExtraHalfFilling('');
      return;
    }
    if (jointMaxFillings === 1 && !jointAllowsExtraHalf) {
      setJointFillings([fillingId]);
      return;
    }
    if (jointFillings.length < jointMaxFillings) {
      setJointFillings((prev) => [...prev, fillingId]);
      return;
    }
    if (jointAllowsExtraHalf) {
      const filObj = cakeFillings.find((f) => f.id === fillingId);
      const halfPrice = getHalfFillingPrice(filObj?.price || 0);
      setJointExtraHalfFilling(fillingId);
      notify(
        `Selected ${filObj?.name || 'filling'} as half filling at 50% off (+₦${halfPrice.toLocaleString()}).`,
        'success'
      );
      return;
    }
    notify(
      `${
        jointCakeCategory === 'bento'
          ? 'Bento cake'
          : jointCakeCategory === 'bento_combo'
          ? 'Bento combo'
          : `${jointLayers}-layer cake`
      } allows up to ${jointMaxFillings} ${jointMaxFillings === 1 ? 'filling' : 'fillings'}.`,
      'warning'
    );
  };

  // Checkout Form State
  const [fullName, setFullName] = useState(currentClient?.name || '');
  const [phone, setPhone] = useState(currentClient?.phone || '');
  const [email, setEmail] = useState(currentClient?.email || customerAuthEmail || '');
  React.useEffect(() => {
    const fallbackEmail = currentClient?.email || customerAuthEmail || '';
    if (!email && fallbackEmail) {
      setEmail(fallbackEmail);
    }
  }, [currentClient?.email, customerAuthEmail]);
  const [socialPlatform, setSocialPlatform] = useState<string>(SOCIAL_MEDIA_APPS[0]);
  const [social, setSocial] = useState('');
  const [eventType, setEventType] = useState('Birthday Celebration');
  const [isCustomEventType, setIsCustomEventType] = useState(false);
  const [customEventTypeText, setCustomEventTypeText] = useState('');
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('delivery');
  const [address, setAddress] = useState('');
  const [dispatchChannel, setDispatchChannel] = useState<'thread' | 'whatsapp' | 'social'>('thread');
  const [upfrontProofUrl, setUpfrontProofUrl] = useState<string>('');
  const [copiedBank, setCopiedBank] = useState(false);

  const todayCounts = React.useMemo(
    () => getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits),
    [orders, blockedSlots, bookingLimits]
  );
  const isCustomDailyBlocked = todayCounts.isCustomCakeIntakeBlocked;

  React.useEffect(() => {
    if (isCustomDailyBlocked && isJointOrder) {
      setIsJointOrder(false);
    }
  }, [isCustomDailyBlocked, isJointOrder, setIsJointOrder]);

  const checkoutCategory: 'joint' | 'baked_goods' = isJointOrder ? 'joint' : 'baked_goods';
  const [exactDate, setExactDate] = useState<string>(() => {
    const firstWeek = getSingleWeekThuToSatDates()[0]?.iso;
    return findNextAvailableDate({
      startIso: firstWeek,
      category: checkoutCategory,
      fulfillmentMethod: fulfillment,
      orders,
      blockedSlots,
      limits: bookingLimits
    });
  });
  const [deliveryWindow, setDeliveryWindow] = useState<DeliveryWindow>('midday');
  const [customHour, setCustomHour] = useState('');

  React.useEffect(() => {
    const check = checkDateAvailability({
      isoDate: exactDate,
      category: checkoutCategory,
      fulfillmentMethod: fulfillment,
      orders,
      blockedSlots,
      limits: bookingLimits
    });
    if (!check.available) {
      const nextOpen = findNextAvailableDate({
        startIso: getSingleWeekThuToSatDates()[0]?.iso,
        category: checkoutCategory,
        fulfillmentMethod: fulfillment,
        orders,
        blockedSlots,
        limits: bookingLimits
      });
      if (nextOpen && nextOpen !== exactDate) {
        setExactDate(nextOpen);
      }
    }
  }, [isJointOrder, fulfillment, orders, blockedSlots, bookingLimits]);

  const orderGuard = canAcceptOrder(isBakeryOpen, checkoutCategory);
  const dateAvailability = checkDateAvailability({
    isoDate: exactDate,
    category: checkoutCategory,
    fulfillmentMethod: fulfillment,
    orders,
    blockedSlots,
    deliveryWindow,
    customTime: deliveryWindow === 'custom' ? customHour : undefined,
    limits: bookingLimits
  });

  const applyJointRectWidth = (nextWidth: number) => {
    const clamped = Math.max(6, Math.min(10, nextWidth));
    setJointRectWidth(clamped);
    setJointRectWidthInput(String(clamped));
    if (jointRectLength <= clamped) {
      const nextL = Math.min(30, clamped + 1);
      setJointRectLength(nextL);
      setJointRectLengthInput(String(nextL));
      setJointRectNote(`Length must be greater than Width — adjusted length to ${nextL}".`);
    } else {
      setJointRectNote(null);
    }
  };

  const applyJointRectLength = (nextLength: number) => {
    const minLen = Math.max(7, jointRectWidth + 1);
    const clamped = Math.max(minLen, Math.min(30, nextLength));
    setJointRectLength(clamped);
    setJointRectLengthInput(String(clamped));
    if (nextLength <= jointRectWidth || nextLength < 7 || nextLength > 30) {
      setJointRectNote(`Length adjusted to ${clamped}" (allowed: ${minLen}–30", > ${jointRectWidth}" width).`);
    } else {
      setJointRectNote(null);
    }
  };

  const handleJointRectWidthTyping = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    setJointRectWidthInput(digits);
    const parsed = parseInt(digits, 10);
    if (!isNaN(parsed) && parsed >= 6 && parsed <= 10) {
      setJointRectWidth(parsed);
      if (jointRectLength <= parsed) {
        const nextL = Math.min(30, parsed + 1);
        setJointRectLength(nextL);
        setJointRectLengthInput(String(nextL));
        setJointRectNote(`Length adjusted to ${nextL}" so it stays greater than ${parsed}" width.`);
      } else {
        setJointRectNote(null);
      }
    }
  };

  const handleJointRectLengthTyping = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    setJointRectLengthInput(digits);
    const parsed = parseInt(digits, 10);
    if (!isNaN(parsed) && parsed >= 7 && parsed <= 30 && parsed > jointRectWidth) {
      setJointRectLength(parsed);
      setJointRectNote(null);
    }
  };

  const handleCopyAccount = () => {
    const accountText = `Bank: ${bakerySettings.bankName}\nAccount Number: ${bakerySettings.accountNumber}\nAccount Name: ${bakerySettings.accountName}`;
    navigator.clipboard.writeText(accountText);
    setCopiedBank(true);
    notify('Account details copied!', 'success');
    setTimeout(() => setCopiedBank(false), 2500);
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const compressed = await compressImageDataUrl(reader.result as string);
      setUpfrontProofUrl(compressed);
      notify('Payment screenshot attached to your checkout.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleJointPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const next = await compressInspoImages(files, jointInspoPhotoUrls, 5);
    if (next.length > jointInspoPhotoUrls.length) {
      notify(
        `${next.length - jointInspoPhotoUrls.length} custom cake inspiration photo${
          next.length - jointInspoPhotoUrls.length > 1 ? 's' : ''
        } attached to Joint Order!`,
        'success'
      );
    }
    setJointInspoPhotoUrls(next);
    e.target.value = '';
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderGuard.allowed) {
      notify(orderGuard.reason!, 'warning');
      return;
    }
    if (!fullName.trim() || !phone.trim()) {
      notify('Please fill in your Full Name and WhatsApp phone number.', 'warning');
      return;
    }

    const resolvedEventType = isCustomEventType ? customEventTypeText.trim() : eventType;
    if (!resolvedEventType) {
      notify('Please write out your custom event type or choose from the list.', 'warning');
      return;
    }

    if (fulfillment === 'delivery' && !address.trim()) {
      notify(`Please enter your delivery address in ${bakerySettings.location}.`, 'warning');
      return;
    }

    if (dispatchChannel === 'social' && !social.trim()) {
      notify(`Please enter your ${socialPlatform} username/handle so we can send your fulfillment details.`, 'warning');
      return;
    }

    if (deliveryWindow === 'custom' && !customHour.trim()) {
      notify('Please select or write your exact custom time needed.', 'warning');
      return;
    }

    const slotCheck = checkDateAvailability({
      isoDate: exactDate,
      category: checkoutCategory,
      fulfillmentMethod: fulfillment,
      orders,
      blockedSlots,
      deliveryWindow,
      customTime: deliveryWindow === 'custom' ? customHour : undefined,
      limits: bookingLimits
    });
    if (!slotCheck.available) {
      notify(slotCheck.reason || 'Selected date or time is unavailable.', 'warning');
      return;
    }

    if (!isJointOrder && !hasCustomCakeInCart && !upfrontProofUrl) {
      notify(
        'Proof of payment screenshot is required before your baked goods pre-order can go through.',
        'warning'
      );
      return;
    }

    if (isJointOrder) {
      if (customCakeAvailability.categories?.[jointCakeCategory] === false) {
        const catLabel =
          ALL_JOINT_CATEGORIES.find((c) => c.id === jointCakeCategory)?.label || jointCakeCategory;
        notify(`${catLabel} is currently marked Not available.`, 'warning');
        return;
      }
      if (customCakeAvailability.shapes[jointShape as CustomCakeShapeOptionId] === false) {
        notify(`Selected cake shape (${jointShape}) is currently marked Not available.`, 'warning');
        return;
      }
      const unavailJointFlavor = jointFlavors.find(
        (f) => customCakeAvailability.flavors[f] === false
      );
      if (unavailJointFlavor) {
        notify(`${unavailJointFlavor} is currently marked Not available.`, 'warning');
        return;
      }
      const isJointFrostAvail =
        jointFrosting === 'American Buttercream' ? isJointButtercreamAvail : isJointWhippedAvail;
      if (!isJointFrostAvail) {
        notify(`${jointFrosting} frosting is currently marked Not available.`, 'warning');
        return;
      }
    }

    if (isJointOrder && jointFlavors.length === 0) {
      notify('Please pick at least 1 cake flavor for your attached custom cake.', 'warning');
      return;
    }

    if (
      isJointOrder &&
      jointCakeCategory === 'bento_combo' &&
      jointTotalAllocatedCupcakes !== jointBentoCupcakesCount
    ) {
      notify(
        `Please allocate cake flavors for all ${jointBentoCupcakesCount} cupcakes in your Bento Combo (${jointTotalAllocatedCupcakes}/${jointBentoCupcakesCount} assigned).`,
        'warning'
      );
      return;
    }

    const isLessThan48h =
      new Date(exactDate + 'T12:00:00').getTime() - Date.now() < 48 * 60 * 60 * 1000;

    let order: Order | null = null;
    if (isJointOrder) {
      const resolvedJointFillingIds = jointLayers === 1 ? [] : jointFillings;
      const plainJointColorNames = jointColorTokens.map((t) => t.label).filter(Boolean);
      const cleanJointColorText =
        sanitizeColorString(jointColor) || plainJointColorNames.join(', ');
      const customConfig: CustomCakeConfig = {
        cakeType: jointCakeCategory,
        tiersCount: jointCakeCategory === 'tiered' ? jointTiersCount : undefined,
        bentoCupcakesCount:
          jointCakeCategory === 'bento_combo' ? jointBentoCupcakesCount : undefined,
        bentoCupcakeFlavorCounts:
          jointCakeCategory === 'bento_combo' ? jointCupcakeFlavorCounts : undefined,
        shape: jointShape as CustomCakeConfig['shape'],
        inches: jointShape === 'rectangle' ? jointRectLength : jointInches,
        rectWidth: jointShape === 'rectangle' ? jointRectWidth : undefined,
        rectLength: jointShape === 'rectangle' ? jointRectLength : undefined,
        layers: jointLayers,
        flavors: jointFlavors,
        fillings: resolvedJointFillingIds,
        extraHalfFilling:
          jointAllowsExtraHalf && jointExtraHalfFilling ? jointExtraHalfFilling : undefined,
        frostingType: jointFrosting,
        frostingColor: cleanJointColorText,
        selectedColors:
          plainJointColorNames.length > 0
            ? plainJointColorNames
            : cleanJointColorText
            ? [cleanJointColorText]
            : [],
        customColorsDescription: cleanJointColorText,
        isBakerFreestyle: jointIsFreestyle,
        clientSocialPlatform: dispatchChannel === 'social' ? socialPlatform : undefined,
        clientSocialHandle: dispatchChannel === 'social' ? social.trim() : undefined,
        messageOnCake: jointMessage.trim(),
        inspoPhotoUrl: jointInspoPhotoUrls[0],
        inspoPhotoUrls: jointInspoPhotoUrls.length > 0 ? jointInspoPhotoUrls : undefined,
        candleSelection: jointSelectedDecorations.includes('decor_candles')
          ? jointCandleSelection
          : undefined,
        decorations: [
          ...jointSelectedDecorations,
          ...(jointWantsAcrylicBox ? ['decor_acrylic_box'] : [])
        ],
        estimatedPrice: 0
      };

      order = createJointOrder(
        {
          customerName: fullName,
          customerPhone: phone,
          customerEmail: email,
          customerSocial: dispatchChannel === 'social' ? social.trim() : '',
          customerSocialPlatform: dispatchChannel === 'social' ? socialPlatform : 'WhatsApp',
          eventType: resolvedEventType,
          fulfillmentMethod: fulfillment,
          deliveryAddress: fulfillment === 'delivery' ? address : undefined,
          scheduledDate: exactDate,
          deliveryWindow,
          customTime: deliveryWindow === 'custom' ? customHour.trim() : undefined,
          dispatchChannelPreference: dispatchChannel,
          subtotal: cartTotal,
          deliveryFee: 0,
          isPriorityRush: isLessThan48h
        },
        customConfig
      );
    } else {
      order = createOrder({
        customerName: fullName,
        customerPhone: phone,
        customerEmail: email,
        customerSocial: dispatchChannel === 'social' ? social.trim() : '',
        customerSocialPlatform: dispatchChannel === 'social' ? socialPlatform : 'WhatsApp',
        eventType: resolvedEventType,
        fulfillmentMethod: fulfillment,
        deliveryAddress: fulfillment === 'delivery' ? address : undefined,
        scheduledDate: exactDate,
        deliveryWindow,
        customTime: deliveryWindow === 'custom' ? customHour.trim() : undefined,
        dispatchChannelPreference: dispatchChannel,
        paymentProofUrl: upfrontProofUrl,
        items: cart,
        subtotal: cartTotal,
        deliveryFee: 0,
        isPriorityRush: isLessThan48h
      });
    }

    if (!order) return;

    try {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch {}

    onOrderPlaced(order, { fullName, exactDate });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      {/* Left Column: Joint Cake Configurator & Transfer Proof */}
      <div className="lg:col-span-7 space-y-6">
        {/* JOINT ORDER CARD (Bundle custom cake directly at checkout with baked goods pre-order) */}
        <div className="rounded-3xl bg-[#F6EFEA] border border-[#C8A49F] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#4D0E13] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#C8A49F]" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-[#2D161A]">
                  Bundle with a Bespoke Celebration Cake? (Joint Order)
                </h3>
                <p className="text-xs text-[#735659] mt-0.5 leading-relaxed">
                  Consolidate your standard baked goods pre-order with a custom cake enquiry under one unified order &amp; joint invoice. For a Joint Order, once your specification is issued, <strong>you must pay the complete 100% amount for your baked goods alongside 60% for the custom cake</strong> (or 100% full for both).
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isCustomDailyBlocked || !hasAnyAvailableJointCategory}
              onClick={() => {
                if (isCustomDailyBlocked) {
                  notify(CUSTOM_CAKE_FILLED_MSG, 'warning');
                  return;
                }
                if (!hasAnyAvailableJointCategory) {
                  notify('All custom cake options are currently marked Not available.', 'warning');
                  return;
                }
                setIsJointOrder(!isJointOrder);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                isJointOrder
                  ? 'bg-[#4D0E13] text-white shadow-xs'
                  : 'bg-white border border-[#4D0E13] text-[#4D0E13] hover:bg-[#EEE4DA]'
              }`}
            >
              {isCustomDailyBlocked
                ? 'Custom Cakes Filled Today'
                : !hasAnyAvailableJointCategory
                ? 'Custom Cakes Unavailable'
                : isJointOrder
                ? '✓ Joint Cake Attached'
                : '+ Attach Custom Cake'}
            </button>
          </div>

          {isCustomDailyBlocked && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-[11px] text-amber-950 font-medium flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                {CUSTOM_CAKE_FILLED_MSG} (You can still complete your baked goods pre-order below.)
              </span>
            </div>
          )}

          {!isCustomDailyBlocked && !hasAnyAvailableJointCategory && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-[11px] text-amber-950 font-medium flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                All custom cake options (Bento to Tiered) are currently marked Not Available. You can still complete your baked goods pre-order below.
              </span>
            </div>
          )}

          {isJointOrder && (
            <div className="pt-4 border-t border-[#C8A49F] space-y-5 text-xs">
              {/* Unified Joint Order Schedule & Payment Policy Rule */}
              <div className="rounded-2xl bg-[#34080C] text-white p-4 space-y-2 border border-[#4D0E13]">
                <div className="flex items-center gap-2 font-bold text-[#C8A49F]">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Joint Order Rules: Schedule &amp; Payment Breakdown</span>
                </div>
                <p className="text-[11px] text-[#EEE4DA]/90 leading-relaxed">
                  Because your baked goods are still on <strong>pre-order</strong> (dispatched Thursday – Saturday evening only), please choose a single day within <strong>Thursday – Saturday</strong> below so both your baked goods and custom celebration cake arrive together.
                </p>
                <p className="text-[11px] text-white bg-[#4D0E13]/80 border border-[#C8A49F]/30 rounded-xl px-3 py-2 leading-relaxed">
                  <strong>Joint Payment Policy:</strong> You must pay the <strong>complete 100% amount for your baked goods (₦{cartTotal.toLocaleString()}) alongside 60% for your custom cake</strong> when your joint invoice is issued (or pay 100% full for both). Any remaining 40% balance applies strictly to the custom cake only.
                </p>
              </div>

              {/* 1. Cake Style & Pan Shape (Matches Cake Studio fonts, NO custom shape on Joint Orders) */}
              <div className="rounded-2xl bg-white border border-[#D8C4AC] p-4 sm:p-5 space-y-4">
                <div>
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold block">
                    Step 1 · Cake Style &amp; Pan
                  </span>
                  <h4 className="text-lg font-serif font-bold text-[#2D161A]">
                    Choose Cake Style &amp; Pan Shape
                  </h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ALL_JOINT_CATEGORIES.map((cat) => {
                    const isCatAvail = customCakeAvailability.categories?.[cat.id] !== false;
                    const isSelected = jointCakeCategory === cat.id && isCatAvail;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        disabled={!isCatAvail}
                        onClick={() => {
                          if (!isCatAvail) return;
                          const nextCat = cat.id;
                          setJointCakeCategory(nextCat);
                          if (nextCat === 'bento') {
                            if (jointShape !== 'circle' && jointShape !== 'heart') setJointShape('circle');
                            if (jointInches !== 4 && jointInches !== 5) setJointInches(4);
                            if (jointLayers > 4) setJointLayers(2);
                          } else if (nextCat === 'bento_combo') {
                            if (jointShape !== 'circle' && jointShape !== 'heart') setJointShape('circle');
                            if (jointInches !== 4 && jointInches !== 5) setJointInches(4);
                            if (jointLayers > 2) setJointLayers(2);
                          } else if (nextCat === 'tiered') {
                            if (jointInches < 6) setJointInches(8);
                            if (jointLayers < 2) setJointLayers(2);
                          } else if (jointInches < 6) {
                            setJointInches(8);
                          }
                        }}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold transition text-center ${
                          !isCatAvail
                            ? 'bg-gray-100 border border-gray-200 text-gray-400 cursor-not-allowed opacity-65'
                            : isSelected
                            ? 'bg-[#4D0E13] text-white shadow-xs'
                            : 'bg-[#EEE4DA] border border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
                        }`}
                      >
                        <span className={!isCatAvail ? 'line-through' : ''}>{cat.label}</span>
                        {!isCatAvail && (
                          <span className="block text-[9px] font-mono text-red-600 font-semibold leading-none mt-1">
                            Not available
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {jointCakeCategory === 'bento_combo' && (
                  <div className="p-3 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#4D0E13]">Bento &amp; Cupcakes Package Count:</span>
                      <span className="font-mono text-[11px] font-bold text-[#4D0E13]">
                        {jointTotalAllocatedCupcakes}/{jointBentoCupcakesCount} cupcakes assigned
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[4, 6, 8].map((count) => {
                        const comboImg = catalogMedia[getBentoComboMediaKey(count)];
                        const activeCombo = jointBentoCupcakesCount === count;
                        return (
                          <button
                            key={count}
                            type="button"
                            onClick={() => handleSelectJointBentoCupcakesCount(count)}
                            className={`px-3 py-2 rounded-xl font-bold border text-xs transition flex items-center gap-2 text-left ${
                              activeCombo
                                ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                                : 'bg-white text-[#2D161A] border-[#D8C4AC] hover:bg-[#EEE4DA]'
                            }`}
                          >
                            {comboImg && (
                              <CatalogPhotoThumb
                                src={comboImg}
                                alt={`Bento + ${count} Cupcakes`}
                                sizeClassName="w-8 h-8"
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

                {jointCakeCategory === 'tiered' && (
                  <div className="p-3 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] space-y-2">
                    <span className="font-semibold text-[#4D0E13] block">Number of Cake Tiers (2–6 Tiers):</span>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {[2, 3, 4, 5, 6].map((t) => {
                        const activeTier = jointTiersCount === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setJointTiersCount(t)}
                            className={`px-2 py-2 rounded-xl font-bold border text-xs transition flex flex-col items-center justify-center gap-1 ${
                              activeTier
                                ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                                : 'bg-white text-[#2D161A] border-[#D8C4AC] hover:bg-[#EEE4DA]'
                            }`}
                          >
                            <TieredCakeSilhouette
                              tiers={t}
                              selected={activeTier}
                              className="w-12 h-10 shrink-0"
                            />
                            <span>{t} Tiers</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <span className="text-[11px] font-semibold text-[#4D0E13] block mb-2">
                    Pan Shape {jointCakeCategory === 'bento' || jointCakeCategory === 'bento_combo' ? '(Circle & Heart only)' : '(Select Pan Shape)'}:
                  </span>
                  <div
                    className={`grid gap-2 ${
                      jointCakeCategory === 'bento' || jointCakeCategory === 'bento_combo' ? 'grid-cols-2 max-w-xs' : 'grid-cols-2 sm:grid-cols-3'
                    }`}
                  >
                    {(jointCakeCategory === 'bento' || jointCakeCategory === 'bento_combo'
                      ? ['circle', 'heart']
                      : ['circle', 'square', 'rectangle', 'heart', 'oval']
                    ).map((sh) => {
                      const isShapeAvail =
                        customCakeAvailability.shapes[sh as CustomCakeShapeOptionId] !== false;
                      return (
                        <button
                          key={sh}
                          type="button"
                          disabled={!isShapeAvail}
                          onClick={() => isShapeAvail && setJointShape(sh)}
                          className={`py-2.5 px-3 rounded-xl border text-center capitalize font-medium transition ${
                            !isShapeAvail
                              ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-65'
                              : jointShape === sh
                              ? 'bg-[#4D0E13] text-white border-[#4D0E13] font-bold shadow-xs'
                              : 'bg-white border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
                          }`}
                        >
                          <span>{sh}</span>
                          {!isShapeAvail && (
                            <span className="block text-[9px] font-mono text-red-600 font-semibold normal-case mt-0.5">
                              Not available
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 2. Dimensions & Layers */}
              <div className="rounded-2xl bg-white border border-[#D8C4AC] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-mono tracking-widest text-[#4D0E13] font-semibold block">
                      Step 2 · Measurements &amp; Layers
                    </span>
                    <h4 className="text-lg font-serif font-bold text-[#2D161A]">
                      {jointShape === 'rectangle'
                        ? 'Rectangle Cake Dimensions & Layers'
                        : 'Cake Inches & Layers'}
                    </h4>
                  </div>
                  <span className="font-mono font-bold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] rounded-xl px-3 py-1 tabular-nums">
                    {jointShape === 'rectangle'
                      ? `size ${jointRectWidth}×${jointRectLength}"${jointLayers}`
                      : `size ${jointInches}"${jointLayers}`}
                  </span>
                </div>

                {jointShape === 'rectangle' ? (
                  <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-[#4D0E13] block mb-1">
                          Width (6–10&quot;):
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={jointRectWidthInput}
                          onChange={(e) => handleJointRectWidthTyping(e.target.value)}
                          onBlur={() => applyJointRectWidth(parseInt(jointRectWidthInput, 10) || 6)}
                          placeholder="6–10"
                          className="w-full rounded-xl border border-[#C8A49F] bg-white p-2.5 text-sm font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {[6, 7, 8, 9, 10].map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() => applyJointRectWidth(w)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border ${
                                jointRectWidth === w
                                  ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                                  : 'bg-white text-[#2D161A] border-[#D8C4AC]'
                              }`}
                            >
                              {w}&quot;
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="font-semibold text-[#4D0E13] block mb-1">
                          Length (7–30&quot;):
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={jointRectLengthInput}
                          onChange={(e) => handleJointRectLengthTyping(e.target.value)}
                          onBlur={() =>
                            applyJointRectLength(
                              parseInt(jointRectLengthInput, 10) || Math.max(7, jointRectWidth + 1)
                            )
                          }
                          placeholder="7–30"
                          className="w-full rounded-xl border border-[#C8A49F] bg-white p-2.5 text-sm font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {[10, 12, 15, 18, 20, 24, 30]
                            .filter((l) => l > jointRectWidth)
                            .map((l) => (
                              <button
                                key={l}
                                type="button"
                                onClick={() => applyJointRectLength(l)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border ${
                                  jointRectLength === l
                                    ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                                    : 'bg-white text-[#2D161A] border-[#D8C4AC]'
                                }`}
                              >
                                {l}&quot;
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-2">
                        Sponge Layers (
                        {jointCakeCategory === 'bento_combo'
                          ? '1–2 Layers Max'
                          : jointCakeCategory === 'bento'
                          ? '1–4 Layers'
                          : jointCakeCategory === 'tiered'
                          ? '2–6 Layers'
                          : '1–6 Layers'}
                        ):
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(jointCakeCategory === 'bento_combo'
                          ? [1, 2]
                          : jointCakeCategory === 'bento'
                          ? [1, 2, 3, 4]
                          : jointCakeCategory === 'tiered'
                          ? [2, 3, 4, 5, 6]
                          : [1, 2, 3, 4, 5, 6]
                        ).map((l) => {
                          const activeLayer = jointLayers === l;
                          return (
                            <button
                              key={`j_rect_l_${l}`}
                              type="button"
                              onClick={() => {
                                setJointLayers(l);
                                const nextMax = getMaxFlavorsForCategory(jointCakeCategory, l);
                                setJointFlavors((prev) => (prev.length > nextMax ? prev.slice(0, nextMax) : prev));
                                if (l === 1) setJointFillings([]);
                              }}
                              className={`px-2.5 py-2 rounded-2xl border transition flex items-center gap-2 text-left ${
                                activeLayer
                                  ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                                  : 'bg-white text-[#2D161A] border-[#C8A49F] hover:bg-[#EEE4DA]'
                              }`}
                            >
                              <SpongeLayerIllustration
                                layers={l}
                                variant={
                                  jointCakeCategory === 'bento' || jointCakeCategory === 'bento_combo'
                                    ? 'bento'
                                    : 'layered'
                                }
                                selected={activeLayer}
                                className="w-10 h-8 shrink-0"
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
                    {jointRectNote && (
                      <p className="text-[11px] font-semibold text-[#4D0E13] bg-white px-3 py-1.5 rounded-lg border border-[#C8A49F]">
                        {jointRectNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-1">Cake Size (Inches):</label>
                      <select
                        value={jointInches}
                        onChange={(e) => setJointInches(parseInt(e.target.value, 10))}
                        className="w-full sm:w-64 rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-bold text-[#2D161A]"
                      >
                        {(jointCakeCategory === 'bento' || jointCakeCategory === 'bento_combo' ? [4, 5] : [6, 7, 8, 9, 10, 12, 14]).map((n) => (
                          <option key={n} value={n}>{n} Inches</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-2">
                        Sponge Layers (
                        {jointCakeCategory === 'bento_combo'
                          ? '1–2 Layers Max'
                          : jointCakeCategory === 'bento'
                          ? '1–4 Layers'
                          : jointCakeCategory === 'tiered'
                          ? '2–6 Layers'
                          : '1–6 Layers'}
                        ):
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(jointCakeCategory === 'bento_combo'
                          ? [1, 2]
                          : jointCakeCategory === 'bento'
                          ? [1, 2, 3, 4]
                          : jointCakeCategory === 'tiered'
                          ? [2, 3, 4, 5, 6]
                          : [1, 2, 3, 4, 5, 6]
                        ).map((l) => {
                          const activeLayer = jointLayers === l;
                          return (
                            <button
                              key={`j_std_l_${l}`}
                              type="button"
                              onClick={() => setJointLayers(l)}
                              className={`px-2.5 py-2 rounded-2xl border transition flex items-center gap-2 text-left ${
                                activeLayer
                                  ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                                  : 'bg-white text-[#2D161A] border-[#D8C4AC] hover:bg-[#F6EFEA]'
                              }`}
                            >
                              <SpongeLayerIllustration
                                layers={l}
                                variant={
                                  jointCakeCategory === 'bento' || jointCakeCategory === 'bento_combo'
                                    ? 'bento'
                                    : 'layered'
                                }
                                selected={activeLayer}
                                className="w-10 h-8 shrink-0"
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
              </div>

              {/* 3. CAKE FLAVORS & FILLINGS (New 2-Column Pill-Box Build, Non-Swipeable) */}
              <div className="rounded-2xl bg-white border border-[#D8C4AC] p-4 sm:p-5 space-y-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-mono text-xs font-bold tracking-wider uppercase text-[#4A0E17]">
                      CAKE FLAVOURS (UP TO {jointMaxFlavors}{' '}
                      {jointMaxFlavors === 1 ? 'FLAVOUR' : 'FLAVOURS'} FOR {jointLayers}{' '}
                      {jointLayers === 1 ? 'LAYER' : 'LAYERS'})
                    </h4>
                    <span className="inline-block rounded-full bg-[#F6EFEA] border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums">
                      {jointFlavors.length} of {jointMaxFlavors} selected
                    </span>
                  </div>

                  {jointCakeCategory === 'layered' || jointCakeCategory === 'tiered' ? (
                    <div className="rounded-xl border border-[#E6D9CD] bg-[#FBF7F2] p-3 text-xs text-[#735659] leading-relaxed space-y-1.5">
                      <p className="font-medium text-[#52393B]">
                        {jointCakeCategory === 'layered'
                          ? 'Each cake layer may feature a different sponge flavour. Your total layer count sets both your flavour and interior filling allowance:'
                          : 'Your layer count per tier sets both its sponge flavour and interior filling allowance:'}
                      </p>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-medium text-[#52393B]">
                        {(jointCakeCategory === 'layered'
                          ? LAYERED_CAKE_RULE_ITEMS
                          : TIERED_CAKE_RULE_ITEMS
                        ).map((rule) => (
                          <li key={rule.layersLabel}>
                            <strong className="text-[#4A0E17]">{rule.layersLabel}:</strong> {rule.summary}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-[#735659] leading-relaxed">
                      {jointCakeCategory === 'bento'
                        ? `Bento Cake (1–4 layers) allows up to 3 cake flavours & up to 3 fillings (${jointLayers}L = max ${jointMaxFlavors} ${jointMaxFlavors === 1 ? 'flavour' : 'flavours'}).`
                        : `Bento Cake Combo (1–2 layers) allows up to 2 cake flavours & max 1 filling (${jointLayers}L = max ${jointMaxFlavors} ${jointMaxFlavors === 1 ? 'flavour' : 'flavours'}).`}
                    </p>
                  )}
                </div>

                {/* 2-Column Centered Cake Flavour Cards */}
                <div className="grid grid-cols-2 gap-2.5">
                  {studioAvailableFlavors.map((flavor) => {
                    const isFlavorAvail = customCakeAvailability.flavors[flavor] !== false;
                    const isSelected = jointFlavors.includes(flavor);
                    const flavorImg = catalogMedia[getCustomFlavorMediaKey(flavor)];
                    return (
                      <CakeFlavorOptionCard
                        key={flavor}
                        flavor={flavor}
                        tagline={studioTaglines.customCakeFlavorTaglines[flavor]}
                        selected={isSelected}
                        available={isFlavorAvail}
                        imageUrl={flavorImg}
                        onSelect={() => isFlavorAvail && toggleJointFlavor(flavor)}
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

                <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/70 p-3.5 text-xs">
                  <strong className="text-[#2D161A]">Active Flavours on Cake:</strong>{' '}
                  <span>
                    {jointFlavors.length > 0
                      ? jointFlavors.join(' • ')
                      : 'None selected yet — tap flavour(s) above'}
                  </span>
                </div>

                {/* Bento Combo Per-Flavor Cupcake Count Allocator (Restricted strictly to picked Bento flavors) */}
                {jointCakeCategory === 'bento_combo' && (
                  <div className="rounded-2xl border-2 border-[#C8A49F] bg-[#F6EFEA]/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-serif font-bold text-base text-[#2D161A]">
                          Cupcake Flavor Distribution ({jointBentoCupcakesCount} Cupcakes) *
                        </h4>
                        <p className="text-[11px] text-[#735659]">
                          Cupcakes can only carry the cake flavor(s) already picked for your Bento Cake above — no extra cake flavors ({jointTotalAllocatedCupcakes}/{jointBentoCupcakesCount} assigned).
                        </p>
                      </div>
                      {jointTotalAllocatedCupcakes > 0 && (
                        <button
                          type="button"
                          onClick={() => setJointCupcakeFlavorCounts({})}
                          className="text-[11px] font-bold text-[#4D0E13] underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {jointFlavors.length === 0 ? (
                      <div className="rounded-xl bg-white border border-dashed border-[#C8A49F] p-3 text-xs text-[#4D0E13] font-medium">
                        Pick your Bento cake flavor(s) above first — your {jointBentoCupcakesCount} combo cupcakes will only allow those exact flavor(s).
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {jointFlavors.map((flavor) => {
                          const cnt = jointCupcakeFlavorCounts[flavor] || 0;
                          const rem = jointBentoCupcakesCount - jointTotalAllocatedCupcakes;
                          return (
                            <div
                              key={`joint_cup_${flavor}`}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                                cnt > 0 ? 'border-2 border-[#4D0E13] bg-white' : 'border-[#D8C4AC] bg-white/90'
                              }`}
                            >
                              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (rem > 0) adjustJointCupcakeFlavorCount(flavor, 1);
                                  }}
                                  className="text-left text-xs font-semibold text-[#2D161A] truncate"
                                >
                                  {flavor}
                                </button>
                                {rem > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => adjustJointCupcakeFlavorCount(flavor, rem)}
                                    className="rounded bg-[#F6EFEA] border border-[#C8A49F] px-1.5 py-0.5 text-[10px] font-bold text-[#4D0E13] hover:bg-[#C8A49F]/40 shrink-0"
                                  >
                                    +{rem}
                                  </button>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => adjustJointCupcakeFlavorCount(flavor, -1)}
                                  disabled={cnt === 0}
                                  className="w-6 h-6 rounded-md border border-[#C8A49F] bg-[#F6EFEA] text-[#34080C] font-bold disabled:opacity-35"
                                >
                                  -
                                </button>
                                <span className="w-5 text-center font-mono font-bold text-[#4D0E13] tabular-nums">
                                  {cnt}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustJointCupcakeFlavorCount(flavor, 1)}
                                  disabled={rem <= 0}
                                  className="w-6 h-6 rounded-md bg-[#4D0E13] text-white font-bold disabled:opacity-35"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Artisanal Fillings (2-Column Pill-Box Grid matching Cake Studio) */}
                {jointLayers === 1 ? (
                  <div className="rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] p-3 text-xs text-[#735659]">
                    Single-layer (1L) cakes feature 1 cake flavour only with no interior filling. Increase layers to 2 or more to add fillings.
                  </div>
                ) : (
                  <div className="space-y-3.5 pt-2 border-t border-[#D8C4AC]">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#4A0E17]">
                          Interior Fillings (Up to {jointMaxFillings}{' '}
                          {jointMaxFillings === 1 ? 'Filling' : 'Fillings'}
                          {jointAllowsExtraHalf ? ' + Half Filling (50% Off)' : ''})
                        </h4>
                        <p className="text-[11px] text-[#735659] mt-0.5">
                          {jointCakeCategory === 'bento'
                            ? `Bento Cake allows up to 3 fillings (${jointFillings.length} of 3 selected). `
                            : jointCakeCategory === 'bento_combo'
                            ? `Bento Cake Combo allows max 1 filling (${jointFillings.length} of 1 selected). `
                            : jointLayers === 2
                            ? '2-layer cake includes up to 1 interior filling. '
                            : jointLayers === 3
                            ? '3-layer cake includes up to 2 interior fillings. '
                            : jointLayers === 4
                            ? '4-layer cake includes up to 3 full fillings — tap a 4th filling right here to add it as a half filling at half price. '
                            : `${jointLayers}-layer cake includes up to 4 full fillings — tap a 5th filling right here to add it as a half filling at half price. `}
                          Best pairings for {jointFlavors.length > 0 ? jointFlavors.join(' & ') : 'your sponge'} are subtly marked.
                        </p>
                      </div>
                      <span className="inline-block rounded-full bg-[#F6EFEA] border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums shrink-0">
                        {jointFillings.length} of {jointMaxFillings} selected
                        {jointAllowsExtraHalf && jointExtraHalfFilling ? ' + ½ Half' : ''}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setJointFillings([]);
                          setJointExtraHalfFilling('');
                        }}
                        className={`min-h-[56px] px-3.5 py-2.5 rounded-3xl border transition flex flex-col items-center justify-center text-center ${
                          jointFillings.length === 0 && !jointExtraHalfFilling
                            ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                            : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                        }`}
                      >
                        <span className="text-xs leading-tight">✓ No Filling</span>
                        <span
                          className={`text-[10px] font-mono mt-0.5 ${
                            jointFillings.length === 0 && !jointExtraHalfFilling
                              ? 'text-white/80'
                              : 'text-[#735659]'
                          }`}
                        >
                          Sponge only · ₦0
                        </span>
                      </button>

                      {cakeFillings.map((fil) => {
                        const isAvail = fil.available !== false;
                        const isSelected = jointFillings.includes(fil.id);
                        const isExtraHalfOnly =
                          jointAllowsExtraHalf && !isSelected && jointExtraHalfFilling === fil.id;
                        const isHalfMode =
                          jointAllowsExtraHalf && jointFillings.length >= jointMaxFillings && !isSelected;
                        const isPairing =
                          isAvail && flavorMatchesBestPairing(jointFlavors, fil.bestPairingFlavors);
                        const halfAmt = getHalfFillingPrice(fil.price);
                        const filImg = catalogMedia[getFillingMediaKey(fil.id)];
                        return (
                          <button
                            key={fil.id}
                            type="button"
                            disabled={!isAvail}
                            onClick={() => isAvail && toggleJointFilling(fil.id)}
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
                                sizeClassName="w-8 h-8"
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
                                    isSelected || isExtraHalfOnly
                                      ? 'text-[#F6EFEA]/90'
                                      : 'text-[#7A2930]'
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

              {/* 4. FROSTING, COLOR PALETTE, FREESTYLE & LETTERING (Matching Cake Studio Fonts) */}
              <div className="rounded-2xl bg-white border border-[#D8C4AC] p-4 sm:p-5 space-y-4">
                <h4 className="font-serif text-base sm:text-lg font-bold text-[#2D161A]">
                  Frosting, Palette &amp; Finishing Touches
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'American Buttercream' as const,
                      name: 'American Buttercream',
                      desc:
                        customCakeAvailability.frostingDescriptions?.['American Buttercream'] ||
                        'Velvety standard buttercream with smooth piping stability',
                      price:
                        customCakeAvailability.frostingPrices?.['American Buttercream'] ??
                        cupcakesMenuCfg?.priceMatrix?.['frosting_American Buttercream'] ??
                        0,
                      avail: isJointButtercreamAvail
                    },
                    {
                      id: 'Whipped Cream' as const,
                      name: 'Whipped Cream',
                      desc:
                        customCakeAvailability.frostingDescriptions?.['Whipped Cream'] ||
                        'Light dairy whipped coat, airy and subtly sweet',
                      price:
                        customCakeAvailability.frostingPrices?.['Whipped Cream'] ??
                        cupcakesMenuCfg?.priceMatrix?.['frosting_Whipped Cream'] ??
                        0,
                      avail: isJointWhippedAvail
                    }
                  ].map((fr) => (
                    <button
                      key={fr.id}
                      type="button"
                      disabled={!fr.avail}
                      onClick={() => setJointFrosting(fr.id)}
                      className={`p-3 rounded-2xl border text-left transition ${
                        !fr.avail
                          ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                          : jointFrosting === fr.id
                          ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] shadow-xs'
                          : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className={`font-serif text-sm block ${!fr.avail ? 'line-through text-gray-400' : 'text-[#2D161A]'}`}>
                          {fr.name}
                        </strong>
                        {!fr.avail ? (
                          <span className="rounded bg-red-100 text-red-700 px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                            Not available
                          </span>
                        ) : (
                          <span className="rounded bg-[#EEE4DA] border border-[#D8C4AC] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#4D0E13] shrink-0 tabular-nums">
                            {fr.price > 0 ? `+₦${fr.price.toLocaleString()}` : 'Included · ₦0'}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#735659]">{!fr.avail ? 'Currently Not available' : fr.desc}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-[#4D0E13] block mb-1">
                      Color Theme / Palette (Any Custom Shade):
                    </label>
                    <input
                      type="text"
                      value={jointColor}
                      onChange={(e) => setJointColor(e.target.value)}
                      placeholder="Write any colors (e.g. gray, deep blue, sage green, blush)..."
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                    />
                    {jointColorTokens.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {jointColorTokens.map((tok, i) => (
                          <span
                            key={`${tok.label}_${i}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] px-2 py-0.5 text-[11px] font-semibold text-[#2D161A]"
                          >
                            <svg viewBox="0 0 14 14" className="w-3 h-3 shrink-0" aria-hidden="true">
                              <circle cx="7" cy="7" r="6" fill={tok.hex} stroke="#D8C4AC" strokeWidth="1.2" />
                            </svg>
                            <span>{tok.label}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="font-semibold text-[#4D0E13] block mb-1">
                      Message / Inscription on Cake:
                    </label>
                    <input
                      type="text"
                      value={jointMessage}
                      onChange={(e) => setJointMessage(e.target.value)}
                      placeholder="e.g. Happy Birthday!"
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] italic font-serif focus:border-[#4D0E13] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Specialty Luxe Finishes (Fake Flowers, Custom Acrylic Lettering, Chocolates, Candles) */}
                <div className="space-y-2">
                  <span className="font-semibold text-[#4D0E13] block text-xs">
                    Optional Specialty Finishes:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {decorations
                      .filter((d) => d.activeInStudio && d.id !== 'decor_acrylic_box')
                      .map((dec) => {
                        const isSel = jointSelectedDecorations.includes(dec.id);
                        return (
                          <button
                            key={dec.id}
                            type="button"
                            onClick={() =>
                              setJointSelectedDecorations((prev) =>
                                prev.includes(dec.id)
                                  ? prev.filter((id) => id !== dec.id)
                                  : [...prev, dec.id]
                              )
                            }
                            className={`rounded-xl border p-2.5 text-left flex items-center justify-between gap-2 transition ${
                              isSel
                                ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] text-[#34080C] font-bold shadow-2xs'
                                : 'border-[#D8C4AC] bg-white text-[#2D161A] hover:bg-[#EEE4DA]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base shrink-0">{dec.icon}</span>
                              <span className="text-xs truncate">{dec.name}</span>
                            </div>
                            <span className="font-mono text-[11px] font-bold text-[#4D0E13] shrink-0 tabular-nums">
                              {isCustomQuoteDecoration(dec)
                                ? 'Quoted individually'
                                : `+₦${dec.price.toLocaleString()}`}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                  {jointSelectedDecorations.includes('decor_candles') && (
                    <div className="pt-2">
                      <CelebrationCandlesConfigurator
                        selection={jointCandleSelection}
                        onChange={setJointCandleSelection}
                        candleSettings={candleSettings}
                      />
                    </div>
                  )}
                </div>

                {/* Size-Dependent Clear Acrylic Box Optional Toggle */}
                <div
                  onClick={() => jointAcrylicAvailable && setJointWantsAcrylicBox((v) => !v)}
                  className={`rounded-2xl border p-3.5 transition flex items-center justify-between gap-3 ${
                    !jointAcrylicAvailable
                      ? 'opacity-55 cursor-not-allowed bg-gray-50 border-gray-200'
                      : jointWantsAcrylicBox
                      ? 'cursor-pointer border-2 border-[#4D0E13] bg-[#F6EFEA]'
                      : 'cursor-pointer border-[#D8C4AC] bg-white hover:bg-[#EEE4DA]'
                  }`}
                >
                  <div>
                    <strong className="font-serif text-xs sm:text-sm text-[#2D161A] block">
                      🎁 Add Sturdy Clear Acrylic Cake Box ({jointAcrylicKey})
                    </strong>
                    <span className="text-[11px] text-[#735659]">
                      {jointEffectiveMaxInches > 10
                        ? `Unavailable above 10" (${jointEffectiveMaxInches}")`
                        : !jointAcrylicAvailable
                        ? `Out of Stock for ${jointAcrylicKey}`
                        : `Price depends on cake size · +₦${jointAcrylicPrice.toLocaleString()}`}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#4D0E13] shrink-0">
                    {!jointAcrylicAvailable
                      ? 'N/A'
                      : jointWantsAcrylicBox
                      ? '✓ Added'
                      : `+₦${jointAcrylicPrice.toLocaleString()}`}
                  </span>
                </div>

                {/* Picture Inspiration Upload for Joint Custom Cake (Up to 5 Photos) */}
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">
                    Cake Inspiration Photos (Optional — Up to 5 Photos for Bento &amp; All Custom Cakes):
                  </label>
                  {jointInspoPhotoUrls.length > 0 && (
                    <div className="rounded-xl border border-[#C8A49F] bg-[#F6EFEA] p-3 mb-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#4D0E13]">
                          {jointInspoPhotoUrls.length} / 5 Inspo Photo{jointInspoPhotoUrls.length > 1 ? 's' : ''} Attached ✓
                        </span>
                        <button
                          type="button"
                          onClick={() => setJointInspoPhotoUrls([])}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#C8A49F] text-[11px] font-bold text-[#4D0E13] hover:bg-[#EEE4DA]"
                        >
                          Clear All
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {jointInspoPhotoUrls.map((url, idx) => (
                          <div key={idx} className="relative">
                            <img
                              src={url}
                              alt={`Joint cake inspiration ${idx + 1}`}
                              className="w-12 h-12 rounded-lg object-cover border border-[#4D0E13]/30"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setJointInspoPhotoUrls((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#4D0E13] text-white text-[10px] font-bold flex items-center justify-center shadow"
                              title="Remove photo"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {jointInspoPhotoUrls.length < 5 && (
                    <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C8A49F] p-3.5 bg-[#F6EFEA]/60 hover:bg-[#F6EFEA] cursor-pointer transition">
                      <Upload className="w-4 h-4 text-[#4D0E13]" />
                      <span className="text-xs font-medium text-[#2D161A]">
                        {jointInspoPhotoUrls.length > 0
                          ? `Add More Inspiration Photos (${jointInspoPhotoUrls.length}/5)`
                          : 'Upload Cake Inspiration Photos (PNG, JPG · Up to 5)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleJointPhotoUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC]">
                  <span className="text-xs font-medium text-[#2D161A]">
                    Let Chef Mima Freestyle the Cake Design?
                  </span>
                  <button
                    type="button"
                    onClick={() => setJointIsFreestyle(!jointIsFreestyle)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      jointIsFreestyle
                        ? 'bg-[#4D0E13] text-white'
                        : 'bg-white border border-[#D8C4AC] text-[#2D161A]'
                    }`}
                  >
                    {jointIsFreestyle ? '✓ Freestyle Active' : '+ Freestyle'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Standard Baked Goods Direct Transfer & Mandatory Proof of Payment */}
        {!isJointOrder && !hasCustomCakeInCart && (
          <div className="rounded-3xl bg-white border-2 border-[#C8A49F] p-6 space-y-4 shadow-xs text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-serif font-bold text-lg text-[#2D161A]">
                  Direct Bank Transfer &amp; Proof of Payment *
                </h3>
                <p className="text-[#735659] mt-0.5 leading-relaxed">
                  Baked goods orders require payment confirmation on checkout. Transfer your order total below and attach your payment screenshot so your order can go through.
                </p>
              </div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13]">
                {upfrontProofUrl ? '✓ Proof Ready' : 'Required'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#34080C] text-white space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C8A49F]">
                <span>{bakerySettings.bankName}</span>
                <span className="font-mono">{bakerySettings.accountName}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-2xl font-bold tracking-wider text-white tabular-nums">
                  {bakerySettings.accountNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8A49F] hover:bg-white text-[#34080C] font-bold text-xs transition shrink-0"
                >
                  {copiedBank ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedBank ? 'Copied Account Details!' : 'Copy Account Details'}
                </button>
              </div>
            </div>

            {upfrontProofUrl ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={upfrontProofUrl}
                    alt="Uploaded proof of payment"
                    className="w-12 h-12 rounded-lg object-cover border border-emerald-300 shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-emerald-900 block">
                      Payment Proof Attached ✓
                    </span>
                    <label className="text-[11px] text-[#4D0E13] font-semibold underline cursor-pointer">
                      Replace screenshot
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProofFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUpfrontProofUrl('')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-[11px] font-bold text-red-700 hover:bg-red-50 shrink-0"
                >
                  Remove
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 p-3.5 rounded-xl border-2 border-dashed border-[#4D0E13] bg-[#F6EFEA]/70 hover:bg-[#F6EFEA] cursor-pointer transition font-semibold text-[#4D0E13]">
                <Upload className="w-4 h-4" />
                <span>Upload Transfer Screenshot Proof * (Required)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleProofFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
        )}

        {(isJointOrder || hasCustomCakeInCart) && (
          <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-5 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#4D0E13]">
              <Info className="w-4 h-4" />
              <span>Joint Specification &amp; Payment Rule</span>
            </div>
            <p className="text-[#52393B] leading-relaxed">
              Chef Mima will combine your basket items with bespoke pricing for your custom celebration cake and issue an itemized joint specification sheet. Once agreed, <strong>you must pay the complete 100% amount for your baked goods (₦{cartTotal.toLocaleString()}) alongside 60% for your custom cake</strong> (or 100% full payment for both); any remaining 40% balance applies strictly to the custom cake.
            </p>
          </div>
        )}
      </div>

      {/* Right Column: Checkout Customer & Delivery Details Form */}
      <div className="lg:col-span-5 space-y-6">
        <form onSubmit={handleSubmitOrder} className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-6">
          <h3 className="font-serif font-bold text-xl text-[#2D161A] border-b border-[#D8C4AC] pb-3">
            Customer &amp; Delivery Details
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-[#4D0E13] block mb-1">Your Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-semibold text-[#4D0E13] block mb-1">Phone Number (WhatsApp) *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +234 801 234 5678"
                className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-semibold text-[#4D0E13] block mb-1">
                Email Address (For Status Updates)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@example.com (optional)"
                className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
              <span className="text-[10px] text-[#735659] block mt-0.5">
                Receive automatic email alerts when Chef Mima updates your order.
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="font-semibold text-[#4D0E13]">Event Type *</label>
                <button
                  type="button"
                  onClick={() => setIsCustomEventType((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-[11px] font-bold transition ${
                    isCustomEventType
                      ? 'bg-[#4D0E13] text-white'
                      : 'border border-[#4D0E13] bg-[#F6EFEA] text-[#4D0E13] hover:bg-[#C8A49F]/40'
                  }`}
                >
                  {isCustomEventType ? '✓ Custom Event Active' : '+ Custom Event Button'}
                </button>
              </div>

              {isCustomEventType ? (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    required
                    value={customEventTypeText}
                    onChange={(e) => setCustomEventTypeText(e.target.value)}
                    placeholder="Write your custom occasion (e.g. Graduation Dinner, Housewarming, Send-Forth)..."
                    className="w-full rounded-xl border-2 border-[#4D0E13] bg-[#F6EFEA]/40 p-2.5 text-xs font-medium text-[#2D161A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setIsCustomEventType(false)}
                    className="text-[11px] font-semibold text-[#4D0E13] underline"
                  >
                    Back to preset occasions
                  </button>
                </div>
              ) : (
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-medium text-[#2D161A]"
                >
                  <option value="Birthday Celebration">Birthday Celebration</option>
                  <option value="Wedding Reception">Wedding Reception</option>
                  <option value="Milestone Anniversary">Milestone Anniversary</option>
                  <option value="Corporate Gala / Banquet">Corporate Gala / Banquet</option>
                  <option value="Bridal Shower">Bridal Shower</option>
                  <option value="Baby Shower">Baby Shower</option>
                  <option value="Family Weekend Feast">Family Weekend Feast</option>
                </select>
              )}
            </div>

            {/* Delivery Day & Time Picker (This Week's Thu–Sat Only, No Calendar) */}
            <div className="pt-2 border-t border-[#D8C4AC]">
              <DateTimeSchedulePicker
                category={checkoutCategory}
                fulfillmentMethod={fulfillment}
                selectedDate={exactDate}
                onSelectDate={setExactDate}
                deliveryWindow={deliveryWindow}
                onSelectWindow={setDeliveryWindow}
                customTime={customHour}
                onChangeCustomTime={setCustomHour}
              />
            </div>

            {/* Fulfillment Method */}
            <div className="space-y-3 pt-2">
              <label className="font-semibold text-[#4D0E13] block">Fulfillment Method:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillment('delivery')}
                  className={`p-3 rounded-xl border text-center font-bold flex items-center justify-center gap-2 transition ${
                    fulfillment === 'delivery'
                      ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                      : 'bg-white border-[#D8C4AC] text-[#52393B]'
                  }`}
                >
                  <Truck className="w-4 h-4" /> Courier Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment('pickup')}
                  className={`p-3 rounded-xl border text-center font-bold flex items-center justify-center gap-2 transition ${
                    fulfillment === 'pickup'
                      ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                      : 'bg-white border-[#D8C4AC] text-[#52393B]'
                  }`}
                >
                  <Building className="w-4 h-4" /> Bakery Pickup
                </button>
              </div>

              {fulfillment === 'delivery' ? (
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">
                    Delivery Address in {bakerySettings.location} *:
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={`e.g. Street address, estate, or landmark in ${bakerySettings.location}...`}
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>
              ) : (
                <div className="p-3 bg-[#F6EFEA] rounded-xl border border-[#C8A49F] text-[11px] text-[#34080C]">
                  <strong>Bakery Pickup:</strong> Dispatch contact number &amp; exact studio pickup location will be sent to your chosen platform below once confirmed.
                </div>
              )}

              {/* Communication Channel Selector for BOTH Delivery and Pickup */}
              <div className="rounded-2xl bg-[#F6EFEA]/70 border border-[#C8A49F] p-3.5 space-y-2.5">
                <label className="font-semibold text-[#4D0E13] block">
                  {fulfillment === 'pickup'
                    ? 'Where should Chef Mima send your dispatch contact & exact pickup location? *'
                    : 'Where should Chef Mima send the Dispatch Rider’s number? *'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'thread' as const, label: 'Bakers’ Thread', hint: 'Notified when baker drops a message' },
                    { id: 'whatsapp' as const, label: 'WhatsApp', hint: 'Direct WhatsApp message' },
                    { id: 'social' as const, label: 'Social Media App', hint: 'Choose app & username' }
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setDispatchChannel(ch.id)}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        dispatchChannel === ch.id
                          ? 'border-2 border-[#4D0E13] bg-white shadow-xs'
                          : 'border-[#D8C4AC] bg-white/75 hover:bg-white'
                      }`}
                    >
                      <strong className="block text-[11px] text-[#2D161A]">{ch.label}</strong>
                      <span className="text-[10px] text-[#735659] leading-snug block">{ch.hint}</span>
                    </button>
                  ))}
                </div>

                {dispatchChannel === 'social' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-1">
                        Social Media App *:
                      </label>
                      <select
                        value={socialPlatform}
                        onChange={(e) => setSocialPlatform(e.target.value)}
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-medium text-[#2D161A]"
                      >
                        {SOCIAL_MEDIA_APPS.map((app) => (
                          <option key={app} value={app}>
                            {app}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-[#4D0E13] block mb-1">
                        Your Username / Handle *:
                      </label>
                      <input
                        type="text"
                        required
                        value={social}
                        onChange={(e) => setSocial(e.target.value)}
                        placeholder="@your_handle"
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-mono text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Price Totals (Transparent Port Harcourt Logistics Notice) */}
          <div className="pt-4 border-t border-[#D8C4AC] space-y-2 text-xs">
            <div className="flex justify-between text-[#735659]">
              <span>Baked Goods Pre-Order:</span>
              <span className="font-mono font-medium tabular-nums">₦{cartTotal.toLocaleString()}</span>
            </div>
            {isJointOrder && (
              <div className="flex justify-between text-[#4D0E13] font-medium">
                <span>Custom Cake Portion:</span>
                <span className="font-mono">Quoted by Chef Mima</span>
              </div>
            )}
            <div className="flex justify-between gap-3 text-[#735659]">
              <span>Courier Logistics:</span>
              <span className="font-mono text-right">
                {fulfillment === 'pickup' ? '₦0 (Studio Pickup)' : '₦0 (Courier service charge depends on you)'}
              </span>
            </div>
            <div className="flex justify-between items-baseline border-t border-[#D8C4AC] pt-2 text-base font-serif font-bold text-[#2D161A]">
              <span>{isJointOrder ? 'Baked Goods Complete Amount (100%):' : 'Pre-Order Subtotal:'}</span>
              <span className="font-mono text-lg text-[#4D0E13] tabular-nums">
                ₦{cartTotal.toLocaleString()}
              </span>
            </div>
            {isJointOrder && (
              <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] p-3 text-[11px] text-[#4D0E13] leading-relaxed">
                <strong>Joint Order Payment Requirement:</strong> On invoice, you must pay the complete <strong>100% baked goods amount (₦{cartTotal.toLocaleString()}) alongside 60% of the custom cake price</strong> (with the remaining 40% balance on the custom cake only), or pay 100% full for both.
              </div>
            )}
          </div>

          {!isJointOrder && !hasCustomCakeInCart && !upfrontProofUrl && (
            <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] px-3 py-2 text-[11px] font-semibold text-[#4D0E13] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Attach your transfer payment screenshot on the left before submitting.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!orderGuard.allowed || !dateAvailability.available || (!isJointOrder && !hasCustomCakeInCart && !upfrontProofUrl)}
            className="w-full rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-md"
          >
            <CheckCircle2 className="w-4 h-4 text-[#C8A49F]" />
            {!orderGuard.allowed
              ? 'Bakery Currently Closed · Orders Paused'
              : !dateAvailability.available
              ? 'Selected Date / Time Unavailable'
              : !isJointOrder && !hasCustomCakeInCart && !upfrontProofUrl
              ? 'Upload Payment Proof to Complete Order'
              : isJointOrder
              ? 'Submit Joint Order (Thu–Sat) & Request Quote'
              : 'Complete Pre-Order (Thu–Sat)'}
          </button>
        </form>
      </div>

      <CatalogPhotoLightbox
        photo={enlargedPhoto}
        onClose={() => setEnlargedPhoto(null)}
      />
    </div>
  );
};
