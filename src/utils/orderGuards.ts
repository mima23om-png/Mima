import {
  BlockedSlotRule,
  BookingCapacityLimits,
  DeliveryWindow,
  FulfillmentMethod,
  Order
} from '../types';
import { DEFAULT_BOOKING_LIMITS } from '../data/initialData';

export const MAX_CUSTOM_CAKE_48H_CAPACITY = DEFAULT_BOOKING_LIMITS.customCake48hDailyLimit;
export const MAX_CUSTOM_CAKE_24H_CAPACITY = DEFAULT_BOOKING_LIMITS.customCake24hDailyLimit;
export const MAX_CUSTOM_CAKE_DAILY_CAPACITY =
  MAX_CUSTOM_CAKE_48H_CAPACITY + MAX_CUSTOM_CAKE_24H_CAPACITY;
export const MAX_BAKED_GOODS_DAILY_CAPACITY = DEFAULT_BOOKING_LIMITS.bakedPreOrderDailyLimit;
export const MAX_BAKED_GOODS_DELIVERY_DAILY_CAPACITY =
  DEFAULT_BOOKING_LIMITS.bakedDeliveryDailyLimit;

export const BAKED_GOODS_FILLED_MSG =
  'We’ve maxed out today’s order slots, buttercup! Please come back tomorrow to place your order. We want to give every order the time, care and attention it deserves. Thank you for understanding!';

export const BAKED_GOODS_WEDNESDAY_FILLED_MSG =
  'We’ve maxed out today’s order slots, buttercup! Since this week’s pre-order window closes today, please come back next Monday to place your order. We want to give every order the time, care and attention it deserves. Thank you for understanding!';

export const BAKED_GOODS_CLOSED_WINDOW_MSG =
  'Pre-orders open Monday – Wednesday for Thursday – Saturday delivery or pickup. Please come back Monday – Wednesday to place your baked goods pre-order, buttercup!';

export const DELIVERY_DAY_FILLED_MSG =
  'Sweet Buttercup, that delivery day is filled! Please choose from the remaining Thursday–Saturday delivery days.';

export const CUSTOM_CAKE_FILLED_MSG =
  'Hello Buttercup! Please come back tomorrow — today is filled, but we still want to serve you.';

export const getBakedGoodsMaxedOutMessage = (now: Date = new Date()): string => {
  const day = now.getDay();
  if (day >= 3 && day <= 6) {
    return BAKED_GOODS_WEDNESDAY_FILLED_MSG;
  }
  return BAKED_GOODS_FILLED_MSG;
};

export interface OrderGuardResult {
  allowed: boolean;
  reason?: string;
}

export const isWedAfternoonToSaturday = (now: Date = new Date()): boolean => {
  const day = now.getDay();
  return day === 0 || day >= 4;
};

export const getBakedGoodsWindowStatus = (now: Date = new Date()) => {
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const day = now.getDay();
  const currentDay = dayNames[day];
  const isOpenWindow = day >= 1 && day <= 3;

  return {
    isBlocked: !isOpenWindow,
    currentDay,
    reason: isOpenWindow
      ? 'Pre-orders are open Monday – Wednesday for Thursday – Saturday delivery or studio pickup.'
      : BAKED_GOODS_CLOSED_WINDOW_MSG,
    shortLabel: 'Pre-Orders: Mon–Wed · Delivery: Thu–Sat'
  };
};

/**
 * Shared guard preventing orders when Chef Mima manually marks the bakery closed.
 */
export const canAcceptOrder = (
  isBakeryOpen: boolean,
  category: 'baked_goods_cart' | 'baked_goods' | 'custom_cake' | 'joint' | 'bulk',
  now: Date = new Date()
): OrderGuardResult => {
  if (!isBakeryOpen) {
    return {
      allowed: false,
      reason: 'Bakery is currently closed. Orders cannot go through until Chef Mima reopens the storefront.'
    };
  }

  if (category === 'baked_goods_cart' || category === 'baked_goods' || category === 'joint') {
    const windowStatus = getBakedGoodsWindowStatus(now);
    if (windowStatus.isBlocked) {
      return {
        allowed: false,
        reason: windowStatus.reason
      };
    }
  }

  return { allowed: true };
};

