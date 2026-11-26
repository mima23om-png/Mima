import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  MenuItem,
  SpecialtyDecoration,
  CakeFilling,
  Order,
  CartItem,
  OrderStatus,
  OrderSpecification,
  OrderMessage,
  BulkInquiry,
  CustomCakeConfig,
  ReviewItem,
  ClientProfile,
  PushReminderLog,
  BakerySettings,
  BlockedSlotRule,
  StudioTaglines,
  LoyaltyProfile,
  BookingCapacityLimits,
  EmailTemplateKey,
  EmailTemplateConfig,
  PaymentSchedule,
  FaqItem,
  CandleSettings,
  CustomCakeCategoryId,
  CustomCakeShapeOptionId,
  CustomCakeAvailabilitySettings,
  TimeDecisionEntry
} from '../types';
import { getOrderPaymentBreakdown } from '../utils/paymentSchedule';
import { formatCandleSelectionSummary } from '../utils/imageUpload';
import { formatPlainColorPalette } from '../utils/colorParser';
import {
  INITIAL_MENU_ITEMS,
  INITIAL_DECORATIONS,
  INITIAL_ORDERS,
  INITIAL_REVIEWS,
  CAKE_FILLINGS,
  CAKE_FLAVORS,
  MARBLE_FLAVORS,
  MARBLE_THREE_WAY_FLAVOR,
  CUSTOM_CAKE_CATEGORY_OPTIONS,
  CUSTOM_CAKE_SHAPE_OPTIONS,
  DEFAULT_CUSTOM_CAKE_AVAILABILITY,
  ACRYLIC_BOX_SIZES,
  DEFAULT_ACRYLIC_BOX_PRICES,
  DEFAULT_BAKERY_SETTINGS,
  DEFAULT_STUDIO_TAGLINES,
  DEFAULT_BOOKING_LIMITS,
  DEFAULT_EMAIL_TEMPLATES,
  FAQ_ITEMS,
  DEFAULT_CANDLE_SETTINGS,
  getDefaultCakeLoafPrice
} from '../data/initialData';
import {
  canAcceptOrder,
  checkDateAvailability,
  CUSTOM_CAKE_FILLED_MSG,
  getBakedGoodsMaxedOutMessage,
  getTodayOrderCounts,
  toLocalIsoDate
} from '../utils/orderGuards';
import {
  buildClientAcceptedProposedTimeMessage,
  buildClientDeclinedProposedTimeMessage,
  buildOwnerDeclinedTimeMessage,
  buildOwnerProposedTimeMessage,
  formatOrderRequestedTimeLabel
} from '../utils/timeDecisionMessages';
import {
  isOrderIn24hReminderWindow,
  getHoursUntilOrder,
  formatReminderMessage,
  dispatchBrowserPushNotification,
  getOrderScheduledTimestamp
} from '../utils/reminderScheduler';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  User
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  computeClientPhoneHash,
  computeOrderTrackToken,
  hydrateOrderFromTrackState,
  normalizeOrderRef,
  normalizePhoneDigits,
  OrderTrackStateDoc,
  sanitizeOrderForTrackState
} from '../utils/trackSecurity';

const migrateLegacyBrandSettings = (raw?: Partial<BakerySettings> | null): BakerySettings => {
  const merged: BakerySettings = { ...DEFAULT_BAKERY_SETTINGS, ...(raw || {}) };
  const legacyNames = new Set([
    'mima artisan confectionery & bake studio',
    'mima artisan confectionery'
  ]);
  const legacyTaglines = new Set([
    'made with feeling. finished with a little flair.'
  ]);
  const normName = (merged.bakeryName || '').trim().toLowerCase();
  const normTag = (merged.tagline || '').trim().toLowerCase();
  return {
    ...merged,
    bakeryName:
      !normName || legacyNames.has(normName)
        ? DEFAULT_BAKERY_SETTINGS.bakeryName
        : merged.bakeryName,
    tagline:
      !normTag || legacyTaglines.has(normTag)
        ? DEFAULT_BAKERY_SETTINGS.tagline
        : merged.tagline,
    facebook:
      (merged.facebook || '').trim().toLowerCase() === 'mima artisan confectionery'
        ? DEFAULT_BAKERY_SETTINGS.facebook
        : merged.facebook
  };
};

const normalizeDecorationsList = (raw: SpecialtyDecoration[]): SpecialtyDecoration[] => {
  const fakeFloralsInit = INITIAL_DECORATIONS.find((d) => d.id === 'decor_fresh_florals');
  const acrylicLetteringInit = INITIAL_DECORATIONS.find((d) => d.id === 'decor_acrylic_lettering');
  const chocoInit = INITIAL_DECORATIONS.find((d) => d.id === 'decor_choco_cookies');
  const candlesInit = INITIAL_DECORATIONS.find((d) => d.id === 'decor_candles');

  const cleaned = raw
    .filter(
      (d) =>
        d.id !== 'decor_gold_leaf' &&
        !(d.name || '').toLowerCase().includes('gold leaf')
    )
    .map((d) => {
      if (d.id === 'decor_fresh_florals') {
        const isLegacy = !d.pricingMode || d.price === 4000 || (d.name || '').toLowerCase().includes('fresh organic');
        return {
          ...d,
          name: fakeFloralsInit?.name || 'Fake Flowers',
          price: isLegacy ? 0 : d.price,
          pricingMode: d.pricingMode || ('custom_quote' as const),
          description: isLegacy && fakeFloralsInit ? fakeFloralsInit.description : d.description
        };
      }
      if (d.id === 'decor_acrylic_lettering') {
        const isLegacy = !d.pricingMode || d.price === 3500;
        return {
          ...d,
          name: acrylicLetteringInit?.name || 'Custom Acrylic Lettering',
          price: isLegacy ? 0 : d.price,
          pricingMode: d.pricingMode || ('custom_quote' as const),
          description: isLegacy && acrylicLetteringInit ? acrylicLetteringInit.description : d.description
        };
      }
      if (d.id === 'decor_choco_cookies') {
        const isLegacy =
          !d.pricingMode ||
          (d.pricingMode === 'fixed' && d.price === 3000) ||
          !(d.description || '').toLowerCase().includes('priced individually');
        return {
          ...d,
          price: isLegacy ? 0 : d.price,
          pricingMode: isLegacy ? ('custom_quote' as const) : d.pricingMode,
          description: isLegacy && chocoInit ? chocoInit.description : d.description
        };
      }
      if (d.id === 'decor_candles') {
        const isLegacy =
          !d.pricingMode ||
          (d.pricingMode === 'fixed' && d.price === 1500) ||
          !(d.description || '').toLowerCase().includes('number candles');
        return {
          ...d,
          price: isLegacy ? 0 : d.price,
          pricingMode: isLegacy ? ('custom_quote' as const) : d.pricingMode,
          description: isLegacy && candlesInit ? candlesInit.description : d.description
        };
      }
      if (d.id === 'decor_acrylic_box') {
        return {
          ...d,
          pricingMode: d.pricingMode || ('sized_box' as const)
        };
      }
      return {
        ...d,
        pricingMode: d.pricingMode || ('custom_quote' as const)
      };
    });

  if (acrylicLetteringInit && !cleaned.some((d) => d.id === 'decor_acrylic_lettering')) {
    cleaned.splice(1, 0, {
      ...acrylicLetteringInit,
      pricingMode: acrylicLetteringInit.pricingMode || 'custom_quote'
    });
  }

  return cleaned;
};

const stripWalnutText = (text?: string): string => {
  if (!text) return '';
  if (/walnut/i.test(text)) {
    return text
      .replace(/roasted cashew,\s*walnut\s*and\s*almond praline medley/gi, 'Roasted cashew and almond praline medley')
      .replace(/\(walnuts,\s*cashews\)/gi, '(cashews, almonds)')
      .replace(/walnuts?,?\s*/gi, '');
  }
  return text;
};

const normalizeFaqItemsList = (raw?: Partial<FaqItem>[] | null): FaqItem[] => {
  if (!Array.isArray(raw) || raw.length === 0) return FAQ_ITEMS;
  return raw.map((item, idx) => {
    const seed = FAQ_ITEMS[idx];
    let answer = stripWalnutText(item.answer ?? seed?.answer ?? '');
    if (
      /24 hours for bakehouse goods/i.test(answer) ||
      /strictly Pre-order — open Monday to Wednesday for fresh Thursday/i.test(answer)
    ) {
      answer = FAQ_ITEMS[0].answer;
    }
    return {
      id: item.id || seed?.id || `faq_${idx + 1}`,
      category: item.category || seed?.category || 'General',
      question: item.question || seed?.question || '',
      answer
    };
  });
};

const normalizeCandleSettings = (raw?: Partial<CandleSettings> | null): CandleSettings => ({
  optionAvailability: {
    ...DEFAULT_CANDLE_SETTINGS.optionAvailability,
    ...(raw?.optionAvailability || {})
  },
  colorAvailability: {
    ...DEFAULT_CANDLE_SETTINGS.colorAvailability,
    ...(raw?.colorAvailability || {})
  }
});

const DEMO_ORDER_IDS = new Set(['ord_1', 'ord_2', 'ord_3']);
const DEMO_ORDER_NUMBERS = new Set(['MIMA-18329D', 'ORD-7537', 'MIMA-257F7A']);

const isDemoOrderRecord = (o?: Partial<Order> | null): boolean => {
  if (!o) return false;
  if (o.id && DEMO_ORDER_IDS.has(o.id)) return true;
  if (o.orderNumber && DEMO_ORDER_NUMBERS.has(o.orderNumber)) return true;
  return false;
};

const runPrepublishLocalDemoCleanup = (): boolean => {
  const cleanKey = 'mima_orders_reviews_cleared_v3';
  if (typeof localStorage === 'undefined') return false;
  if (!localStorage.getItem(cleanKey)) {
    localStorage.setItem(cleanKey, 'true');
    localStorage.setItem('mima_orders', JSON.stringify([]));
    localStorage.setItem('mima_reviews', JSON.stringify([]));
    localStorage.setItem('mima_client_my_orders', JSON.stringify([]));
    localStorage.setItem('mima_24h_reminder_logs', JSON.stringify([]));
    localStorage.setItem('mima_24h_reminded_orders', JSON.stringify([]));
    localStorage.setItem('mima_loyalty_profiles', JSON.stringify({}));
    localStorage.setItem('mima_bulk_inquiries', JSON.stringify([]));
    localStorage.removeItem('mima_client_user');
    return true;
  }
  return false;
};

const normalizeCustomCakeAvailability = (
  raw?: Partial<CustomCakeAvailabilitySettings> | null
): CustomCakeAvailabilitySettings => {
  const categories: Record<CustomCakeCategoryId, boolean> = {
    ...DEFAULT_CUSTOM_CAKE_AVAILABILITY.categories
  };
  CUSTOM_CAKE_CATEGORY_OPTIONS.forEach((opt) => {
    if (raw?.categories && raw.categories[opt.id] === false) {
      categories[opt.id] = false;
    } else {
      categories[opt.id] = true;
    }
  });

  const shapes: Record<CustomCakeShapeOptionId, boolean> = {
    ...DEFAULT_CUSTOM_CAKE_AVAILABILITY.shapes
  };
  CUSTOM_CAKE_SHAPE_OPTIONS.forEach((opt) => {
    if (raw?.shapes && raw.shapes[opt.id] === false) {
      shapes[opt.id] = false;
    } else {
      shapes[opt.id] = true;
    }
  });

  const flavors: Record<string, boolean> = {};
  CAKE_FLAVORS.forEach((flv) => {
    flavors[flv] = raw?.flavors && raw.flavors[flv] === false ? false : true;
  });
  if (raw?.flavors) {
    Object.entries(raw.flavors).forEach(([k, v]) => {
      if (k && typeof v === 'boolean') {
        flavors[k] = v !== false;
      }
    });
  }

  const flavorPrices: Record<string, number> = Object.fromEntries(
    CAKE_FLAVORS.map((flv) => [flv, 0])
  );

  const frostingAvailability: Record<string, boolean> = {
    ...(DEFAULT_CUSTOM_CAKE_AVAILABILITY.frostingAvailability || {}),
    ...(raw?.frostingAvailability || {})
  };
  const frostingPrices: Record<string, number> = {
    ...(DEFAULT_CUSTOM_CAKE_AVAILABILITY.frostingPrices || {})
  };
  if (raw?.frostingPrices) {
    Object.entries(raw.frostingPrices).forEach(([k, v]) => {
      if (k && typeof v === 'number' && !isNaN(v)) {
        frostingPrices[k] = Math.max(0, v);
      }
    });
  }
  const frostingDescriptions: Record<string, string> = {
    ...(DEFAULT_CUSTOM_CAKE_AVAILABILITY.frostingDescriptions || {}),
    ...(raw?.frostingDescriptions || {})
  };

  return {
    categories,
    shapes,
    flavors,
    flavorPrices,
    frostingAvailability,
    frostingPrices,
    frostingDescriptions
  };
};

const normalizeMenuItemsList = (rawList: MenuItem[]): MenuItem[] => {
  const normalized: MenuItem[] = rawList.map((item): MenuItem => {
    const init = INITIAL_MENU_ITEMS.find((im) => im.id === item.id);
    const isAvail =
      item.availability !== undefined
        ? item.availability
        : item.available !== undefined
        ? item.available
        : true;
    const rawFlavorDescs = {
      ...(init?.flavorDescriptions || {}),
      ...(item.flavorDescriptions || {})
    };
    const cleanedFlavorDescs: Record<string, string> = {};
    Object.entries(rawFlavorDescs).forEach(([k, v]) => {
      cleanedFlavorDescs[k] = stripWalnutText(v);
    });

    let resolvedFlavorOptions = Array.isArray(item.flavorOptions)
      ? item.flavorOptions
      : init?.flavorOptions;

    if (
      (item.id === 'item_cupcakes' || item.id === 'item_plain_cakes' || item.id === 'item_cake_loaf') &&
      Array.isArray(resolvedFlavorOptions) &&
      !resolvedFlavorOptions.includes(MARBLE_THREE_WAY_FLAVOR)
    ) {
      const cleaned =
        item.id === 'item_cake_loaf'
          ? resolvedFlavorOptions.filter((f) => f !== 'Marble')
          : resolvedFlavorOptions;
      const missingMarble = MARBLE_FLAVORS.filter((mf) => !cleaned.includes(mf));
      resolvedFlavorOptions = [...cleaned, ...missingMarble];
    }

    const mergedPriceMatrix: Record<string, number> = {
      ...(init?.priceMatrix || {}),
      ...(item.priceMatrix || {})
    };
    if (item.id === 'item_cupcakes') {
      Object.keys(mergedPriceMatrix).forEach((k) => {
        if (k.startsWith('flavor_')) {
          mergedPriceMatrix[k] = 0;
        }
      });
    }

    const oldPlainDesc =
      'Select one flavor, shape, and size (5"–14") per plain cake, plus optional filling. Add up to 6 different or identical cakes per batch. No frosting.';

    return {
      ...init,
      ...item,
      tagline: item.tagline ?? init?.tagline,
      description:
        item.id === 'item_plain_cakes' && item.description === oldPlainDesc && init?.description
          ? init.description
          : item.description ?? init?.description ?? '',
      available: isAvail,
      availability: isAvail,
      sizeOptions:
        init?.id === 'item_mini_pies'
          ? init.sizeOptions
          : item.sizeOptions || init?.sizeOptions,
      inchesOptions: item.inchesOptions || init?.inchesOptions,
      flavorOptions: resolvedFlavorOptions,
      flavorDescriptions: cleanedFlavorDescs,
      optionDescriptions: {
        ...(init?.optionDescriptions || {}),
        ...(item.optionDescriptions || {})
      },
      sizeAvailability: {
        ...(init?.sizeAvailability || {}),
        ...(item.sizeAvailability || {})
      },
      optionAvailability: {
        ...(init?.optionAvailability || {}),
        ...(item.optionAvailability || {})
      },
      priceMatrix: mergedPriceMatrix
    };
  });

  // Ensure any newly introduced core seed items (like item_cake_loaf) appear in existing catalogs
  INITIAL_MENU_ITEMS.forEach((seed) => {
    if (!normalized.some((m) => m.id === seed.id)) {
      normalized.push(seed);
    }
  });

  return normalized;
};

export const getCakeLoafPrice = (sizeInches: number, flavor: string): number =>
  getDefaultCakeLoafPrice(sizeInches, flavor);

export const getPlainCakePrice = (inches: number, flavor: string, shape: string = 'Circle'): number => {
  let base = 6000;
  if (inches === 5) base = 6500;
  else if (inches === 6) base = 8000;
  else if (inches === 7) base = 10500;
  else if (inches === 8) base = 12000;
  else if (inches === 9) base = 13500;
  else if (inches === 10) base = 16500;
  else if (inches === 12) base = 22500;
  else if (inches === 14) base = 30000;

  if (shape === 'Square') base += 1500;

  // Flavor surcharges - chocolate, vanilla, and 2-way/3-way marble combos have distinct tiered pricing
  const flavorSurcharges: Record<string, number> = {
    'Vanilla': 0,
    'Orange': 1000,
    'Lemon': 1000,
    'Coconut': 1500,
    'Chocolate': 2000,
    'Red Velvet': 2500,
    'Cookies & Cream': 2500,
    'Oreo': 2500,
    'Carrot': 3000,
    'Marble (Vanilla & Chocolate)': 2500,
    'Marble (Vanilla & Red Velvet)': 3000,
    'Marble (Red Velvet & Chocolate)': 3500,
    'Marble (Red Velvet, Vanilla & Chocolate)': 4500
  };

  return base + (flavorSurcharges[flavor] || 0);
};

export interface AppNotification {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  action?: {
    label: string;
    tab: string;
  };
}

export type AuthSessionRole = 'guest' | 'client' | 'owner';

interface BakeryContextType {
  menuItems: MenuItem[];
  decorations: SpecialtyDecoration[];
  cakeFillings: CakeFilling[];
  acrylicBoxStock: Record<string, boolean>;
  acrylicBoxPrices: Record<string, number>;
  orders: Order[];
  cart: CartItem[];
  savedDrafts: CustomCakeConfig[];
  reviews: ReviewItem[];
  isBakeryOpen: boolean;
  isAdmin: boolean;
  isChefAuthenticated: boolean;
  authSessionRole: AuthSessionRole;
  isRegularClientLoggedIn: boolean;
  authReady: boolean;
  isFirestoreLoading: boolean;
  ownerExists: boolean | null;
  ownerEmail: string | null;
  customerAuthUid: string | null;
  customerAuthEmail: string | null;
  signInCustomerWithGoogle: () => Promise<boolean>;
  signOutCustomer: () => Promise<void>;
  lastOrderEmailStatus: { orderNumber: string; sent: boolean; mailtoUrl?: string } | null;
  ownerAuthLoading: boolean;
  ownerAuthError: string | null;
  emailProviderDisabled: boolean;
  clearOwnerAuthError: () => void;
  createOwnerAccount: (email: string, password: string) => Promise<boolean>;
  signInOwnerWithEmail: (email: string, password: string) => Promise<boolean>;
  signInOwnerWithGoogle: () => Promise<boolean>;
  verifyAdminSession: () => Promise<boolean>;
  linkOwnerPassword: (password: string) => Promise<{ success: boolean; message: string }>;
  getOwnerIdToken: () => Promise<string | null>;
  signOutOwner: () => Promise<void>;
  activeOrderSearch: string;
  clientOrderIds: string[];
  notification: AppNotification | null;
  notify: (
    message: string,
    type?: 'info' | 'success' | 'warning',
    action?: { label: string; tab: string }
  ) => void;
  dismissNotification: () => void;
  setActiveOrderSearch: (id: string) => void;
  setIsAdmin: (val: boolean) => void;
  authenticateChef: (pin: string) => boolean;
  deauthenticateChef: () => void;
  toggleBakeryOpen: () => void;
  addToCart: (item: Omit<CartItem, 'id'>) => void;
  updateCartQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  cartTotal: number;
  cartItemsCount: number;
  hasCustomCakeInCart: boolean;
  createOrder: (orderData: Partial<Order>) => Order | null;
  createCustomCakeOrder: (orderData: Partial<Order>) => Order | null;
  createJointOrder: (orderData: Partial<Order>, customCakeConfig: CustomCakeConfig) => Order | null;
  getOrderById: (orderIdOrNumber: string) => Order | undefined;
  lookupPrivateOrderFromFirebase: (
    orderNumber: string,
    phone: string
  ) => Promise<{ status: 'found' | 'not_found' | 'needs_phone' | 'offline'; order?: Order }>;
  fetchClientOrdersByPhoneFromFirebase: (phone: string) => Promise<Order[]>;
  subscribeOrderTrackState: (
    orderNumber: string,
    phone: string,
    onUpdate: (ord: Order) => void
  ) => () => void;
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    extras?: {
      deliveryFee?: number;
      dispatchRiderPhone?: string;
      courierFeeNote?: string;
      privateNotes?: string;
      customerEmail?: string;
      specificationLines?: OrderSpecification['lineItems'];
      specificationTotal?: number;
      specificationNotes?: string;
    }
  ) => void;
  bulkUpdateOrderStatus: (orderIds: string[], status: OrderStatus) => Promise<number>;
  setDispatchChannelPreference: (orderId: string, channel: 'thread' | 'whatsapp' | 'social') => void;
  acceptRequestedTime: (orderId: string, channel?: 'thread' | 'whatsapp' | 'social') => void;
  proposeAlternativeTime: (orderId: string, proposedTime: string, channel: 'thread' | 'whatsapp' | 'social') => void;
  declineRequestedTime: (orderId: string, channel?: 'thread' | 'whatsapp' | 'social') => void;
  respondToProposedTime: (orderId: string, decision: 'accept' | 'decline') => void;
  sendDispatchRiderToClient: (orderId: string, riderPhone: string, courierFeeNote?: string) => void;
  verifyAndCompletePickup: (orderId: string, enteredCode: string) => { success: boolean; message: string };
  sendOrderMessage: (orderId: string, text: string, sender: 'client' | 'baker', senderName: string) => void;
  generateSpecification: (orderId: string, customLines?: { id: string; description: string; amount: number }[], customTotal?: number) => void;
  generateInvoice: (orderId: string, isJoint?: boolean) => void;
  updateSpecification: (
    orderId: string,
    spec: Partial<OrderSpecification> & { lineItems: OrderSpecification['lineItems']; totalAmount: number },
    extras?: { customerEmail?: string; deliveryFee?: number }
  ) => void;
  clientAgreeSpecification: (orderId: string, paymentPlan: 'full_100' | 'split_50_50' | 'split_60_40') => void;
  setOrderPaymentPlan: (orderId: string, paymentPlan: 'full_100' | 'split_60_40') => void;
  issueFinalInvoice: (orderId: string) => void;
  clientProposePrice: (orderId: string, proposedPrice: number, note: string) => void;
  denyProposedPrice: (orderId: string, counterOfferPrice?: number, note?: string) => void;
  uploadPaymentProof: (orderId: string, proofUrl: string) => void;
  confirmPayment: (orderId: string, customMessage?: string, stage?: 'auto' | 'initial' | 'final') => void;
  confirmFinalBalancePayment: (orderId: string, customMessage?: string) => void;
  deleteOrder: (orderId: string) => Promise<void>;
  clearAllOrders: () => Promise<void>;
  clearAllReviews: () => Promise<void>;
  addReview: (
    review: Omit<ReviewItem, 'id' | 'date' | 'isApprovedForHome'>,
    options?: { approvedForHome?: boolean }
  ) => void;
  toggleApproveReview: (id: string) => void;
  setAllReviewsHomeVisibility: (approved: boolean) => void;
  deleteReview: (id: string) => void;
  updateMenuItem: (item: MenuItem) => void;
  addMenuItem: (item: MenuItem) => void;
  deleteMenuItem: (id: string) => void;
  updateDecoration: (decor: SpecialtyDecoration) => void;
  addDecoration: (decor: SpecialtyDecoration) => void;
  updateCakeFillingPrice: (id: string, price: number) => void;
  updateCakeFillingDetails: (id: string, patch: Partial<CakeFilling>) => void;
  toggleCakeFillingAvailability: (id: string) => void;
  addCakeFilling: (filling: Omit<CakeFilling, 'id'>) => void;
  deleteCakeFilling: (id: string) => void;
  toggleAcrylicBoxStock: (sizeLabel: string) => void;
  updateAcrylicBoxPrice: (sizeLabel: string, price: number) => void;
  catalogMedia: Record<string, string>;
  setCatalogMediaPhoto: (mediaKey: string, dataUrl: string) => Promise<void>;
  removeCatalogMediaPhoto: (mediaKey: string) => Promise<void>;
  saveDraft: (config: CustomCakeConfig) => void;
  removeDraft: (index: number) => void;
  bulkInquiries: BulkInquiry[];
  submitBulkInquiry: (inquiry: Omit<BulkInquiry, 'id' | 'createdAt'>) => BulkInquiry | null;
  mergeOrders: (orderId1: string, orderId2: string) => Order | undefined;
  currentClient: ClientProfile | null;
  loginClient: (profile: Omit<ClientProfile, 'loggedInAt'>) => void;
  logoutClient: () => void;
  reorderFromOrder: (orderId: string) => { success: boolean; message: string; hasCustomCake?: boolean };
  pushRemindersEnabled: boolean;
  setPushRemindersEnabled: (enabled: boolean) => void;
  notificationPermission: NotificationPermission | 'unsupported';
  requestPushPermission: () => Promise<NotificationPermission | 'unsupported'>;
  reminderLogs: PushReminderLog[];
  triggerTest24hReminder: (orderId?: string) => void;
  bakerySettings: BakerySettings;
  updateBakerySettings: (next: BakerySettings) => Promise<void>;
  studioTaglines: StudioTaglines;
  updateStudioTaglines: (next: StudioTaglines) => void;
  faqItems: FaqItem[];
  updateFaqItems: (next: FaqItem[]) => void;
  resetFaqItems: () => void;
  candleSettings: CandleSettings;
  updateCandleSettings: (next: CandleSettings) => void;
  customCakeAvailability: CustomCakeAvailabilitySettings;
  updateCustomCakeAvailability: (next: CustomCakeAvailabilitySettings) => void;
  toggleCustomCategoryAvailability: (categoryId: CustomCakeCategoryId) => void;
  toggleCustomShapeAvailability: (shapeId: CustomCakeShapeOptionId) => void;
  toggleCustomFlavorAvailability: (flavor: string) => void;
  updateCustomFlavorPrice: (flavor: string, price: number) => void;
  updateFrostingOption: (
    frostingName: string,
    patch: { available?: boolean; price?: number; description?: string }
  ) => void;
  blockedSlots: BlockedSlotRule[];
  upsertBlockedSlot: (rule: BlockedSlotRule) => void;
  upsertBlockedSlotsBatch: (rules: BlockedSlotRule[]) => void;
  removeBlockedSlot: (isoDate: string) => void;
  bookingLimits: BookingCapacityLimits;
  updateBookingLimits: (next: BookingCapacityLimits) => void;
  emailTemplates: Record<EmailTemplateKey, EmailTemplateConfig>;
  updateEmailTemplates: (next: Record<EmailTemplateKey, EmailTemplateConfig>) => void;
  loyaltyProfiles: Record<string, LoyaltyProfile>;
  loyaltyPhoneHashes: Record<string, string>;
  currentClientLoyalty: LoyaltyProfile | null;
  getLoyaltyByPhone: (phone: string) => LoyaltyProfile | undefined;
  activateCustomerLoyalty: (
    phone: string,
    options?: {
      initialPoints?: number;
      goalPoints?: number;
      rewardTitle?: string;
      tierName?: string;
      ownerNote?: string;
    }
  ) => Promise<LoyaltyProfile | null>;
  toggleCustomerLoyalty: (phone: string, enabled: boolean) => Promise<void>;
  adjustCustomerLoyaltyPoints: (
    phone: string,
    amount: number,
    mode: 'add' | 'set' | 'redeem',
    customPatch?: Partial<Pick<LoyaltyProfile, 'goalPoints' | 'rewardTitle' | 'tierName' | 'ownerNote'>>
  ) => Promise<void>;
}

const BakeryContext = createContext<BakeryContextType | undefined>(undefined);

