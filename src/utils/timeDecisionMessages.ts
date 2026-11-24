import { DeliveryWindow } from '../types';

export const DELIVERY_WINDOW_LABELS: Record<string, string> = {
  morning: 'Morning (9:00 AM – 11:30 AM)',
  midday: 'Midday (12:30 PM – 3:00 PM)',
  afternoon: 'Midday (12:30 PM – 3:00 PM)',
  evening: 'Evening (4:30 PM – 7:00 PM)',
  custom: 'Custom Time'
};

export const formatOrderRequestedTimeLabel = (
  deliveryWindowOrOrder?:
    | DeliveryWindow
    | { deliveryWindow?: DeliveryWindow; customTime?: string },
  customTime?: string
): string => {
  const dw =
    typeof deliveryWindowOrOrder === 'object' && deliveryWindowOrOrder !== null
      ? deliveryWindowOrOrder.deliveryWindow
      : deliveryWindowOrOrder;
  const ct =
    typeof deliveryWindowOrOrder === 'object' && deliveryWindowOrOrder !== null
      ? deliveryWindowOrOrder.customTime
      : customTime;
  const cleanCustom = (ct || '').trim();
  if (cleanCustom) {
    return cleanCustom;
  }
  return DELIVERY_WINDOW_LABELS[dw || 'midday'] || 'Midday (12:30 PM – 3:00 PM)';
};

export const buildOwnerDeclinedTimeMessage = (): string =>
  `Hello! Thank you for placing your order. Unfortunately, we’re unable to accommodate your requested delivery/collection time.\n\nWe apologise for any inconvenience this may cause and appreciate your understanding.\n\nChef Mima\nMima’s Pantry & Bake Studio`;

export const buildOwnerProposedTimeMessage = (proposedTime: string): string =>
  `Hello! Thank you for your order. Unfortunately, we’re unable to accommodate your initially requested time.\n\nWould you be open to adjusting it to ${proposedTime.trim()} instead? Please let us know if this alternative works for you.`;

export const buildClientAcceptedProposedTimeMessage = (confirmedTime: string): string =>
  `Thank you for confirming! Your revised delivery/collection time of ${confirmedTime.trim()} has been noted.`;

export const buildClientDeclinedProposedTimeMessage = (): string =>
  `Thank you for letting us know. We understand that the alternative time may not be convenient for you. Unfortunately, we won’t be able to accommodate the original requested time.\n\nWe apologise for any inconvenience.`;
