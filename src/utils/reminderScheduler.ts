import { Order } from '../types';

const WINDOW_HOUR_MAP: Record<string, { hour: number; minute: number; label: string }> = {
  morning: { hour: 9, minute: 0, label: '9:00 AM – 11:30 AM' },
  midday: { hour: 12, minute: 30, label: '12:30 PM – 3:00 PM' },
  afternoon: { hour: 12, minute: 30, label: '12:30 PM – 3:00 PM' },
  evening: { hour: 16, minute: 30, label: '4:30 PM – 7:00 PM' },
  custom: { hour: 10, minute: 0, label: 'Custom Time' }
};

/**
 * Parses a custom time string (e.g. "2:30 PM" or "14:00") into 24h hour/minute if possible.
 */
const parseCustomHourMinute = (customTime?: string): { hour: number; minute: number } | null => {
  if (!customTime) return null;
  const match = customTime.trim().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
};

export const getOrderScheduledTimestamp = (order: Order): number | null => {
  if (!order.scheduledDate) return null;
  const base = new Date(`${order.scheduledDate}T00:00:00`);
  if (isNaN(base.getTime())) return null;

  const customParsed = order.deliveryWindow === 'custom' ? parseCustomHourMinute(order.customTime) : null;
  const slot = customParsed || WINDOW_HOUR_MAP[order.deliveryWindow] || WINDOW_HOUR_MAP.midday;

  base.setHours(slot.hour, slot.minute, 0, 0);
  return base.getTime();
};

export const getHoursUntilOrder = (order: Order, nowMs: number = Date.now()): number | null => {
  const targetMs = getOrderScheduledTimestamp(order);
  if (targetMs === null) return null;
  return (targetMs - nowMs) / (1000 * 60 * 60);
};

export const isOrderIn24hReminderWindow = (order: Order, nowMs: number = Date.now()): boolean => {
  if (order.status === 'completed') return false;
  const hours = getHoursUntilOrder(order, nowMs);
  if (hours === null) return false;
  return hours > 0 && hours <= 24;
};

export const formatReminderMessage = (order: Order, hoursUntil: number): string => {
  const actionLabel = order.fulfillmentMethod === 'pickup' ? 'Bakery Pickup' : 'Courier Delivery';
  const timeLabel =
    order.customTime?.trim() ||
    WINDOW_HOUR_MAP[order.deliveryWindow]?.label ||
    'Scheduled Bakehouse Slot';
  const roundedHours = Math.max(1, Math.round(hoursUntil));
  const pickupSuffix =
    order.fulfillmentMethod === 'pickup' && order.pickupCode
      ? ` · Pickup Code: ${order.pickupCode}`
      : '';

  return `24h Reminder · Order ${order.orderNumber}: Scheduled for ${actionLabel} in ~${roundedHours}h (${order.scheduledDate}, ${timeLabel})${pickupSuffix}.`;
};

export const dispatchBrowserPushNotification = (title: string, body: string, tag: string): boolean => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    tag,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    vibrate: [200, 100, 200],
    requireInteraction: true
  };

  try {
    // Prefer active Service Worker notification so alert surfaces on phone home screen / OS tray outside the app
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((registration) => {
          if (registration && typeof registration.showNotification === 'function') {
            return registration.showNotification(title, options);
          }
          new Notification(title, options);
        })
        .catch(() => {
          try {
            new Notification(title, options);
          } catch {}
        });
      return true;
    }

    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
};
