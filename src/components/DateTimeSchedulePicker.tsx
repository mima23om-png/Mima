import React, { useState, useMemo } from 'react';
import { DeliveryWindow, FulfillmentMethod } from '../types';
import { useBakery } from '../context/BakeryContext';
import {
  checkDateAvailability,
  DELIVERY_DAY_FILLED_MSG,
  formatTime24To12,
  getBakedGoodsMaxedOutMessage,
  getSingleWeekThuToSatDates,
  getTodayOrderCounts,
  normalizeTimeTo24
} from '../utils/orderGuards';
import {
  Calendar as CalendarIcon,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

interface DateTimeSchedulePickerProps {
  category: 'custom_cake' | 'baked_goods' | 'joint';
  fulfillmentMethod: FulfillmentMethod;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  deliveryWindow: DeliveryWindow;
  onSelectWindow: (win: DeliveryWindow) => void;
  customTime: string;
  onChangeCustomTime: (val: string) => void;
  compact?: boolean;
}

const STUDIO_TIME_WINDOWS: {
  id: 'morning' | 'midday' | 'evening';
  label: string;
  hours: string;
  desc: string;
}[] = [
  {
    id: 'morning',
    label: 'Morning Window',
    hours: '9:00 AM – 11:30 AM',
    desc: 'Morning Dispatch / Pickup (Starts 9:00 AM)'
  },
  {
    id: 'midday',
    label: 'Midday Window',
    hours: '12:30 PM – 3:00 PM',
    desc: 'Afternoon Ceremonies & Parties'
  },
  {
    id: 'evening',
    label: 'Evening Window',
    hours: '4:30 PM – 7:00 PM',
    desc: 'Evening Dispatch & Dinner Events'
  }
];

export const DateTimeSchedulePicker: React.FC<DateTimeSchedulePickerProps> = ({
  category,
  fulfillmentMethod,
  selectedDate,
  onSelectDate,
  deliveryWindow,
  onSelectWindow,
  customTime,
  onChangeCustomTime,
  compact = false
}) => {
  const { orders, blockedSlots, bookingLimits, notify } = useBakery();
  const [capacityWarning, setCapacityWarning] = useState<{ iso: string; message: string } | null>(
    null
  );

  const singleWeekPreorderDates = useMemo(() => getSingleWeekThuToSatDates(), []);
  const todayCounts = useMemo(
    () => getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits),
    [orders, blockedSlots, bookingLimits]
  );

  const slotChecks = useMemo(
    () =>
      singleWeekPreorderDates.map((slot) => ({
        ...slot,
        status: checkDateAvailability({
          isoDate: slot.iso,
          category,
          fulfillmentMethod,
          orders,
          blockedSlots,
          limits: bookingLimits
        })
      })),
    [singleWeekPreorderDates, category, fulfillmentMethod, orders, blockedSlots, bookingLimits]
  );

  const openThisWeekSlots = useMemo(
    () => slotChecks.filter((s) => s.status.available),
    [slotChecks]
  );

  const allThisWeekFilledOrPast = openThisWeekSlots.length === 0;

  const selectedAvailability = useMemo(
    () =>
      checkDateAvailability({
        isoDate: selectedDate,
        category,
        fulfillmentMethod,
        orders,
        blockedSlots,
        deliveryWindow,
        customTime,
        limits: bookingLimits
      }),
    [selectedDate, category, fulfillmentMethod, orders, blockedSlots, deliveryWindow, customTime, bookingLimits]
  );

  const nextAvailableSlot = useMemo(() => {
    const targetIso = capacityWarning?.iso || selectedDate;
    const afterTarget = openThisWeekSlots.find((s) => s.iso > targetIso);
    return afterTarget || openThisWeekSlots.find((s) => s.iso !== targetIso) || null;
  }, [openThisWeekSlots, capacityWarning?.iso, selectedDate]);

  const needsBaked = category === 'baked_goods' || category === 'joint';

  const normalizedCustomInput24 = normalizeTimeTo24(customTime);
  const isCustomTimeBlockedOnDate =
    deliveryWindow === 'custom' &&
    Boolean(normalizedCustomInput24) &&
    selectedAvailability.blockedCustomTimes.some(
      (t) => normalizeTimeTo24(t) === normalizedCustomInput24
    );

  const fulfillmentLabel = fulfillmentMethod === 'pickup' ? 'Pickup' : 'Delivery';

  const handleDateAttempt = (slot: (typeof slotChecks)[number]) => {
    if (slot.status.isPast) {
      return;
    }
    if (slot.status.available) {
      setCapacityWarning(null);
      onSelectDate(slot.iso);
      return;
    }
    const msg =
      todayCounts.isBakedGoodsIntakeBlocked || allThisWeekFilledOrPast
        ? getBakedGoodsMaxedOutMessage()
        : slot.status.reason || DELIVERY_DAY_FILLED_MSG;
    setCapacityWarning({ iso: slot.iso, message: msg });
    notify(msg, 'warning');
  };

  const showUnavailableBanner =
    needsBaked &&
    Boolean(
      todayCounts.isBakedGoodsIntakeBlocked ||
        allThisWeekFilledOrPast ||
        capacityWarning ||
        (!selectedAvailability.available &&
          selectedAvailability.reason &&
          !selectedAvailability.isTimeBlocked)
    );

  const bannerMessage =
    todayCounts.isBakedGoodsIntakeBlocked || allThisWeekFilledOrPast
      ? getBakedGoodsMaxedOutMessage()
      : capacityWarning?.message || selectedAvailability.reason || DELIVERY_DAY_FILLED_MSG;

  return (
    <div className="space-y-4 text-xs">
      {/* Schedule Header Banner (No month calendar, no future pre-orders, no numeric caps) */}
      {needsBaked && (
        <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] p-3 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-[#4D0E13]">
              <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
              <span>
                {fulfillmentLabel} Day &amp; Time Picker (Thu – Sat)
              </span>
            </div>
            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-[#C8A49F] text-[#4D0E13]">
              Pre-Orders: Mon–Wed · Delivery: Thu–Sat Evening
            </span>
          </div>
          <p className="text-[11px] text-[#52393B] leading-relaxed">
            Pre-order days run Monday – Wednesday, and deliveries run strictly Thursday – Saturday evening with limited daily slots. Choose an open day below.
          </p>
        </div>
      )}

      {/* Sweet Automatic Capacity Notification */}
      {showUnavailableBanner && (
        <div className="rounded-xl bg-amber-50 border-2 border-amber-300 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[11px] text-amber-950 font-medium">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{bannerMessage}</span>
          </div>
          {nextAvailableSlot && !todayCounts.isBakedGoodsIntakeBlocked && (
            <button
              type="button"
              onClick={() => {
                setCapacityWarning(null);
                onSelectDate(nextAvailableSlot.iso);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3 py-1.5 text-[11px] font-bold transition shrink-0"
            >
              Choose {nextAvailableSlot.dayName} ({nextAvailableSlot.shortLabel})
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Strictly This Week's Thu–Sat Delivery Cards (No calendar grid, no future pre-orders) */}
      {needsBaked && (
        <div className="space-y-1.5">
          <span className="font-semibold text-[#4D0E13] block text-[11px]">
            Select This Week&apos;s Delivery Day (Thursday – Saturday Evening) *:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {slotChecks.map((slot) => {
              const isSelected = selectedDate === slot.iso && slot.status.available;
              const isPast = slot.status.isPast;
              const isFilled = !isPast && !slot.status.available;

              return (
                <button
                  key={slot.iso}
                  type="button"
                  disabled={isPast}
                  onClick={() => handleDateAttempt(slot)}
                  className={`p-3 rounded-xl border text-left transition ${
                    isPast
                      ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                      : isFilled
                      ? 'bg-red-50/70 border-red-200 text-red-700 hover:bg-red-50'
                      : isSelected
                      ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                      : 'bg-white border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <strong className="text-xs truncate">{slot.dayName}</strong>
                  </div>
                  <span className="text-[11px] opacity-85 font-mono block mt-0.5">
                    {slot.shortLabel}
                  </span>
                  {isPast ? (
                    <span className="text-[10px] font-bold text-gray-400 block mt-1">
                      Day Passed
                    </span>
                  ) : isFilled ? (
                    <span className="text-[10px] font-bold text-red-600 block mt-1">
                      Filled · Choose Another Day
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-mono block mt-1 ${
                        isSelected ? 'text-[#C8A49F]' : 'text-[#4D0E13]'
                      }`}
                    >
                      Limited Slots Open
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Date Live Availability Status Bar (Zero numeric limits exposed) */}
      {needsBaked &&
        selectedDate &&
        (selectedAvailability.available || selectedAvailability.isTimeBlocked) && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
                year: 'numeric'
              })}
            </span>
            <span className="font-mono text-[10px] font-bold">
              Limited Slots Open · Delivery Day Available
            </span>
          </div>
        )}

      {/* Delivery / Pickup Time Window & Exact Time Picker */}
      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="font-semibold text-[#4D0E13] block">
            {fulfillmentLabel} Time Needed Breakdown *:
          </label>
          <button
            type="button"
            onClick={() => onSelectWindow('custom')}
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

        <div className={compact ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-1 sm:grid-cols-3 gap-2'}>
          {STUDIO_TIME_WINDOWS.map((slot) => {
            const isBlockedWin = selectedAvailability.blockedWindows.includes(slot.id);
            const active =
              (deliveryWindow === slot.id ||
                (slot.id === 'midday' && deliveryWindow === 'afternoon')) &&
              !isBlockedWin;

            return (
              <button
                key={slot.id}
                type="button"
                disabled={isBlockedWin}
                onClick={() => onSelectWindow(slot.id)}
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
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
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
              Select Exact {fulfillmentLabel} Time *:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
              <input
                type="time"
                value={normalizeTimeTo24(customTime).match(/^\d{2}:\d{2}$/) ? normalizeTimeTo24(customTime) : ''}
                onChange={(e) => {
                  const val24 = e.target.value;
                  onChangeCustomTime(val24 ? formatTime24To12(val24) : '');
                }}
                className="w-full rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
              <input
                type="text"
                value={customTime}
                onChange={(e) => onChangeCustomTime(e.target.value)}
                placeholder="Or write exact time (e.g. 2:30 PM)"
                className="w-full rounded-xl border border-[#C8A49F] bg-white p-2.5 text-xs font-semibold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
            </div>
            {isCustomTimeBlockedOnDate && (
              <p className="text-[11px] text-red-700 font-bold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {formatTime24To12(customTime)} is full on {selectedDate}. Please choose another time.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
