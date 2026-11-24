import { Order, TimeDecisionEntry, TimeRequestStatus } from '../types';
import { formatOrderRequestedTimeLabel } from './timeDecisionMessages';

export const normalizeOrderRef = (orderNumber?: string): string =>
  (orderNumber || '').trim().toUpperCase();

export const normalizePhoneDigits = (phone?: string): string =>
  (phone || '').replace(/[^\d]/g, '').slice(-10);

export const maskPhoneDisplay = (phone?: string): string => {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (digits.length < 4) return 'Protected';
  return `***${digits.slice(-4)}`;
};

// Pure TypeScript SHA-256 fallback only if SubtleCrypto is unavailable in a non-secure preview context
const fallbackSha256Hex = (asciiInput: string): string => {
  const utf8 = unescape(encodeURIComponent(asciiInput));
  const rightRotate = (val: number, amount: number) =>
    (val >>> amount) | (val << (32 - amount));

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = utf8.length * 8;

  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;

  const isComposite: Record<number, boolean> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = true;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let msg = utf8 + '\x80';
  while ((msg.length % 64) - 56) msg += '\x00';
  for (let i = 0; i < msg.length; i++) {
    const j = msg.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
};

export const sha256Hex = async (input: string): Promise<string> => {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const bytes = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back to deterministic pure TS SHA-256
  }
  return fallbackSha256Hex(input);
};

export const computeOrderTrackToken = async (
  orderNumber: string,
  customerPhone: string
): Promise<string> => {
  const normRef = normalizeOrderRef(orderNumber);
  const normPhone = normalizePhoneDigits(customerPhone);
  return sha256Hex(`mima-track-v1:${normRef}:${normPhone}`);
};

export const computeClientPhoneHash = async (customerPhone: string): Promise<string> => {
  const normPhone = normalizePhoneDigits(customerPhone);
  return sha256Hex(`mima-client-v1:${normPhone}`);
};

export interface OrderTrackStateDoc {
  tokenHash: string;
  ownerUid: string;
  orderId: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  maskedPhone: string;
  eventType: string;
  fulfillmentMethod: 'delivery' | 'pickup';
  deliveryZoneHint: string;
  scheduledDate: string;
  deliveryWindow: Order['deliveryWindow'];
  customTime: string;
  timeRequestStatus?: TimeRequestStatus;
  originalDeliveryWindow?: Order['deliveryWindow'];
  originalCustomTime?: string;
  originalRequestedTimeLabel?: string;
  proposedTimeLabel?: string;
  proposedAt?: string;
  proposedChannel?: 'thread' | 'whatsapp' | 'social';
  confirmedTimeLabel?: string;
  timeDecisionAt?: string;
  timeDecisionHistory?: TimeDecisionEntry[];
  items: Order['items'];
  subtotal: number;
  deliveryFee: number;
  rushFee: number;
  total: number;
  status: Order['status'];
  orderCategory: 'custom_cake' | 'baked_goods' | 'joint';
  isPriorityRush: boolean;
  isExpress24h: boolean;
  dispatchRiderPhone: string;
  dispatchChannelPreference: 'thread' | 'whatsapp' | 'social';
  courierFeeNote: string;
  pickupCode: string;
  pickupCodeUsed: boolean;
  pickupVerifiedAt: string;
  specification: Order['specification'] | null;
  specificationGenerated: boolean;
  invoiceGenerated: boolean;
  jointInvoiceGenerated: boolean;
  messages: Order['messages'];
  paymentProofUrl: string;
  paymentConfirmedAt: string;
  paymentSchedule: Order['paymentSchedule'] | null;
  reviewSubmitted: boolean;
  reviewId: string;
}