export const BakeryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Menu items state with local persistence
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    const saved = localStorage.getItem('mima_menu_items');
    if (saved) {
      try {
        const parsed: MenuItem[] = JSON.parse(saved);
        return normalizeMenuItemsList(parsed);
      } catch (e) {
        console.error('Failed to parse saved menu items', e);
      }
    }
    return INITIAL_MENU_ITEMS;
  });

  // Editable Hero Signature & Custom Cake Studio Taglines
  const [studioTaglines, setStudioTaglines] = useState<StudioTaglines>(() => {
    const saved = localStorage.getItem('mima_studio_taglines');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Partial<StudioTaglines>;
        return {
          ...DEFAULT_STUDIO_TAGLINES,
          ...parsed,
          customCakeCategories: {
            ...DEFAULT_STUDIO_TAGLINES.customCakeCategories,
            ...(parsed.customCakeCategories || {})
          },
          customCakeFlavorTaglines: {
            ...DEFAULT_STUDIO_TAGLINES.customCakeFlavorTaglines,
            ...(parsed.customCakeFlavorTaglines || {})
          }
        };
      } catch {
        return DEFAULT_STUDIO_TAGLINES;
      }
    }
    return DEFAULT_STUDIO_TAGLINES;
  });

  // Editable FAQ Items
  const [faqItems, setFaqItems] = useState<FaqItem[]>(() => {
    const saved = localStorage.getItem('mima_faq_items');
    if (saved) {
      try {
        return normalizeFaqItemsList(JSON.parse(saved));
      } catch {
        return FAQ_ITEMS;
      }
    }
    return FAQ_ITEMS;
  });

  // Editable Celebration Candles Option & Color Availability
  const [candleSettings, setCandleSettings] = useState<CandleSettings>(() => {
    const saved = localStorage.getItem('mima_candle_settings');
    if (saved) {
      try {
        return normalizeCandleSettings(JSON.parse(saved));
      } catch {
        return DEFAULT_CANDLE_SETTINGS;
      }
    }
    return DEFAULT_CANDLE_SETTINGS;
  });

  // Editable Custom Cake Shapes & Flavours Availability
  const [customCakeAvailability, setCustomCakeAvailability] = useState<CustomCakeAvailabilitySettings>(() => {
    const saved = localStorage.getItem('mima_custom_cake_availability');
    if (saved) {
      try {
        return normalizeCustomCakeAvailability(JSON.parse(saved));
      } catch {
        return DEFAULT_CUSTOM_CAKE_AVAILABILITY;
      }
    }
    return DEFAULT_CUSTOM_CAKE_AVAILABILITY;
  });

  // Decorations state (migrates removed Gold Leaf -> Fake Flowers & Custom Acrylic Lettering with custom_quote)
  const [decorations, setDecorations] = useState<SpecialtyDecoration[]>(() => {
    const saved = localStorage.getItem('mima_decorations');
    if (saved) {
      try {
        const parsed: SpecialtyDecoration[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return normalizeDecorationsList(parsed);
        }
      } catch (e) {
        console.error('Failed to parse saved decorations', e);
      }
    }
    return INITIAL_DECORATIONS;
  });

  // Cake Fillings live pricing, availability & custom fillings state
  const [cakeFillings, setCakeFillings] = useState<CakeFilling[]>(() => {
    const saved = localStorage.getItem('mima_cake_fillings');
    if (saved) {
      try {
        const parsed: CakeFilling[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((f) => ({
            ...f,
            available: f.available !== false
          }));
        }
      } catch (e) {
        console.error('Failed to parse saved fillings', e);
      }
    }
    return CAKE_FILLINGS.map((f) => ({ ...f, available: true }));
  });

  // Acrylic Luxury Cake Box stock per size/inches
  const [acrylicBoxStock, setAcrylicBoxStock] = useState<Record<string, boolean>>(() => {
    const defaults: Record<string, boolean> = {};
    ACRYLIC_BOX_SIZES.forEach((s) => {
      defaults[s] = true;
    });
    const saved = localStorage.getItem('mima_acrylic_stock');
    if (saved) {
      try {
        return { ...defaults, ...JSON.parse(saved) };
      } catch (e) {
        console.error('Failed to parse acrylic stock', e);
      }
    }
    return defaults;
  });

  // Acrylic Luxury Cake Box pricing per size/inches
  const [acrylicBoxPrices, setAcrylicBoxPrices] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem('mima_acrylic_prices');
    if (saved) {
      try {
        return { ...DEFAULT_ACRYLIC_BOX_PRICES, ...JSON.parse(saved) };
      } catch (e) {
        console.error('Failed to parse acrylic prices', e);
      }
    }
    return { ...DEFAULT_ACRYLIC_BOX_PRICES };
  });

  // Catalog product, flavour, filling, and Bento combo photographs (stored separately in catalogMedia/{key})
  const [catalogMedia, setCatalogMedia] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('mima_catalog_media');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch {
        return {};
      }
    }
    return {};
  });

  // Orders state (starts empty; executes one-time pre-publish demo customer wipe)
  const [orders, setOrders] = useState<Order[]>(() => {
    if (runPrepublishLocalDemoCleanup()) {
      return INITIAL_ORDERS;
    }
    const saved = localStorage.getItem('mima_orders');
    if (saved) {
      try {
        const parsed: Order[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((o) => !isDemoOrderRecord(o));
        }
      } catch {
        // Fallback to empty
      }
    }
    return INITIAL_ORDERS;
  });

  // Cart state
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('mima_cart');
    return saved ? JSON.parse(saved) : [];
  });

  // Saved Cake Drafts
  const [savedDrafts, setSavedDrafts] = useState<CustomCakeConfig[]>(() => {
    const saved = localStorage.getItem('mima_saved_drafts');
    return saved ? JSON.parse(saved) : [];
  });

  // Bulk inquiries
  const [bulkInquiries, setBulkInquiries] = useState<BulkInquiry[]>(() => {
    const saved = localStorage.getItem('mima_bulk_inquiries');
    return saved ? JSON.parse(saved) : [];
  });

  // Client reviews state (starts empty, filters legacy sample IDs)
  const [reviews, setReviews] = useState<ReviewItem[]>(() => {
    const saved = localStorage.getItem('mima_reviews');
    if (!saved) return INITIAL_REVIEWS;
    try {
      const parsed: ReviewItem[] = JSON.parse(saved);
      const demoRevIds = new Set(['rev_1', 'rev_2', 'rev_3']);
      return Array.isArray(parsed) ? parsed.filter((r) => !demoRevIds.has(r.id)) : INITIAL_REVIEWS;
    } catch {
      return INITIAL_REVIEWS;
    }
  });

  // Bakery open status
  const [isBakeryOpen, setIsBakeryOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem('mima_bakery_open');
    return saved !== null ? JSON.parse(saved) : true;
  });

  // Dynamic Bakery Settings managed in Owner Dashboard
  const [bakerySettings, setBakerySettings] = useState<BakerySettings>(() => {
    const saved = localStorage.getItem('mima_bakery_settings');
    if (saved) {
      try {
        return migrateLegacyBrandSettings(JSON.parse(saved));
      } catch {
        return { ...DEFAULT_BAKERY_SETTINGS };
      }
    }
    return { ...DEFAULT_BAKERY_SETTINGS };
  });

  // Owner Calendar Blocked Dates & Time Slots
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlotRule[]>(() => {
    const saved = localStorage.getItem('mima_blocked_slots');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  // Editable Owner Booking Capacity Limits (Mon–Wed 30, Thu–Sat 25, 48h 5, 24h 5)
  const [bookingLimits, setBookingLimits] = useState<BookingCapacityLimits>(() => {
    const saved = localStorage.getItem('mima_booking_limits');
    if (saved) {
      try {
        return { ...DEFAULT_BOOKING_LIMITS, ...JSON.parse(saved) };
      } catch {
        return { ...DEFAULT_BOOKING_LIMITS };
      }
    }
    return { ...DEFAULT_BOOKING_LIMITS };
  });

  // Customizable Owner SMTP Email Notification Templates per Order Status
  const [emailTemplates, setEmailTemplates] = useState<Record<EmailTemplateKey, EmailTemplateConfig>>(() => {
    const saved = localStorage.getItem('mima_email_templates');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Partial<Record<EmailTemplateKey, EmailTemplateConfig>>;
        const merged = { ...DEFAULT_EMAIL_TEMPLATES };
        (Object.keys(DEFAULT_EMAIL_TEMPLATES) as EmailTemplateKey[]).forEach((key) => {
          if (parsed[key]) {
            merged[key] = { ...DEFAULT_EMAIL_TEMPLATES[key], ...parsed[key], status: key };
          }
        });
        return merged;
      } catch {
        return { ...DEFAULT_EMAIL_TEMPLATES };
      }
    }
    return { ...DEFAULT_EMAIL_TEMPLATES };
  });

  // Owner Portal strictly locked until Firebase Owner Auth succeeds
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isChefAuthenticated, setIsChefAuthenticated] = useState<boolean>(false);
  const [authSessionRole, setAuthSessionRole] = useState<AuthSessionRole>('guest');
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isFirestoreLoading, setIsFirestoreLoading] = useState<boolean>(true);
  const [ownerExists, setOwnerExists] = useState<boolean | null>(null);
  const [ownerRegistryUid, setOwnerRegistryUid] = useState<string | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [customerAuthUid, setCustomerAuthUid] = useState<string | null>(null);
  const [customerAuthEmail, setCustomerAuthEmail] = useState<string | null>(null);
  const isRegularClientLoggedIn =
    authSessionRole === 'client' || Boolean(customerAuthUid && !isChefAuthenticated);
  const [lastOrderEmailStatus, setLastOrderEmailStatus] = useState<{
    orderNumber: string;
    sent: boolean;
    mailtoUrl?: string;
  } | null>(null);
  const [ownerAuthLoading, setOwnerAuthLoading] = useState<boolean>(false);
  const [ownerAuthError, setOwnerAuthError] = useState<string | null>(null);
  const [emailProviderDisabled, setEmailProviderDisabled] = useState<boolean>(false);
  const [activeOrderSearch, setActiveOrderSearch] = useState<string>('');
  const isOwnerAuthInProgressRef = useRef<boolean>(false);
  const orderContactEmailsRef = useRef<Map<string, string>>(new Map());

  // Client's personal placed order IDs (strict privacy: only orders placed by this client session)
  const [clientOrderIds, setClientOrderIds] = useState<string[]>(() => {
    const demoNums = new Set(['MIMA-18329D', 'ORD-7537', 'MIMA-257F7A']);
    const saved = localStorage.getItem('mima_client_my_orders');
    if (!saved) return [];
    try {
      const parsed: string[] = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((id) => !demoNums.has(id)) : [];
    } catch {
      return [];
    }
  });

  // Logged-in Client Profile for 'My Previous Orders' & Quick Re-order
  const [currentClient, setCurrentClient] = useState<ClientProfile | null>(() => {
    const saved = localStorage.getItem('mima_client_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  // Owner-triggered Loyalty Profiles keyed by SHA-256 phoneHash
  const [loyaltyProfiles, setLoyaltyProfiles] = useState<Record<string, LoyaltyProfile>>(() => {
    const saved = localStorage.getItem('mima_loyalty_profiles');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch {
        return {};
      }
    }
    return {};
  });
  const [loyaltyPhoneHashes, setLoyaltyPhoneHashes] = useState<Record<string, string>>({});
  const [currentClientLoyalty, setCurrentClientLoyalty] = useState<LoyaltyProfile | null>(null);

  // 24-Hour Automated Push Reminder State & Logs
  const [pushRemindersEnabled, setPushRemindersEnabledState] = useState<boolean>(() => {
    const saved = localStorage.getItem('mima_push_reminders_enabled');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });
  const [reminderLogs, setReminderLogs] = useState<PushReminderLog[]>(() => {
    const demoNums = new Set(['MIMA-18329D', 'ORD-7537', 'MIMA-257F7A']);
    const saved = localStorage.getItem('mima_24h_reminder_logs');
    if (saved) {
      try {
        const parsed: PushReminderLog[] = JSON.parse(saved);
        return Array.isArray(parsed)
          ? parsed.filter((l) => !demoNums.has(l.orderNumber))
          : [];
      } catch {
        return [];
      }
    }
    return [];
  });
  const [remindedOrderKeys, setRemindedOrderKeys] = useState<string[]>(() => {
    const saved = localStorage.getItem('mima_24h_reminded_orders');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    return [];
  });

  // Global App Notification Banner
  const [notification, setNotification] = useState<AppNotification | null>(null);
  const notify = (
    message: string,
    type: 'info' | 'success' | 'warning' = 'info',
    action?: { label: string; tab: string }
  ) => {
    const id = 'notif_' + Date.now();
    setNotification({ id, message, type, action });
    setTimeout(() => {
      setNotification((prev) => (prev?.id === id ? null : prev));
    }, 5500);
  };
  const dismissNotification = () => setNotification(null);

  const loginClient = (profile: Omit<ClientProfile, 'loggedInAt'>) => {
    const cleanProfile: ClientProfile = {
      name: profile.name.trim(),
      phone: profile.phone.trim(),
      email: profile.email?.trim() || undefined,
      loggedInAt: new Date().toISOString()
    };
    setCurrentClient(cleanProfile);
    localStorage.setItem('mima_client_user', JSON.stringify(cleanProfile));
    void fetchClientOrdersByPhoneFromFirebase(cleanProfile.phone);
    notify(`Signed in as ${cleanProfile.name}. Your private order history is unlocked.`, 'success');
  };

  const logoutClient = () => {
    setCurrentClient(null);
    localStorage.removeItem('mima_client_user');
    notify('Signed out of client account.', 'info');
  };

  const setPushRemindersEnabled = (enabled: boolean) => {
    setPushRemindersEnabledState(enabled);
    localStorage.setItem('mima_push_reminders_enabled', JSON.stringify(enabled));
  };

  const requestPushPermission = async (): Promise<NotificationPermission | 'unsupported'> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      notify('Browser push notifications are not supported on this device; in-app 24h reminders remain active.', 'info');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
      if (result === 'granted') {
        notify('Push notifications enabled! You will be alerted 24h before pickup or delivery.', 'success');
      } else {
        notify('Browser push permission not granted. In-app 24h alerts will still display here.', 'info');
      }
      return result;
    } catch {
      return Notification.permission;
    }
  };

  const syncClientOnOrder = (name?: string, phone?: string, email?: string) => {
    if (!name?.trim() || !phone?.trim()) return;
    setCurrentClient((prev) => {
      const cleanEmail = email?.trim() || prev?.email;
      if (
        prev &&
        prev.phone.replace(/[^\d]/g, '').slice(-10) === phone.replace(/[^\d]/g, '').slice(-10)
      ) {
        if (cleanEmail && cleanEmail !== prev.email) {
          const updated: ClientProfile = { ...prev, email: cleanEmail };
          localStorage.setItem('mima_client_user', JSON.stringify(updated));
          return updated;
        }
        return prev;
      }
      const next: ClientProfile = {
        name: name.trim(),
        phone: phone.trim(),
        email: cleanEmail,
        loggedInAt: new Date().toISOString()
      };
      localStorage.setItem('mima_client_user', JSON.stringify(next));
      return next;
    });
  };

  const recordClientOrder = (orderNum: string) => {
    setClientOrderIds((prev) => {
      const next = prev.includes(orderNum) ? prev : [orderNum, ...prev];
      localStorage.setItem('mima_client_my_orders', JSON.stringify(next));
      return next;
    });
  };

  const clearOwnerAuthError = () => {
    setOwnerAuthError(null);
    setEmailProviderDisabled(false);
  };

  const clearAdminSessionLeakage = (scopedCustomerUid?: string) => {
    setIsChefAuthenticated(false);
    setIsAdmin(false);
    setOwnerEmail(null);
    setOrders((prev) => {
      const filtered = prev.filter(
        (o) =>
          clientOrderIds.includes(o.orderNumber) ||
          (scopedCustomerUid && o.customerUid === scopedCustomerUid)
      );
      localStorage.setItem('mima_orders', JSON.stringify(filtered));
      return filtered;
    });
    setReviews((prev) => {
      const publicOnly = prev.filter((r) => r.isApprovedForHome);
      localStorage.setItem('mima_reviews', JSON.stringify(publicOnly));
      return publicOnly;
    });
  };

  const verifyFirebaseOwnerSession = async (
    firebaseUser: User | null,
    forceRefreshToken: boolean = false
  ): Promise<{
    authorized: boolean;
    ownerExists: boolean;
    ownerUid: string | null;
    email: string | null;
  }> => {
    if (!firebaseUser) {
      return { authorized: false, ownerExists: Boolean(ownerExists), ownerUid: ownerRegistryUid, email: null };
    }
    try {
      const tokenResult = await firebaseUser.getIdTokenResult(forceRefreshToken);
      if (tokenResult.signInProvider === 'anonymous') {
        return { authorized: false, ownerExists: Boolean(ownerExists), ownerUid: ownerRegistryUid, email: null };
      }

      const fetchDoc = async (pathSegments: [string, string]) => {
        try {
          return await getDocFromServer(doc(db, pathSegments[0], pathSegments[1]));
        } catch {
          return await getDoc(doc(db, pathSegments[0], pathSegments[1]));
        }
      };

      const [adminSnap, regSnap] = await Promise.all([
        fetchDoc(['admins', firebaseUser.uid]),
        fetchDoc(['config', 'ownerRegistry'])
      ]);

      const regExists = regSnap.exists();
      const regOwnerUid = (regSnap.data()?.ownerUid as string | undefined) || null;

      const isAdminDocValid =
        adminSnap.exists() && adminSnap.data()?.uid === firebaseUser.uid;
      const isRegistryOwnerMatch = Boolean(regExists && regOwnerUid === firebaseUser.uid);
      const isVerifiedPrimaryOwnerEmail =
        firebaseUser.email?.toLowerCase() === 'mima23om@gmail.com' &&
        firebaseUser.emailVerified === true;

      const authorized = Boolean(
        isAdminDocValid || isRegistryOwnerMatch || isVerifiedPrimaryOwnerEmail
      );

      return {
        authorized,
        ownerExists: regExists,
        ownerUid: regOwnerUid,
        email: firebaseUser.email || null
      };
    } catch {
      return {
        authorized: false,
        ownerExists: Boolean(ownerExists),
        ownerUid: ownerRegistryUid,
        email: null
      };
    }
  };

  const verifyAdminSession = async (): Promise<boolean> => {
    const currentUser = auth.currentUser;
    if (!currentUser || authSessionRole === 'client' || (customerAuthUid && !isChefAuthenticated)) {
      clearAdminSessionLeakage(customerAuthUid || undefined);
      return false;
    }

    const result = await verifyFirebaseOwnerSession(currentUser, true);
    if (!result.authorized) {
      clearAdminSessionLeakage(customerAuthUid || undefined);
      setAuthSessionRole(currentUser ? 'client' : 'guest');
      if (currentUser) {
        setCustomerAuthUid(currentUser.uid);
        setCustomerAuthEmail(currentUser.email || null);
      }
      return false;
    }

    setOwnerExists(result.ownerExists);
    setOwnerRegistryUid(result.ownerUid);
    setCustomerAuthUid(null);
    setCustomerAuthEmail(null);
    setAuthSessionRole('owner');
    setOwnerEmail(result.email);
    setIsChefAuthenticated(true);
    setIsAdmin(true);
    return true;
  };

  // Load initial public storefront state & monitor Firebase Auth owner state
  useEffect(() => {
    let cancelled = false;

    const loadPublicState = async () => {
      try {
        const regSnap = await getDoc(doc(db, 'config', 'ownerRegistry'));
        if (!cancelled) {
          if (regSnap.exists()) {
            const regData = regSnap.data();
            setOwnerExists(true);
            setOwnerRegistryUid(regData?.ownerUid || null);
          } else {
            setOwnerExists(false);
            setOwnerRegistryUid(null);
          }
        }
      } catch {
        if (!cancelled) setOwnerExists((prev) => (prev === null ? false : prev));
      }

      try {
        const settingsSnap = await getDoc(doc(db, 'settings', 'studio'));
        if (!cancelled && settingsSnap.exists()) {
          const data = settingsSnap.data() as BakerySettings & { isBakeryOpen?: boolean };
          const { isBakeryOpen: remoteOpen, ...rest } = data as BakerySettings & {
            isBakeryOpen?: boolean;
            updatedAt?: unknown;
          };
          setBakerySettings((prev) => migrateLegacyBrandSettings({ ...prev, ...rest }));
          if (typeof remoteOpen === 'boolean') {
            setIsBakeryOpen(remoteOpen);
          }
        }
      } catch {
        // Storefront continues cleanly with cached settings if offline/uninitialized
      }

      try {
        const pubReviewsSnap = await getDoc(doc(db, 'publicState', 'reviews'));
        if (!cancelled && pubReviewsSnap.exists()) {
          const legacySeedIds = new Set(['rev_1', 'rev_2', 'rev_3']);
          const remoteApprovedRaw = (pubReviewsSnap.data()?.items || []) as ReviewItem[];
          if (Array.isArray(remoteApprovedRaw)) {
            const remoteApproved = remoteApprovedRaw.filter((r) => !legacySeedIds.has(r.id));
            setReviews((prev) => {
              const approvedIds = new Set(remoteApproved.map((r) => r.id));
              const merged = remoteApproved.map((r) => ({ ...r, isApprovedForHome: true }));
              const extraHidden = prev
                .filter((r) => !approvedIds.has(r.id) && !legacySeedIds.has(r.id))
                .map((r) => ({ ...r, isApprovedForHome: false }));
              return [...merged, ...extraHidden];
            });
          }
        }
      } catch {
        // Ignore if not yet initialized
      }

      try {
        const pubCatalogSnap = await getDoc(doc(db, 'publicState', 'catalog'));
        if (!cancelled && pubCatalogSnap.exists()) {
            const dm = pubCatalogSnap.data()?.dataMap as
            | {
                menuItems?: MenuItem[];
                decorations?: SpecialtyDecoration[];
                cakeFillings?: CakeFilling[];
                acrylicBoxStock?: Record<string, boolean>;
                acrylicBoxPrices?: Record<string, number>;
                studioTaglines?: Partial<StudioTaglines>;
                bookingLimits?: Partial<BookingCapacityLimits>;
                faqItems?: Partial<FaqItem>[];
                candleSettings?: Partial<CandleSettings>;
                customCakeAvailability?: Partial<CustomCakeAvailabilitySettings>;
              }
            | undefined;
          if (dm) {
            if (Array.isArray(dm.menuItems) && dm.menuItems.length > 0) {
              setMenuItems(normalizeMenuItemsList(dm.menuItems));
            }
            if (Array.isArray(dm.decorations) && dm.decorations.length > 0) {
              setDecorations(normalizeDecorationsList(dm.decorations));
            }
            if (Array.isArray(dm.cakeFillings) && dm.cakeFillings.length > 0) {
              setCakeFillings(dm.cakeFillings.map((f) => ({ ...f, available: f.available !== false })));
            }
            if (dm.acrylicBoxStock) {
              setAcrylicBoxStock((prev) => ({ ...prev, ...dm.acrylicBoxStock }));
            }
            if (dm.acrylicBoxPrices) {
              setAcrylicBoxPrices((prev) => ({ ...prev, ...dm.acrylicBoxPrices }));
            }
            if (dm.studioTaglines) {
              setStudioTaglines({
                ...DEFAULT_STUDIO_TAGLINES,
                ...dm.studioTaglines,
                customCakeCategories: {
                  ...DEFAULT_STUDIO_TAGLINES.customCakeCategories,
                  ...(dm.studioTaglines.customCakeCategories || {})
                },
                customCakeFlavorTaglines: {
                  ...DEFAULT_STUDIO_TAGLINES.customCakeFlavorTaglines,
                  ...(dm.studioTaglines.customCakeFlavorTaglines || {})
                }
              });
            }
            if (dm.bookingLimits) {
              setBookingLimits((prev) => ({ ...prev, ...dm.bookingLimits }));
            }
            if (Array.isArray(dm.faqItems) && dm.faqItems.length > 0) {
              setFaqItems(normalizeFaqItemsList(dm.faqItems));
            }
            if (dm.candleSettings) {
              setCandleSettings(normalizeCandleSettings(dm.candleSettings));
            }
            if (dm.customCakeAvailability) {
              setCustomCakeAvailability(normalizeCustomCakeAvailability(dm.customCakeAvailability));
            }
          }
        }
      } catch {
        // Ignore if catalog has not been published yet
      }

      try {
        const pubBlockedSnap = await getDoc(doc(db, 'publicState', 'blockedSlots'));
        if (!cancelled && pubBlockedSnap.exists()) {
          const remoteBlocked = (pubBlockedSnap.data()?.items || []) as BlockedSlotRule[];
          if (Array.isArray(remoteBlocked)) {
            setBlockedSlots(
              remoteBlocked
                .filter((r) => typeof r?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date.trim()))
                .map((r) => ({ ...r, date: r.date.trim() }))
            );
          }
        }
      } catch {
        // Ignore if not yet initialized
      } finally {
        if (!cancelled) {
          setIsFirestoreLoading(false);
        }
      }
    };

    loadPublicState();

    const unsubCatalogMedia = onSnapshot(
      collection(db, 'catalogMedia'),
      (snap) => {
        if (cancelled) return;
        const remoteMap: Record<string, string> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data() as { key?: string; dataUrl?: string };
          const id = data?.key || docSnap.id;
          if (id && typeof data?.dataUrl === 'string' && data.dataUrl.length >= 10) {
            remoteMap[id] = data.dataUrl;
          }
        });
        setCatalogMedia(remoteMap);
        try {
          localStorage.setItem('mima_catalog_media', JSON.stringify(remoteMap));
        } catch {
          // Ignore storage quota errors cleanly
        }
      },
      () => {
        // Storefront continues seamlessly with locally cached photos if offline
      }
    );

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (cancelled || isOwnerAuthInProgressRef.current) return;
      if (!firebaseUser) {
        setAuthSessionRole('guest');
        setCustomerAuthUid(null);
        setCustomerAuthEmail(null);
        clearAdminSessionLeakage();
        setAuthReady(true);
        return;
      }

      try {
        const verification = await verifyFirebaseOwnerSession(firebaseUser, false);
        if (cancelled) return;

        if (verification.ownerExists) {
          setOwnerExists(true);
          setOwnerRegistryUid(verification.ownerUid);
        }

        if (verification.authorized) {
          setCustomerAuthUid(null);
          setCustomerAuthEmail(null);
          setAuthSessionRole('owner');
          setOwnerEmail(verification.email);
          setIsChefAuthenticated(true);
          setIsAdmin(true);
        } else {
          clearAdminSessionLeakage(firebaseUser.uid);
          setAuthSessionRole('client');
          setCustomerAuthUid(firebaseUser.uid);
          setCustomerAuthEmail(firebaseUser.email || null);

          // Load only this authenticated customer's own UID-scoped orders
          try {
            const custSnap = await getDocs(
              query(collection(db, 'orders'), where('customerUid', '==', firebaseUser.uid))
            );
            if (!cancelled && !custSnap.empty) {
              const custOrders = custSnap.docs
                .map((d) => d.data() as Order)
                .filter((co) => !isDemoOrderRecord(co));
              setOrders((prev) => {
                const byId = new Map<string, Order>();
                prev.forEach((o) => byId.set(o.id, o));
                custOrders.forEach((co) => byId.set(co.id, co));
                return Array.from(byId.values()).sort((a, b) =>
                  (b.createdAt || '').localeCompare(a.createdAt || '')
                );
              });
            }
          } catch {
            // Keep session resilient if offline
          }
        }
      } catch {
        setAuthSessionRole(firebaseUser ? 'client' : 'guest');
        clearAdminSessionLeakage(firebaseUser?.uid);
        setCustomerAuthUid(firebaseUser ? firebaseUser.uid : null);
        setCustomerAuthEmail(firebaseUser ? firebaseUser.email || null : null);
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    });

    return () => {
      cancelled = true;
      unsubCatalogMedia();
      unsubAuth();
    };
  }, []);

  // Load & sync full owner workspace (orders & full reviews) once Owner is authenticated
  useEffect(() => {
    if (!isChefAuthenticated || !auth.currentUser) return;
    const uid = auth.currentUser.uid;
    let active = true;

    const loadOwnerWorkspace = async () => {
      try {
        const [reviewsWsSnap, blockedWsSnap, catalogWsSnap, templatesWsSnap] = await Promise.all([
          getDoc(doc(db, 'admins', uid, 'workspace', 'reviews')),
          getDoc(doc(db, 'admins', uid, 'workspace', 'blockedSlots')),
          getDoc(doc(db, 'admins', uid, 'workspace', 'catalog')),
          getDoc(doc(db, 'admins', uid, 'workspace', 'emailTemplates')).catch(() => null)
        ]);
        if (active && reviewsWsSnap.exists()) {
          const legacySeedIds = new Set(['rev_1', 'rev_2', 'rev_3']);
          const wsItems = reviewsWsSnap.data()?.items as ReviewItem[] | undefined;
          if (Array.isArray(wsItems)) {
            const cleanedWsItems = wsItems.filter((r) => !legacySeedIds.has(r.id));
            setReviews(cleanedWsItems);
            if (cleanedWsItems.length !== wsItems.length) {
              void syncReviewsToFirestore(cleanedWsItems);
            }
          }
        }
        if (active && blockedWsSnap.exists()) {
          const wsBlocked = blockedWsSnap.data()?.items as BlockedSlotRule[] | undefined;
          if (Array.isArray(wsBlocked)) {
            setBlockedSlots(
              wsBlocked
                .filter((r) => typeof r?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date.trim()))
                .map((r) => ({ ...r, date: r.date.trim() }))
            );
          }
        }
        if (active && catalogWsSnap.exists()) {
          const dm = catalogWsSnap.data()?.dataMap as
            | {
                menuItems?: MenuItem[];
                decorations?: SpecialtyDecoration[];
                cakeFillings?: CakeFilling[];
                acrylicBoxStock?: Record<string, boolean>;
                acrylicBoxPrices?: Record<string, number>;
                studioTaglines?: Partial<StudioTaglines>;
                bookingLimits?: Partial<BookingCapacityLimits>;
                faqItems?: Partial<FaqItem>[];
                candleSettings?: Partial<CandleSettings>;
                customCakeAvailability?: Partial<CustomCakeAvailabilitySettings>;
              }
            | undefined;
          if (dm) {
            if (Array.isArray(dm.menuItems) && dm.menuItems.length > 0) {
              setMenuItems(normalizeMenuItemsList(dm.menuItems));
            }
            if (Array.isArray(dm.decorations) && dm.decorations.length > 0) {
              setDecorations(normalizeDecorationsList(dm.decorations));
            }
            if (Array.isArray(dm.cakeFillings) && dm.cakeFillings.length > 0) {
              setCakeFillings(dm.cakeFillings.map((f) => ({ ...f, available: f.available !== false })));
            }
            if (dm.acrylicBoxStock) {
              setAcrylicBoxStock((prev) => ({ ...prev, ...dm.acrylicBoxStock }));
            }
            if (dm.acrylicBoxPrices) {
              setAcrylicBoxPrices((prev) => ({ ...prev, ...dm.acrylicBoxPrices }));
            }
            if (dm.studioTaglines) {
              setStudioTaglines({
                ...DEFAULT_STUDIO_TAGLINES,
                ...dm.studioTaglines,
                customCakeCategories: {
                  ...DEFAULT_STUDIO_TAGLINES.customCakeCategories,
                  ...(dm.studioTaglines.customCakeCategories || {})
                },
                customCakeFlavorTaglines: {
                  ...DEFAULT_STUDIO_TAGLINES.customCakeFlavorTaglines,
                  ...(dm.studioTaglines.customCakeFlavorTaglines || {})
                }
              });
            }
            if (dm.bookingLimits) {
              setBookingLimits((prev) => ({ ...prev, ...dm.bookingLimits }));
            }
            if (Array.isArray(dm.faqItems) && dm.faqItems.length > 0) {
              setFaqItems(normalizeFaqItemsList(dm.faqItems));
            }
            if (dm.candleSettings) {
              setCandleSettings(normalizeCandleSettings(dm.candleSettings));
            }
            if (dm.customCakeAvailability) {
              setCustomCakeAvailability(normalizeCustomCakeAvailability(dm.customCakeAvailability));
            }
          }
        }
        if (active && templatesWsSnap && templatesWsSnap.exists()) {
          const dm = templatesWsSnap.data()?.dataMap as
            | Partial<Record<EmailTemplateKey, EmailTemplateConfig>>
            | undefined;
          if (dm) {
            setEmailTemplates((prev) => {
              const merged = { ...prev };
              (Object.keys(DEFAULT_EMAIL_TEMPLATES) as EmailTemplateKey[]).forEach((key) => {
                if (dm[key]) {
                  merged[key] = { ...DEFAULT_EMAIL_TEMPLATES[key], ...dm[key], status: key };
                }
              });
              localStorage.setItem('mima_email_templates', JSON.stringify(merged));
              return merged;
            });
          }
        }
      } catch {
        // Ignore missing doc on first boot
      }

      try {
        // One-time pre-publish demo customer wipe in Firestore (runs strictly once per owner workspace)
        let prepublishCleanExecuted = false;
        try {
          const cleanMarkerRef = doc(db, 'admins', uid, 'workspace', 'prepublishCleanV1');
          const cleanMarkerSnap = await getDoc(cleanMarkerRef);
          if (!cleanMarkerSnap.exists()) {
            const [oldOrdersSnap, oldTracksSnap, oldContactsSnap, oldLoyaltySnap] = await Promise.all([
              getDocs(query(collection(db, 'orders'), where('ownerUid', '==', uid))),
              getDocs(query(collection(db, 'orderTrackStates'), where('ownerUid', '==', uid))),
              getDocs(query(collection(db, 'orderContacts'), where('ownerUid', '==', uid))).catch(() => null),
              getDocs(query(collection(db, 'loyaltyProfiles'), where('ownerUid', '==', uid))).catch(() => null)
            ]);

            const phoneHashSet = new Set<string>();
            for (const d of oldOrdersSnap.docs) {
              const ord = d.data() as Order;
              if (ord?.customerPhone && normalizePhoneDigits(ord.customerPhone).length >= 7) {
                const ph = await computeClientPhoneHash(ord.customerPhone).catch(() => '');
                if (ph) phoneHashSet.add(ph);
              }
            }
            for (const d of oldLoyaltySnap?.docs || []) {
              const lp = d.data() as LoyaltyProfile;
              if (lp?.phoneHash) phoneHashSet.add(lp.phoneHash);
            }

            const deleteRefs = [
              ...oldOrdersSnap.docs.map((d) => d.ref),
              ...oldTracksSnap.docs.map((d) => d.ref),
              ...(oldContactsSnap ? oldContactsSnap.docs.map((d) => d.ref) : []),
              ...(oldLoyaltySnap ? oldLoyaltySnap.docs.map((d) => d.ref) : []),
              ...Array.from(phoneHashSet).map((ph) => doc(db, 'clientTrackIndexes', ph))
            ];

            for (let i = 0; i < deleteRefs.length; i += 400) {
              const batch = writeBatch(db);
              deleteRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
              await batch.commit();
            }

            await setDoc(cleanMarkerRef, {
              ownerUid: uid,
              key: 'prepublishCleanV1',
              items: [],
              updatedAt: serverTimestamp()
            });
            prepublishCleanExecuted = true;

            if (active) {
              setOrders([]);
              setClientOrderIds([]);
              setLoyaltyProfiles({});
              setBulkInquiries([]);
              setReminderLogs([]);
              setRemindedOrderKeys([]);
              setCurrentClient(null);
              localStorage.setItem('mima_orders', JSON.stringify([]));
              localStorage.setItem('mima_client_my_orders', JSON.stringify([]));
              localStorage.setItem('mima_loyalty_profiles', JSON.stringify({}));
              localStorage.setItem('mima_bulk_inquiries', JSON.stringify([]));
              localStorage.setItem('mima_24h_reminder_logs', JSON.stringify([]));
              localStorage.setItem('mima_24h_reminded_orders', JSON.stringify([]));
              localStorage.removeItem('mima_client_user');
            }
          }
        } catch {
          // Continue cleanly if offline; local demo cleanup already ran
        }

        if (!prepublishCleanExecuted) {
          const [ordersSnap, tracksSnap, contactsSnap] = await Promise.all([
            getDocs(query(collection(db, 'orders'), where('ownerUid', '==', uid))),
            getDocs(query(collection(db, 'orderTrackStates'), where('ownerUid', '==', uid))),
            getDocs(query(collection(db, 'orderContacts'), where('ownerUid', '==', uid))).catch(() => null)
          ]);
          if (active) {
            if (contactsSnap) {
              contactsSnap.docs.forEach((d) => {
                const c = d.data() as { orderId?: string; customerEmail?: string };
                if (c?.orderId && c?.customerEmail) {
                  orderContactEmailsRef.current.set(c.orderId, c.customerEmail);
                }
              });
            }

            const remoteOrders = ordersSnap.docs
              .map((d) => {
                const ord = d.data() as Order;
                const contactEmail = orderContactEmailsRef.current.get(ord.id);
                return !ord.customerEmail && contactEmail
                  ? { ...ord, customerEmail: contactEmail }
                  : ord;
              })
              .filter((ord) => !isDemoOrderRecord(ord));
            const existingOrderIds = new Set(remoteOrders.map((ro) => ro.id));
            const existingTrackOrderIds = new Set(
              tracksSnap.docs.map((d) => (d.data() as OrderTrackStateDoc).orderId)
            );
            const missingTracks = remoteOrders.filter(
              (ro) => !existingTrackOrderIds.has(ro.id) && normalizePhoneDigits(ro.customerPhone).length >= 7
            );
            missingTracks.forEach((ro) => {
              void syncOrderToFirestore(ro);
            });

            // Promote guest orders created via passwordless track state into /orders/{orderId} now that Owner is authenticated
            const unpromotedTracks = tracksSnap.docs
              .map((d) => d.data() as OrderTrackStateDoc)
              .filter(
                (t) =>
                  !existingOrderIds.has(t.orderId) &&
                  !DEMO_ORDER_IDS.has(t.orderId) &&
                  !DEMO_ORDER_NUMBERS.has(t.orderNumber)
              );
            const promotedOrders = unpromotedTracks.map((t) => {
              const basePromoted = hydrateOrderFromTrackState(t);
              const contactEmail = orderContactEmailsRef.current.get(basePromoted.id);
              return contactEmail
                ? { ...basePromoted, customerEmail: contactEmail }
                : basePromoted;
            });
            promotedOrders.forEach((po) => {
              void syncOrderToFirestore(po);
            });

            const combinedRemote = [...remoteOrders, ...promotedOrders];
            if (combinedRemote.length > 0) {
              setOrders((prev) => {
                const byId = new Map<string, Order>();
                prev.filter((o) => !isDemoOrderRecord(o)).forEach((o) => byId.set(o.id, o));
                combinedRemote.forEach((ro) => byId.set(ro.id, ro));
                return Array.from(byId.values()).sort((a, b) =>
                  (b.createdAt || '').localeCompare(a.createdAt || '')
                );
              });
            }
          }
        }
      } catch {
        // Local orders remain intact
      }
    };

    loadOwnerWorkspace();

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('ownerUid', '==', uid)),
      (snap) => {
        if (!active) return;
        const remoteOrders = snap.docs
          .map((d) => {
            const ord = d.data() as Order;
            const contactEmail = orderContactEmailsRef.current.get(ord.id);
            return !ord.customerEmail && contactEmail
              ? { ...ord, customerEmail: contactEmail }
              : ord;
          })
          .filter((ord) => !isDemoOrderRecord(ord));
        if (remoteOrders.length === 0) return;
        setOrders((prev) => {
          const byId = new Map<string, Order>();
          prev.filter((o) => !isDemoOrderRecord(o)).forEach((o) => byId.set(o.id, o));
          remoteOrders.forEach((ro) => byId.set(ro.id, ro));
          return Array.from(byId.values()).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const unsubContacts = onSnapshot(
      query(collection(db, 'orderContacts'), where('ownerUid', '==', uid)),
      (snap) => {
        if (!active || snap.empty) return;
        let updatedAny = false;
        snap.docs.forEach((d) => {
          const c = d.data() as { orderId?: string; customerEmail?: string };
          if (c?.orderId && c?.customerEmail) {
            orderContactEmailsRef.current.set(c.orderId, c.customerEmail);
            updatedAny = true;
          }
        });
        if (updatedAny) {
          setOrders((prev) =>
            prev.map((ord) => {
              const contactEmail = orderContactEmailsRef.current.get(ord.id);
              return !ord.customerEmail && contactEmail
                ? { ...ord, customerEmail: contactEmail }
                : ord;
            })
          );
        }
      },
      () => {
        // Ignore transient offline errors
      }
    );

    // Sync client interactions & any guest orders from orderTrackStates back into owner /orders
    const unsubTrackStates = onSnapshot(
      query(collection(db, 'orderTrackStates'), where('ownerUid', '==', uid)),
      (snap) => {
        if (!active || snap.empty) return;
        const trackDocs = snap.docs
          .map((d) => d.data() as OrderTrackStateDoc)
          .filter(
            (t) =>
              !DEMO_ORDER_IDS.has(t.orderId) &&
              !DEMO_ORDER_NUMBERS.has(t.orderNumber)
          );

        setOrders((prev) => {
          let changed = false;
          const prevIds = new Set(prev.map((o) => o.id));
          const newlyHydratedFromTrack: Order[] = [];

          trackDocs.forEach((t) => {
            if (!prevIds.has(t.orderId) && !prev.some((o) => o.orderNumber === t.orderNumber)) {
              const basePromoted = hydrateOrderFromTrackState(t);
              const contactEmail = orderContactEmailsRef.current.get(basePromoted.id);
              const promoted = contactEmail
                ? { ...basePromoted, customerEmail: contactEmail }
                : basePromoted;
              newlyHydratedFromTrack.push(promoted);
              void syncOrderToFirestore(promoted);
              changed = true;
            }
          });

          const nextOrders = prev.map((ord) => {
            const matchedTrack = trackDocs.find(
              (t) => t.orderId === ord.id || t.orderNumber === ord.orderNumber
            );
            if (!matchedTrack) return ord;

            const mergedMessages =
              (matchedTrack.messages?.length || 0) > (ord.messages?.length || 0)
                ? matchedTrack.messages
                : ord.messages;

            const clientAgreedUpgrade =
              Boolean(matchedTrack.specification?.agreedByClient) &&
              !ord.specification?.agreedByClient;

            const clientCounterDiff =
              matchedTrack.specification?.proposedPrice !== undefined &&
              matchedTrack.specification?.proposedPrice !== ord.specification?.proposedPrice;

            const mergedSpec =
              clientAgreedUpgrade || clientCounterDiff
                ? matchedTrack.specification || ord.specification
                : ord.specification;

            const clientProofUploaded =
              Boolean(matchedTrack.paymentProofUrl) &&
              matchedTrack.paymentProofUrl !== ord.paymentProofUrl;

            const clientScheduleChanged =
              Boolean(matchedTrack.paymentSchedule) &&
              JSON.stringify(matchedTrack.paymentSchedule) !== JSON.stringify(ord.paymentSchedule);

            const nextStatus: OrderStatus = clientAgreedUpgrade &&
              (ord.status === 'pending' || ord.status === 'negotiation' || ord.status === 'client_agreed')
              ? 'invoice_sent'
              : matchedTrack.status === 'payment_proof_received' &&
                clientProofUploaded &&
                ord.status !== 'completed' &&
                ord.status !== 'cancelled'
              ? 'payment_proof_received'
              : matchedTrack.status === 'payment_proof_received' &&
                ord.status !== 'payment_confirmed' &&
                ord.status !== 'in_production' &&
                ord.status !== 'completed' &&
                ord.status !== 'cancelled' &&
                ord.status !== 'payment_proof_received'
              ? 'payment_proof_received'
              : ord.status;

            const nextInvoiceGen = clientAgreedUpgrade ? true : ord.invoiceGenerated;
            const nextChannel =
              matchedTrack.dispatchChannelPreference &&
              matchedTrack.dispatchChannelPreference !== ord.dispatchChannelPreference
                ? matchedTrack.dispatchChannelPreference
                : ord.dispatchChannelPreference;
            const nextSchedule = clientScheduleChanged
              ? matchedTrack.paymentSchedule
              : ord.paymentSchedule;

            const mergedItems =
              (matchedTrack.items?.length || 0) > (ord.items?.length || 0)
                ? matchedTrack.items
                : ord.items;
            const mergedSubtotal =
              (matchedTrack.subtotal || 0) > (ord.subtotal || 0)
                ? matchedTrack.subtotal
                : ord.subtotal;
            const mergedTotal =
              (matchedTrack.total || 0) > (ord.total || 0)
                ? matchedTrack.total
                : ord.total;

            const needsSync =
              mergedItems !== ord.items ||
              mergedSubtotal !== ord.subtotal ||
              mergedTotal !== ord.total ||
              mergedMessages !== ord.messages ||
              mergedSpec !== ord.specification ||
              clientScheduleChanged ||
              clientProofUploaded ||
              nextStatus !== ord.status ||
              nextInvoiceGen !== ord.invoiceGenerated ||
              nextChannel !== ord.dispatchChannelPreference;

            if (!needsSync) return ord;

            changed = true;
            const mergedOrder: Order = {
              ...ord,
              items: mergedItems,
              subtotal: mergedSubtotal,
              total: mergedTotal,
              messages: mergedMessages,
              specification: mergedSpec,
              paymentSchedule: nextSchedule ?? undefined,
              paymentProofUrl: clientProofUploaded
                ? matchedTrack.paymentProofUrl
                : ord.paymentProofUrl,
              status: nextStatus,
              invoiceGenerated: nextInvoiceGen,
              dispatchChannelPreference: nextChannel
            };

            void setDoc(
              doc(db, 'orders', mergedOrder.id),
              {
                ...JSON.parse(
                  JSON.stringify({
                    id: mergedOrder.id,
                    ownerUid: uid,
                    customerUid: mergedOrder.customerUid,
                    orderNumber: mergedOrder.orderNumber,
                    createdAt: mergedOrder.createdAt,
                    customerName: mergedOrder.customerName.slice(0, 140),
                    customerPhone: mergedOrder.customerPhone.slice(0, 40),
                    customerEmail: mergedOrder.customerEmail?.slice(0, 200),
                    customerSocial: mergedOrder.customerSocial?.slice(0, 120),
                    customerSocialPlatform: mergedOrder.customerSocialPlatform?.slice(0, 40),
                    eventType: mergedOrder.eventType?.slice(0, 120),
                    fulfillmentMethod: mergedOrder.fulfillmentMethod,
                    deliveryAddress: mergedOrder.deliveryAddress?.slice(0, 400),
                    scheduledDate: mergedOrder.scheduledDate.slice(0, 32),
                    deliveryWindow: mergedOrder.deliveryWindow,
                    customTime: mergedOrder.customTime?.slice(0, 120),
                    items: (mergedOrder.items || []).slice(0, 100),
                    subtotal: mergedOrder.subtotal,
                    deliveryFee: mergedOrder.deliveryFee,
                    rushFee: mergedOrder.rushFee || 0,
                    total: mergedOrder.total,
                    status: mergedOrder.status,
                    isPriorityRush: Boolean(mergedOrder.isPriorityRush),
                    isExpress24h: Boolean(mergedOrder.isExpress24h),
                    dispatchRiderPhone: (mergedOrder.dispatchRiderPhone || '').slice(0, 40),
                    dispatchChannelPreference: mergedOrder.dispatchChannelPreference || 'thread',
                    courierFeeNote: mergedOrder.courierFeeNote?.slice(0, 300),
                    pickupCode: mergedOrder.pickupCode?.slice(0, 40),
                    pickupCodeUsed: Boolean(mergedOrder.pickupCodeUsed),
                    pickupVerifiedAt: mergedOrder.pickupVerifiedAt?.slice(0, 64),
                    jointWithOrderId: mergedOrder.jointWithOrderId?.slice(0, 64),
                    privateNotes: (mergedOrder.privateNotes || '').slice(0, 1500),
                    specification: mergedOrder.specification,
                    specificationGenerated: Boolean(mergedOrder.specificationGenerated),
                    invoiceGenerated: Boolean(mergedOrder.invoiceGenerated),
                    jointInvoiceGenerated: Boolean(mergedOrder.jointInvoiceGenerated),
                    messages: (mergedOrder.messages || []).slice(0, 200),
                    paymentProofUrl: mergedOrder.paymentProofUrl?.slice(0, 940000),
                    paymentConfirmedAt: mergedOrder.paymentConfirmedAt?.slice(0, 64),
                    orderCategory: mergedOrder.orderCategory || 'custom_cake',
                    paymentSchedule: mergedOrder.paymentSchedule,
                    reviewSubmitted: mergedOrder.reviewSubmitted,
                    reviewId: mergedOrder.reviewId?.slice(0, 128)
                  })
                ),
                updatedAt: serverTimestamp()
              }
            ).catch(() => {
              // Keep UI reactive if offline
            });

            return mergedOrder;
          });

          if (!changed) return prev;
          return [...newlyHydratedFromTrack, ...nextOrders].sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orderTrackStates');
      }
    );

    const unsubLoyalty = onSnapshot(
      query(collection(db, 'loyaltyProfiles'), where('ownerUid', '==', uid)),
      (snap) => {
        if (!active) return;
        setLoyaltyProfiles((prev) => {
          const next = { ...prev };
          snap.docs.forEach((d) => {
            const data = d.data() as LoyaltyProfile;
            if (data?.phoneHash) {
              next[data.phoneHash] = {
                ...data,
                updatedAt:
                  typeof data.updatedAt === 'string'
                    ? data.updatedAt
                    : new Date().toISOString()
              };
            }
          });
          localStorage.setItem('mima_loyalty_profiles', JSON.stringify(next));
          return next;
        });
      },
      () => {
        // Keep local loyalty cache if offline or rules not yet initialized
      }
    );

    return () => {
      active = false;
      unsubOrders();
      unsubContacts();
      unsubTrackStates();
      unsubLoyalty();
    };
  }, [isChefAuthenticated]);

  // Pre-compute SHA-256 phone hashes for orders so Owner Dashboard lookups are synchronous
  useEffect(() => {
    let active = true;
    const digitsList = Array.from(
      new Set(
        orders
          .map((o) => normalizePhoneDigits(o.customerPhone))
          .filter((d) => d.length >= 7)
      )
    );
    if (digitsList.length === 0) return;

    const missing = digitsList.filter((d) => !loyaltyPhoneHashes[d]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (digits) => [digits, await computeClientPhoneHash(digits)] as const)
    ).then((pairs) => {
      if (!active) return;
      setLoyaltyPhoneHashes((prev) => {
        const next = { ...prev };
        pairs.forEach(([d, hash]) => {
          next[d] = hash;
        });
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [orders, loyaltyPhoneHashes]);

  // Subscribe logged-in Client Profile to their owner-triggered Loyalty Tracker
  useEffect(() => {
    if (!currentClient?.phone) {
      setCurrentClientLoyalty(null);
      return;
    }
    const digits = normalizePhoneDigits(currentClient.phone);
    if (digits.length < 7) {
      setCurrentClientLoyalty(null);
      return;
    }

    let cancelled = false;
    let unsub: (() => void) | undefined;

    computeClientPhoneHash(digits).then((phoneHash) => {
      if (cancelled) return;
      const localCached = loyaltyProfiles[phoneHash];
      if (localCached) {
        setCurrentClientLoyalty(localCached);
      }
      unsub = onSnapshot(
        doc(db, 'loyaltyProfiles', phoneHash),
        (snap) => {
          if (cancelled) return;
          if (snap.exists()) {
            const data = snap.data() as LoyaltyProfile;
            const normalized: LoyaltyProfile = {
              ...data,
              updatedAt:
                typeof data.updatedAt === 'string'
                  ? data.updatedAt
                  : new Date().toISOString()
            };
            setCurrentClientLoyalty(normalized);
          } else {
            setCurrentClientLoyalty(loyaltyProfiles[phoneHash] || null);
          }
        },
        () => {
          if (!cancelled) {
            setCurrentClientLoyalty(loyaltyProfiles[phoneHash] || null);
          }
        }
      );
    });

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [currentClient?.phone, loyaltyProfiles]);

  const syncSettingsToFirestore = async (nextSettings: BakerySettings, nextOpen: boolean): Promise<boolean> => {
    if (!auth.currentUser) return false;
    const path = 'settings/studio';
    try {
      await setDoc(doc(db, 'settings', 'studio'), {
        bakeryName: nextSettings.bakeryName.slice(0, 120),
        tagline: nextSettings.tagline.slice(0, 200),
        bankName: nextSettings.bankName.slice(0, 120),
        accountNumber: nextSettings.accountNumber.slice(0, 40),
        accountName: nextSettings.accountName.slice(0, 140),
        whatsappNumber: nextSettings.whatsappNumber.slice(0, 40),
        instagram: (nextSettings.instagram || '').slice(0, 100),
        tiktok: (nextSettings.tiktok || '').slice(0, 100),
        facebook: (nextSettings.facebook || '').slice(0, 100),
        twitter: (nextSettings.twitter || '').slice(0, 100),
        email: (nextSettings.email || '').slice(0, 160),
        location: nextSettings.location.slice(0, 160),
        deliveryAreas: (nextSettings.deliveryAreas || '').slice(0, 200),
        isBakeryOpen: nextOpen,
        updatedAt: serverTimestamp()
      });
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Handled cleanly by caller with actionable owner toast
      }
      return false;
    }
  };

  const syncReviewsToFirestore = async (nextReviews: ReviewItem[]) => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    try {
      const approvedOnly = nextReviews.filter((r) => r.isApprovedForHome).slice(0, 200);
      await setDoc(doc(db, 'publicState', 'reviews'), {
        kind: 'reviews',
        items: approvedOnly,
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'admins', uid, 'workspace', 'reviews'), {
        ownerUid: uid,
        key: 'reviews',
        items: nextReviews.slice(0, 250),
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'publicState/reviews');
    }
  };

  const isActiveBlockedRule = (rule: BlockedSlotRule): boolean =>
    Boolean(
      rule.blockCustomCake ||
        rule.blockBakedGoods ||
        (rule.manualCustomSlotsBlocked48h || 0) > 0 ||
        (rule.manualCustomSlotsBlocked24h || 0) > 0 ||
        (rule.note && rule.note.trim()) ||
        (rule.blockedWindows && rule.blockedWindows.length > 0) ||
        (rule.blockedCustomTimes && rule.blockedCustomTimes.length > 0)
    );

  const syncBlockedSlotsToFirestore = async (nextSlots: BlockedSlotRule[]) => {
    if (!auth.currentUser || !isChefAuthenticated || authSessionRole !== 'owner') return;
    const uid = auth.currentUser.uid;
    // Normalize, prune empty rules & deduplicate strictly per YYYY-MM-DD calendar date
    const byDate = new Map<string, BlockedSlotRule>();
    nextSlots.forEach((slot) => {
      const cleanDate = (slot?.date || '').trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) && isActiveBlockedRule(slot)) {
        byDate.set(cleanDate, { ...slot, date: cleanDate });
      }
    });
    const sanitizedFull = Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 200);
    // Strip internal admin notes completely from the public storefront projection so admin blocks/notes remain invisible
    const publicSafeSlots = sanitizedFull.map(({ note: _omitted, ...rest }) => rest);
    try {
      await Promise.all([
        setDoc(doc(db, 'publicState', 'blockedSlots'), {
          kind: 'blockedSlots',
          items: publicSafeSlots,
          updatedAt: serverTimestamp()
        }),
        setDoc(doc(db, 'admins', uid, 'workspace', 'blockedSlots'), {
          ownerUid: uid,
          key: 'blockedSlots',
          items: sanitizedFull,
          updatedAt: serverTimestamp()
        })
      ]);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'publicState/blockedSlots');
    }
  };

  const syncCatalogToFirestore = async (overrides?: {
    menuItems?: MenuItem[];
    decorations?: SpecialtyDecoration[];
    cakeFillings?: CakeFilling[];
    acrylicBoxStock?: Record<string, boolean>;
    acrylicBoxPrices?: Record<string, number>;
    studioTaglines?: StudioTaglines;
    bookingLimits?: BookingCapacityLimits;
    faqItems?: FaqItem[];
    candleSettings?: CandleSettings;
    customCakeAvailability?: CustomCakeAvailabilitySettings;
  }) => {
    if (!auth.currentUser || !isChefAuthenticated || authSessionRole !== 'owner') return;
    const uid = auth.currentUser.uid;
    const sanitizedDataMap = JSON.parse(
      JSON.stringify({
        menuItems: overrides?.menuItems ?? menuItems,
        decorations: overrides?.decorations ?? decorations,
        cakeFillings: overrides?.cakeFillings ?? cakeFillings,
        acrylicBoxStock: overrides?.acrylicBoxStock ?? acrylicBoxStock,
        acrylicBoxPrices: overrides?.acrylicBoxPrices ?? acrylicBoxPrices,
        studioTaglines: overrides?.studioTaglines ?? studioTaglines,
        bookingLimits: overrides?.bookingLimits ?? bookingLimits,
        faqItems: overrides?.faqItems ?? faqItems,
        candleSettings: overrides?.candleSettings ?? candleSettings,
        customCakeAvailability: overrides?.customCakeAvailability ?? customCakeAvailability
      })
    );
    try {
      await Promise.all([
        setDoc(doc(db, 'publicState', 'catalog'), {
          kind: 'catalog',
          dataMap: sanitizedDataMap,
          updatedAt: serverTimestamp()
        }),
        setDoc(doc(db, 'admins', uid, 'workspace', 'catalog'), {
          ownerUid: uid,
          key: 'catalog',
          dataMap: sanitizedDataMap,
          updatedAt: serverTimestamp()
        })
      ]);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'publicState/catalog');
    }
  };

  const setCatalogMediaPhoto = async (mediaKey: string, dataUrl: string) => {
    const cleanKey = (mediaKey || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    if (!cleanKey || typeof dataUrl !== 'string' || dataUrl.length < 10 || dataUrl.length > 445000) {
      notify('Image file is too large even after compression. Please pick a smaller image.', 'warning');
      return;
    }

    setCatalogMedia((prev) => {
      const next = { ...prev, [cleanKey]: dataUrl };
      try {
        localStorage.setItem('mima_catalog_media', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors cleanly
      }
      return next;
    });

    if (auth.currentUser && isChefAuthenticated && authSessionRole === 'owner') {
      try {
        await setDoc(doc(db, 'catalogMedia', cleanKey), {
          key: cleanKey,
          dataUrl,
          updatedAt: serverTimestamp()
        });
        notify('Photograph saved and synced to storefront.', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `catalogMedia/${cleanKey}`);
      }
    } else {
      notify('Photograph saved locally.', 'success');
    }
  };

  const removeCatalogMediaPhoto = async (mediaKey: string) => {
    const cleanKey = (mediaKey || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    if (!cleanKey) return;

    setCatalogMedia((prev) => {
      const next = { ...prev };
      delete next[cleanKey];
      try {
        localStorage.setItem('mima_catalog_media', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });

    if (auth.currentUser && isChefAuthenticated && authSessionRole === 'owner') {
      try {
        await deleteDoc(doc(db, 'catalogMedia', cleanKey));
        notify('Photograph removed.', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `catalogMedia/${cleanKey}`);
      }
    } else {
      notify('Photograph removed.', 'info');
    }
  };

  const syncEmailTemplatesToFirestore = async (
    nextTemplates: Record<EmailTemplateKey, EmailTemplateConfig>
  ) => {
    if (!auth.currentUser || !isChefAuthenticated || authSessionRole !== 'owner') return;
    const uid = auth.currentUser.uid;
    const sanitized = JSON.parse(JSON.stringify(nextTemplates));
    try {
      await setDoc(doc(db, 'admins', uid, 'workspace', 'emailTemplates'), {
        ownerUid: uid,
        key: 'emailTemplates',
        dataMap: sanitized,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}/workspace/emailTemplates`);
    }
  };

  const syncLoyaltyProfileToFirestore = async (profile: LoyaltyProfile) => {
    if (!auth.currentUser || !isChefAuthenticated || authSessionRole !== 'owner') return;
    const ownerUid = (await resolveOwnerUid()) || auth.currentUser.uid;
    const payload: Record<string, unknown> = {
      phoneHash: profile.phoneHash,
      ownerUid,
      loyaltyEnabled: Boolean(profile.loyaltyEnabled),
      points: Math.max(0, Math.min(1000000, Math.round(Number(profile.points) || 0))),
      lifetimePoints: Math.max(0, Math.min(10000000, Math.round(Number(profile.lifetimePoints) || 0))),
      goalPoints: Math.max(50, Math.min(1000000, Math.round(Number(profile.goalPoints) || 1000))),
      rewardTitle: (profile.rewardTitle || 'Complimentary Box of 6 Cupcakes or ₦5,000 Off').slice(0, 160),
      tierName: (profile.tierName || 'Silk Whisk VIP').slice(0, 60),
      rewardsRedeemed: Math.max(0, Math.min(10000, Math.round(Number(profile.rewardsRedeemed) || 0))),
      activatedAt: (profile.activatedAt || new Date().toISOString()).slice(0, 64),
      updatedAt: serverTimestamp()
    };
    if (profile.ownerNote && profile.ownerNote.trim()) {
      payload.ownerNote = profile.ownerNote.trim().slice(0, 300);
    }
    try {
      await setDoc(doc(db, 'loyaltyProfiles', profile.phoneHash), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `loyaltyProfiles/${profile.phoneHash}`);
    }
  };

  const getLoyaltyByPhone = (phone: string): LoyaltyProfile | undefined => {
    const digits = normalizePhoneDigits(phone);
    if (digits.length < 7) return undefined;
    const hash = loyaltyPhoneHashes[digits];
    return hash ? loyaltyProfiles[hash] : undefined;
  };

  const activateCustomerLoyalty = async (
    phone: string,
    options?: {
      initialPoints?: number;
      goalPoints?: number;
      rewardTitle?: string;
      tierName?: string;
      ownerNote?: string;
    }
  ): Promise<LoyaltyProfile | null> => {
    const digits = normalizePhoneDigits(phone);
    if (digits.length < 7) {
      notify('A valid customer phone number is required to activate loyalty tracking.', 'warning');
      return null;
    }
    const phoneHash = loyaltyPhoneHashes[digits] || (await computeClientPhoneHash(digits));
    setLoyaltyPhoneHashes((prev) => ({ ...prev, [digits]: phoneHash }));

    const existing = loyaltyProfiles[phoneHash];
    const nowIso = new Date().toISOString();
    const startingPoints =
      options?.initialPoints !== undefined
        ? Math.max(0, Math.round(options.initialPoints))
        : existing?.points ?? 250;

    const nextProfile: LoyaltyProfile = {
      phoneHash,
      loyaltyEnabled: true,
      points: startingPoints,
      lifetimePoints: Math.max(existing?.lifetimePoints ?? 0, startingPoints),
      goalPoints: Math.max(50, Math.round(options?.goalPoints ?? existing?.goalPoints ?? 1000)),
      rewardTitle:
        options?.rewardTitle?.trim() ||
        existing?.rewardTitle ||
        'Complimentary Box of 6 Cupcakes or ₦5,000 Off',
      tierName: options?.tierName?.trim() || existing?.tierName || 'Silk Whisk VIP',
      rewardsRedeemed: existing?.rewardsRedeemed ?? 0,
      ownerNote:
        options?.ownerNote !== undefined
          ? options.ownerNote.trim() || undefined
          : existing?.ownerNote,
      activatedAt: existing?.activatedAt || nowIso,
      updatedAt: nowIso
    };

    setLoyaltyProfiles((prev) => {
      const next = { ...prev, [phoneHash]: nextProfile };
      localStorage.setItem('mima_loyalty_profiles', JSON.stringify(next));
      return next;
    });
    void syncLoyaltyProfileToFirestore(nextProfile);
    notify('Loyalty Points Tracker activated on this customer’s profile!', 'success');
    return nextProfile;
  };

  const toggleCustomerLoyalty = async (phone: string, enabled: boolean): Promise<void> => {
    const digits = normalizePhoneDigits(phone);
    if (digits.length < 7) return;
    const phoneHash = loyaltyPhoneHashes[digits] || (await computeClientPhoneHash(digits));
    const existing = loyaltyProfiles[phoneHash];
    if (!existing && enabled) {
      await activateCustomerLoyalty(phone);
      return;
    }
    if (!existing) return;
    const nextProfile: LoyaltyProfile = {
      ...existing,
      loyaltyEnabled: enabled,
      updatedAt: new Date().toISOString()
    };
    setLoyaltyProfiles((prev) => {
      const next = { ...prev, [phoneHash]: nextProfile };
      localStorage.setItem('mima_loyalty_profiles', JSON.stringify(next));
      return next;
    });
    void syncLoyaltyProfileToFirestore(nextProfile);
    notify(
      enabled
        ? 'Loyalty Tracker visible on customer profile.'
        : 'Loyalty Tracker paused on customer profile.',
      'info'
    );
  };

  const adjustCustomerLoyaltyPoints = async (
    phone: string,
    amount: number,
    mode: 'add' | 'set' | 'redeem',
    customPatch?: Partial<Pick<LoyaltyProfile, 'goalPoints' | 'rewardTitle' | 'tierName' | 'ownerNote'>>
  ): Promise<void> => {
    const digits = normalizePhoneDigits(phone);
    if (digits.length < 7) return;
    const phoneHash = loyaltyPhoneHashes[digits] || (await computeClientPhoneHash(digits));
    setLoyaltyPhoneHashes((prev) => ({ ...prev, [digits]: phoneHash }));
    const existing = loyaltyProfiles[phoneHash];
    const nowIso = new Date().toISOString();

    const base: LoyaltyProfile = existing || {
      phoneHash,
      loyaltyEnabled: true,
      points: 0,
      lifetimePoints: 0,
      goalPoints: 1000,
      rewardTitle: 'Complimentary Box of 6 Cupcakes or ₦5,000 Off',
      tierName: 'Silk Whisk VIP',
      rewardsRedeemed: 0,
      activatedAt: nowIso,
      updatedAt: nowIso
    };

    const nextGoal = Math.max(50, Math.round(customPatch?.goalPoints ?? base.goalPoints));
    let nextPoints = base.points;
    let nextLifetime = base.lifetimePoints;
    let nextRedeemed = base.rewardsRedeemed;

    if (mode === 'add') {
      const delta = Math.round(amount);
      nextPoints = Math.max(0, base.points + delta);
      if (delta > 0) nextLifetime = base.lifetimePoints + delta;
    } else if (mode === 'set') {
      nextPoints = Math.max(0, Math.round(amount));
      nextLifetime = Math.max(base.lifetimePoints, nextPoints);
    } else if (mode === 'redeem') {
      nextPoints = Math.max(0, base.points - nextGoal);
      nextRedeemed = base.rewardsRedeemed + 1;
    }

    const nextProfile: LoyaltyProfile = {
      ...base,
      points: nextPoints,
      lifetimePoints: nextLifetime,
      goalPoints: nextGoal,
      rewardsRedeemed: nextRedeemed,
      rewardTitle:
        customPatch?.rewardTitle !== undefined
          ? customPatch.rewardTitle.trim() || base.rewardTitle
          : base.rewardTitle,
      tierName:
        customPatch?.tierName !== undefined
          ? customPatch.tierName.trim() || base.tierName
          : base.tierName,
      ownerNote:
        customPatch?.ownerNote !== undefined
          ? customPatch.ownerNote.trim() || undefined
          : base.ownerNote,
      updatedAt: nowIso
    };

    setLoyaltyProfiles((prev) => {
      const next = { ...prev, [phoneHash]: nextProfile };
      localStorage.setItem('mima_loyalty_profiles', JSON.stringify(next));
      return next;
    });
    void syncLoyaltyProfileToFirestore(nextProfile);

    if (mode === 'redeem') {
      notify('Reward marked redeemed and progress reset for the next milestone!', 'success');
    } else if (mode === 'add') {
      notify(`Updated loyalty balance (${nextPoints.toLocaleString()} pts).`, 'success');
    } else {
      notify('Loyalty milestone & reward details saved.', 'success');
    }
  };

  const resolveOwnerUid = async (): Promise<string | null> => {
    if (ownerRegistryUid) return ownerRegistryUid;
    if (auth.currentUser?.uid) return auth.currentUser.uid;
    try {
      const regSnap = await getDoc(doc(db, 'config', 'ownerRegistry'));
      if (regSnap.exists()) {
        const uid = regSnap.data()?.ownerUid || null;
        if (uid) setOwnerRegistryUid(uid);
        return uid;
      }
    } catch {
      // Ignore read errors if offline
    }
    return null;
  };

  const notifyOwnerByEmail = async (ord: Order, isAggregated: boolean = false) => {
    try {
      const response = await fetch('/api/notify-owner-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: ord.orderNumber,
          customerName: ord.customerName,
          customerPhone: ord.customerPhone,
          customerEmail: ord.customerEmail,
          orderCategory: ord.orderCategory || 'custom_cake',
          scheduledDate: ord.scheduledDate,
          deliveryWindow: ord.deliveryWindow,
          customTime: ord.customTime,
          fulfillmentMethod: ord.fulfillmentMethod,
          deliveryAddress: ord.deliveryAddress,
          total: ord.total,
          isAggregated,
          items: (ord.items || []).map((i) => ({
            name: i.name,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            details: i.details
          }))
        })
      });
      if (response.ok) {
        const result = (await response.json()) as {
          sent?: boolean;
          mailtoUrl?: string;
        };
        setLastOrderEmailStatus({
          orderNumber: ord.orderNumber,
          sent: Boolean(result.sent),
          mailtoUrl: result.mailtoUrl
        });
      }
    } catch {
      // Never block order placement if email API is unreachable
    }
  };

  const notifyClientStatusByEmail = async (
    updatedOrder: Order,
    previousStatus: OrderStatus | undefined,
    newStatus: OrderStatus,
    options?: { silent?: boolean }
  ): Promise<boolean> => {
    const cleanEmail = updatedOrder.customerEmail?.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return false;
    }
    const tpl = emailTemplates[newStatus];
    if (tpl && tpl.enabled === false) {
      return false;
    }
    if (!isChefAuthenticated || !auth.currentUser) {
      return false;
    }
    try {
      const idToken = await getOwnerIdToken();
      if (!idToken) return false;
      const response = await fetch('/api/notify-client-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          orderNumber: updatedOrder.orderNumber,
          customerName: updatedOrder.customerName,
          customerEmail: cleanEmail,
          previousStatus,
          newStatus,
          scheduledDate: updatedOrder.scheduledDate,
          deliveryWindow: updatedOrder.deliveryWindow,
          customTime: updatedOrder.customTime,
          fulfillmentMethod: updatedOrder.fulfillmentMethod,
          deliveryFee: updatedOrder.deliveryFee,
          deliveryAddress: updatedOrder.deliveryAddress,
          pickupCode: updatedOrder.pickupCode,
          dispatchRiderPhone: updatedOrder.dispatchRiderPhone,
          total: updatedOrder.total,
          bakeryName: bakerySettings.bakeryName,
          bakeryTagline: bakerySettings.tagline,
          whatsappNumber: bakerySettings.whatsappNumber,
          location: bakerySettings.location,
          customSubject: tpl?.subject,
          customBody: tpl?.body
        })
      });
      if (!response.ok) {
        if (!options?.silent) {
          notify('Status updated, but automated client email service returned an error.', 'warning');
        }
        return false;
      }
      const result = (await response.json()) as {
        sent?: boolean;
        configured?: boolean;
        error?: string;
      };
      if (result.sent && !options?.silent) {
        notify(`Status update email sent to ${cleanEmail}.`, 'success');
      } else if (!result.sent && !options?.silent) {
        if (result.configured === false) {
          notify(
            'Order status updated, but client email could not send — add your 16-letter SMTP App Password in Email Settings.',
            'warning'
          );
        } else if (result.error) {
          notify(`Order status updated, but email delivery failed: ${result.error}`, 'warning');
        }
      }
      return Boolean(result.sent);
    } catch {
      if (!options?.silent) {
        notify('Order status updated, but client email could not be reached right now.', 'warning');
      }
      return false;
    }
  };

  const syncOrderToFirestore = async (
    ord: Order,
    isAggregationUpdate: boolean = false
  ): Promise<boolean> => {
    const targetOwnerUid = await resolveOwnerUid();
    if (!targetOwnerUid) return false;

    const activeCustomerUid =
      ord.customerUid ||
      (auth.currentUser && !isChefAuthenticated ? auth.currentUser.uid : undefined);

    const cleanPayload = JSON.parse(
      JSON.stringify({
        id: ord.id,
        ownerUid: targetOwnerUid,
        customerUid: activeCustomerUid,
        orderNumber: ord.orderNumber,
        createdAt: ord.createdAt,
        customerName: ord.customerName.slice(0, 140),
        customerPhone: ord.customerPhone.slice(0, 40),
        customerEmail: ord.customerEmail?.slice(0, 200),
        customerSocial: ord.customerSocial?.slice(0, 120),
        customerSocialPlatform: ord.customerSocialPlatform?.slice(0, 40),
        eventType: ord.eventType?.slice(0, 120),
        fulfillmentMethod: ord.fulfillmentMethod,
        deliveryAddress: ord.deliveryAddress?.slice(0, 400),
        scheduledDate: ord.scheduledDate.slice(0, 32),
        deliveryWindow: ord.deliveryWindow,
        customTime: ord.customTime?.slice(0, 120),
        timeRequestStatus: ord.timeRequestStatus,
        originalDeliveryWindow: ord.originalDeliveryWindow,
        originalCustomTime: ord.originalCustomTime?.slice(0, 120),
        originalRequestedTimeLabel: ord.originalRequestedTimeLabel?.slice(0, 160),
        proposedTimeLabel: ord.proposedTimeLabel?.slice(0, 160),
        proposedAt: ord.proposedAt?.slice(0, 64),
        proposedChannel: ord.proposedChannel,
        confirmedTimeLabel: ord.confirmedTimeLabel?.slice(0, 160),
        timeDecisionAt: ord.timeDecisionAt?.slice(0, 64),
        timeDecisionHistory: (ord.timeDecisionHistory || []).slice(0, 50),
        items: (ord.items || []).slice(0, 100),
        subtotal: ord.subtotal,
        deliveryFee: ord.deliveryFee,
        rushFee: ord.rushFee || 0,
        total: ord.total,
        status: ord.status,
        isPriorityRush: Boolean(ord.isPriorityRush),
        isExpress24h: Boolean(ord.isExpress24h),
        dispatchRiderPhone: (ord.dispatchRiderPhone || '').slice(0, 40),
        dispatchChannelPreference: ord.dispatchChannelPreference || 'thread',
        courierFeeNote: ord.courierFeeNote?.slice(0, 300),
        pickupCode: ord.pickupCode?.slice(0, 40),
        pickupCodeUsed: Boolean(ord.pickupCodeUsed),
        pickupVerifiedAt: ord.pickupVerifiedAt?.slice(0, 64),
        jointWithOrderId: ord.jointWithOrderId?.slice(0, 64),
        privateNotes: (ord.privateNotes || '').slice(0, 1500),
        specification: ord.specification,
        specificationGenerated: Boolean(ord.specificationGenerated),
        invoiceGenerated: Boolean(ord.invoiceGenerated),
        jointInvoiceGenerated: Boolean(ord.jointInvoiceGenerated),
        messages: (ord.messages || []).slice(0, 200),
        paymentProofUrl: ord.paymentProofUrl?.slice(0, 940000),
        paymentConfirmedAt: ord.paymentConfirmedAt?.slice(0, 64),
        orderCategory: ord.orderCategory || 'custom_cake',
        paymentSchedule: ord.paymentSchedule,
        reviewSubmitted: ord.reviewSubmitted,
        reviewId: ord.reviewId?.slice(0, 128)
      })
    );

    const phoneNorm = normalizePhoneDigits(ord.customerPhone);
    const hasTrackToken = phoneNorm.length >= 7;
    const tokenHash = hasTrackToken
      ? await computeOrderTrackToken(ord.orderNumber, ord.customerPhone)
      : null;
    const trackPayload = tokenHash
      ? sanitizeOrderForTrackState(ord, tokenHash, targetOwnerUid)
      : null;

    let phoneHash: string | null = null;
    let existingIdxExists = false;
    let mergedRefs: string[] = [];

    if (hasTrackToken) {
      phoneHash = await computeClientPhoneHash(ord.customerPhone);
      const normRef = normalizeOrderRef(ord.orderNumber).slice(0, 64);
      try {
        const idxSnap = await getDoc(doc(db, 'clientTrackIndexes', phoneHash));
        existingIdxExists = idxSnap.exists();
        const prevRefs = existingIdxExists ? ((idxSnap.data()?.orderRefs as string[]) || []) : [];
        mergedRefs = Array.from(new Set([normRef, ...prevRefs])).filter(Boolean).slice(0, 50);
      } catch {
        mergedRefs = [normRef];
      }
    }

    try {
      const batch = writeBatch(db);
      const isSignedInUser = Boolean(auth.currentUser);

      // Strict /orders/{orderId} rule: ALL writes require an authenticated user
      if (isSignedInUser) {
        if (isAggregationUpdate && !isChefAuthenticated) {
          batch.update(doc(db, 'orders', ord.id), {
            items: cleanPayload.items,
            subtotal: cleanPayload.subtotal,
            total: cleanPayload.total,
            messages: cleanPayload.messages,
            ...(cleanPayload.paymentProofUrl ? { paymentProofUrl: cleanPayload.paymentProofUrl } : {}),
            updatedAt: serverTimestamp()
          });
        } else {
          batch.set(doc(db, 'orders', ord.id), {
            ...cleanPayload,
            updatedAt: serverTimestamp()
          });
        }
      }

      if (tokenHash && trackPayload) {
        if (isAggregationUpdate && !isChefAuthenticated) {
          batch.update(doc(db, 'orderTrackStates', tokenHash), {
            items: trackPayload.items,
            subtotal: trackPayload.subtotal,
            total: trackPayload.total,
            messages: trackPayload.messages,
            paymentProofUrl: trackPayload.paymentProofUrl,
            updatedAt: serverTimestamp()
          });
        } else {
          batch.set(doc(db, 'orderTrackStates', tokenHash), {
            ...trackPayload,
            updatedAt: serverTimestamp()
          });
        }
      }

      const cleanContactEmail = ord.customerEmail?.trim().slice(0, 200);
      if (
        cleanContactEmail &&
        cleanContactEmail.length >= 3 &&
        (isChefAuthenticated || !isAggregationUpdate)
      ) {
        batch.set(doc(db, 'orderContacts', ord.id), {
          orderId: ord.id,
          ownerUid: targetOwnerUid,
          customerEmail: cleanContactEmail,
          updatedAt: serverTimestamp()
        });
      }

      if (phoneHash && mergedRefs.length > 0) {
        if (existingIdxExists) {
          batch.update(doc(db, 'clientTrackIndexes', phoneHash), {
            orderRefs: mergedRefs,
            updatedAt: serverTimestamp()
          });
        } else {
          batch.set(doc(db, 'clientTrackIndexes', phoneHash), {
            phoneHash,
            ownerUid: targetOwnerUid,
            orderRefs: mergedRefs,
            updatedAt: serverTimestamp()
          });
        }
      }
      await batch.commit();
      return true;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `orders/${ord.id}`);
      } catch {
        // Keep local storefront responsive
      }
      return false;
    }
  };

  const syncClientActionToTrackState = async (
    ord: Order,
    actionFields: Record<string, unknown>
  ) => {
    const phoneForToken = normalizePhoneDigits(ord.customerPhone).length >= 7
      ? ord.customerPhone
      : currentClient?.phone || '';
    if (normalizePhoneDigits(phoneForToken).length < 7) return;

    const tokenHash = await computeOrderTrackToken(ord.orderNumber, phoneForToken);
    const sanitizedFields = JSON.parse(JSON.stringify(actionFields));
    try {
      await updateDoc(doc(db, 'orderTrackStates', tokenHash), {
        ...sanitizedFields,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `orderTrackStates/${tokenHash}`);
      } catch {
        // Local UI stays responsive if offline or already completed
      }
    }
  };

  const lookupPrivateOrderFromFirebase = async (
    orderNumber: string,
    phone: string
  ): Promise<{ status: 'found' | 'not_found' | 'needs_phone' | 'offline'; order?: Order }> => {
    const normRef = normalizeOrderRef(orderNumber);
    const normPhone = normalizePhoneDigits(phone);
    if (!normRef) return { status: 'not_found' };
    if (normPhone.length < 7) return { status: 'needs_phone' };

    const tokenHash = await computeOrderTrackToken(normRef, phone);
    try {
      const snap = await getDoc(doc(db, 'orderTrackStates', tokenHash));
      if (!snap.exists()) {
        return { status: 'not_found' };
      }
      const docData = snap.data() as OrderTrackStateDoc;
      const existingLocal = getOrderById(normRef);
      const hydrated = hydrateOrderFromTrackState(docData, phone.trim(), existingLocal);
      setOrders((prev) => {
        const idx = prev.findIndex(
          (o) => o.id === hydrated.id || o.orderNumber.toUpperCase() === hydrated.orderNumber.toUpperCase()
        );
        if (idx === -1) {
          return [hydrated, ...prev];
        }
        const copy = [...prev];
        copy[idx] = hydrated;
        return copy;
      });
      recordClientOrder(hydrated.orderNumber);
      return { status: 'found', order: hydrated };
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (msg.includes('offline') || msg.includes('unavailable')) {
        return { status: 'offline' };
      }
      try {
        handleFirestoreError(error, OperationType.GET, `orderTrackStates/${tokenHash}`);
      } catch {
        // Ignore rethrow to keep UX smooth
      }
      return { status: 'not_found' };
    }
  };

  const fetchClientOrdersByPhoneFromFirebase = async (phone: string): Promise<Order[]> => {
    const normPhone = normalizePhoneDigits(phone);
    if (normPhone.length < 7) return [];

    const phoneHash = await computeClientPhoneHash(phone);
    try {
      const idxSnap = await getDoc(doc(db, 'clientTrackIndexes', phoneHash));
      if (!idxSnap.exists()) return [];

      const refs = ((idxSnap.data()?.orderRefs as string[]) || []).slice(0, 50);
      if (refs.length === 0) return [];

      const fetched = await Promise.all(
        refs.map(async (refNum) => {
          const tokenHash = await computeOrderTrackToken(refNum, phone);
          try {
            const ordSnap = await getDoc(doc(db, 'orderTrackStates', tokenHash));
            if (!ordSnap.exists()) return null;
            const docData = ordSnap.data() as OrderTrackStateDoc;
            return hydrateOrderFromTrackState(docData, phone.trim(), getOrderById(refNum));
          } catch (err) {
            try {
              handleFirestoreError(err, OperationType.GET, `orderTrackStates/${tokenHash}`);
            } catch {
              // Ignore single doc miss
            }
            return null;
          }
        })
      );

      const validOrders = fetched.filter((o): o is Order => Boolean(o));
      if (validOrders.length > 0) {
        setOrders((prev) => {
          const byNum = new Map<string, Order>();
          prev.forEach((o) => byNum.set(o.orderNumber.toUpperCase(), o));
          validOrders.forEach((vo) => byNum.set(vo.orderNumber.toUpperCase(), vo));
          return Array.from(byNum.values()).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
        });
      }
      return validOrders;
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.GET, `clientTrackIndexes/${phoneHash}`);
      } catch {
        // Keep cached orders intact if offline
      }
      return [];
    }
  };

  const subscribeOrderTrackState = (
    orderNumber: string,
    phone: string,
    onUpdate: (ord: Order) => void
  ): (() => void) => {
    const normRef = normalizeOrderRef(orderNumber);
    const normPhone = normalizePhoneDigits(phone);
    if (!normRef || normPhone.length < 7) return () => {};

    let active = true;
    let unsub: (() => void) | null = null;

    computeOrderTrackToken(normRef, phone).then((tokenHash) => {
      if (!active) return;
      unsub = onSnapshot(
        doc(db, 'orderTrackStates', tokenHash),
        (snap) => {
          if (!active || !snap.exists()) return;
          const docData = snap.data() as OrderTrackStateDoc;
          const hydrated = hydrateOrderFromTrackState(docData, phone.trim(), getOrderById(normRef));
          onUpdate(hydrated);
          setOrders((prev) => {
            const idx = prev.findIndex(
              (o) =>
                o.id === hydrated.id ||
                o.orderNumber.toUpperCase() === hydrated.orderNumber.toUpperCase()
            );
            if (idx === -1) return [hydrated, ...prev];
            const copy = [...prev];
            copy[idx] = hydrated;
            return copy;
          });
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, `orderTrackStates/${tokenHash}`);
          } catch {
            // Suppress crash on temporary offline disconnect
          }
        }
      );
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  };

  // Auto-refresh phone-verified client orders when persisted session boots
  useEffect(() => {
    if (!authReady || !currentClient?.phone) return;
    void fetchClientOrdersByPhoneFromFirebase(currentClient.phone);
  }, [authReady, currentClient?.phone]);

  const mapAuthErrorMessage = (err: unknown): { msg: string; providerDisabled?: boolean } => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return {
        providerDisabled: true,
        msg: 'Email & Password sign-in is not yet enabled in Firebase Console. Enable Email/Password under Authentication -> Sign-in method, or use Google Sign-In below.'
      };
    }
    if (code === 'auth/email-already-in-use') {
      return { msg: 'An account with this email already exists. Switch to Owner Sign In below.' };
    }
    if (code === 'auth/invalid-email') {
      return { msg: 'Please enter a valid email address.' };
    }
    if (code === 'auth/weak-password') {
      return { msg: 'Password must be at least 6 characters long.' };
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return { msg: 'Incorrect owner email or password. Please check and try again.' };
    }
    if (code === 'auth/popup-closed-by-user') {
      return { msg: 'Google sign-in popup was closed before completing.' };
    }
    return {
      msg: err instanceof Error ? err.message : 'Unable to authenticate Owner account.'
    };
  };

  const createOwnerAccount = async (email: string, password: string): Promise<boolean> => {
    if (isRegularClientLoggedIn) {
      setOwnerAuthError('Sign out of your client account before accessing Owner controls.');
      return false;
    }
    isOwnerAuthInProgressRef.current = true;
    setOwnerAuthLoading(true);
    setOwnerAuthError(null);
    setEmailProviderDisabled(false);
    try {
      const regSnap = await getDocFromServer(doc(db, 'config', 'ownerRegistry'));
      if (regSnap.exists()) {
        setOwnerExists(true);
        setOwnerRegistryUid(regSnap.data()?.ownerUid || null);
        setOwnerAuthError('An owner account has already been created. Please sign in.');
        return false;
      }

      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await cred.user.getIdTokenResult(true);
      const batch = writeBatch(db);
      batch.set(doc(db, 'config', 'ownerRegistry'), {
        ownerUid: cred.user.uid,
        createdAt: serverTimestamp()
      });
      batch.set(doc(db, 'admins', cred.user.uid), {
        uid: cred.user.uid,
        email: cred.user.email || email.trim(),
        role: 'owner',
        createdAt: serverTimestamp()
      });
      await batch.commit();

      setCustomerAuthUid(null);
      setCustomerAuthEmail(null);
      setAuthSessionRole('owner');
      setOwnerExists(true);
      setOwnerRegistryUid(cred.user.uid);
      setOwnerEmail(cred.user.email || email.trim());
      setIsChefAuthenticated(true);
      setIsAdmin(true);
      notify('Owner account created! Your dashboard is now secured.', 'success');
      return true;
    } catch (err) {
      const mapped = mapAuthErrorMessage(err);
      if (mapped.providerDisabled) setEmailProviderDisabled(true);
      setOwnerAuthError(mapped.msg);
      return false;
    } finally {
      isOwnerAuthInProgressRef.current = false;
      setOwnerAuthLoading(false);
    }
  };

  const signInOwnerWithEmail = async (email: string, password: string): Promise<boolean> => {
    if (isRegularClientLoggedIn) {
      setOwnerAuthError('Sign out of your client account before accessing Owner controls.');
      return false;
    }
    isOwnerAuthInProgressRef.current = true;
    setOwnerAuthLoading(true);
    setOwnerAuthError(null);
    setEmailProviderDisabled(false);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await cred.user.getIdTokenResult(true);
      const [adminSnap, regSnap] = await Promise.all([
        getDocFromServer(doc(db, 'admins', cred.user.uid)),
        getDocFromServer(doc(db, 'config', 'ownerRegistry'))
      ]);

      const isVerifiedPrimaryOwnerEmail =
        cred.user.email?.toLowerCase() === 'mima23om@gmail.com' &&
        cred.user.emailVerified === true;
      const isAuthorized =
        (adminSnap.exists() && adminSnap.data()?.uid === cred.user.uid) ||
        (regSnap.exists() && regSnap.data()?.ownerUid === cred.user.uid) ||
        isVerifiedPrimaryOwnerEmail;

      if (!isAuthorized) {
        if (!regSnap.exists()) {
          const batch = writeBatch(db);
          batch.set(doc(db, 'config', 'ownerRegistry'), {
            ownerUid: cred.user.uid,
            createdAt: serverTimestamp()
          });
          batch.set(doc(db, 'admins', cred.user.uid), {
            uid: cred.user.uid,
            email: cred.user.email || email.trim(),
            role: 'owner',
            createdAt: serverTimestamp()
          });
          await batch.commit();
        } else {
          await signOut(auth);
          clearAdminSessionLeakage();
          setAuthSessionRole('guest');
          setOwnerAuthError('This email does not match the registered Owner account.');
          return false;
        }
      } else if (!adminSnap.exists() && isVerifiedPrimaryOwnerEmail) {
        await setDoc(doc(db, 'admins', cred.user.uid), {
          uid: cred.user.uid,
          email: cred.user.email || email.trim(),
          role: 'owner',
          createdAt: serverTimestamp()
        });
      }

      setCustomerAuthUid(null);
      setCustomerAuthEmail(null);
      setAuthSessionRole('owner');
      setOwnerExists(true);
      setOwnerRegistryUid(regSnap.data()?.ownerUid || cred.user.uid);
      setOwnerEmail(cred.user.email || email.trim());
      setIsChefAuthenticated(true);
      setIsAdmin(true);
      notify('Welcome back, Chef Mima! Owner Dashboard unlocked.', 'success');
      return true;
    } catch (err) {
      const mapped = mapAuthErrorMessage(err);
      if (mapped.providerDisabled) setEmailProviderDisabled(true);
      setOwnerAuthError(mapped.msg);
      return false;
    } finally {
      isOwnerAuthInProgressRef.current = false;
      setOwnerAuthLoading(false);
    }
  };

  const signInOwnerWithGoogle = async (): Promise<boolean> => {
    if (isRegularClientLoggedIn) {
      setOwnerAuthError('Sign out of your client account before accessing Owner controls.');
      return false;
    }
    isOwnerAuthInProgressRef.current = true;
    setOwnerAuthLoading(true);
    setOwnerAuthError(null);
    setEmailProviderDisabled(false);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await cred.user.getIdTokenResult(true);
      const [adminSnap, regSnap] = await Promise.all([
        getDocFromServer(doc(db, 'admins', cred.user.uid)),
        getDocFromServer(doc(db, 'config', 'ownerRegistry'))
      ]);

      if (!regSnap.exists()) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'config', 'ownerRegistry'), {
          ownerUid: cred.user.uid,
          createdAt: serverTimestamp()
        });
        batch.set(doc(db, 'admins', cred.user.uid), {
          uid: cred.user.uid,
          email: cred.user.email || '',
          role: 'owner',
          createdAt: serverTimestamp()
        });
        await batch.commit();
        setOwnerExists(true);
        setOwnerRegistryUid(cred.user.uid);
      } else {
        const authorized =
          (adminSnap.exists() && adminSnap.data()?.uid === cred.user.uid) ||
          regSnap.data()?.ownerUid === cred.user.uid ||
          (cred.user.email?.toLowerCase() === 'mima23om@gmail.com' && cred.user.emailVerified);
        if (!authorized) {
          await signOut(auth);
          clearAdminSessionLeakage();
          setAuthSessionRole('guest');
          setOwnerAuthError('Access denied: This Google account is not the registered Owner.');
          return false;
        }
        if (!adminSnap.exists()) {
          await setDoc(
            doc(db, 'admins', cred.user.uid),
            {
              uid: cred.user.uid,
              email: cred.user.email || '',
              role: 'owner',
              createdAt: serverTimestamp()
            }
          );
        }
      }

      setCustomerAuthUid(null);
      setCustomerAuthEmail(null);
      setAuthSessionRole('owner');
      setOwnerEmail(cred.user.email || null);
      setIsChefAuthenticated(true);
      setIsAdmin(true);
      notify('Signed in as Owner. Dashboard unlocked!', 'success');
      return true;
    } catch (err) {
      const mapped = mapAuthErrorMessage(err);
      setOwnerAuthError(mapped.msg);
      return false;
    } finally {
      isOwnerAuthInProgressRef.current = false;
      setOwnerAuthLoading(false);
    }
  };

  const getOwnerIdToken = async (): Promise<string | null> => {
    if (!auth.currentUser || !isChefAuthenticated) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  };

  const linkOwnerPassword = async (
    password: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!auth.currentUser || !isChefAuthenticated) {
      return { success: false, message: 'Sign in as Owner first before updating your password.' };
    }
    if (password.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters long.' };
    }
    try {
      const hasPasswordProvider = auth.currentUser.providerData.some(
        (p) => p.providerId === 'password'
      );
      if (hasPasswordProvider) {
        await updatePassword(auth.currentUser, password);
        notify('Owner login password updated!', 'success');
        return { success: true, message: 'Owner login password updated!' };
      }
      const userEmail = auth.currentUser.email;
      if (!userEmail) {
        return { success: false, message: 'No owner email found on this session.' };
      }
      const cred = EmailAuthProvider.credential(userEmail, password);
      await linkWithCredential(auth.currentUser, cred);
      notify('Password linked! You can now sign in with Email & Password anytime.', 'success');
      return {
        success: true,
        message: 'Password linked! You can now sign in with either Email/Password or Google.'
      };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        return {
          success: false,
          message:
            'Enable Email/Password once in Firebase Console -> Authentication -> Sign-in method, then save here.'
        };
      }
      if (code === 'auth/requires-recent-login') {
        return {
          success: false,
          message:
            'For security, click "Lock Dashboard", unlock with Google Owner Account, then set your password right away.'
        };
      }
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Unable to save password right now.'
      };
    }
  };

  const signInCustomerWithGoogle = async (): Promise<boolean> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const check = await verifyFirebaseOwnerSession(cred.user, true);
      if (check.authorized) {
        // Even if the owner signs in here, keep client flow scoped strictly without exposing owner dashboard UI
        setAuthSessionRole('owner');
        setOwnerEmail(check.email);
        setIsChefAuthenticated(true);
        setIsAdmin(true);
        notify(`Signed in as ${cred.user.displayName || cred.user.email || 'Account'}.`, 'success');
        return true;
      }
      clearAdminSessionLeakage(cred.user.uid);
      setAuthSessionRole('client');
      setCustomerAuthUid(cred.user.uid);
      setCustomerAuthEmail(cred.user.email || null);
      notify(`Signed in as ${cred.user.displayName || cred.user.email || 'Customer'} for UID-secured orders.`, 'success');
      return true;
    } catch {
      notify('Google customer sign-in was cancelled.', 'info');
      return false;
    }
  };

  const signOutCustomer = async (): Promise<void> => {
    if (isChefAuthenticated) return;
    await signOut(auth);
    setAuthSessionRole('guest');
    setCustomerAuthUid(null);
    setCustomerAuthEmail(null);
    clearAdminSessionLeakage();
    notify('Signed out of customer Google account.', 'info');
  };

  const signOutOwner = async (): Promise<void> => {
    await signOut(auth);
    setAuthSessionRole('guest');
    setCustomerAuthUid(null);
    setCustomerAuthEmail(null);
    clearAdminSessionLeakage();
    notify('Owner Dashboard locked.', 'info');
  };

  const authenticateChef = (): boolean => false;

  const deauthenticateChef = () => {
    void signOutOwner();
  };

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('mima_menu_items', JSON.stringify(menuItems));
  }, [menuItems]);

  useEffect(() => {
    localStorage.setItem('mima_decorations', JSON.stringify(decorations));
  }, [decorations]);

  useEffect(() => {
    localStorage.setItem('mima_cake_fillings', JSON.stringify(cakeFillings));
  }, [cakeFillings]);

  useEffect(() => {
    localStorage.setItem('mima_acrylic_stock', JSON.stringify(acrylicBoxStock));
  }, [acrylicBoxStock]);

  useEffect(() => {
    localStorage.setItem('mima_acrylic_prices', JSON.stringify(acrylicBoxPrices));
  }, [acrylicBoxPrices]);

  useEffect(() => {
    localStorage.setItem('mima_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('mima_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('mima_saved_drafts', JSON.stringify(savedDrafts));
  }, [savedDrafts]);

  useEffect(() => {
    localStorage.setItem('mima_bulk_inquiries', JSON.stringify(bulkInquiries));
  }, [bulkInquiries]);

  useEffect(() => {
    localStorage.setItem('mima_reviews', JSON.stringify(reviews));
  }, [reviews]);

  useEffect(() => {
    localStorage.setItem('mima_bakery_open', JSON.stringify(isBakeryOpen));
  }, [isBakeryOpen]);

  useEffect(() => {
    localStorage.setItem('mima_bakery_settings', JSON.stringify(bakerySettings));
  }, [bakerySettings]);

  useEffect(() => {
    localStorage.setItem('mima_studio_taglines', JSON.stringify(studioTaglines));
  }, [studioTaglines]);

  useEffect(() => {
    localStorage.setItem('mima_faq_items', JSON.stringify(faqItems));
  }, [faqItems]);

  useEffect(() => {
    localStorage.setItem('mima_candle_settings', JSON.stringify(candleSettings));
  }, [candleSettings]);

  useEffect(() => {
    localStorage.setItem(
      'mima_custom_cake_availability',
      JSON.stringify(customCakeAvailability)
    );
  }, [customCakeAvailability]);

  useEffect(() => {
    localStorage.setItem('mima_blocked_slots', JSON.stringify(blockedSlots));
  }, [blockedSlots]);

  const upsertBlockedSlot = (rule: BlockedSlotRule) => {
    setBlockedSlots((prev) => {
      const filtered = prev.filter((item) => item.date !== rule.date);
      const next = !isActiveBlockedRule(rule)
        ? filtered
        : [...filtered, rule].sort((a, b) => a.date.localeCompare(b.date));
      void syncBlockedSlotsToFirestore(next);
      return next;
    });
  };

  const upsertBlockedSlotsBatch = (rules: BlockedSlotRule[]) => {
    setBlockedSlots((prev) => {
      const map = new Map<string, BlockedSlotRule>();
      prev.forEach((item) => {
        if (isActiveBlockedRule(item)) map.set(item.date, item);
      });
      rules.forEach((rule) => {
        const cleanDate = (rule.date || '').trim().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return;
        const normalizedRule = { ...rule, date: cleanDate };
        if (isActiveBlockedRule(normalizedRule)) {
          map.set(cleanDate, normalizedRule);
        } else {
          map.delete(cleanDate);
        }
      });
      const next = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
      void syncBlockedSlotsToFirestore(next);
      return next;
    });
  };

  const removeBlockedSlot = (isoDate: string) => {
    setBlockedSlots((prev) => {
      const next = prev.filter((item) => item.date !== isoDate);
      void syncBlockedSlotsToFirestore(next);
      return next;
    });
  };

  const updateBookingLimits = (next: BookingCapacityLimits) => {
    const normalized: BookingCapacityLimits = {
      bakedPreOrderDailyLimit: Math.max(1, Math.min(500, Math.round(Number(next.bakedPreOrderDailyLimit) || 30))),
      bakedDeliveryDailyLimit: Math.max(1, Math.min(500, Math.round(Number(next.bakedDeliveryDailyLimit) || 25))),
      customCake48hDailyLimit: Math.max(0, Math.min(100, Math.round(Number(next.customCake48hDailyLimit) ?? 5))),
      customCake24hDailyLimit: Math.max(0, Math.min(100, Math.round(Number(next.customCake24hDailyLimit) ?? 5)))
    };
    setBookingLimits(normalized);
    localStorage.setItem('mima_booking_limits', JSON.stringify(normalized));
    void syncCatalogToFirestore({ bookingLimits: normalized });
    notify('Booking capacity limits saved & published!', 'success');
  };

  const updateEmailTemplates = (next: Record<EmailTemplateKey, EmailTemplateConfig>) => {
    setEmailTemplates(next);
    localStorage.setItem('mima_email_templates', JSON.stringify(next));
    void syncEmailTemplatesToFirestore(next);
    notify('Customizable email templates saved!', 'success');
  };

  const updateBakerySettings = async (next: BakerySettings): Promise<void> => {
    const normalized: BakerySettings = {
      ...DEFAULT_BAKERY_SETTINGS,
      ...next,
      bakeryName: next.bakeryName.trim() || DEFAULT_BAKERY_SETTINGS.bakeryName,
      tagline: next.tagline.trim() || DEFAULT_BAKERY_SETTINGS.tagline,
      bankName: next.bankName.trim() || DEFAULT_BAKERY_SETTINGS.bankName,
      accountNumber: next.accountNumber.trim() || DEFAULT_BAKERY_SETTINGS.accountNumber,
      accountName: next.accountName.trim() || DEFAULT_BAKERY_SETTINGS.accountName,
      whatsappNumber: next.whatsappNumber.trim() || DEFAULT_BAKERY_SETTINGS.whatsappNumber,
      location: next.location.trim() || DEFAULT_BAKERY_SETTINGS.location,
      deliveryAreas: (next.deliveryAreas || '').trim()
    };
    setBakerySettings(normalized);
    localStorage.setItem('mima_bakery_settings', JSON.stringify(normalized));
    const synced = await syncSettingsToFirestore(normalized, isBakeryOpen);
    if (synced) {
      notify('Bakery studio profile, location & bank details saved live!', 'success');
    } else {
      notify('Saved on this device. Sign in with Google (mima23om@gmail.com) to publish changes to all visitors.', 'warning');
    }
  };

  useEffect(() => {
    localStorage.setItem('mima_24h_reminder_logs', JSON.stringify(reminderLogs));
  }, [reminderLogs]);

  useEffect(() => {
    localStorage.setItem('mima_24h_reminded_orders', JSON.stringify(remindedOrderKeys));
  }, [remindedOrderKeys]);

  // Automated 24-Hour Order Reminder Push Scheduler (checks immediately, every 60s, and schedules exact future timers)
  useEffect(() => {
    if (!pushRemindersEnabled) return;

    const dispatchForOrder = (ord: Order, isManualTest: boolean = false) => {
      const dedupeKey = `${ord.orderNumber}_${ord.scheduledDate}`;
      if (!isManualTest && remindedOrderKeys.includes(dedupeKey)) return;

      const hrs = getHoursUntilOrder(ord) ?? 24;
      const msg = formatReminderMessage(ord, Math.max(1, hrs));
      const browserDelivered = dispatchBrowserPushNotification(
        `${bakerySettings.bakeryName} · 24h Order Reminder`,
        msg,
        `mima-24h-${ord.orderNumber}`
      );

      notify(msg, 'info');

      const logEntry: PushReminderLog = {
        id: 'rem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        message: msg,
        sentAt: new Date().toISOString(),
        scheduledFor: `${ord.scheduledDate} (${ord.customTime || ord.deliveryWindow})`,
        browserPushDelivered: browserDelivered
      };

      setReminderLogs((prev) => [logEntry, ...prev].slice(0, 25));
      if (!isManualTest) {
        setRemindedOrderKeys((prev) => (prev.includes(dedupeKey) ? prev : [dedupeKey, ...prev]));
      }
    };

    const runCheck = () => {
      const nowMs = Date.now();
      orders.forEach((ord) => {
        if (isOrderIn24hReminderWindow(ord, nowMs)) {
          dispatchForOrder(ord, false);
        }
      });
    };

    runCheck();
    const intervalId = setInterval(runCheck, 60 * 1000);

    // Schedule precise timers for active orders whose 24h mark falls within the next 24h window
    const timers: ReturnType<typeof setTimeout>[] = [];
    const nowMs = Date.now();
    orders.forEach((ord) => {
      if (ord.status === 'completed') return;
      const targetMs = getOrderScheduledTimestamp(ord);
      if (!targetMs) return;
      const triggerAtMs = targetMs - 24 * 60 * 60 * 1000;
      const delayMs = triggerAtMs - nowMs;
      if (delayMs > 0 && delayMs <= 24 * 60 * 60 * 1000) {
        timers.push(setTimeout(() => dispatchForOrder(ord, false), delayMs));
      }
    });

    return () => {
      clearInterval(intervalId);
      timers.forEach((t) => clearTimeout(t));
    };
  }, [orders, pushRemindersEnabled, remindedOrderKeys]);

  const triggerTest24hReminder = (orderId?: string) => {
    const target =
      (orderId ? orders.find((o) => o.id === orderId || o.orderNumber === orderId) : undefined) ||
      orders.find((o) => clientOrderIds.includes(o.orderNumber) && o.status !== 'completed') ||
      orders.find((o) => o.status !== 'completed') ||
      orders[0];

    if (!target) {
      notify('Place or select an order first to preview the 24-hour reminder.', 'warning');
      return;
    }

    const hrs = getHoursUntilOrder(target);
    const previewHours = hrs && hrs > 0 ? Math.min(24, hrs) : 24;
    const msg = formatReminderMessage(target, previewHours);
    const browserDelivered = dispatchBrowserPushNotification(
      `${bakerySettings.bakeryName} · 24h Order Reminder`,
      msg,
      `mima-test-${target.orderNumber}-${Date.now()}`
    );

    notify(msg, 'info');

    const logEntry: PushReminderLog = {
      id: 'rem_' + Date.now(),
      orderId: target.id,
      orderNumber: target.orderNumber,
      message: msg,
      sentAt: new Date().toISOString(),
      scheduledFor: `${target.scheduledDate} (${target.customTime || target.deliveryWindow})`,
      browserPushDelivered: browserDelivered
    };
    setReminderLogs((prev) => [logEntry, ...prev].slice(0, 25));
  };

  const toggleBakeryOpen = () => {
    setIsBakeryOpen((prev) => {
      const next = !prev;
      void syncSettingsToFirestore(bakerySettings, next);
      return next;
    });
  };

  const addReview = (
    review: Omit<ReviewItem, 'id' | 'date' | 'isApprovedForHome'>,
    options?: { approvedForHome?: boolean }
  ) => {
    const newId = 'rev_' + Date.now();
    const showOnHome = Boolean(options?.approvedForHome);
    const newRev: ReviewItem = {
      ...review,
      id: newId,
      date: new Date().toLocaleDateString('en-GB'),
      isApprovedForHome: showOnHome
    };
    setReviews((prev) => {
      const next = [newRev, ...prev];
      void syncReviewsToFirestore(next);
      return next;
    });
    if (review.orderNumber) {
      setOrders((prev) =>
        prev.map((o) =>
          o.orderNumber === review.orderNumber ? { ...o, reviewSubmitted: true, reviewId: newId } : o
        )
      );
    }
    notify(
      showOnHome
        ? 'Review added and published to the Home screen!'
        : 'Thank you! Your review has been sent to Chef Mima for approval.',
      'success'
    );
  };

  const toggleApproveReview = (id: string) => {
    setReviews((prev) => {
      const target = prev.find((r) => r.id === id);
      const next = prev.map((r) => (r.id === id ? { ...r, isApprovedForHome: !r.isApprovedForHome } : r));
      void syncReviewsToFirestore(next);
      if (target) {
        notify(
          target.isApprovedForHome
            ? 'Review removed from the Home screen. You can add it back anytime.'
            : 'Review added back to the Home screen!',
          'info'
        );
      }
      return next;
    });
  };

  const setAllReviewsHomeVisibility = (approved: boolean) => {
    setReviews((prev) => {
      const next = prev.map((r) => ({ ...r, isApprovedForHome: approved }));
      void syncReviewsToFirestore(next);
      return next;
    });
    notify(
      approved
        ? 'All reviews added back to the Home screen!'
        : 'All reviews removed from the Home screen.',
      'info'
    );
  };

  const deleteReview = (id: string) => {
    setReviews((prev) => {
      const next = prev.filter((r) => r.id !== id);
      void syncReviewsToFirestore(next);
      return next;
    });
    notify('Review permanently deleted.', 'info');
  };

  const deleteOrder = async (orderId: string): Promise<void> => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) => {
      const next = prev.filter((o) => o.id !== orderId);
      localStorage.setItem('mima_orders', JSON.stringify(next));
      return next;
    });
    if (target?.orderNumber) {
      setClientOrderIds((prev) => prev.filter((num) => num !== target.orderNumber));
    }

    if (isChefAuthenticated && auth.currentUser) {
      try {
        await Promise.allSettled([
          deleteDoc(doc(db, 'orders', orderId)),
          deleteDoc(doc(db, 'orderContacts', orderId))
        ]);
        if (target?.orderNumber && normalizePhoneDigits(target.customerPhone).length >= 7) {
          const tokenHash = await computeOrderTrackToken(target.orderNumber, target.customerPhone);
          await deleteDoc(doc(db, 'orderTrackStates', tokenHash)).catch(() => null);
        }
      } catch (err) {
        console.error('Failed to delete order from Firestore:', err);
      }
    }
    notify(
      target ? `Order ${target.orderNumber} removed.` : 'Order removed.',
      'info'
    );
  };

  const clearAllReviews = async (): Promise<void> => {
    setReviews([]);
    localStorage.setItem('mima_reviews', JSON.stringify([]));
    if (auth.currentUser && isChefAuthenticated) {
      await syncReviewsToFirestore([]);
    }
    notify('All reviews removed from storefront and dashboard.', 'success');
  };

  const clearAllOrders = async (): Promise<void> => {
    const previousOrders = [...orders];
    setOrders([]);
    setClientOrderIds([]);
    setReminderLogs([]);
    setRemindedOrderKeys([]);
    setLoyaltyProfiles({});
    setBulkInquiries([]);
    setCurrentClient(null);
    setActiveOrderSearch('');
    localStorage.setItem('mima_orders', JSON.stringify([]));
    localStorage.setItem('mima_client_my_orders', JSON.stringify([]));
    localStorage.setItem('mima_24h_reminder_logs', JSON.stringify([]));
    localStorage.setItem('mima_24h_reminded_orders', JSON.stringify([]));
    localStorage.setItem('mima_loyalty_profiles', JSON.stringify({}));
    localStorage.setItem('mima_bulk_inquiries', JSON.stringify([]));
    localStorage.removeItem('mima_client_user');

    if (auth.currentUser && isChefAuthenticated) {
      const uid = auth.currentUser.uid;
      try {
        const [ordersSnap, tracksSnap, contactsSnap, loyaltySnap] = await Promise.all([
          getDocs(query(collection(db, 'orders'), where('ownerUid', '==', uid))),
          getDocs(query(collection(db, 'orderTrackStates'), where('ownerUid', '==', uid))),
          getDocs(query(collection(db, 'orderContacts'), where('ownerUid', '==', uid))).catch(() => null),
          getDocs(query(collection(db, 'loyaltyProfiles'), where('ownerUid', '==', uid))).catch(() => null)
        ]);
        const phoneHashSet = new Set<string>();
        for (const o of previousOrders) {
          if (o?.customerPhone && normalizePhoneDigits(o.customerPhone).length >= 7) {
            const ph = await computeClientPhoneHash(o.customerPhone).catch(() => '');
            if (ph) phoneHashSet.add(ph);
          }
        }
        for (const d of ordersSnap.docs) {
          const ord = d.data() as Order;
          if (ord?.customerPhone && normalizePhoneDigits(ord.customerPhone).length >= 7) {
            const ph = await computeClientPhoneHash(ord.customerPhone).catch(() => '');
            if (ph) phoneHashSet.add(ph);
          }
        }
        for (const d of loyaltySnap?.docs || []) {
          const lp = d.data() as LoyaltyProfile;
          if (lp?.phoneHash) phoneHashSet.add(lp.phoneHash);
        }

        const refs = [
          ...ordersSnap.docs.map((d) => d.ref),
          ...tracksSnap.docs.map((d) => d.ref),
          ...(contactsSnap ? contactsSnap.docs.map((d) => d.ref) : []),
          ...(loyaltySnap ? loyaltySnap.docs.map((d) => d.ref) : []),
          ...Array.from(phoneHashSet).map((ph) => doc(db, 'clientTrackIndexes', ph))
        ];
        for (let i = 0; i < refs.length; i += 400) {
          const batch = writeBatch(db);
          refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
          await batch.commit();
        }
      } catch {
        // Keep local orders wiped even if offline
      }
    }
    notify('All orders and customer records have been cleared.', 'success');
  };

  // Cart operations (respects bakery open state AND daily 30-order baked goods auto-block)
  const addToCart = (item: Omit<CartItem, 'id'>) => {
    const guard = canAcceptOrder(
      isBakeryOpen,
      item.type === 'menu_item' ? 'baked_goods_cart' : 'custom_cake'
    );
    if (!guard.allowed) {
      notify(guard.reason!, 'warning');
      return;
    }
    const todayCounts = getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits);
    if (item.type === 'menu_item' && todayCounts.isBakedGoodsIntakeBlocked) {
      notify(getBakedGoodsMaxedOutMessage(), 'warning');
      return;
    }
    if (item.type === 'custom_cake' && todayCounts.isCustomCakeIntakeBlocked) {
      notify(CUSTOM_CAKE_FILLED_MSG, 'warning');
      return;
    }
    setCart((prev) => {
      // Check if item exists (only for menu items with exact same details)
      if (item.type === 'menu_item') {
        const existingIdx = prev.findIndex(
          (i) => i.name === item.name && i.details === item.details && i.unitPrice === item.unitPrice
        );
        if (existingIdx !== -1) {
          const updated = [...prev];
          updated[existingIdx].quantity += item.quantity;
          return updated;
        }
      }
      return [...prev, { ...item, id: 'cart_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7) }];
    });
  };

  const reorderFromOrder = (
    orderId: string
  ): { success: boolean; message: string; hasCustomCake?: boolean } => {
    const targetOrder = orders.find((o) => o.id === orderId || o.orderNumber === orderId);
    if (!targetOrder) {
      return { success: false, message: 'Order not found.' };
    }

    const bakedItems = targetOrder.items.filter((i) => i.type !== 'custom_cake');
    const hasCustomCake = targetOrder.items.some((i) => i.type === 'custom_cake');

    if (bakedItems.length === 0 && hasCustomCake) {
      return {
        success: false,
        hasCustomCake: true,
        message: 'Custom cake enquiries are tailored per event in the Custom Cake Studio.'
      };
    }

    const guard = canAcceptOrder(isBakeryOpen, 'baked_goods_cart');
    if (!guard.allowed) {
      notify(guard.reason!, 'warning');
      return { success: false, message: guard.reason! };
    }
    if (getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits).isBakedGoodsIntakeBlocked) {
      const msg = getBakedGoodsMaxedOutMessage();
      notify(msg, 'warning');
      return { success: false, message: msg };
    }

    let addedCount = 0;
    const skippedItems: string[] = [];

    bakedItems.forEach((item) => {
      const matchedMenu = menuItems.find(
        (m) => m.name.toLowerCase() === item.name.toLowerCase() || m.category.toLowerCase() === item.category.toLowerCase()
      );
      if (matchedMenu && (!matchedMenu.available || matchedMenu.availability === false)) {
        skippedItems.push(item.name);
        return;
      }

      addToCart({
        type: 'menu_item',
        name: item.name,
        category: item.category,
        details: item.details,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        inspoImageUrl: item.inspoImageUrl,
        inspoImageUrls: item.inspoImageUrls
      });
      addedCount += 1;
    });

    if (addedCount === 0) {
      const msg =
        skippedItems.length > 0
          ? `Cannot re-order: ${skippedItems.join(', ')} currently out of stock.`
          : 'No eligible standard baked goods found to re-order.';
      notify(msg, 'warning');
      return { success: false, message: msg };
    }

    const summaryMsg =
      skippedItems.length > 0
        ? `Added ${addedCount} item(s) from ${targetOrder.orderNumber} to basket. Skipped out-of-stock: ${skippedItems.join(', ')}.`
        : hasCustomCake
        ? `Added baked goods from ${targetOrder.orderNumber} to your basket! Use Joint Order at checkout to pair a custom cake.`
        : `Re-ordered ${addedCount} item(s) from ${targetOrder.orderNumber} into your basket!`;
    notify(summaryMsg, 'success');
    return { success: true, message: summaryMsg, hasCustomCake };
  };

  const updateCartQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const hasCustomCakeInCart = cart.some((item) => item.type === 'custom_cake');

  // Draft operations
  const saveDraft = (config: CustomCakeConfig) => {
    setSavedDrafts((prev) => [config, ...prev]);
  };

  const removeDraft = (index: number) => {
    setSavedDrafts((prev) => prev.filter((_, i) => i !== index));
  };

  // Order operations for standard baked goods (aggregates into 1 single Firestore order object per client + date)
  const createOrder = (orderData: Partial<Order>): Order | null => {
    const guard = canAcceptOrder(isBakeryOpen, 'baked_goods');
    if (!guard.allowed) {
      notify(guard.reason!, 'warning');
      return null;
    }
    if (getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits).isBakedGoodsIntakeBlocked) {
      notify(getBakedGoodsMaxedOutMessage(), 'warning');
      return null;
    }
    if (!orderData.paymentProofUrl) {
      notify('Baked goods orders require proof of payment! Please upload your transfer screenshot to complete your order.', 'warning');
      return null;
    }
    const scheduledDate = orderData.scheduledDate || toLocalIsoDate(new Date(Date.now() + 86400000));
    const slotCheck = checkDateAvailability({
      isoDate: scheduledDate,
      category: 'baked_goods',
      fulfillmentMethod: orderData.fulfillmentMethod || 'delivery',
      orders,
      blockedSlots,
      deliveryWindow: orderData.deliveryWindow || 'midday',
      customTime: orderData.customTime,
      limits: bookingLimits
    });
    if (!slotCheck.available) {
      notify(slotCheck.reason || 'Selected date/time is unavailable.', 'warning');
      return null;
    }

    const incomingItems = orderData.items || [...cart];
    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderNumber = `ORD-${Math.floor(1000 + Math.random() * 9000)}${randomHex.slice(0, 2)}`;
    const newId = 'ord_' + Date.now();

    const subtotal =
      orderData.subtotal !== undefined
        ? orderData.subtotal
        : incomingItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const total = subtotal + (orderData.deliveryFee || 0);
    const fulfillment = orderData.fulfillmentMethod || 'delivery';
    const pickupCode = fulfillment === 'pickup' ? `PICKUP-${Math.floor(1000 + Math.random() * 9000)}` : undefined;
    const hasProof = Boolean(orderData.paymentProofUrl);
    const reqWindow = orderData.deliveryWindow || 'midday';
    const reqCustomTime = orderData.customTime;
    const reqTimeLabel = formatOrderRequestedTimeLabel({
      deliveryWindow: reqWindow,
      customTime: reqCustomTime
    });
    const nowIso = new Date().toISOString();

    const newOrder: Order = {
      id: newId,
      orderNumber,
      customerUid: customerAuthUid || undefined,
      createdAt: nowIso,
      customerName: orderData.customerName || 'Valued Guest',
      customerPhone: orderData.customerPhone || '',
      customerEmail: orderData.customerEmail,
      customerSocial: orderData.customerSocial,
      customerSocialPlatform: orderData.customerSocialPlatform,
      eventType: orderData.eventType || 'Pre-order Bakehouse',
      fulfillmentMethod: fulfillment,
      deliveryAddress: orderData.deliveryAddress || '',
      scheduledDate,
      deliveryWindow: reqWindow,
      customTime: reqCustomTime,
      timeRequestStatus: 'pending',
      originalDeliveryWindow: reqWindow,
      originalCustomTime: reqCustomTime,
      originalRequestedTimeLabel: reqTimeLabel,
      timeDecisionHistory: [
        {
          id: 'td_req_' + Date.now(),
          action: 'requested',
          timeLabel: reqTimeLabel,
          actor: 'client',
          timestamp: nowIso
        }
      ],
      items: incomingItems,
      subtotal,
      deliveryFee: orderData.deliveryFee || 0,
      rushFee: 0,
      total,
      status: hasProof ? 'payment_proof_received' : 'pending',
      isPriorityRush: false,
      isExpress24h: false,
      specificationGenerated: false,
      invoiceGenerated: false,
      orderCategory: 'baked_goods',
      paymentSchedule: {
        planType: 'full_100',
        initialPercent: 100,
        finalPercent: 0,
        depositAmount: total,
        balanceDue: 0,
        initialPaid: false,
        finalPaid: false,
        activeInvoiceStage: 'full'
      },
      pickupCode,
      paymentProofUrl: orderData.paymentProofUrl,
      dispatchChannelPreference: orderData.dispatchChannelPreference || 'thread',
      messages: [
        {
          id: 'msg_welcome_' + Date.now(),
          sender: 'baker',
          senderName: 'Chef Mima',
          text: `Thank you for your pre-order and payment screenshot! Chef Mima is confirming your receipt before kitchen prep begins.${pickupCode ? ` Pickup Verification Code: ${pickupCode}` : ''}`,
          timestamp: new Date().toISOString()
        }
      ]
    };

    setOrders((prev) => [newOrder, ...prev]);
    void syncOrderToFirestore(newOrder, false).then((written) => {
      if (written) void notifyOwnerByEmail(newOrder, false);
    });
    recordClientOrder(orderNumber);
    syncClientOnOrder(newOrder.customerName, newOrder.customerPhone, newOrder.customerEmail);
    clearCart();
    setActiveOrderSearch(orderNumber);
    notify(`Order ${orderNumber} placed successfully!`, 'success');
    return newOrder;
  };

  // Direct Custom Cake Order (₦0 Upfront - Sole Chef Pricing via Specification)
  const createCustomCakeOrder = (orderData: Partial<Order>): Order | null => {
    const guard = canAcceptOrder(isBakeryOpen, 'custom_cake');
    if (!guard.allowed) {
      notify(guard.reason!, 'warning');
      return null;
    }
    if (getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits).isCustomCakeIntakeBlocked) {
      notify(CUSTOM_CAKE_FILLED_MSG, 'warning');
      return null;
    }
    const scheduledDate = orderData.scheduledDate || toLocalIsoDate(new Date(Date.now() + 86400000 * 2));
    const targetTime = new Date(`${scheduledDate}T12:00:00`).getTime();
    const nowTime = Date.now();
    const diffHours = (targetTime - nowTime) / (1000 * 60 * 60);
    const isRush =
      orderData.isExpress24h !== undefined
        ? Boolean(orderData.isExpress24h)
        : orderData.isPriorityRush !== undefined
        ? Boolean(orderData.isPriorityRush)
        : diffHours < 36;

    const slotCheck = checkDateAvailability({
      isoDate: scheduledDate,
      category: 'custom_cake',
      fulfillmentMethod: orderData.fulfillmentMethod || 'delivery',
      orders,
      blockedSlots,
      deliveryWindow: orderData.deliveryWindow || 'midday',
      customTime: orderData.customTime,
      leadTime: isRush ? 'express' : 'standard',
      limits: bookingLimits
    });
    if (!slotCheck.available) {
      notify(slotCheck.reason || CUSTOM_CAKE_FILLED_MSG, 'warning');
      return null;
    }

    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderNumber = `MIMA-${Math.floor(1000 + Math.random() * 9000)}${randomHex.slice(0, 2)}`;
    const newId = 'ord_' + Date.now();
    const reqWindow = orderData.deliveryWindow || 'midday';
    const reqCustomTime = orderData.customTime;
    const reqTimeLabel = formatOrderRequestedTimeLabel({
      deliveryWindow: reqWindow,
      customTime: reqCustomTime
    });
    const nowIso = new Date().toISOString();

    // Custom cake requests start at ₦0 upfront; Chef Mima is the sole authority who prices the specification
    const newOrder: Order = {
      id: newId,
      orderNumber,
      customerUid: customerAuthUid || undefined,
      createdAt: nowIso,
      customerName: orderData.customerName || 'Valued Guest',
      customerPhone: orderData.customerPhone || '',
      customerEmail: orderData.customerEmail,
      customerSocial: orderData.customerSocial,
      customerSocialPlatform: orderData.customerSocialPlatform || 'Instagram',
      eventType: orderData.eventType || 'Celebration',
      fulfillmentMethod: orderData.fulfillmentMethod || 'delivery',
      deliveryAddress: orderData.deliveryAddress || '',
      scheduledDate,
      deliveryWindow: reqWindow,
      customTime: reqCustomTime,
      timeRequestStatus: 'pending',
      originalDeliveryWindow: reqWindow,
      originalCustomTime: reqCustomTime,
      originalRequestedTimeLabel: reqTimeLabel,
      timeDecisionHistory: [
        {
          id: 'td_req_' + Date.now(),
          action: 'requested',
          timeLabel: reqTimeLabel,
          actor: 'client',
          timestamp: nowIso
        }
      ],
      items: orderData.items || [],
      subtotal: 0,
      deliveryFee: 0,
      rushFee: 0,
      total: 0,
      status: 'pending',
      isPriorityRush: isRush,
      isExpress24h: isRush,
      specificationGenerated: false,
      invoiceGenerated: false,
      orderCategory: 'custom_cake',
      dispatchChannelPreference: orderData.dispatchChannelPreference || 'thread',
      messages: [
        {
          id: 'msg_welcome_' + Date.now(),
          sender: 'baker',
          senderName: 'Chef Mima',
          text: `Welcome buttercup 🤍! We’ve received your custom cake request.\n\nChef Mima will review your bespoke design, cake dimensions, sponge layers, flavours and fillings, and get back to you in a short while with your official itemised cake specification and quotation.\n\nChef Mima\nMima’s Pantry & Bake Studio`,
          timestamp: new Date().toISOString()
        }
      ]
    };

    setOrders((prev) => [newOrder, ...prev]);
    void syncOrderToFirestore(newOrder).then((written) => {
      if (written) void notifyOwnerByEmail(newOrder, false);
    });
    recordClientOrder(orderNumber);
    syncClientOnOrder(newOrder.customerName, newOrder.customerPhone, newOrder.customerEmail);
    setActiveOrderSearch(orderNumber);
    return newOrder;
  };

  // JOINT ORDER: Pre-order baked goods AND custom cake in one unified order
  const createJointOrder = (orderData: Partial<Order>, customCakeConfig: CustomCakeConfig): Order | null => {
    const guard = canAcceptOrder(isBakeryOpen, 'joint');
    if (!guard.allowed) {
      notify(guard.reason!, 'warning');
      return null;
    }
    const todayCounts = getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits);
    if (todayCounts.isCustomCakeIntakeBlocked) {
      notify(CUSTOM_CAKE_FILLED_MSG, 'warning');
      return null;
    }
    if (todayCounts.isBakedGoodsIntakeBlocked) {
      notify(getBakedGoodsMaxedOutMessage(), 'warning');
      return null;
    }
    const scheduledDate = orderData.scheduledDate || toLocalIsoDate(new Date(Date.now() + 86400000 * 2));
    const slotCheck = checkDateAvailability({
      isoDate: scheduledDate,
      category: 'joint',
      fulfillmentMethod: orderData.fulfillmentMethod || 'delivery',
      orders,
      blockedSlots,
      deliveryWindow: orderData.deliveryWindow || 'midday',
      customTime: orderData.customTime,
      leadTime: orderData.isPriorityRush ? 'express' : 'standard',
      limits: bookingLimits
    });
    if (!slotCheck.available) {
      notify(slotCheck.reason || 'Selected date/time is unavailable.', 'warning');
      return null;
    }

    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderNumber = `MIMA-JOINT-${Math.floor(1000 + Math.random() * 9000)}${randomHex.slice(0, 2)}`;
    const newId = 'ord_' + Date.now();

    const bakedGoodsItems = [...cart];
    const bakedGoodsSubtotal = bakedGoodsItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

    const fulfillment = orderData.fulfillmentMethod || 'delivery';
    const pickupCode = fulfillment === 'pickup' ? `PICKUP-${Math.floor(1000 + Math.random() * 9000)}` : undefined;

    const dimensionText =
      customCakeConfig.shape === 'rectangle' && customCakeConfig.rectWidth && customCakeConfig.rectLength
        ? `${customCakeConfig.rectWidth} × ${customCakeConfig.rectLength}" (Width × Length)`
        : `${customCakeConfig.inches}"`;

    const extraHalfFillingLabel =
      (customCakeConfig.cakeType === 'layered' || customCakeConfig.cakeType === 'tiered') &&
      customCakeConfig.layers >= 4 &&
      customCakeConfig.extraHalfFilling
        ? `${
            cakeFillings.find((f) => f.id === customCakeConfig.extraHalfFilling)?.name ||
            customCakeConfig.extraHalfFilling
          } (Half Filling · Half Price)`
        : '';

    const fillingLabels = [
      ...(customCakeConfig.fillings || [])
        .map((fId) => cakeFillings.find((f) => f.id === fId)?.name || fId)
        .filter(Boolean),
      ...(extraHalfFillingLabel ? [extraHalfFillingLabel] : [])
    ];

    const hasJointAcrylicBox = customCakeConfig.decorations?.includes('decor_acrylic_box');
    const maxJointBoxDim =
      customCakeConfig.shape === 'rectangle' && customCakeConfig.rectWidth && customCakeConfig.rectLength
        ? Math.max(customCakeConfig.rectWidth, customCakeConfig.rectLength)
        : customCakeConfig.inches;
    const jointAcrylicKey =
      customCakeConfig.cakeType === 'bento'
        ? `Bento ${customCakeConfig.inches === 5 ? '5" Box' : '4" Mini Box'}`
        : customCakeConfig.cakeType === 'bento_combo'
        ? 'Bento + Cupcakes Combo'
        : `Round / Square ${Math.min(10, maxJointBoxDim)}"`;
    const jointAcrylicPrice = acrylicBoxPrices[jointAcrylicKey] ?? 4500;

    const cakeTypeLabel =
      customCakeConfig.cakeType === 'bento'
        ? 'Bento Cake'
        : customCakeConfig.cakeType === 'bento_combo'
        ? `Bento Cake Combo (+${customCakeConfig.bentoCupcakesCount || 4} Cupcakes)`
        : customCakeConfig.cakeType === 'tiered'
        ? `${customCakeConfig.tiersCount || 2}-Tier Celebration Cake`
        : `${customCakeConfig.shape.toUpperCase()} Layered Cake`;

    const cupcakeBreakdown = customCakeConfig.bentoCupcakeFlavorCounts
      ? Object.entries(customCakeConfig.bentoCupcakeFlavorCounts)
          .filter(([, count]) => count > 0)
          .map(([flv, count]) => `${count}× ${flv}`)
      : [];

    const otherJointDecorNames = (customCakeConfig.decorations || [])
      .filter((dId) => dId !== 'decor_acrylic_box')
      .map((dId) => decorations.find((d) => d.id === dId)?.name || dId);

    const candleSummaryText =
      customCakeConfig.decorations?.includes('decor_candles') && customCakeConfig.candleSelection
        ? formatCandleSelectionSummary(customCakeConfig.candleSelection)
        : '';
    const jointInspoCount =
      customCakeConfig.inspoPhotoUrls?.length || (customCakeConfig.inspoPhotoUrl ? 1 : 0);

    const customCakeDetails = [
      `${cakeTypeLabel} · Shape: ${customCakeConfig.shape.toUpperCase()} · Size: ${dimensionText} · ${customCakeConfig.layers} Layers`,
      `Sponges: ${customCakeConfig.flavors.join(', ')}`,
      ...(cupcakeBreakdown.length > 0
        ? [`Combo Cupcakes (${customCakeConfig.bentoCupcakesCount || 4} pcs): ${cupcakeBreakdown.join(', ')}`]
        : []),
      ...(fillingLabels.length > 0 ? [`Fillings: ${fillingLabels.join(', ')}`] : []),
      `Frosting: ${customCakeConfig.frostingType}`,
      ...(() => {
        const plainJointColors = formatPlainColorPalette(
          customCakeConfig.customColorsDescription,
          customCakeConfig.colorPaletteDescription,
          customCakeConfig.selectedColors,
          customCakeConfig.frostingColor
        );
        return plainJointColors ? [`Colours: ${plainJointColors}`] : [];
      })(),
      ...(otherJointDecorNames.length > 0
        ? [`Specialty finishes: ${otherJointDecorNames.join(', ')}`]
        : []),
      ...(candleSummaryText ? [`Celebration Candles: ${candleSummaryText}`] : []),
      ...(hasJointAcrylicBox
        ? [`Specialty Packaging: Sturdy Clear Acrylic Cake Box (${jointAcrylicKey} · ₦${jointAcrylicPrice.toLocaleString()})`]
        : []),
      ...(customCakeConfig.isBakerFreestyle ? ['Design Mode: Baker Freestyle authorized'] : []),
      ...(customCakeConfig.messageOnCake?.trim()
        ? [`Lettering: "${customCakeConfig.messageOnCake.trim()}"`]
        : []),
      ...(jointInspoCount > 0
        ? [`Inspiration photo${jointInspoCount > 1 ? `s (${jointInspoCount})` : ''} attached`]
        : []),
      '(Price to be specified by Chef Mima on joint specification sheet)'
    ].join('\n');

    const customCakeItem: CartItem = {
      id: 'cart_joint_cake_' + Date.now(),
      type: 'custom_cake',
      name: `Custom ${cakeTypeLabel} (${dimensionText} × ${customCakeConfig.layers} Layers)`,
      category: 'Custom Cake',
      details: customCakeDetails,
      quantity: 1,
      unitPrice: 0,
      inspoImageUrl: customCakeConfig.inspoPhotoUrls?.[0] || customCakeConfig.inspoPhotoUrl,
      inspoImageUrls: customCakeConfig.inspoPhotoUrls,
      customCakeConfig
    };

    const combinedItems = [...bakedGoodsItems, customCakeItem];

    const reqWindow = orderData.deliveryWindow || 'midday';
    const reqCustomTime = orderData.customTime;
    const reqTimeLabel = formatOrderRequestedTimeLabel({
      deliveryWindow: reqWindow,
      customTime: reqCustomTime
    });
    const nowIso = new Date().toISOString();

    const newOrder: Order = {
      id: newId,
      orderNumber,
      customerUid: customerAuthUid || undefined,
      createdAt: nowIso,
      customerName: orderData.customerName || 'Valued Guest',
      customerPhone: orderData.customerPhone || '',
      customerEmail: orderData.customerEmail,
      customerSocial: orderData.customerSocial,
      customerSocialPlatform: orderData.customerSocialPlatform || 'Instagram',
      eventType: orderData.eventType || 'Celebration Feast',
      fulfillmentMethod: fulfillment,
      deliveryAddress: orderData.deliveryAddress || '',
      scheduledDate,
      deliveryWindow: reqWindow,
      customTime: reqCustomTime,
      timeRequestStatus: 'pending',
      originalDeliveryWindow: reqWindow,
      originalCustomTime: reqCustomTime,
      originalRequestedTimeLabel: reqTimeLabel,
      timeDecisionHistory: [
        {
          id: 'td_req_' + Date.now(),
          action: 'requested',
          timeLabel: reqTimeLabel,
          actor: 'client',
          timestamp: nowIso
        }
      ],
      items: combinedItems,
      subtotal: bakedGoodsSubtotal,
      deliveryFee: orderData.deliveryFee || 0,
      rushFee: 0,
      total: bakedGoodsSubtotal + (orderData.deliveryFee || 0),
      status: 'pending',
      isPriorityRush: false,
      isExpress24h: false,
      specificationGenerated: false,
      invoiceGenerated: false,
      orderCategory: 'joint',
      pickupCode,
      dispatchChannelPreference: orderData.dispatchChannelPreference || 'thread',
      messages: [
        {
          id: 'msg_welcome_' + Date.now(),
          sender: 'baker',
          senderName: 'Chef Mima',
          text: `Welcome buttercup 🤍! We’ve received your Joint Order for oven-fresh treats (₦${bakedGoodsSubtotal.toLocaleString()}) and your custom cake request.\n\nChef Mima will review your bespoke design, cake dimensions, sponge layers, flavours and fillings alongside your baked goods pre-order, and get back to you in a short while with your official itemised specification and quotation.\n\nChef Mima\nMima’s Pantry & Bake Studio`,
          timestamp: new Date().toISOString()
        }
      ]
    };

    setOrders((prev) => [newOrder, ...prev]);
    void syncOrderToFirestore(newOrder).then((written) => {
      if (written) void notifyOwnerByEmail(newOrder, false);
    });
    recordClientOrder(orderNumber);
    syncClientOnOrder(newOrder.customerName, newOrder.customerPhone, newOrder.customerEmail);
    clearCart();
    setActiveOrderSearch(orderNumber);
    notify(`Joint Order ${orderNumber} created! Track in your order thread.`, 'success');
    return newOrder;
  };

  const getOrderById = (orderIdOrNumber: string): Order | undefined => {
    const clean = orderIdOrNumber.trim().toUpperCase();
    return orders.find(
      (o) => o.id === orderIdOrNumber || o.orderNumber.toUpperCase() === clean
    );
  };

  const updateOrderStatus = (
    orderId: string,
    status: OrderStatus,
    extras?: {
      deliveryFee?: number;
      dispatchRiderPhone?: string;
      courierFeeNote?: string;
      privateNotes?: string;
      customerEmail?: string;
      specificationLines?: OrderSpecification['lineItems'];
      specificationTotal?: number;
      specificationNotes?: string;
    }
  ) => {
    const targetOrd = orders.find((o) => o.id === orderId);
    if (!targetOrd) return;

    const previousStatus = targetOrd.status;
    const hasSpecEdit =
      extras?.specificationLines !== undefined && extras?.specificationTotal !== undefined;
    const nextSubtotal = hasSpecEdit ? Math.max(0, extras!.specificationTotal!) : targetOrd.subtotal;
    const nextDeliveryFee =
      extras?.deliveryFee !== undefined ? Math.max(0, extras.deliveryFee) : targetOrd.deliveryFee;
    const updatedTotal = nextSubtotal + (targetOrd.rushFee || 0) + nextDeliveryFee;

    const nextSpec: OrderSpecification | undefined = hasSpecEdit
      ? {
          ...(targetOrd.specification || {
            id: 'spec_' + Date.now(),
            orderId,
            createdAt: new Date().toISOString(),
            agreedByClient: false
          }),
          lineItems: extras!.specificationLines!,
          totalAmount: nextSubtotal,
          ...(extras?.specificationNotes !== undefined
            ? { clientNotes: extras.specificationNotes }
            : {}),
          updatedAt: new Date().toISOString()
        }
      : targetOrd.specification;

    const preUpdatedOrd: Order = {
      ...targetOrd,
      status,
      subtotal: nextSubtotal,
      ...(nextSpec ? { specification: nextSpec } : {}),
      ...(status === 'payment_confirmed' && !targetOrd.paymentConfirmedAt
        ? { paymentConfirmedAt: new Date().toISOString(), invoiceGenerated: true }
        : {}),
      ...(extras?.deliveryFee !== undefined ? { deliveryFee: nextDeliveryFee } : {}),
      ...(extras?.dispatchRiderPhone !== undefined
        ? { dispatchRiderPhone: extras.dispatchRiderPhone }
        : {}),
      ...(extras?.courierFeeNote !== undefined
        ? { courierFeeNote: extras.courierFeeNote.trim() || undefined }
        : {}),
      ...(extras?.privateNotes !== undefined ? { privateNotes: extras.privateNotes } : {}),
      ...(extras?.customerEmail !== undefined
        ? { customerEmail: extras.customerEmail.trim() || undefined }
        : {}),
      total: updatedTotal
    };

    const nextBreakdown = getOrderPaymentBreakdown(preUpdatedOrd, nextSpec);
    const nowIso = new Date().toISOString();
    let syncedSchedule: PaymentSchedule | undefined = preUpdatedOrd.paymentSchedule;

    if (status === 'completed') {
      syncedSchedule = {
        ...(preUpdatedOrd.paymentSchedule || { planType: nextBreakdown.planType }),
        planType: nextBreakdown.planType,
        initialPercent: nextBreakdown.initialPercent,
        finalPercent: nextBreakdown.finalPercent,
        depositAmount: updatedTotal,
        balanceDue: 0,
        initialPaid: true,
        initialPaidAt: preUpdatedOrd.paymentSchedule?.initialPaidAt || preUpdatedOrd.paymentConfirmedAt || nowIso,
        finalInvoiceIssued: nextBreakdown.isSplitPayment ? true : Boolean(preUpdatedOrd.paymentSchedule?.finalInvoiceIssued),
        finalInvoiceIssuedAt: nextBreakdown.isSplitPayment
          ? preUpdatedOrd.paymentSchedule?.finalInvoiceIssuedAt || nowIso
          : preUpdatedOrd.paymentSchedule?.finalInvoiceIssuedAt,
        finalPaid: true,
        finalPaidAt: preUpdatedOrd.paymentSchedule?.finalPaidAt || nowIso,
        activeInvoiceStage: nextBreakdown.isSplitPayment ? 'final' : 'full'
      };
    } else if (status === 'payment_confirmed') {
      syncedSchedule = {
        ...(preUpdatedOrd.paymentSchedule || { planType: nextBreakdown.planType }),
        planType: nextBreakdown.planType,
        initialPercent: nextBreakdown.initialPercent,
        finalPercent: nextBreakdown.finalPercent,
        depositAmount: nextBreakdown.initialPaymentAmount,
        balanceDue: nextBreakdown.finalBalanceAmount,
        initialPaid: true,
        initialPaidAt: preUpdatedOrd.paymentSchedule?.initialPaidAt || nowIso,
        finalPaid: nextBreakdown.isSplitPayment ? Boolean(preUpdatedOrd.paymentSchedule?.finalPaid) : true,
        ...(nextBreakdown.isSplitPayment ? {} : { finalPaidAt: preUpdatedOrd.paymentSchedule?.finalPaidAt || nowIso }),
        activeInvoiceStage: nextBreakdown.isSplitPayment ? 'final' : 'full'
      };
    }

    const updatedOrd: Order = {
      ...preUpdatedOrd,
      ...(syncedSchedule ? { paymentSchedule: syncedSchedule } : {})
    };

    setOrders((prev) => prev.map((ord) => (ord.id === orderId ? updatedOrd : ord)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(`Order ${targetOrd.orderNumber} updated to "${status.replace(/_/g, ' ')}"`, 'info');

    if (previousStatus !== status) {
      void notifyClientStatusByEmail(updatedOrd, previousStatus, status);
    }
  };

  const bulkUpdateOrderStatus = async (
    orderIds: string[],
    status: OrderStatus
  ): Promise<number> => {
    if (!isChefAuthenticated || !auth.currentUser || orderIds.length === 0) {
      return 0;
    }
    const targetSet = new Set(orderIds);
    const nowIso = new Date().toISOString();
    const applyStatusPatch = (ord: Order): Order => {
      const nextBreakdown = getOrderPaymentBreakdown(ord);
      let nextSched: PaymentSchedule | undefined = ord.paymentSchedule;
      if (status === 'completed') {
        nextSched = {
          ...(ord.paymentSchedule || { planType: nextBreakdown.planType }),
          planType: nextBreakdown.planType,
          initialPercent: nextBreakdown.initialPercent,
          finalPercent: nextBreakdown.finalPercent,
          depositAmount: nextBreakdown.totalOrderAmount,
          balanceDue: 0,
          initialPaid: true,
          initialPaidAt: ord.paymentSchedule?.initialPaidAt || ord.paymentConfirmedAt || nowIso,
          finalInvoiceIssued: nextBreakdown.isSplitPayment ? true : Boolean(ord.paymentSchedule?.finalInvoiceIssued),
          finalPaid: true,
          finalPaidAt: ord.paymentSchedule?.finalPaidAt || nowIso,
          activeInvoiceStage: nextBreakdown.isSplitPayment ? 'final' : 'full'
        };
      } else if (status === 'payment_confirmed') {
        nextSched = {
          ...(ord.paymentSchedule || { planType: nextBreakdown.planType }),
          planType: nextBreakdown.planType,
          initialPercent: nextBreakdown.initialPercent,
          finalPercent: nextBreakdown.finalPercent,
          depositAmount: nextBreakdown.initialPaymentAmount,
          balanceDue: nextBreakdown.finalBalanceAmount,
          initialPaid: true,
          initialPaidAt: ord.paymentSchedule?.initialPaidAt || nowIso,
          finalPaid: nextBreakdown.isSplitPayment ? Boolean(ord.paymentSchedule?.finalPaid) : true,
          activeInvoiceStage: nextBreakdown.isSplitPayment ? 'final' : 'full'
        };
      }
      return {
        ...ord,
        status,
        ...(status === 'payment_confirmed' && !ord.paymentConfirmedAt
          ? { paymentConfirmedAt: nowIso, invoiceGenerated: true }
          : {}),
        ...(status === 'completed' ? { invoiceGenerated: true } : {}),
        ...(nextSched ? { paymentSchedule: nextSched } : {})
      };
    };

    const sourceOrders = orders.filter((ord) => targetSet.has(ord.id));
    const updatedOrdersToSync = sourceOrders.map(applyStatusPatch);

    if (updatedOrdersToSync.length === 0) return 0;

    setOrders((prev) =>
      prev.map((ord) => (targetSet.has(ord.id) ? applyStatusPatch(ord) : ord))
    );

    await Promise.allSettled(updatedOrdersToSync.map((ord) => syncOrderToFirestore(ord)));

    const emailResults = await Promise.all(
      updatedOrdersToSync.map((updatedOrd, idx) => {
        const prevStatus = sourceOrders[idx]?.status;
        if (prevStatus === status) return Promise.resolve(false);
        return notifyClientStatusByEmail(updatedOrd, prevStatus, status, { silent: true });
      })
    );
    const emailedCount = emailResults.filter(Boolean).length;

    const friendlyLabel =
      status === 'pending'
        ? 'Pending'
        : status === 'payment_confirmed'
        ? 'Confirmed'
        : status === 'in_production'
        ? 'In Progress'
        : status === 'completed'
        ? 'Completed'
        : status === 'cancelled'
        ? 'Cancelled'
        : status.replace(/_/g, ' ');

    notify(
      emailedCount > 0
        ? `Updated ${updatedOrdersToSync.length} order${updatedOrdersToSync.length === 1 ? '' : 's'} to "${friendlyLabel}" and emailed ${emailedCount} client${emailedCount === 1 ? '' : 's'}.`
        : `Updated ${updatedOrdersToSync.length} order${updatedOrdersToSync.length === 1 ? '' : 's'} to "${friendlyLabel}".`,
      'success'
    );
    return updatedOrdersToSync.length;
  };

  const setDispatchChannelPreference = (orderId: string, channel: 'thread' | 'whatsapp' | 'social') => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const updatedOrd = { ...ord, dispatchChannelPreference: channel };
          if (auth.currentUser) {
            void syncOrderToFirestore(updatedOrd);
          } else {
            void syncClientActionToTrackState(updatedOrd, {
              dispatchChannelPreference: channel
            });
          }
          return updatedOrd;
        }
        return ord;
      })
    );
    notify(
      `Dispatch rider updates set to ${
        channel === 'thread' ? 'Bakers’ Threads' : channel === 'whatsapp' ? 'WhatsApp' : 'Social Media'
      }.`,
      'success'
    );
  };

  const acceptRequestedTime = (
    orderId: string,
    channel: 'thread' | 'whatsapp' | 'social' = 'thread'
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const origWindow = ord.originalDeliveryWindow || ord.deliveryWindow;
    const origCustomTime =
      ord.originalCustomTime !== undefined ? ord.originalCustomTime : ord.customTime;
    const origLabel =
      ord.originalRequestedTimeLabel ||
      formatOrderRequestedTimeLabel({
        deliveryWindow: origWindow,
        customTime: origCustomTime
      });
    const nowIso = new Date().toISOString();

    const entry: TimeDecisionEntry = {
      id: 'td_acc_' + Date.now(),
      action: 'accepted_requested',
      timeLabel: origLabel,
      actor: 'owner',
      channel,
      timestamp: nowIso
    };

    const nextMessages =
      channel === 'thread'
        ? [
            ...(ord.messages || []),
            {
              id: 'msg_time_acc_' + Date.now(),
              sender: 'baker' as const,
              senderName: 'Chef Mima',
              text: `Your requested delivery/collection time of ${origLabel} has been accepted and confirmed by Chef Mima.`,
              timestamp: nowIso
            }
          ].slice(0, 200)
        : ord.messages || [];

    const updatedOrd: Order = {
      ...ord,
      deliveryWindow: origWindow,
      customTime: origCustomTime,
      originalDeliveryWindow: origWindow,
      originalCustomTime: origCustomTime,
      originalRequestedTimeLabel: origLabel,
      timeRequestStatus: 'accepted',
      confirmedTimeLabel: origLabel,
      proposedTimeLabel: undefined,
      proposedAt: undefined,
      proposedChannel: undefined,
      timeDecisionAt: nowIso,
      timeDecisionHistory: [...(ord.timeDecisionHistory || []), entry].slice(0, 50),
      messages: nextMessages
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(`Requested time "${origLabel}" accepted for ${ord.orderNumber}.`, 'success');
  };

  const proposeAlternativeTime = (
    orderId: string,
    proposedTime: string,
    channel: 'thread' | 'whatsapp' | 'social'
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const cleanProposed = proposedTime.trim();
    if (!cleanProposed) {
      notify('Enter a proposed alternative time first.', 'warning');
      return;
    }

    const origWindow = ord.originalDeliveryWindow || ord.deliveryWindow;
    const origCustomTime =
      ord.originalCustomTime !== undefined ? ord.originalCustomTime : ord.customTime;
    const origLabel =
      ord.originalRequestedTimeLabel ||
      formatOrderRequestedTimeLabel({
        deliveryWindow: origWindow,
        customTime: origCustomTime
      });
    const nowIso = new Date().toISOString();
    const msgText = buildOwnerProposedTimeMessage(cleanProposed);

    const entry: TimeDecisionEntry = {
      id: 'td_prop_' + Date.now(),
      action: 'proposed_alternative',
      timeLabel: cleanProposed,
      actor: 'owner',
      channel,
      timestamp: nowIso
    };

    const nextMessages =
      channel === 'thread'
        ? [
            ...(ord.messages || []),
            {
              id: 'msg_time_prop_' + Date.now(),
              sender: 'baker' as const,
              senderName: 'Chef Mima',
              text: msgText,
              timestamp: nowIso
            }
          ].slice(0, 200)
        : ord.messages || [];

    const updatedOrd: Order = {
      ...ord,
      originalDeliveryWindow: origWindow,
      originalCustomTime: origCustomTime,
      originalRequestedTimeLabel: origLabel,
      timeRequestStatus: 'proposed',
      proposedTimeLabel: cleanProposed,
      proposedAt: nowIso,
      proposedChannel: channel,
      confirmedTimeLabel: undefined,
      timeDecisionAt: nowIso,
      timeDecisionHistory: [...(ord.timeDecisionHistory || []), entry].slice(0, 50),
      messages: nextMessages
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(
      channel === 'thread'
        ? `Alternative time "${cleanProposed}" proposed and sent in Bakers' Thread.`
        : `Alternative time "${cleanProposed}" recorded for ${channel === 'whatsapp' ? 'WhatsApp' : 'Social Media'}.`,
      'success'
    );
  };

  const declineRequestedTime = (
    orderId: string,
    channel: 'thread' | 'whatsapp' | 'social' = 'thread'
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const origWindow = ord.originalDeliveryWindow || ord.deliveryWindow;
    const origCustomTime =
      ord.originalCustomTime !== undefined ? ord.originalCustomTime : ord.customTime;
    const origLabel =
      ord.originalRequestedTimeLabel ||
      formatOrderRequestedTimeLabel({
        deliveryWindow: origWindow,
        customTime: origCustomTime
      });
    const nowIso = new Date().toISOString();
    const msgText = buildOwnerDeclinedTimeMessage();

    const entry: TimeDecisionEntry = {
      id: 'td_dec_' + Date.now(),
      action: 'declined_requested',
      timeLabel: origLabel,
      actor: 'owner',
      channel,
      timestamp: nowIso
    };

    const nextMessages =
      channel === 'thread'
        ? [
            ...(ord.messages || []),
            {
              id: 'msg_time_dec_' + Date.now(),
              sender: 'baker' as const,
              senderName: 'Chef Mima',
              text: msgText,
              timestamp: nowIso
            }
          ].slice(0, 200)
        : ord.messages || [];

    const updatedOrd: Order = {
      ...ord,
      originalDeliveryWindow: origWindow,
      originalCustomTime: origCustomTime,
      originalRequestedTimeLabel: origLabel,
      timeRequestStatus: 'declined',
      confirmedTimeLabel: undefined,
      proposedTimeLabel: undefined,
      proposedAt: undefined,
      proposedChannel: undefined,
      timeDecisionAt: nowIso,
      timeDecisionHistory: [...(ord.timeDecisionHistory || []), entry].slice(0, 50),
      messages: nextMessages
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(
      channel === 'thread'
        ? `Requested time declined and message posted to Bakers' Thread.`
        : `Requested time declined for ${channel === 'whatsapp' ? 'WhatsApp' : 'Social Media'}.`,
      'info'
    );
  };

  const respondToProposedTime = (orderId: string, decision: 'accept' | 'decline') => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const proposedLabel = (ord.proposedTimeLabel || '').trim();
    if (!proposedLabel || ord.timeRequestStatus !== 'proposed') {
      notify('There is no pending alternative time proposal on this order.', 'warning');
      return;
    }

    const nowIso = new Date().toISOString();

    if (decision === 'accept') {
      const msgText = buildClientAcceptedProposedTimeMessage(proposedLabel);
      const entry: TimeDecisionEntry = {
        id: 'td_cli_acc_' + Date.now(),
        action: 'client_accepted_proposal',
        timeLabel: proposedLabel,
        actor: 'client',
        timestamp: nowIso
      };
      const nextHistory = [...(ord.timeDecisionHistory || []), entry].slice(0, 50);
      const nextMessages = [
        ...(ord.messages || []),
        {
          id: 'msg_cli_time_acc_' + Date.now(),
          sender: 'baker' as const,
          senderName: 'Chef Mima',
          text: msgText,
          timestamp: nowIso
        }
      ].slice(0, 200);

      const updatedOrd: Order = {
        ...ord,
        deliveryWindow: 'custom',
        customTime: proposedLabel,
        timeRequestStatus: 'accepted',
        confirmedTimeLabel: proposedLabel,
        timeDecisionAt: nowIso,
        timeDecisionHistory: nextHistory,
        messages: nextMessages
      };

      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
      if (isChefAuthenticated) {
        void syncOrderToFirestore(updatedOrd);
      } else {
        if (auth.currentUser && updatedOrd.customerUid === auth.currentUser.uid) {
          void updateDoc(doc(db, 'orders', updatedOrd.id), {
            deliveryWindow: 'custom',
            customTime: proposedLabel.slice(0, 120),
            timeRequestStatus: 'accepted',
            confirmedTimeLabel: proposedLabel.slice(0, 160),
            timeDecisionAt: nowIso,
            timeDecisionHistory: nextHistory,
            messages: nextMessages,
            updatedAt: serverTimestamp()
          }).catch(() => {});
        }
        void syncClientActionToTrackState(updatedOrd, {
          deliveryWindow: 'custom',
          customTime: proposedLabel.slice(0, 120),
          timeRequestStatus: 'accepted',
          confirmedTimeLabel: proposedLabel.slice(0, 160),
          timeDecisionAt: nowIso,
          timeDecisionHistory: nextHistory,
          messages: nextMessages
        });
      }
      notify(`Revised time "${proposedLabel}" confirmed!`, 'success');
    } else {
      const msgText = buildClientDeclinedProposedTimeMessage();
      const entry: TimeDecisionEntry = {
        id: 'td_cli_dec_' + Date.now(),
        action: 'client_declined_proposal',
        timeLabel: proposedLabel,
        actor: 'client',
        timestamp: nowIso
      };
      const nextHistory = [...(ord.timeDecisionHistory || []), entry].slice(0, 50);
      const nextMessages = [
        ...(ord.messages || []),
        {
          id: 'msg_cli_time_dec_' + Date.now(),
          sender: 'baker' as const,
          senderName: 'Chef Mima',
          text: msgText,
          timestamp: nowIso
        }
      ].slice(0, 200);

      const updatedOrd: Order = {
        ...ord,
        timeRequestStatus: 'client_declined',
        confirmedTimeLabel: undefined,
        timeDecisionAt: nowIso,
        timeDecisionHistory: nextHistory,
        messages: nextMessages
      };

      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
      if (isChefAuthenticated) {
        void syncOrderToFirestore(updatedOrd);
      } else {
        if (auth.currentUser && updatedOrd.customerUid === auth.currentUser.uid) {
          void updateDoc(doc(db, 'orders', updatedOrd.id), {
            timeRequestStatus: 'client_declined',
            timeDecisionAt: nowIso,
            timeDecisionHistory: nextHistory,
            messages: nextMessages,
            updatedAt: serverTimestamp()
          }).catch(() => {});
        }
        void syncClientActionToTrackState(updatedOrd, {
          timeRequestStatus: 'client_declined',
          timeDecisionAt: nowIso,
          timeDecisionHistory: nextHistory,
          messages: nextMessages
        });
      }
      notify('Response recorded and shared with Chef Mima.', 'info');
    }
  };

  const sendDispatchRiderToClient = (
    orderId: string,
    riderPhone: string,
    courierFeeNote?: string
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    const cleanPhone = riderPhone.trim();
    if (!cleanPhone) {
      notify('Enter a dispatch rider phone number before sending.', 'warning');
      return;
    }
    const feeNote =
      courierFeeNote?.trim() ||
      `Courier service charge is settled independently with your dispatch rider upon delivery.`;
    const channelLabel =
      ord.dispatchChannelPreference === 'whatsapp'
        ? 'WhatsApp'
        : ord.dispatchChannelPreference === 'social'
        ? ord.customerSocialPlatform || 'Social Media'
        : 'Bakers’ Threads';

    const dispatchMsg: OrderMessage = {
      id: 'msg_dispatch_' + Date.now(),
      sender: 'baker',
      senderName: 'Chef Mima',
      text: `Dispatch Rider Assigned! Rider Phone: ${cleanPhone}. Note: ${feeNote}`,
      timestamp: new Date().toISOString()
    };

    const updatedOrd: Order = {
      ...ord,
      dispatchRiderPhone: cleanPhone,
      courierFeeNote: feeNote,
      messages: [...ord.messages, dispatchMsg].slice(0, 200)
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(`Rider ${cleanPhone} sent to ${channelLabel} & order thread!`, 'success');
  };

  const verifyAndCompletePickup = (
    orderId: string,
    enteredCode: string
  ): { success: boolean; message: string } => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return { success: false, message: 'Order not found.' };
    if (ord.pickupCodeUsed) {
      return { success: false, message: 'This pickup verification code has already been verified and used.' };
    }
    const expected = (ord.pickupCode || '').trim().toUpperCase();
    const provided = enteredCode.trim().toUpperCase();
    if (!expected) {
      return { success: false, message: 'No pickup verification code exists for this order.' };
    }
    if (!provided || provided !== expected) {
      return { success: false, message: `Invalid pickup code. Expected code matches client receipt.` };
    }

    const previousStatus = ord.status;
    const nowIso = new Date().toISOString();
    const pickupMsg: OrderMessage = {
      id: 'msg_pickup_verified_' + Date.now(),
      sender: 'baker',
      senderName: 'Chef Mima',
      text: `Studio pickup code ${expected} verified! Your order has been handed over and marked completed. Thank you, buttercup!`,
      timestamp: nowIso
    };
    const pickupBreakdown = getOrderPaymentBreakdown(ord);
    const updatedOrd: Order = {
      ...ord,
      pickupCodeUsed: true,
      pickupVerifiedAt: nowIso,
      status: 'completed',
      invoiceGenerated: true,
      paymentSchedule: {
        ...(ord.paymentSchedule || { planType: pickupBreakdown.planType }),
        planType: pickupBreakdown.planType,
        initialPercent: pickupBreakdown.initialPercent,
        finalPercent: pickupBreakdown.finalPercent,
        depositAmount: pickupBreakdown.totalOrderAmount,
        balanceDue: 0,
        initialPaid: true,
        initialPaidAt: ord.paymentSchedule?.initialPaidAt || ord.paymentConfirmedAt || nowIso,
        finalInvoiceIssued: pickupBreakdown.isSplitPayment ? true : Boolean(ord.paymentSchedule?.finalInvoiceIssued),
        finalPaid: true,
        finalPaidAt: nowIso,
        activeInvoiceStage: pickupBreakdown.isSplitPayment ? 'final' : 'full'
      },
      messages: [...ord.messages, pickupMsg].slice(0, 200)
    };
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    if (previousStatus !== 'completed') {
      void notifyClientStatusByEmail(updatedOrd, previousStatus, 'completed');
    }
    notify(`Pickup code ${expected} verified & order ${ord.orderNumber} completed!`, 'success');
    return { success: true, message: `Verified ${expected} — order completed.` };
  };

  const sendOrderMessage = (orderId: string, text: string, sender: 'client' | 'baker', senderName: string) => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const newMsg: OrderMessage = {
            id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
            sender,
            senderName,
            text,
            timestamp: new Date().toISOString()
          };
          const nextMessages = [...ord.messages, newMsg].slice(0, 200);
          const updatedOrd = {
            ...ord,
            messages: nextMessages
          };
          if (auth.currentUser) {
            void syncOrderToFirestore(updatedOrd);
          } else {
            void syncClientActionToTrackState(updatedOrd, {
              messages: nextMessages
            });
          }
          return updatedOrd;
        }
        return ord;
      })
    );
  };

  // Explicit Specification generation by Baker
  const generateSpecification = (
    orderId: string,
    customLines?: { id: string; description: string; amount: number }[],
    customTotal?: number
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const previousStatus = ord.status;
    const lines =
      customLines && customLines.length > 0
        ? customLines
        : ord.specification?.lineItems || [
            {
              id: 'line_' + Date.now(),
              description: `${ord.items[0]?.name || 'Custom Cake'} · Bespoke Sponge & Artisan Fillings`,
              amount: ord.subtotal || 25000
            }
          ];
    const totalAmount =
      customTotal !== undefined ? customTotal : lines.reduce((s, l) => s + l.amount, 0);

    const spec: OrderSpecification = {
      id: 'spec_' + Date.now(),
      orderId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lineItems: lines,
      totalAmount,
      clientNotes: 'Freshly baked and refrigerated prior to dispatch. Handled with care.',
      agreedByClient: false
    };

    const newMsg: OrderMessage = {
      id: 'msg_spec_' + Date.now(),
      sender: 'baker',
      senderName: 'Chef Mima',
      text: 'Your cake specification is ready. Please agree or negotiate.',
      timestamp: new Date().toISOString()
    };

    const updatedOrd: Order = {
      ...ord,
      status: 'negotiation',
      subtotal: totalAmount,
      total: totalAmount + (ord.rushFee || 0) + ord.deliveryFee,
      specification: spec,
      specificationGenerated: true,
      messages: [...ord.messages, newMsg]
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    if (previousStatus !== 'negotiation') {
      void notifyClientStatusByEmail(updatedOrd, previousStatus, 'negotiation');
    }
  };

  // Explicit Invoice generation by Baker
  const generateInvoice = (orderId: string, isJoint: boolean = false) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const previousStatus = ord.status;
    const newMsg: OrderMessage = {
      id: 'msg_inv_' + Date.now(),
      sender: 'baker',
      senderName: 'Chef Mima',
      text:
        ord.orderCategory === 'baked_goods'
          ? `Official invoice generated for your baked goods pre-order #${ord.orderNumber}.`
          : isJoint
          ? `Joint official invoice generated for your custom cake and treats. Please review total and transfer to ${bakerySettings.bankName} (${bakerySettings.accountNumber} · ${bakerySettings.accountName}).`
          : `Your official invoice is generated. Please review your total and make transfer to ${bakerySettings.bankName} (${bakerySettings.accountNumber} · ${bakerySettings.accountName}).`,
      timestamp: new Date().toISOString()
    };

    const updatedOrd: Order = {
      ...ord,
      status: 'invoice_sent',
      invoiceGenerated: true,
      jointInvoiceGenerated: isJoint,
      messages: [...ord.messages, newMsg]
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(`Official Invoice generated for ${ord.orderNumber}!`, 'success');
    if (previousStatus !== 'invoice_sent') {
      void notifyClientStatusByEmail(updatedOrd, previousStatus, 'invoice_sent');
    }
  };

  const updateSpecification = (
    orderId: string,
    spec: Partial<OrderSpecification> & { lineItems: OrderSpecification['lineItems']; totalAmount: number },
    extras?: { customerEmail?: string; deliveryFee?: number }
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const previousStatus = ord.status;
    const nextDeliveryFee =
      extras?.deliveryFee !== undefined ? Math.max(0, extras.deliveryFee) : ord.deliveryFee;
    const nextCustomerEmail =
      extras?.customerEmail !== undefined
        ? extras.customerEmail.trim() || undefined
        : ord.customerEmail;

    const updatedSpec: OrderSpecification = {
      ...(ord.specification || {
        id: 'spec_' + Date.now(),
        orderId,
        createdAt: new Date().toISOString(),
        agreedByClient: false
      }),
      ...spec,
      updatedAt: new Date().toISOString()
    };

    const newMsg: OrderMessage = {
      id: 'msg_spec_update_' + Date.now(),
      sender: 'baker',
      senderName: 'Chef Mima',
      text: `Your cake specification is ready. Please agree or negotiate.`,
      timestamp: new Date().toISOString(),
      isSystemNotice: true
    };

    const updatedOrd: Order = {
      ...ord,
      subtotal: spec.totalAmount,
      deliveryFee: nextDeliveryFee,
      customerEmail: nextCustomerEmail,
      total: spec.totalAmount + (ord.rushFee || 0) + nextDeliveryFee,
      specification: updatedSpec,
      specificationGenerated: true,
      status: 'negotiation',
      messages: [...ord.messages, newMsg]
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    if (previousStatus !== 'negotiation') {
      void notifyClientStatusByEmail(updatedOrd, previousStatus, 'negotiation');
    }
  };

  const clientAgreeSpecification = (orderId: string, paymentPlan: 'full_100' | 'split_50_50' | 'split_60_40') => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId && ord.specification) {
          const isBakedOnly = ord.orderCategory === 'baked_goods';
          const effectivePlan: 'full_100' | 'split_50_50' | 'split_60_40' = isBakedOnly
            ? 'full_100'
            : paymentPlan;

          const agreedSpec: OrderSpecification = {
            ...ord.specification,
            agreedByClient: true,
            agreedAt: new Date().toISOString(),
            selectedPaymentPlan: effectivePlan
          };

          const breakdown = getOrderPaymentBreakdown(
            { ...ord, specification: agreedSpec, specificationGenerated: true },
            agreedSpec
          );

          const nextSchedule: PaymentSchedule = {
            ...(ord.paymentSchedule || {}),
            planType: effectivePlan,
            initialPercent: breakdown.initialPercent,
            finalPercent: breakdown.finalPercent,
            depositAmount: breakdown.initialPaymentAmount,
            balanceDue: breakdown.finalBalanceAmount,
            initialPaid: Boolean(ord.paymentSchedule?.initialPaid),
            finalPaid: Boolean(ord.paymentSchedule?.finalPaid),
            activeInvoiceStage: breakdown.isSplitPayment ? 'initial' : 'full'
          };

          const isJointOrd = breakdown.isJointOrder;
          const planLabel =
            effectivePlan === 'full_100'
              ? '100% Full Payment upon invoice'
              : effectivePlan === 'split_50_50'
              ? isJointOrd
                ? '50% / 50% Milestone Split on Custom Cake + 100% Baked Goods Upfront'
                : '50% / 50% Milestone Installment'
              : isJointOrd
              ? '60% / 40% Milestone Split on Custom Cake + 100% Baked Goods Upfront'
              : '60% / 40% Milestone Installment';

          const clientMsg: OrderMessage = {
            id: 'msg_agreed_' + Date.now(),
            sender: 'client',
            senderName: ord.customerName,
            text: `I have agreed to the specification proposal! Selected payment plan: ${planLabel}. Ready for official invoice.`,
            timestamp: new Date().toISOString()
          };

          const bakerMsg: OrderMessage = {
            id: 'msg_invoice_ready_' + Date.now() + 1,
            sender: 'baker',
            senderName: 'Chef Mima',
            text:
              breakdown.isSplitPayment
                ? `Fantastic! Your agreement is registered. Your First Invoice – Initial Payment (₦${breakdown.initialPaymentAmount.toLocaleString()}) is ready with bank transfer details. Remaining ${breakdown.finalPercent}% Custom Cake balance (₦${breakdown.finalBalanceAmount.toLocaleString()}) will be billed on your Second Invoice before delivery.`
                : `Fantastic! Your agreement is registered. Your Official 100% Payment Invoice (₦${breakdown.totalOrderAmount.toLocaleString()}) is ready with bank transfer details.`,
            timestamp: new Date().toISOString()
          };

          const nextMessages = [...ord.messages, clientMsg, bakerMsg].slice(0, 200);
          const updatedOrd: Order = {
            ...ord,
            status: 'invoice_sent',
            invoiceGenerated: true,
            specification: agreedSpec,
            paymentSchedule: nextSchedule,
            messages: nextMessages
          };
          if (auth.currentUser) {
            void syncOrderToFirestore(updatedOrd);
          } else {
            void syncClientActionToTrackState(updatedOrd, {
              status: 'invoice_sent',
              invoiceGenerated: true,
              specification: agreedSpec,
              paymentSchedule: nextSchedule,
              messages: nextMessages
            });
          }
          return updatedOrd;
        }
        return ord;
      })
    );
  };

  const setOrderPaymentPlan = (orderId: string, paymentPlan: 'full_100' | 'split_60_40') => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    if (ord.orderCategory === 'baked_goods') {
      notify('Baked goods orders require 100% full payment — split payments are not permitted.', 'warning');
      return;
    }

    const updatedSpec: OrderSpecification | undefined = ord.specification
      ? {
          ...ord.specification,
          selectedPaymentPlan: paymentPlan,
          updatedAt: new Date().toISOString()
        }
      : undefined;

    const breakdown = getOrderPaymentBreakdown(
      {
        ...ord,
        specification: updatedSpec,
        paymentSchedule: { ...(ord.paymentSchedule || { planType: paymentPlan }), planType: paymentPlan }
      },
      updatedSpec
    );

    const nextSchedule: PaymentSchedule = {
      ...(ord.paymentSchedule || {}),
      planType: paymentPlan,
      initialPercent: breakdown.initialPercent,
      finalPercent: breakdown.finalPercent,
      depositAmount: breakdown.initialPaymentAmount,
      balanceDue: breakdown.finalBalanceAmount,
      initialPaid: Boolean(ord.paymentSchedule?.initialPaid),
      finalPaid: paymentPlan === 'full_100' ? Boolean(ord.paymentSchedule?.initialPaid) : Boolean(ord.paymentSchedule?.finalPaid),
      activeInvoiceStage: paymentPlan === 'full_100' ? 'full' : (ord.paymentSchedule?.initialPaid ? 'final' : 'initial')
    };

    const updatedOrd: Order = {
      ...ord,
      ...(updatedSpec ? { specification: updatedSpec } : {}),
      paymentSchedule: nextSchedule
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(
      paymentPlan === 'full_100'
        ? `Payment plan for ${ord.orderNumber} set to 100% Full Payment.`
        : `Payment plan for ${ord.orderNumber} set to 60% / 40% Split Payment.`,
      'success'
    );
  };

  const issueFinalInvoice = (orderId: string) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    const breakdown = getOrderPaymentBreakdown(ord);
    if (breakdown.isBakedGoodsOnly || !breakdown.isSplitPayment) {
      notify('Final balance invoices apply only to split-payment custom cake or joint orders.', 'warning');
      return;
    }
    if (breakdown.finalPaid) {
      notify(`Order ${ord.orderNumber} is already 100% fully paid.`, 'info');
      return;
    }

    const nowIso = new Date().toISOString();
    const nextSchedule: PaymentSchedule = {
      ...(ord.paymentSchedule || { planType: breakdown.planType }),
      planType: breakdown.planType,
      initialPercent: breakdown.initialPercent,
      finalPercent: breakdown.finalPercent,
      depositAmount: breakdown.initialPaymentAmount,
      balanceDue: breakdown.finalBalanceAmount,
      initialPaid: true,
      initialPaidAt: ord.paymentSchedule?.initialPaidAt || ord.paymentConfirmedAt || nowIso,
      finalInvoiceIssued: true,
      finalInvoiceIssuedAt: nowIso,
      finalPaid: false,
      activeInvoiceStage: 'final'
    };

    const bakerMsg: OrderMessage = {
      id: 'msg_final_inv_' + Date.now(),
      sender: 'baker',
      senderName: 'Chef Mima',
      text: `Second Invoice – Final Balance (${breakdown.finalPercent}% Custom Cake: ₦${breakdown.finalBalanceAmount.toLocaleString()}) has been issued for #${ord.orderNumber} ahead of delivery/pickup. Please transfer ₦${breakdown.finalBalanceAmount.toLocaleString()} to ${bakerySettings.bankName} (${bakerySettings.accountNumber} · ${bakerySettings.accountName}) and upload your receipt in Order Tracker.`,
      timestamp: nowIso
    };

    const updatedOrd: Order = {
      ...ord,
      invoiceGenerated: true,
      paymentSchedule: nextSchedule,
      messages: [...ord.messages, bakerMsg].slice(0, 200)
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(
      `Second & Final (${breakdown.finalPercent}%) Invoice issued for ${ord.orderNumber} (₦${breakdown.finalBalanceAmount.toLocaleString()}).`,
      'success'
    );
  };

  const clientProposePrice = (orderId: string, proposedPrice: number, note: string) => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId && ord.specification) {
          const updatedSpec: OrderSpecification = {
            ...ord.specification,
            proposedPrice,
            proposedNote: note
          };

          const clientMsg: OrderMessage = {
            id: 'msg_prop_' + Date.now(),
            sender: 'client',
            senderName: ord.customerName,
            text: `Negotiation proposal submitted: ₦${proposedPrice.toLocaleString()}. Note to chef: "${note}"`,
            timestamp: new Date().toISOString()
          };

          const nextMessages = [...ord.messages, clientMsg].slice(0, 200);
          const updatedOrd: Order = {
            ...ord,
            specification: updatedSpec,
            messages: nextMessages
          };
          if (auth.currentUser) {
            void syncOrderToFirestore(updatedOrd);
          } else {
            void syncClientActionToTrackState(updatedOrd, {
              specification: updatedSpec,
              messages: nextMessages
            });
          }
          return updatedOrd;
        }
        return ord;
      })
    );
  };

  const denyProposedPrice = (orderId: string, counterOfferPrice?: number, note?: string) => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const bakerMsg: OrderMessage = {
            id: 'msg_deny_' + Date.now(),
            sender: 'baker',
            senderName: 'Chef Mima',
            text: counterOfferPrice
              ? `Your proposed figure could not be accepted. Chef Mima's counter-offer is ₦${counterOfferPrice.toLocaleString()}. Note: ${note || 'Cost covers premium imported ingredients and bespoke finishes.'}`
              : `Your proposed figure could not be accepted. Note: ${note || 'Cost covers artisan ingredients and specialty finishes.'}`,
            timestamp: new Date().toISOString()
          };

          const updatedOrd: Order = {
            ...ord,
            messages: [...ord.messages, bakerMsg]
          };
          if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
          return updatedOrd;
        }
        return ord;
      })
    );
  };

  const uploadPaymentProof = (orderId: string, proofUrl: string) => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const breakdown = getOrderPaymentBreakdown(ord);
          const isSecondStageProof =
            breakdown.isSplitPayment && breakdown.initialPaid && !breakdown.finalPaid;
          const clientMsg: OrderMessage = {
            id: 'msg_proof_' + Date.now(),
            sender: 'client',
            senderName: ord.customerName,
            text: isSecondStageProof
              ? `Final ${breakdown.finalPercent}% balance transfer receipt (₦${breakdown.finalBalanceAmount.toLocaleString()}) has been uploaded for verification.`
              : breakdown.isSplitPayment
              ? `Initial ${breakdown.initialPercent}% transfer receipt (₦${breakdown.initialPaymentAmount.toLocaleString()}) has been uploaded for verification.`
              : `Payment transfer receipt has been uploaded for verification.`,
            timestamp: new Date().toISOString()
          };
          const nextMessages = [...ord.messages, clientMsg].slice(0, 200);
          const updatedOrd: Order = {
            ...ord,
            status: 'payment_proof_received',
            paymentProofUrl: proofUrl,
            messages: nextMessages
          };
          if (auth.currentUser) {
            void syncOrderToFirestore(updatedOrd);
          } else {
            void syncClientActionToTrackState(updatedOrd, {
              status: 'payment_proof_received',
              paymentProofUrl: proofUrl,
              messages: nextMessages
            });
          }
          return updatedOrd;
        }
        return ord;
      })
    );
  };

  const confirmPayment = (
    orderId: string,
    customMessage?: string,
    stage: 'auto' | 'initial' | 'final' = 'auto'
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const breakdown = getOrderPaymentBreakdown(ord);
    const isBakedGoods = ord.orderCategory === 'baked_goods';
    const isConfirmingFinalStage =
      breakdown.isSplitPayment &&
      (stage === 'final' || (stage === 'auto' && breakdown.initialPaid && !breakdown.finalPaid));

    // Strict stage & duplicate-confirmation guard for Custom Cake & Joint orders
    if (!isBakedGoods) {
      if (breakdown.isSplitPayment) {
        if (stage === 'initial' && breakdown.initialPaid) {
          notify('Initial payment has already been confirmed for this order.', 'info');
          return;
        }
        if (stage === 'final' && breakdown.finalPaid) {
          notify('Final balance has already been confirmed for this order.', 'info');
          return;
        }
        if (stage === 'auto' && breakdown.initialPaid && breakdown.finalPaid) {
          notify('This order is already 100% paid and confirmed.', 'info');
          return;
        }
      } else if (breakdown.isFullyPaid) {
        notify('Full payment has already been confirmed for this order.', 'info');
        return;
      }
    }

    const nowIso = new Date().toISOString();

    const previousStatus = ord.status;
    const channelLabel =
      ord.dispatchChannelPreference === 'whatsapp'
        ? 'WhatsApp'
        : ord.dispatchChannelPreference === 'social'
        ? `${ord.customerSocialPlatform || 'Social Media'}${ord.customerSocial ? ` (${ord.customerSocial})` : ''}`
        : "Bakers' Thread";
    const parsedFulfillDate = ord.scheduledDate ? new Date(`${ord.scheduledDate}T12:00:00`) : null;
    const formattedFulfillDayDate =
      parsedFulfillDate && !isNaN(parsedFulfillDate.getTime())
        ? parsedFulfillDate.toLocaleDateString('en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          })
        : ord.scheduledDate;
    const fulfillTimeLabel = ord.customTime
      ? ` (${ord.customTime})`
      : ord.deliveryWindow
      ? ` (${ord.deliveryWindow} window)`
      : '';

    const defaultSweetBakedMsg =
      ord.fulfillmentMethod === 'pickup'
        ? `Hello buttercup! Your pre-order #${ord.orderNumber} (₦${ord.total.toLocaleString()}) has been lovingly confirmed and scheduled for studio pickup on ${formattedFulfillDayDate}${fulfillTimeLabel}. On pickup day, we’ll send you our dispatch contact number along with exact pickup location details (${bakerySettings.location})${ord.pickupCode ? ` and pickup code ${ord.pickupCode}` : ''} straight to your ${channelLabel}. Thank you so much for choosing us — we can’t wait to bake for you!`
        : `Hello buttercup! Your pre-order #${ord.orderNumber} (₦${ord.total.toLocaleString()}) has been lovingly confirmed and scheduled for ${formattedFulfillDayDate}${fulfillTimeLabel}. On your delivery day, we’ll send your dispatch rider’s number straight to your ${channelLabel}. Thank you so much for choosing us — we can’t wait to sweeten your day!`;

    const defaultCelebrationMsg = isConfirmingFinalStage
      ? `Final Balance Received & Confirmed\n\nHello buttercup 🤍!\n\nThank you once again for your promptness and patronage. Your outstanding 40% balance has been received and confirmed. Your custom cake order is now fully paid for.\n\nEverything is set, and we look forward to delivering a cake that brings warmth and sweetness to your celebration.\n\nWith love,\nChef Mima\nMima’s Pantry & Bake Studio`
      : breakdown.isSplitPayment
      ? `First Instalment Received & Confirmed\n\nHello buttercup 🤍!\n\nThank you for choosing Mima’s Pantry & Bake Studio. Your initial 60% payment has been received and confirmed. Your order is now secured, with the remaining 40% balance of ₦${breakdown.finalBalanceAmount.toLocaleString()} outstanding.\n\nYou will receive your final balance invoice closer to your delivery or pickup date. We truly appreciate your custom and cannot wait to craft your cake.\n\nWith love,\nChef Mima\nMima’s Pantry & Bake Studio`
      : `Payment Received & Confirmed\n\nHello buttercup 🤍!\n\nThank you so much for your patronage and for trusting us with your celebration. Your payment has been received and confirmed. Your custom cake order is now fully paid for.\n\nWe are excited to craft something truly special for you and look forward to creating a beautiful centrepiece for your occasion.\n\nWith love,\nChef Mima\nMima’s Pantry & Bake Studio`;

    const nextSchedule: PaymentSchedule = breakdown.isSplitPayment
      ? isConfirmingFinalStage
        ? {
            ...(ord.paymentSchedule || { planType: breakdown.planType }),
            planType: breakdown.planType,
            initialPercent: breakdown.initialPercent,
            finalPercent: breakdown.finalPercent,
            depositAmount: breakdown.totalOrderAmount,
            balanceDue: 0,
            initialPaid: true,
            initialPaidAt: ord.paymentSchedule?.initialPaidAt || ord.paymentConfirmedAt || nowIso,
            finalInvoiceIssued: true,
            finalInvoiceIssuedAt: ord.paymentSchedule?.finalInvoiceIssuedAt || nowIso,
            finalPaid: true,
            finalPaidAt: nowIso,
            activeInvoiceStage: 'final'
          }
        : {
            ...(ord.paymentSchedule || { planType: breakdown.planType }),
            planType: breakdown.planType,
            initialPercent: breakdown.initialPercent,
            finalPercent: breakdown.finalPercent,
            depositAmount: breakdown.initialPaymentAmount,
            balanceDue: breakdown.finalBalanceAmount,
            initialPaid: true,
            initialPaidAt: nowIso,
            finalInvoiceIssued: Boolean(ord.paymentSchedule?.finalInvoiceIssued),
            finalPaid: false,
            activeInvoiceStage: 'initial'
          }
      : {
          planType: 'full_100',
          initialPercent: 100,
          finalPercent: 0,
          depositAmount: breakdown.totalOrderAmount,
          balanceDue: 0,
          initialPaid: true,
          initialPaidAt: ord.paymentSchedule?.initialPaidAt || nowIso,
          finalPaid: true,
          finalPaidAt: nowIso,
          activeInvoiceStage: 'full'
        };

    const nextStatus: OrderStatus =
      isConfirmingFinalStage && (ord.status === 'in_production' || ord.status === 'completed')
        ? ord.status
        : 'payment_confirmed';

    const bakerMsg: OrderMessage = {
      id: 'msg_confirmed_' + Date.now(),
      sender: 'baker',
      senderName: 'Chef Mima',
      text:
        customMessage?.trim() ||
        (ord.orderCategory === 'baked_goods' ? defaultSweetBakedMsg : defaultCelebrationMsg),
      timestamp: nowIso
    };
    const updatedOrd: Order = {
      ...ord,
      status: nextStatus,
      invoiceGenerated: true,
      paymentConfirmedAt: ord.paymentConfirmedAt || nowIso,
      paymentSchedule: nextSchedule,
      messages: [...ord.messages, bakerMsg].slice(0, 200)
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrd : o)));
    if (auth.currentUser) void syncOrderToFirestore(updatedOrd);
    notify(
      isConfirmingFinalStage
        ? `Final ${breakdown.finalPercent}% balance confirmed for ${ord.orderNumber} — 100% Fully Paid!`
        : ord.orderCategory === 'baked_goods'
        ? `Payment confirmed & sweet pre-order confirmation sent to ${ord.customerName}!`
        : breakdown.isSplitPayment
        ? `Initial ${breakdown.initialPercent}% payment confirmed for ${ord.orderNumber}! Added to Awaiting Final Invoice queue.`
        : `Payment confirmed for ${ord.orderNumber}!`,
      'success'
    );
    if (previousStatus !== nextStatus) {
      void notifyClientStatusByEmail(updatedOrd, previousStatus, nextStatus);
    }
  };

  const confirmFinalBalancePayment = (orderId: string, customMessage?: string) => {
    confirmPayment(orderId, customMessage, 'final');
  };

  // Product management
  const updateMenuItem = (item: MenuItem) => {
    const isAvail = item.availability !== undefined ? item.availability : (item.available !== undefined ? item.available : true);
    const normalized: MenuItem = {
      ...item,
      available: isAvail,
      availability: isAvail
    };
    const nextMenu = menuItems.map((m) => (m.id === item.id ? normalized : m));
    setMenuItems(nextMenu);
    void syncCatalogToFirestore({ menuItems: nextMenu });
  };

  const addMenuItem = (item: MenuItem) => {
    const nextMenu = [...menuItems, item];
    setMenuItems(nextMenu);
    void syncCatalogToFirestore({ menuItems: nextMenu });
  };

  const deleteMenuItem = (id: string) => {
    const nextMenu = menuItems.filter((m) => m.id !== id);
    setMenuItems(nextMenu);
    void syncCatalogToFirestore({ menuItems: nextMenu });
  };

  const updateDecoration = (decor: SpecialtyDecoration) => {
    const nextDecors = decorations.map((d) => (d.id === decor.id ? decor : d));
    setDecorations(nextDecors);
    void syncCatalogToFirestore({ decorations: nextDecors });
  };

  const addDecoration = (decor: SpecialtyDecoration) => {
    const nextDecors = [...decorations, decor];
    setDecorations(nextDecors);
    void syncCatalogToFirestore({ decorations: nextDecors });
  };

  const updateCakeFillingPrice = (id: string, price: number) => {
    const clean = Math.max(0, price || 0);
    const nextFillings = cakeFillings.map((f) => (f.id === id ? { ...f, price: clean } : f));
    setCakeFillings(nextFillings);
    void syncCatalogToFirestore({ cakeFillings: nextFillings });
  };

  const updateCakeFillingDetails = (id: string, patch: Partial<CakeFilling>) => {
    const nextFillings = cakeFillings.map((f) => (f.id === id ? { ...f, ...patch } : f));
    setCakeFillings(nextFillings);
    void syncCatalogToFirestore({ cakeFillings: nextFillings });
  };

  const toggleCakeFillingAvailability = (id: string) => {
    const nextFillings = cakeFillings.map((f) =>
      f.id === id ? { ...f, available: f.available === false ? true : false } : f
    );
    setCakeFillings(nextFillings);
    void syncCatalogToFirestore({ cakeFillings: nextFillings });
  };

  const addCakeFilling = (filling: Omit<CakeFilling, 'id'>) => {
    const newFilling: CakeFilling = {
      ...filling,
      id: 'fill_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      available: true
    };
    const nextFillings = [...cakeFillings, newFilling];
    setCakeFillings(nextFillings);
    void syncCatalogToFirestore({ cakeFillings: nextFillings });
    notify(`Added new filling "${filling.name}" (₦${filling.price.toLocaleString()})`, 'success');
  };

  const deleteCakeFilling = (id: string) => {
    const nextFillings = cakeFillings.filter((f) => f.id !== id);
    setCakeFillings(nextFillings);
    void syncCatalogToFirestore({ cakeFillings: nextFillings });
    notify('Discontinued and removed filling.', 'info');
  };

  const toggleAcrylicBoxStock = (sizeLabel: string) => {
    const nextStock = {
      ...acrylicBoxStock,
      [sizeLabel]: acrylicBoxStock[sizeLabel] === false ? true : false
    };
    setAcrylicBoxStock(nextStock);
    void syncCatalogToFirestore({ acrylicBoxStock: nextStock });
  };

  const updateAcrylicBoxPrice = (sizeLabel: string, price: number) => {
    const cleanPrice = Math.max(0, isNaN(price) ? 0 : price);
    const nextPrices = {
      ...acrylicBoxPrices,
      [sizeLabel]: cleanPrice
    };
    setAcrylicBoxPrices(nextPrices);
    void syncCatalogToFirestore({ acrylicBoxPrices: nextPrices });
  };

  const updateStudioTaglines = (next: StudioTaglines) => {
    setStudioTaglines(next);
    void syncCatalogToFirestore({ studioTaglines: next });
  };

  const updateFaqItems = (next: FaqItem[]) => {
    const normalized = next.map((item, idx) => ({
      ...item,
      id: item.id || `faq_${Date.now()}_${idx}`
    }));
    setFaqItems(normalized);
    void syncCatalogToFirestore({ faqItems: normalized });
  };

  const resetFaqItems = () => {
    setFaqItems(FAQ_ITEMS);
    void syncCatalogToFirestore({ faqItems: FAQ_ITEMS });
  };

  const updateCandleSettings = (next: CandleSettings) => {
    const normalized = normalizeCandleSettings(next);
    setCandleSettings(normalized);
    void syncCatalogToFirestore({ candleSettings: normalized });
  };

  const updateCustomCakeAvailability = (next: CustomCakeAvailabilitySettings) => {
    const normalized = normalizeCustomCakeAvailability(next);
    setCustomCakeAvailability(normalized);
    void syncCatalogToFirestore({ customCakeAvailability: normalized });
  };

  const toggleCustomCategoryAvailability = (categoryId: CustomCakeCategoryId) => {
    const next: CustomCakeAvailabilitySettings = {
      ...customCakeAvailability,
      categories: {
        ...customCakeAvailability.categories,
        [categoryId]: customCakeAvailability.categories?.[categoryId] === false
      }
    };
    updateCustomCakeAvailability(next);
  };

  const toggleCustomShapeAvailability = (shapeId: CustomCakeShapeOptionId) => {
    const next: CustomCakeAvailabilitySettings = {
      ...customCakeAvailability,
      shapes: {
        ...customCakeAvailability.shapes,
        [shapeId]: customCakeAvailability.shapes[shapeId] === false
      }
    };
    updateCustomCakeAvailability(next);
  };

  const toggleCustomFlavorAvailability = (flavor: string) => {
    const current = customCakeAvailability.flavors[flavor] !== false;
    const next: CustomCakeAvailabilitySettings = {
      ...customCakeAvailability,
      flavors: {
        ...customCakeAvailability.flavors,
        [flavor]: !current
      }
    };
    updateCustomCakeAvailability(next);
  };

  const updateCustomFlavorPrice = (flavor: string, price: number) => {
    const clean = Math.max(0, isNaN(price) ? 0 : price);
    const next: CustomCakeAvailabilitySettings = {
      ...customCakeAvailability,
      flavorPrices: {
        ...(customCakeAvailability.flavorPrices || {}),
        [flavor]: clean
      }
    };
    updateCustomCakeAvailability(next);
  };

  const updateFrostingOption = (
    frostingName: string,
    patch: { available?: boolean; price?: number; description?: string }
  ) => {
    const nextAvail = normalizeCustomCakeAvailability({
      ...customCakeAvailability,
      frostingAvailability: {
        ...(customCakeAvailability.frostingAvailability || {}),
        ...(patch.available !== undefined ? { [frostingName]: patch.available } : {})
      },
      frostingPrices: {
        ...(customCakeAvailability.frostingPrices || {}),
        ...(patch.price !== undefined
          ? { [frostingName]: Math.max(0, isNaN(patch.price) ? 0 : patch.price) }
          : {})
      },
      frostingDescriptions: {
        ...(customCakeAvailability.frostingDescriptions || {}),
        ...(patch.description !== undefined ? { [frostingName]: patch.description } : {})
      }
    });
    const nextMenu = menuItems.map((m) => {
      if (m.id !== 'item_cupcakes') return m;
      const fKey = `frosting_${frostingName}`;
      return {
        ...m,
        optionAvailability: {
          ...(m.optionAvailability || {}),
          ...(patch.available !== undefined
            ? { [fKey]: patch.available, [frostingName]: patch.available }
            : {})
        },
        priceMatrix: {
          ...(m.priceMatrix || {}),
          ...(patch.price !== undefined
            ? { [fKey]: Math.max(0, isNaN(patch.price) ? 0 : patch.price) }
            : {})
        }
      };
    });
    setCustomCakeAvailability(nextAvail);
    setMenuItems(nextMenu);
    void syncCatalogToFirestore({ customCakeAvailability: nextAvail, menuItems: nextMenu });
  };

  const submitBulkInquiry = (inquiry: Omit<BulkInquiry, 'id' | 'createdAt'>): BulkInquiry | null => {
    const guard = canAcceptOrder(isBakeryOpen, 'bulk');
    if (!guard.allowed) {
      notify(guard.reason!, 'warning');
      return null;
    }
    const newInquiry: BulkInquiry = {
      ...inquiry,
      id: 'bulk_' + Date.now(),
      createdAt: new Date().toISOString()
    };
    setBulkInquiries((prev) => [newInquiry, ...prev]);
    return newInquiry;
  };

  const mergeOrders = (orderId1: string, orderId2: string): Order | undefined => {
    const o1 = orders.find((o) => o.id === orderId1 || o.orderNumber === orderId1);
    const o2 = orders.find((o) => o.id === orderId2 || o.orderNumber === orderId2);
    if (!o1 || !o2) return undefined;

    const combinedItems = [...o1.items, ...o2.items];
    const combinedSubtotal = o1.subtotal + o2.subtotal;
    const combinedTotal = combinedSubtotal + (o1.deliveryFee || o2.deliveryFee || 0);
    const hasCustomCake = combinedItems.some((i) => i.type === 'custom_cake');
    const mergedCategory: Order['orderCategory'] = hasCustomCake ? 'joint' : 'baked_goods';

    const updatedOrder: Order = {
      ...o1,
      items: combinedItems,
      subtotal: combinedSubtotal,
      total: combinedTotal,
      jointWithOrderId: o2.orderNumber,
      orderCategory: mergedCategory,
      paymentProofUrl: o1.paymentProofUrl || o2.paymentProofUrl,
      messages: [
        ...(o1.messages || []),
        {
          id: 'msg_merge_' + Date.now(),
          sender: 'baker',
          senderName: 'Chef Mima',
          text: hasCustomCake
            ? `Joint Order Active! We have unified your custom cake request with your baked goods pre-order #${o2.orderNumber}.`
            : `Updated Order #${o1.orderNumber} with items from #${o2.orderNumber}.`,
          timestamp: new Date().toISOString()
        }
      ]
    };

    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === o1.id) {
          if (auth.currentUser) void syncOrderToFirestore(updatedOrder);
          return updatedOrder;
        }
        if (ord.id === o2.id) {
          const archivedOrd: Order = {
            ...ord,
            status: 'completed' as OrderStatus,
            privateNotes: hasCustomCake
              ? `Merged into Joint Order #${o1.orderNumber}`
              : `Merged into Order #${o1.orderNumber}`
          };
          if (auth.currentUser) void syncOrderToFirestore(archivedOrd);
          return archivedOrd;
        }
        return ord;
      })
    );
    notify(
      hasCustomCake
        ? `Orders ${o1.orderNumber} + ${o2.orderNumber} combined into Joint Order!`
        : `Orders ${o1.orderNumber} + ${o2.orderNumber} merged.`,
      'success'
    );
    return updatedOrder;
  };

  return (
    <BakeryContext.Provider
      value={{
        menuItems,
        decorations,
        cakeFillings,
        acrylicBoxStock,
        acrylicBoxPrices,
        orders,
        cart,
        savedDrafts,
        reviews,
        isBakeryOpen,
        isAdmin,
        isChefAuthenticated,
        authSessionRole,
        isRegularClientLoggedIn,
        authReady,
        isFirestoreLoading,
        ownerExists,
        ownerEmail,
        customerAuthUid,
        customerAuthEmail,
        signInCustomerWithGoogle,
        signOutCustomer,
        lastOrderEmailStatus,
        ownerAuthLoading,
        ownerAuthError,
        emailProviderDisabled,
        clearOwnerAuthError,
        createOwnerAccount,
        signInOwnerWithEmail,
        signInOwnerWithGoogle,
        verifyAdminSession,
        linkOwnerPassword,
        getOwnerIdToken,
        signOutOwner,
        activeOrderSearch,
        clientOrderIds,
        notification,
        notify,
        dismissNotification,
        setActiveOrderSearch,
        setIsAdmin,
        authenticateChef,
        deauthenticateChef,
        toggleBakeryOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartTotal,
        cartItemsCount,
        hasCustomCakeInCart,
        createOrder,
        createCustomCakeOrder,
        createJointOrder,
        getOrderById,
        lookupPrivateOrderFromFirebase,
        fetchClientOrdersByPhoneFromFirebase,
        subscribeOrderTrackState,
        updateOrderStatus,
        bulkUpdateOrderStatus,
        setDispatchChannelPreference,
        acceptRequestedTime,
        proposeAlternativeTime,
        declineRequestedTime,
        respondToProposedTime,
        sendDispatchRiderToClient,
        verifyAndCompletePickup,
        sendOrderMessage,
        generateSpecification,
        generateInvoice,
        updateSpecification,
        clientAgreeSpecification,
        setOrderPaymentPlan,
        issueFinalInvoice,
        clientProposePrice,
        denyProposedPrice,
        uploadPaymentProof,
        confirmPayment,
        confirmFinalBalancePayment,
        deleteOrder,
        clearAllOrders,
        clearAllReviews,
        addReview,
        toggleApproveReview,
        setAllReviewsHomeVisibility,
        deleteReview,
        updateMenuItem,
        addMenuItem,
        deleteMenuItem,
        updateDecoration,
        addDecoration,
        updateCakeFillingPrice,
        updateCakeFillingDetails,
        toggleCakeFillingAvailability,
        addCakeFilling,
        deleteCakeFilling,
        toggleAcrylicBoxStock,
        updateAcrylicBoxPrice,
        catalogMedia,
        setCatalogMediaPhoto,
        removeCatalogMediaPhoto,
        saveDraft,
        removeDraft,
        bulkInquiries,
        submitBulkInquiry,
        mergeOrders,
        currentClient,
        loginClient,
        logoutClient,
        reorderFromOrder,
        pushRemindersEnabled,
        setPushRemindersEnabled,
        notificationPermission,
        requestPushPermission,
        reminderLogs,
        triggerTest24hReminder,
        bakerySettings,
        updateBakerySettings,
        studioTaglines,
        updateStudioTaglines,
        faqItems,
        updateFaqItems,
        resetFaqItems,
        candleSettings,
        updateCandleSettings,
        customCakeAvailability,
        updateCustomCakeAvailability,
        toggleCustomCategoryAvailability,
        toggleCustomShapeAvailability,
        toggleCustomFlavorAvailability,
        updateCustomFlavorPrice,
        updateFrostingOption,
        blockedSlots,
        upsertBlockedSlot,
        upsertBlockedSlotsBatch,
        removeBlockedSlot,
        bookingLimits,
        updateBookingLimits,
        emailTemplates,
        updateEmailTemplates,
        loyaltyProfiles,
        loyaltyPhoneHashes,
        currentClientLoyalty,
        getLoyaltyByPhone,
        activateCustomerLoyalty,
        toggleCustomerLoyalty,
        adjustCustomerLoyaltyPoints
      }}
    >
      {children}
    </BakeryContext.Provider>
  );
};

export const useBakery = () => {
  const context = useContext(BakeryContext);
  if (!context) {
    throw new Error('useBakery must be used within a BakeryProvider');
  }
  return context;
};