export const toLocalIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Baked goods delivery days run strictly Thursday (4), Friday (5), and Saturday (6).
 */
export const isThuToSatDate = (isoDate: string): boolean => {
  if (!isoDate) return false;
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (isNaN(parsed.getTime())) return false;
  const day = parsed.getDay();
  return day >= 4 && day <= 6; // 4=Thu, 5=Fri, 6=Sat
};

export const isWedToSatDate = isThuToSatDate;

export const getDayLabel = (isoDate: string): string => {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', { weekday: 'long' });
};

/**
 * Strictly returns THIS WEEK's Thursday, Friday, Saturday delivery dates (zero future-week pre-ordering).
 * On Sun (0), shows the upcoming Mon–Sat cycle's Thu–Sat. On Mon–Sat (1..6), locks strictly to that same week's Thu–Sat.
 */
export const getSingleWeekThuToSatDates = (now: Date = new Date()) => {
  const results: { iso: string; dayName: string; shortLabel: string; fullLabel: string }[] = [];
  const day = now.getDay(); // 0=Sun .. 6=Sat

  // 0(Sun)->+4(Thu), 1(Mon)->+3, 2(Tue)->+2, 3(Wed)->+1, 4(Thu)->0, 5(Fri)->-1, 6(Sat)->-2
  const daysOffsetToThisThu = 4 - day;

  const thu = new Date(now);
  thu.setHours(12, 0, 0, 0);
  thu.setDate(now.getDate() + daysOffsetToThisThu);

  for (let offset = 0; offset < 3; offset++) {
    const d = new Date(thu);
    d.setDate(thu.getDate() + offset);
    results.push({
      iso: toLocalIsoDate(d),
      dayName: d.toLocaleDateString('en-US', { weekday: 'long' }),
      shortLabel: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      fullLabel: d.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    });
  }
  return results;
};

export const getSingleWeekWedToSatDates = getSingleWeekThuToSatDates;

export const getUpcomingThuToSatDates = (_weeks: number = 1) => {
  return getSingleWeekThuToSatDates();
};

export const getUpcomingWedToSatDates = getUpcomingThuToSatDates;

/**
 * Formats 24-hour 'HH:MM' into friendly 12-hour label e.g. '14:30' -> '2:30 PM'.
 */
export const formatTime24To12 = (timeStr?: string): string => {
  if (!timeStr) return '';
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return timeStr.trim();
  const h24 = parseInt(match[1], 10);
  const mins = match[2];
  if (h24 < 0 || h24 > 23) return timeStr.trim();
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${period}`;
};

/**
 * Normalizes a 24h 'HH:MM' or 12h '2:30 PM' string into 'HH:MM' when possible for reliable comparison.
 */
export const normalizeTimeTo24 = (timeStr?: string): string => {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return `${m24[1].padStart(2, '0')}:${m24[2]}`;
  }
  const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)/i);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const mins = m12[2];
    const mer = m12[3].toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${mins}`;
  }
  return trimmed.toLowerCase();
};

export const isCustomCakeOrder = (ord: Order): boolean =>
  ord.orderCategory === 'custom_cake' ||
  ord.orderCategory === 'joint' ||
  (!ord.orderCategory && ord.items.some((i) => i.type === 'custom_cake'));

export const isBakedGoodsOrder = (ord: Order): boolean =>
  ord.orderCategory === 'baked_goods' ||
  ord.orderCategory === 'joint' ||
  (!ord.orderCategory && ord.items.some((i) => i.type !== 'custom_cake'));

export const isCustomCakeExpressOrder = (ord: Order): boolean =>
  Boolean(ord.isExpress24h || ord.isPriorityRush);