export const sanitizeOrderForTrackState = (
  ord: Order,
  tokenHash: string,
  ownerUid: string
): OrderTrackStateDoc => {
  const origWin = ord.originalDeliveryWindow || ord.deliveryWindow || 'midday';
  const origCustom = (ord.originalCustomTime ?? ord.customTime ?? '').slice(0, 80);
  const origLabel = (
    ord.originalRequestedTimeLabel ||
    formatOrderRequestedTimeLabel(origWin, origCustom)
  ).slice(0, 120);

  return JSON.parse(
    JSON.stringify({
      tokenHash,
      ownerUid,
      orderId: ord.id,
      orderNumber: ord.orderNumber.slice(0, 64),
      createdAt: ord.createdAt || new Date().toISOString(),
      customerName: (ord.customerName || 'Valued Guest').slice(0, 140),
      maskedPhone: maskPhoneDisplay(ord.customerPhone),
      eventType: (ord.eventType || 'Celebration').slice(0, 120),
      fulfillmentMethod: ord.fulfillmentMethod === 'pickup' ? 'pickup' : 'delivery',
      deliveryZoneHint:
        ord.fulfillmentMethod === 'pickup'
          ? 'Bakery Studio Pickup'
          : 'Courier Delivery',
      scheduledDate: (ord.scheduledDate || '').slice(0, 32),
      deliveryWindow: ord.deliveryWindow || 'midday',
      customTime: (ord.customTime || '').slice(0, 80),
      timeRequestStatus: ord.timeRequestStatus || 'pending',
      originalDeliveryWindow: origWin,
      originalCustomTime: origCustom,
      originalRequestedTimeLabel: origLabel,
      proposedTimeLabel: (ord.proposedTimeLabel || '').slice(0, 120),
      proposedAt: (ord.proposedAt || '').slice(0, 64),
      proposedChannel: ord.proposedChannel || ord.dispatchChannelPreference || 'thread',
      confirmedTimeLabel: (ord.confirmedTimeLabel || '').slice(0, 120),
      timeDecisionAt: (ord.timeDecisionAt || '').slice(0, 64),
      timeDecisionHistory: (ord.timeDecisionHistory || []).slice(0, 50),
      items: (ord.items || []).slice(0, 100),
      subtotal: Number(ord.subtotal) || 0,
      deliveryFee: Number(ord.deliveryFee) || 0,
      rushFee: Number(ord.rushFee) || 0,
      total: Number(ord.total) || 0,
      status: ord.status || 'pending',
      orderCategory: ord.orderCategory || 'custom_cake',
      isPriorityRush: Boolean(ord.isPriorityRush),
      isExpress24h: Boolean(ord.isExpress24h),
      dispatchRiderPhone: (ord.dispatchRiderPhone || '').slice(0, 40),
      dispatchChannelPreference: ord.dispatchChannelPreference || 'thread',
      courierFeeNote: (ord.courierFeeNote || '').slice(0, 240),
      pickupCode: (ord.pickupCode || '').slice(0, 40),
      pickupCodeUsed: Boolean(ord.pickupCodeUsed),
      pickupVerifiedAt: (ord.pickupVerifiedAt || '').slice(0, 64),
      specification: ord.specification ?? null,
      specificationGenerated: Boolean(ord.specificationGenerated),
      invoiceGenerated: Boolean(ord.invoiceGenerated),
      jointInvoiceGenerated: Boolean(ord.jointInvoiceGenerated),
      messages: (ord.messages || []).slice(0, 200),
      paymentProofUrl: ord.paymentProofUrl || '',
      paymentConfirmedAt: ord.paymentConfirmedAt || '',
      paymentSchedule: ord.paymentSchedule ?? null,
      reviewSubmitted: Boolean(ord.reviewSubmitted),
      reviewId: (ord.reviewId || '').slice(0, 128)
    })
  );
};