export interface DateBookingStats {
  customCakeCount: number;
  custom48hCount: number;
  custom24hCount: number;
  bakedGoodsCount: number;
  bakedGoodsDeliveryCount: number;
  ordersOnDate: Order[];
}

export const getClientBookingKey = (phone?: string, customerName?: string, fallbackId?: string): string => {
  const digits = (phone || '').replace(/[^\d]/g, '').slice(-10);
  if (digits.length >= 7) return `p_${digits}`;
  const cleanName = (customerName || '').trim().toLowerCase();
  if (cleanName) return `n_${cleanName}`;
  return `o_${fallbackId || 'unknown'}`;
};

export const isMergedArchiveOrder = (ord: Order): boolean =>
  Boolean(
    ord.privateNotes?.startsWith('Merged into Joint Order #') ||
      ord.privateNotes?.startsWith('Merged into Order #')
  );

export const findExistingBakedGoodsOrderForClient = (
  orders: Order[],
  isoDate: string,
  phone?: string,
  customerName?: string
): Order | undefined => {
  if (!isoDate) return undefined;
  const digits = (phone || '').replace(/[^\d]/g, '').slice(-10);
  if (digits.length < 7 && !(customerName || '').trim()) return undefined;
  const targetKey = getClientBookingKey(phone, customerName);

  return orders.find((ord) => {
    if (ord.scheduledDate !== isoDate) return false;
    if (
      (ord.status !== 'pending' && ord.status !== 'payment_proof_received') ||
      isMergedArchiveOrder(ord)
    ) {
      return false;
    }
    const isBaked =
      ord.orderCategory === 'baked_goods' ||
      (!ord.orderCategory && !ord.items.some((i) => i.type === 'custom_cake'));
    if (!isBaked) return false;
    return getClientBookingKey(ord.customerPhone, ord.customerName, ord.id) === targetKey;
  });
};

export const getDateBookingStats = (orders: Order[], isoDate: string): DateBookingStats => {
  if (!isoDate) {
    return {
      customCakeCount: 0,
      custom48hCount: 0,
      custom24hCount: 0,
      bakedGoodsCount: 0,
      bakedGoodsDeliveryCount: 0,
      ordersOnDate: []
    };
  }
  const ordersOnDate = orders.filter(
    (o) => o.scheduledDate === isoDate && o.status !== 'cancelled' && !isMergedArchiveOrder(o)
  );
  let custom48hCount = 0;
  let custom24hCount = 0;
  const bakedClientKeys = new Set<string>();
  const bakedDeliveryClientKeys = new Set<string>();

  ordersOnDate.forEach((ord) => {
    if (isCustomCakeOrder(ord)) {
      if (isCustomCakeExpressOrder(ord)) custom24hCount += 1;
      else custom48hCount += 1;
    }
    if (isBakedGoodsOrder(ord)) {
      const clientKey = getClientBookingKey(ord.customerPhone, ord.customerName, ord.id);
      bakedClientKeys.add(clientKey);
      if (ord.fulfillmentMethod === 'delivery') {
        bakedDeliveryClientKeys.add(clientKey);
      }
    }
  });

  return {
    customCakeCount: custom48hCount + custom24hCount,
    custom48hCount,
    custom24hCount,
    bakedGoodsCount: bakedClientKeys.size,
    bakedGoodsDeliveryCount: bakedDeliveryClientKeys.size,
    ordersOnDate
  };
};

export interface TodayOrderIntakeCounts {
  todayIso: string;
  todayCustomCakeCount: number;
  todayCustom48hCount: number;
  todayCustom24hCount: number;
  manualBlocked48hToday: number;
  manualBlocked24hToday: number;
  target48hIso: string;
  target24hIso: string;
  is48hAvailable: boolean;
  is24hAvailable: boolean;
  is48hBlockedByOwnerDay: boolean;
  is24hBlockedByOwnerDay: boolean;
  todayBakedGoodsCount: number;
  customRemainingToday: number;
  custom48hRemainingToday: number;
  custom24hRemainingToday: number;
  bakedRemainingToday: number;
  isCustomCakeIntakeBlocked: boolean;
  isBakedGoodsIntakeBlocked: boolean;
}