export const hydrateOrderFromTrackState = (
  docData: OrderTrackStateDoc,
  knownPhone?: string,
  existingLocal?: Order
): Order => {
  const origWin = docData.originalDeliveryWindow || docData.deliveryWindow;
  const origCustom =
    docData.originalCustomTime !== undefined
      ? docData.originalCustomTime || undefined
      : docData.customTime || undefined;
  const origLabel =
    docData.originalRequestedTimeLabel ||
    formatOrderRequestedTimeLabel(origWin, origCustom);

  return {
    id: docData.orderId,
    orderNumber: docData.orderNumber,
    createdAt: docData.createdAt || existingLocal?.createdAt || new Date().toISOString(),
    customerName: docData.customerName,
    customerPhone: knownPhone || existingLocal?.customerPhone || docData.maskedPhone,
    customerEmail: existingLocal?.customerEmail,
    customerSocial: existingLocal?.customerSocial,
    customerSocialPlatform: existingLocal?.customerSocialPlatform,
    eventType: docData.eventType,
    fulfillmentMethod: docData.fulfillmentMethod,
    deliveryAddress:
      existingLocal?.deliveryAddress ||
      (docData.fulfillmentMethod === 'delivery' ? docData.deliveryZoneHint : ''),
    scheduledDate: docData.scheduledDate,
    deliveryWindow: docData.deliveryWindow,
    customTime: docData.customTime || undefined,
    timeRequestStatus: docData.timeRequestStatus || existingLocal?.timeRequestStatus || 'pending',
    originalDeliveryWindow: origWin,
    originalCustomTime: origCustom,
    originalRequestedTimeLabel: origLabel,
    proposedTimeLabel: docData.proposedTimeLabel || undefined,
    proposedAt: docData.proposedAt || undefined,
    proposedChannel: docData.proposedChannel || undefined,
    confirmedTimeLabel: docData.confirmedTimeLabel || undefined,
    timeDecisionAt: docData.timeDecisionAt || undefined,
    timeDecisionHistory: docData.timeDecisionHistory || existingLocal?.timeDecisionHistory || [],
    items: docData.items || [],
    subtotal: docData.subtotal,
    deliveryFee: docData.deliveryFee,
    rushFee: docData.rushFee,
    total: docData.total,
    status: docData.status,
    orderCategory: docData.orderCategory,
    isPriorityRush: docData.isPriorityRush,
    isExpress24h: docData.isExpress24h,
    dispatchRiderPhone: docData.dispatchRiderPhone || undefined,
    dispatchChannelPreference: docData.dispatchChannelPreference,
    courierFeeNote: docData.courierFeeNote || undefined,
    pickupCode: docData.pickupCode || undefined,
    pickupCodeUsed: Boolean(docData.pickupCodeUsed),
    pickupVerifiedAt: docData.pickupVerifiedAt || undefined,
    specification: docData.specification || undefined,
    specificationGenerated: docData.specificationGenerated,
    invoiceGenerated: docData.invoiceGenerated,
    jointInvoiceGenerated: docData.jointInvoiceGenerated,
    messages: docData.messages || [],
    paymentProofUrl: docData.paymentProofUrl || undefined,
    paymentConfirmedAt: docData.paymentConfirmedAt || undefined,
    paymentSchedule: docData.paymentSchedule || undefined,
    reviewSubmitted: docData.reviewSubmitted,
    reviewId: docData.reviewId || undefined
  };
};

// Compresses large uploaded receipt/inspo photos client-side so Firestore documents never exceed 950KB
export const compressImageDataUrl = async (
  rawDataUrl: string,
  maxBytes: number = 320000
): Promise<string> => {
  if (!rawDataUrl || rawDataUrl.length <= maxBytes || typeof window === 'undefined') {
    return rawDataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1100;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl.slice(0, 940000));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.78;
        let output = canvas.toDataURL('image/jpeg', quality);
        while (output.length > maxBytes && quality > 0.32) {
          quality -= 0.14;
          output = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(output.length <= 940000 ? output : output.slice(0, 940000));
      } catch {
        resolve(rawDataUrl.slice(0, 940000));
      }
    };
    img.onerror = () => resolve(rawDataUrl.slice(0, 940000));
    img.src = rawDataUrl;
  });
};