/**
 * Tracks daily order intake submitted today (`createdAt === todayIso`) AND target turnaround dates (+2d for 48h+, +1d for 24h):
 * - Custom Cakes: 10 slots daily total = 5 (48h+ Standard) + 5 (24h Express), supporting both auto-blocking & manual owner day/slot blocks.
 * - Baked Goods: 30 pre-order orders/day intake limit + 25 deliveries/day on Thursday–Saturday.
 */
export const getTodayOrderCounts = (
  orders: Order[],
  blockedSlots: BlockedSlotRule[] = [],
  now: Date = new Date(),
  limits: BookingCapacityLimits = DEFAULT_BOOKING_LIMITS
): TodayOrderIntakeCounts => {
  const cap48h = Math.max(0, limits.customCake48hDailyLimit);
  const cap24h = Math.max(0, limits.customCake24hDailyLimit);
  const capBakedPreOrder = Math.max(0, limits.bakedPreOrderDailyLimit);

  const todayIso = toLocalIsoDate(now);
  const d48 = new Date(now);
  d48.setDate(now.getDate() + 2);
  const target48hIso = toLocalIsoDate(d48);

  const d24 = new Date(now);
  d24.setDate(now.getDate() + 1);
  const target24hIso = toLocalIsoDate(d24);

  const findRule = (iso: string) =>
    blockedSlots.find((b) => (b.date || '').trim().slice(0, 10) === iso);

  const todayRule = findRule(todayIso);
  const target48hRule = findRule(target48hIso);
  const target24hRule = findRule(target24hIso);

  let todayCustom48hCount = 0;
  let todayCustom24hCount = 0;
  let todayBakedGoodsCount = 0;

  orders.forEach((ord) => {
    if (ord.status === 'cancelled' || isMergedArchiveOrder(ord)) return;
    if (!ord.createdAt) return;
    const createdDate = new Date(ord.createdAt);
    if (isNaN(createdDate.getTime())) return;
    if (toLocalIsoDate(createdDate) !== todayIso) return;

    if (isCustomCakeOrder(ord)) {
      if (isCustomCakeExpressOrder(ord)) todayCustom24hCount += 1;
      else todayCustom48hCount += 1;
    }
    if (isBakedGoodsOrder(ord)) {
      todayBakedGoodsCount += 1;
    }
  });

  const todayCustomCakeCount = todayCustom48hCount + todayCustom24hCount;
  const manualBlocked48hToday = Math.max(0, todayRule?.manualCustomSlotsBlocked48h || 0);
  const manualBlocked24hToday = Math.max(0, todayRule?.manualCustomSlotsBlocked24h || 0);

  const target48hStats = getDateBookingStats(orders, target48hIso);
  const target24hStats = getDateBookingStats(orders, target24hIso);

  const manualBlocked48hTarget = Math.max(0, target48hRule?.manualCustomSlotsBlocked48h || 0);
  const manualBlocked24hTarget = Math.max(0, target24hRule?.manualCustomSlotsBlocked24h || 0);

  const used48h = Math.max(
    todayCustom48hCount + manualBlocked48hToday,
    target48hStats.custom48hCount + manualBlocked48hTarget
  );
  const used24h = Math.max(
    todayCustom24hCount + manualBlocked24hToday,
    target24hStats.custom24hCount + manualBlocked24hTarget
  );

  const is48hBlockedByOwnerDay = Boolean(todayRule?.blockCustomCake || target48hRule?.blockCustomCake);
  const is24hBlockedByOwnerDay = Boolean(todayRule?.blockCustomCake || target24hRule?.blockCustomCake);

  const is48hAvailable = !is48hBlockedByOwnerDay && used48h < cap48h;
  const is24hAvailable = !is24hBlockedByOwnerDay && used24h < cap24h;

  const custom48hRemainingToday = is48hBlockedByOwnerDay ? 0 : Math.max(0, cap48h - used48h);
  const custom24hRemainingToday = is24hBlockedByOwnerDay ? 0 : Math.max(0, cap24h - used24h);
  const customRemainingToday = custom48hRemainingToday + custom24hRemainingToday;

  const isCustomCakeIntakeBlocked =
    Boolean(todayRule?.blockCustomCake) || (!is48hAvailable && !is24hAvailable);

  const bakedRemainingToday = Math.max(0, capBakedPreOrder - todayBakedGoodsCount);
  const isBakedGoodsIntakeBlocked =
    todayBakedGoodsCount >= capBakedPreOrder || Boolean(todayRule?.blockBakedGoods);

  return {
    todayIso,
    todayCustomCakeCount,
    todayCustom48hCount,
    todayCustom24hCount,
    manualBlocked48hToday,
    manualBlocked24hToday,
    target48hIso,
    target24hIso,
    is48hAvailable,
    is24hAvailable,
    is48hBlockedByOwnerDay,
    is24hBlockedByOwnerDay,
    todayBakedGoodsCount,
    customRemainingToday,
    custom48hRemainingToday,
    custom24hRemainingToday,
    bakedRemainingToday,
    isCustomCakeIntakeBlocked,
    isBakedGoodsIntakeBlocked
  };
};

export interface DateAvailabilityResult {
  available: boolean;
  reason?: string;
  isPast: boolean;
  isOutsideWedSat: boolean;
  isOutsideThuSat: boolean;
  isAtCapacity: boolean;
  isCustomAtCapacity: boolean;
  isBakedAtCapacity: boolean;
  isBakedDeliveryAtCapacity: boolean;
  isOwnerBlocked: boolean;
  isCustomBlockedByOwner: boolean;
  isBakedBlockedByOwner: boolean;
  isTimeBlocked: boolean;
  customCakeCount: number;
  custom48hCount: number;
  custom24hCount: number;
  bakedGoodsCount: number;
  bakedGoodsDeliveryCount: number;
  customRemaining: number;
  bakedRemaining: number;
  bakedDeliveryRemaining: number;
  blockedWindows: DeliveryWindow[];
  blockedCustomTimes: string[];
  ownerNote?: string;
}

export const checkDateAvailability = ({
  isoDate,
  category,
  fulfillmentMethod,
  orders,
  blockedSlots,
  deliveryWindow,
  customTime,
  leadTime,
  limits = DEFAULT_BOOKING_LIMITS
}: {
  isoDate: string;
  category: 'custom_cake' | 'baked_goods' | 'joint';
  fulfillmentMethod?: FulfillmentMethod;
  orders: Order[];
  blockedSlots: BlockedSlotRule[];
  deliveryWindow?: DeliveryWindow;
  customTime?: string;
  leadTime?: 'standard' | 'express';
  limits?: BookingCapacityLimits;
}): DateAvailabilityResult => {
  const cap48h = Math.max(0, limits.customCake48hDailyLimit);
  const cap24h = Math.max(0, limits.customCake24hDailyLimit);
  const capCustomDaily = cap48h + cap24h;
  const capBakedPreOrder = Math.max(0, limits.bakedPreOrderDailyLimit);
  const capBakedDelivery = Math.max(0, limits.bakedDeliveryDailyLimit);

  const cleanIso = (isoDate || '').trim().slice(0, 10);
  const stats = getDateBookingStats(orders, cleanIso);
  const todayCounts = getTodayOrderCounts(orders, blockedSlots, new Date(), limits);

  const rule = cleanIso
    ? blockedSlots.find((b) => (b.date || '').trim().slice(0, 10) === cleanIso)
    : undefined;
  const blockedWindows = rule?.blockedWindows || [];
  const blockedCustomTimes = rule?.blockedCustomTimes || [];

  const todayIso = toLocalIsoDate(new Date());
  const isPast = Boolean(cleanIso && cleanIso < todayIso);

  const needsCustomCake = category === 'custom_cake' || category === 'joint';
  const needsBakedGoods = category === 'baked_goods' || category === 'joint';

  const isOutsideThuSat = needsBakedGoods && Boolean(cleanIso) && !isThuToSatDate(cleanIso);
  const isOutsideWedSat = isOutsideThuSat;

  const manual48 = Math.max(0, rule?.manualCustomSlotsBlocked48h || 0);
  const manual24 = Math.max(0, rule?.manualCustomSlotsBlocked24h || 0);
  const totalUsedOnDate = stats.custom48hCount + manual48 + stats.custom24hCount + manual24;

  const isSelectedTierFull =
    leadTime === 'standard'
      ? !todayCounts.is48hAvailable || stats.custom48hCount + manual48 >= cap48h
      : leadTime === 'express'
      ? !todayCounts.is24hAvailable || stats.custom24hCount + manual24 >= cap24h
      : todayCounts.isCustomCakeIntakeBlocked || totalUsedOnDate >= capCustomDaily;

  const isCustomAtCapacity = isSelectedTierFull;

  const isDeliveryBlockedOnDate =
    fulfillmentMethod !== 'pickup' && stats.bakedGoodsDeliveryCount >= capBakedDelivery;

  const isBakedDeliveryAtCapacity = stats.bakedGoodsDeliveryCount >= capBakedDelivery;

  const isBakedAtCapacity =
    todayCounts.isBakedGoodsIntakeBlocked ||
    isDeliveryBlockedOnDate ||
    stats.bakedGoodsCount >= capBakedPreOrder;

  const isCustomBlockedByOwner = Boolean(rule?.blockCustomCake);
  const isBakedBlockedByOwner = Boolean(rule?.blockBakedGoods);

  const customRemaining = Math.max(0, capCustomDaily - totalUsedOnDate);
  const bakedRemaining = Math.max(0, capBakedPreOrder - stats.bakedGoodsCount);
  const bakedDeliveryRemaining = Math.max(0, capBakedDelivery - stats.bakedGoodsDeliveryCount);

  const isAtCapacity =
    (needsCustomCake && isCustomAtCapacity) || (needsBakedGoods && isBakedAtCapacity);
  const isOwnerBlocked =
    (needsCustomCake && isCustomBlockedByOwner) || (needsBakedGoods && isBakedBlockedByOwner);

  const normalizedWin: DeliveryWindow | undefined =
    deliveryWindow === 'afternoon' ? 'midday' : deliveryWindow;

  let isTimeBlocked = false;
  let timeBlockReason: string | undefined;

  if (normalizedWin && normalizedWin !== 'custom' && blockedWindows.includes(normalizedWin)) {
    isTimeBlocked = true;
    timeBlockReason = `The selected dispatch/pickup time window is filled on ${cleanIso}. Please choose another time slot.`;
  } else if (normalizedWin === 'custom' && customTime) {
    const normInput = normalizeTimeTo24(customTime);
    if (normInput && blockedCustomTimes.some((t) => normalizeTimeTo24(t) === normInput)) {
      isTimeBlocked = true;
      timeBlockReason = `${formatTime24To12(customTime)} is unavailable on ${cleanIso}. Please choose another time.`;
    }
  }

  let available = true;
  let reason: string | undefined;

  if (!cleanIso) {
    available = false;
    reason = 'Please select a delivery or pickup date.';
  } else if (isPast) {
    available = false;
    reason = 'This date has already passed. Please choose another available day.';
  } else if (needsCustomCake && (isCustomAtCapacity || isCustomBlockedByOwner)) {
    available = false;
    reason = CUSTOM_CAKE_FILLED_MSG;
  } else if (needsBakedGoods && isOutsideThuSat) {
    available = false;
    reason = 'Baked goods deliveries run strictly Thursday – Saturday evening.';
  } else if (needsBakedGoods && todayCounts.isBakedGoodsIntakeBlocked) {
    available = false;
    reason = getBakedGoodsMaxedOutMessage();
  } else if (
    needsBakedGoods &&
    (isDeliveryBlockedOnDate || stats.bakedGoodsCount >= capBakedPreOrder || isBakedBlockedByOwner)
  ) {
    available = false;
    reason = DELIVERY_DAY_FILLED_MSG;
  } else if (isTimeBlocked) {
    available = false;
    reason = timeBlockReason;
  }

  return {
    available,
    reason,
    isPast,
    isOutsideWedSat,
    isOutsideThuSat,
    isAtCapacity,
    isCustomAtCapacity,
    isBakedAtCapacity,
    isBakedDeliveryAtCapacity,
    isOwnerBlocked,
    isCustomBlockedByOwner,
    isBakedBlockedByOwner,
    isTimeBlocked,
    customCakeCount: stats.customCakeCount,
    custom48hCount: stats.custom48hCount,
    custom24hCount: stats.custom24hCount,
    bakedGoodsCount: stats.bakedGoodsCount,
    bakedGoodsDeliveryCount: stats.bakedGoodsDeliveryCount,
    customRemaining,
    bakedRemaining,
    bakedDeliveryRemaining,
    blockedWindows,
    blockedCustomTimes,
    ownerNote: rule?.note
  };
};

export const findNextAvailableDate = ({
  startIso,
  category,
  fulfillmentMethod,
  orders,
  blockedSlots,
  limits = DEFAULT_BOOKING_LIMITS
}: {
  startIso?: string;
  category: 'custom_cake' | 'baked_goods' | 'joint';
  fulfillmentMethod?: FulfillmentMethod;
  orders: Order[];
  blockedSlots: BlockedSlotRule[];
  limits?: BookingCapacityLimits;
}): string => {
  // For baked goods / joint orders: never schedule future-week dates; pick from THIS WEEK's Thu–Sat slots only
  if (category === 'baked_goods' || category === 'joint') {
    const thisWeekSlots = getSingleWeekThuToSatDates();
    const candidates = startIso
      ? thisWeekSlots.filter((s) => s.iso >= startIso)
      : thisWeekSlots;
    const pool = candidates.length > 0 ? candidates : thisWeekSlots;
    for (const slot of pool) {
      const res = checkDateAvailability({
        isoDate: slot.iso,
        category,
        fulfillmentMethod,
        orders,
        blockedSlots,
        limits
      });
      if (res.available) return slot.iso;
    }
    return '';
  }

  const base = startIso ? new Date(`${startIso}T12:00:00`) : new Date();
  base.setHours(12, 0, 0, 0);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const cursor = base < today ? today : base;

  for (let i = 0; i < 14; i++) {
    const candidate = new Date(cursor);
    candidate.setDate(cursor.getDate() + i);
    const iso = toLocalIsoDate(candidate);
    const res = checkDateAvailability({
      isoDate: iso,
      category,
      fulfillmentMethod,
      orders,
      blockedSlots,
      limits
    });
    if (res.available) return iso;
  }
  return toLocalIsoDate(cursor);
};

export const normalizePhone = (phone?: string): string =>
  (phone || '').replace(/[^\d]/g, '').slice(-10);

export const doesOrderBelongToClient = (
  order: Order,
  clientPhone?: string,
  sessionOrderIds: string[] = []
): boolean => {
  if (sessionOrderIds.includes(order.orderNumber)) return true;
  const normClient = normalizePhone(clientPhone);
  const normOrder = normalizePhone(order.customerPhone);
  if (normClient && normOrder && normClient.length >= 7 && normClient === normOrder) {
    return true;
  }
  return false;
};
