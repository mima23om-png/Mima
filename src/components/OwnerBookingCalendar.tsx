import React, { useMemo, useState } from 'react';
import { useBakery } from '../context/BakeryContext';
import { DeliveryWindow, Order } from '../types';
import {
  formatTime24To12,
  getDateBookingStats,
  getTodayOrderCounts,
  isThuToSatDate,
  normalizeTimeTo24,
  toLocalIsoDate
} from '../utils/orderGuards';
import { OwnerCustomCakeCalendar } from './OwnerCustomCakeCalendar';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Unlock,
  Plus,
  X,
  Cookie,
  Cake,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Truck
} from 'lucide-react';

interface OwnerBookingCalendarProps {
  onInspectOrder: (orderId: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STUDIO_WINDOWS: { id: 'morning' | 'midday' | 'evening'; label: string; time: string }[] = [
  { id: 'morning', label: 'Morning Window', time: '9:00 AM – 11:30 AM' },
  { id: 'midday', label: 'Midday Window', time: '12:30 PM – 3:00 PM' },
  { id: 'evening', label: 'Evening Window', time: '4:30 PM – 7:00 PM' }
];

const formatPickedOrderTime = (ord: Order): { label: string; sortKey: string } => {
  if (ord.customTime && !ord.customTime.startsWith('Future Pre-order Note:')) {
    const clean = ord.customTime.trim();
    const norm24 = normalizeTimeTo24(clean);
    return {
      label: formatTime24To12(norm24) || clean,
      sortKey: /^\d{2}:\d{2}$/.test(norm24) ? norm24 : '12:00'
    };
  }
  switch (ord.deliveryWindow) {
    case 'morning':
      return { label: '9:00 AM – 11:30 AM (Morning)', sortKey: '09:00' };
    case 'evening':
      return { label: '4:30 PM – 7:00 PM (Evening)', sortKey: '16:30' };
    case 'midday':
    case 'afternoon':
    default:
      return { label: '12:30 PM – 3:00 PM (Midday)', sortKey: '12:30' };
  }
};

const formatOrderCreatedDate = (iso?: string): string => {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const OwnerBookingCalendar: React.FC<OwnerBookingCalendarProps> = ({
  onInspectOrder
}) => {
  const {
    orders,
    blockedSlots,
    bookingLimits,
    upsertBlockedSlot,
    upsertBlockedSlotsBatch,
    removeBlockedSlot,
    notify
  } = useBakery();

  const bakedPreOrderLimit = bookingLimits.bakedPreOrderDailyLimit;
  const bakedDeliveryLimit = bookingLimits.bakedDeliveryDailyLimit;
  const customCakeTotalLimit =
    bookingLimits.customCake48hDailyLimit + bookingLimits.customCake24hDailyLimit;

  const [calendarMode, setCalendarMode] = useState<'baked_goods' | 'custom_cakes'>('baked_goods');
  const todayIso = toLocalIsoDate(new Date());
  const todayCounts = useMemo(
    () => getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits),
    [orders, blockedSlots, bookingLimits]
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [timeInput, setTimeInput] = useState<string>('10:00');
  const [noteInput, setNoteInput] = useState<string>('');

  const selectedRule = useMemo(
    () =>
      blockedSlots.find((b) => b.date === selectedDate) || {
        date: selectedDate,
        blockCustomCake: false,
        blockBakedGoods: false,
        blockedWindows: [],
        blockedCustomTimes: [],
        note: ''
      },
    [blockedSlots, selectedDate]
  );

  React.useEffect(() => {
    const rule = blockedSlots.find((b) => b.date === selectedDate);
    setNoteInput(rule?.note || '');
  }, [selectedDate, blockedSlots]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { iso: string; dayNum: number; isEmpty?: boolean }[] = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push({ iso: `empty_${i}`, dayNum: 0, isEmpty: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month, d, 12, 0, 0);
      cells.push({
        iso: toLocalIsoDate(dateObj),
        dayNum: d
      });
    }
    return cells;
  }, [viewMonth]);

  const selectedStats = useMemo(
    () => getDateBookingStats(orders, selectedDate),
    [orders, selectedDate]
  );

  // Filter strictly to Baked Goods / Joint orders on the calendar (Custom-Cake-only bookings use daily 24h/48h studio limit without a calendar)
  const { bakeryTimeLog, bakedOrdersOnDate } = useMemo(() => {
    const bakeryList: { ord: Order; timeLabel: string; sortKey: string }[] = [];
    const bakedList: Order[] = [];

    selectedStats.ordersOnDate.forEach((ord) => {
      const isBakery =
        ord.orderCategory === 'baked_goods' ||
        ord.orderCategory === 'joint' ||
        (!ord.orderCategory && ord.items.some((i) => i.type !== 'custom_cake'));

      if (isBakery) {
        const { label, sortKey } = formatPickedOrderTime(ord);
        bakeryList.push({ ord, timeLabel: label, sortKey });
        bakedList.push(ord);
      }
    });

    bakeryList.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    return { bakeryTimeLog: bakeryList, bakedOrdersOnDate: bakedList };
  }, [selectedStats.ordersOnDate]);

  const monthTitle = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const handleToggleBakedGoodsBlock = () => {
    const next = !selectedRule.blockBakedGoods;
    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      blockBakedGoods: next,
      note: noteInput.trim() || selectedRule.note
    });
    notify(
      next
        ? `Baked goods orders blocked on ${selectedDate}.`
        : `Baked goods bookings reopened on ${selectedDate}.`,
      'info'
    );
  };

  const handleUnblockEntireDay = () => {
    removeBlockedSlot(selectedDate);
    setNoteInput('');
    notify(`All blocks cleared for ${selectedDate}.`, 'success');
  };

  const handleToggleWindow = (winId: 'morning' | 'midday' | 'evening') => {
    const currentWins = selectedRule.blockedWindows || [];
    const exists = currentWins.includes(winId);
    const nextWins: DeliveryWindow[] = exists
      ? currentWins.filter((w) => w !== winId)
      : [...currentWins, winId];

    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      blockedWindows: nextWins,
      note: noteInput.trim() || selectedRule.note
    });
  };

  const handleAddBlockedTime = () => {
    const norm = normalizeTimeTo24(timeInput);
    if (!norm || !/^\d{2}:\d{2}$/.test(norm)) {
      notify('Please pick a valid hour to block.', 'warning');
      return;
    }
    const existing = selectedRule.blockedCustomTimes || [];
    if (existing.includes(norm)) {
      notify(`${formatTime24To12(norm)} is already blocked on ${selectedDate}.`, 'info');
      return;
    }
    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      blockedCustomTimes: [...existing, norm].sort(),
      note: noteInput.trim() || selectedRule.note
    });
    notify(`Blocked ${formatTime24To12(norm)} on ${selectedDate}.`, 'success');
  };

  const handleRemoveBlockedTime = (time24: string) => {
    const nextTimes = (selectedRule.blockedCustomTimes || []).filter((t) => t !== time24);
    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      blockedCustomTimes: nextTimes,
      note: noteInput.trim() || selectedRule.note
    });
  };

  const handleSaveNote = () => {
    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      note: noteInput.trim()
    });
    notify(`Schedule note saved for ${selectedDate}.`, 'success');
  };

  const getWeekDatesForSelected = () => {
    const base = new Date(`${selectedDate}T12:00:00`);
    const dow = base.getDay();
    const sunday = new Date(base);
    sunday.setDate(base.getDate() - dow);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      return toLocalIsoDate(d);
    });
  };

  const getMonthDatesForView = () => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: days }, (_, idx) =>
      toLocalIsoDate(new Date(year, month, idx + 1, 12, 0, 0))
    );
  };

  const handleBulkBakedBlock = (dates: string[], block: boolean, scopeLabel: string) => {
    const note = noteInput.trim();
    const updates = dates.map((iso) => {
      const existing = blockedSlots.find((b) => b.date === iso);
      return {
        ...(existing || {}),
        date: iso,
        blockCustomCake: existing?.blockCustomCake ?? false,
        blockBakedGoods: block,
        note: block ? (note || existing?.note || `${scopeLabel} closed`) : existing?.note || ''
      };
    });
    upsertBlockedSlotsBatch(updates);
    notify(
      block
        ? `Baked goods blocked for ${scopeLabel} (${dates.length} days).`
        : `Baked goods reopened for ${scopeLabel} (${dates.length} days).`,
      block ? 'info' : 'success'
    );
  };

  const formattedSelectedHeading = useMemo(() => {
    const d = new Date(`${selectedDate}T12:00:00`);
    if (isNaN(d.getTime())) return selectedDate;
    return d.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }, [selectedDate]);

  const selectedIsThuToSat = isThuToSatDate(selectedDate);
  const bakedOnlyBlockedSlots = useMemo(
    () =>
      blockedSlots.filter(
        (r) =>
          Boolean(r.blockBakedGoods) ||
          Boolean(r.blockedWindows?.length) ||
          Boolean(r.blockedCustomTimes?.length) ||
          Boolean(r.note)
      ),
    [blockedSlots]
  );

  return (
    <div className="space-y-6 text-xs">
      {/* Separate Owner Calendar Switcher: Baked Goods (Thu–Sat) vs Custom Cakes (48h+ / 24h) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-[#D8C4AC] p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCalendarMode('baked_goods')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
              calendarMode === 'baked_goods'
                ? 'bg-[#4D0E13] text-white shadow-sm'
                : 'bg-[#EEE4DA]/60 border border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
            }`}
          >
            <Cookie className={`w-4 h-4 ${calendarMode === 'baked_goods' ? 'text-[#C8A49F]' : 'text-[#4D0E13]'}`} />
            Baked Goods Calendar (Thu – Sat)
          </button>

          <button
            type="button"
            onClick={() => setCalendarMode('custom_cakes')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
              calendarMode === 'custom_cakes'
                ? 'bg-[#4D0E13] text-white shadow-sm'
                : 'bg-[#EEE4DA]/60 border border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
            }`}
          >
            <Cake className={`w-4 h-4 ${calendarMode === 'custom_cakes' ? 'text-[#C8A49F]' : 'text-[#4D0E13]'}`} />
            Custom Cakes Calendar (48h+ / 24h)
          </button>
        </div>

        <span className="text-[11px] font-mono text-[#735659] px-2">
          {calendarMode === 'custom_cakes'
            ? `Custom Cakes: ${customCakeTotalLimit}/day (${bookingLimits.customCake48hDailyLimit} × 48h+ · ${bookingLimits.customCake24hDailyLimit} × 24h)`
            : `Baked Goods: ${bakedPreOrderLimit} Pre-Orders/day · ${bakedDeliveryLimit} Deliveries/Thu–Sat`}
        </span>
      </div>

      {calendarMode === 'custom_cakes' ? (
        <OwnerCustomCakeCalendar onInspectOrder={onInspectOrder} />
      ) : (
        <>
      {/* Baked Goods Capacity Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#D8C4AC] p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#735659] block">
              Daily Pre-Order Cap (Mon–Wed)
            </span>
            <strong className="font-serif text-xl font-bold text-[#2D161A]">
              {todayCounts.todayBakedGoodsCount} / {bakedPreOrderLimit} Today
            </strong>
            <span className="text-[11px] text-[#4D0E13] block mt-0.5">
              Auto-blocks once {bakedPreOrderLimit} pre-orders fill in a day
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] flex items-center justify-center shrink-0">
            <Cookie className="w-5 h-5 text-[#4D0E13]" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#C8A49F] p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#735659] block">
              Thu – Sat Delivery Limit
            </span>
            <strong className="font-serif text-xl font-bold text-[#4D0E13]">
              {bakedDeliveryLimit} Deliveries / Day
            </strong>
            <span className="text-[11px] text-[#52393B] block mt-0.5">
              Pre-orders: Mon – Wed · Delivery: Thu – Sat
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5 text-[#4D0E13]" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#34080C] text-white p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#C8A49F] block">
              Manual Date &amp; Time Blocks
            </span>
            <strong className="font-serif text-xl font-bold">
              {bakedOnlyBlockedSlots.length} {bakedOnlyBlockedSlots.length === 1 ? 'Date' : 'Dates'} Set
            </strong>
            <span className="text-[11px] text-[#C8A49F] block mt-0.5">
              Tap any Thu–Sat date to lock or inspect times
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-[#C8A49F]" />
          </div>
        </div>
      </div>

      {/* Main Split: Baked Goods Calendar Grid + Selected Date Inspector & Client Time Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Owner Month Calendar (Baked Goods Thu-Sat Only) */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#D8C4AC] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#4D0E13] font-bold">
                Baked Goods Delivery Calendar (Thu – Sat)
              </span>
              <h2 className="font-serif text-2xl font-bold text-[#2D161A]">{monthTitle}</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(toLocalIsoDate(now));
                }}
                className="px-3 py-1.5 rounded-xl border border-[#C8A49F] bg-[#F6EFEA] text-[#4D0E13] font-bold hover:bg-[#C8A49F]/40 transition"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                className="p-2 rounded-xl border border-[#D8C4AC] text-[#4D0E13] hover:bg-[#EEE4DA]"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                className="p-2 rounded-xl border border-[#D8C4AC] text-[#4D0E13] hover:bg-[#EEE4DA]"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-mono uppercase font-bold text-[#735659] py-1.5"
              >
                {wd}
              </div>
            ))}

            {calendarCells.map((cell) => {
              if (cell.isEmpty) {
                return <div key={cell.iso} className="h-24 sm:h-28" />;
              }

              const stats = getDateBookingStats(orders, cell.iso);
              const rule = blockedSlots.find((b) => b.date === cell.iso);
              const isSelected = selectedDate === cell.iso;
              const isToday = cell.iso === todayIso;
              const isDelivDay = isThuToSatDate(cell.iso);

              const bakedFullOrBlocked =
                Boolean(rule?.blockBakedGoods) ||
                stats.bakedGoodsCount >= bakedPreOrderLimit ||
                stats.bakedGoodsDeliveryCount >= bakedDeliveryLimit;
              const hasPartialTimeBlock =
                Boolean(rule?.blockedWindows?.length) ||
                Boolean(rule?.blockedCustomTimes?.length);

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`h-24 sm:h-28 rounded-2xl border p-1.5 text-left flex flex-col justify-between transition ${
                    isSelected
                      ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] shadow-sm ring-2 ring-[#C8A49F]/60'
                      : !isDelivDay
                      ? 'border-gray-100 bg-gray-50/70 text-gray-400 hover:bg-gray-100/70'
                      : bakedFullOrBlocked
                      ? 'border-red-300 bg-red-50/70 hover:bg-red-50'
                      : hasPartialTimeBlock || rule?.note
                      ? 'border-amber-300 bg-amber-50/50 hover:bg-amber-50'
                      : 'border-[#D8C4AC] bg-[#EEE4DA]/40 hover:bg-[#F6EFEA]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-xs font-bold leading-none px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-[#4D0E13] text-white'
                          : isSelected
                          ? 'text-[#4D0E13]'
                          : !isDelivDay
                          ? 'text-gray-400'
                          : 'text-[#2D161A]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {(rule?.blockBakedGoods || hasPartialTimeBlock) && (
                      <Lock className="w-3 h-3 text-red-600 shrink-0" />
                    )}
                  </div>

                  {isDelivDay ? (
                    <div className="space-y-0.5 w-full">
                      <div
                        className={`rounded px-1 py-0.5 text-[9px] font-mono font-bold leading-tight truncate ${
                          bakedFullOrBlocked
                            ? 'bg-red-100 text-red-800'
                            : stats.bakedGoodsDeliveryCount >= 20
                            ? 'bg-amber-100 text-amber-900'
                            : stats.bakedGoodsCount > 0
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'text-[#735659]'
                        }`}
                      >
                        {rule?.blockBakedGoods
                          ? 'Baked: Blocked'
                          : `🚚 ${stats.bakedGoodsDeliveryCount}/${bakedDeliveryLimit}`}
                      </div>

                      {stats.bakedGoodsCount > 0 && (
                        <div className="rounded px-1 py-0.5 text-[9px] font-mono font-bold leading-tight truncate bg-blue-50 text-blue-900">
                          🥐 {stats.bakedGoodsCount} Total
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-[9px] font-mono text-gray-400 leading-tight">
                      Pre-order day
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#D8C4AC] text-[11px] text-[#735659]">
            <span>🚚 Deliveries (Max {bakedDeliveryLimit}/Thu–Sat)</span>
            <span>🥐 Total Pre-Orders ({bakedPreOrderLimit}/day intake cap)</span>
            <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
              <Lock className="w-3 h-3" /> Blocked / Filled
            </span>
          </div>

          {/* Whole-Week & Whole-Month Baked Goods Blocking Controls */}
          <div className="pt-3 border-t border-[#D8C4AC] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#4D0E13] uppercase tracking-wider">
              Bulk Baked Goods Schedule:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleBulkBakedBlock(getWeekDatesForSelected(), true, 'Selected Week')}
                className="rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 px-3 py-1.5 text-[11px] font-bold transition"
              >
                Block Week
              </button>
              <button
                type="button"
                onClick={() => handleBulkBakedBlock(getWeekDatesForSelected(), false, 'Selected Week')}
                className="rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-3 py-1.5 text-[11px] font-bold transition"
              >
                Reopen Week
              </button>
              <button
                type="button"
                onClick={() => handleBulkBakedBlock(getMonthDatesForView(), true, monthTitle)}
                className="rounded-xl border border-red-400 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 text-[11px] font-bold transition"
              >
                Block {monthTitle}
              </button>
              <button
                type="button"
                onClick={() => handleBulkBakedBlock(getMonthDatesForView(), false, monthTitle)}
                className="rounded-xl border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 text-[#4D0E13] px-3 py-1.5 text-[11px] font-bold transition"
              >
                Reopen {monthTitle}
              </button>
            </div>
          </div>
        </div>

        {/* Selected Date Controls & Recorded Baked Goods Client Times */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-white border border-[#C8A49F] p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#D8C4AC] pb-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#4D0E13] font-bold flex items-center gap-1">
                  <CalendarIcon className="w-3.5 h-3.5" /> Selected Date Controls
                </span>
                <h3 className="font-serif text-xl font-bold text-[#2D161A] mt-0.5">
                  {formattedSelectedHeading}
                </h3>
              </div>
              <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13]">
                {selectedDate}
              </span>
            </div>

            {!selectedIsThuToSat && (
              <div className="rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] px-3 py-2 text-[11px] text-[#52393B]">
                Pre-order intake day (Sun–Wed). Baked goods deliveries run strictly{' '}
                <strong>Thursday – Saturday evening</strong>.
              </div>
            )}

            {/* Daily Capacity Meters (Baked Total /30, Deliveries count) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] p-3">
                <span className="text-[10px] uppercase font-mono text-[#735659] block">
                  Baked Goods Orders
                </span>
                <strong
                  className={`font-serif text-lg font-bold ${
                    selectedStats.bakedGoodsCount >= bakedPreOrderLimit ||
                    selectedRule.blockBakedGoods
                      ? 'text-red-700'
                      : 'text-[#2D161A]'
                  }`}
                >
                  {selectedStats.bakedGoodsCount} / {bakedPreOrderLimit}
                </strong>
                <span className="text-[10px] block text-[#735659] mt-0.5">
                  {selectedRule.blockBakedGoods
                    ? 'Blocked'
                    : selectedStats.bakedGoodsCount >= bakedPreOrderLimit
                    ? `${bakedPreOrderLimit}/${bakedPreOrderLimit} Filled`
                    : `${Math.max(0, bakedPreOrderLimit - selectedStats.bakedGoodsCount)} open`}
                </span>
              </div>

              <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-3">
                <span className="text-[10px] uppercase font-mono text-[#4D0E13] block">
                  Courier Deliveries (Max {bakedDeliveryLimit}/Day)
                </span>
                <strong
                  className={`font-serif text-lg font-bold ${
                    selectedStats.bakedGoodsDeliveryCount >= bakedDeliveryLimit
                      ? 'text-red-700'
                      : 'text-[#4D0E13]'
                  }`}
                >
                  {selectedStats.bakedGoodsDeliveryCount} / {bakedDeliveryLimit}
                </strong>
                <span className="text-[10px] block text-[#735659] mt-0.5">
                  {!selectedIsThuToSat
                    ? 'Non-delivery day'
                    : selectedStats.bakedGoodsDeliveryCount >= bakedDeliveryLimit
                    ? `${bakedDeliveryLimit}/${bakedDeliveryLimit} Delivery Cap Filled`
                    : `${Math.max(0, bakedDeliveryLimit - selectedStats.bakedGoodsDeliveryCount)} delivery slots open`}
                </span>
              </div>
            </div>

            {/* Recorded Client-Picked Delivery & Pickup Times Breakdown (Baked Goods Only) */}
            <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#4D0E13] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Baked Goods Times on {selectedDate}
                </span>
                <span className="font-mono text-[10px] font-bold text-[#34080C]">
                  {bakeryTimeLog.length} Scheduled
                </span>
              </div>

              {bakeryTimeLog.length === 0 ? (
                <p className="text-[11px] text-[#735659] italic bg-white/80 rounded-xl px-3 py-2 border border-[#D8C4AC]">
                  No baked goods delivery or pickup times recorded for {selectedDate}.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {bakeryTimeLog.map(({ ord, timeLabel }) => (
                    <div
                      key={`bt_${ord.id}`}
                      className="rounded-xl bg-white border border-[#D8C4AC] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#34080C] text-[11px]">
                            {timeLabel}
                          </span>
                          <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase bg-[#EEE4DA] border border-[#D8C4AC] text-[#34080C]">
                            {ord.fulfillmentMethod}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#2D161A] font-medium truncate">
                          {ord.orderNumber} · {ord.customerName}
                        </p>
                        <p className="text-[10px] text-[#735659]">
                          Order Date: {formatOrderCreatedDate(ord.createdAt)} · Delivery: {ord.scheduledDate}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspectOrder(ord.id)}
                        className="rounded-lg border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 text-[#4D0E13] px-2.5 py-1 text-[10px] font-bold shrink-0"
                      >
                        Inspect
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Baked Goods Date Block Controls */}
            <div className="space-y-2.5">
              <span className="font-bold text-[#4D0E13] uppercase tracking-wider text-[11px] block">
                Baked Goods Date Block
              </span>

              <button
                type="button"
                onClick={handleToggleBakedGoodsBlock}
                className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition ${
                  selectedRule.blockBakedGoods
                    ? 'border-red-400 bg-red-50 text-red-900 font-bold'
                    : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA] text-[#2D161A]'
                }`}
              >
                <div className="text-left">
                  <strong className="block text-xs">
                    {selectedRule.blockBakedGoods
                      ? '🔒 Baked Goods Blocked on This Date'
                      : 'Block Baked Goods Orders on This Date'}
                  </strong>
                  <span className="text-[10px] opacity-80 font-normal">
                    Prevents baked goods pre-orders from picking {selectedDate}
                  </span>
                </div>
                {selectedRule.blockBakedGoods ? (
                  <Lock className="w-4 h-4 text-red-600 shrink-0" />
                ) : (
                  <Unlock className="w-4 h-4 text-[#4D0E13] shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={handleUnblockEntireDay}
                className="w-full rounded-xl border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 text-[#4D0E13] py-2 px-3 font-bold text-[11px] transition"
              >
                Clear All Blocks for {selectedDate}
              </button>
            </div>

            {/* Specific Time Windows & Exact Hours Blocking */}
            <div className="space-y-3 pt-3 border-t border-[#D8C4AC]">
              <span className="font-bold text-[#4D0E13] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Block Specific Time Windows &amp; Hours
              </span>

              <div className="grid grid-cols-1 gap-2">
                {STUDIO_WINDOWS.map((win) => {
                  const isBlocked = (selectedRule.blockedWindows || []).includes(win.id);
                  return (
                    <button
                      key={win.id}
                      type="button"
                      onClick={() => handleToggleWindow(win.id)}
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition ${
                        isBlocked
                          ? 'border-red-300 bg-red-50 text-red-900 font-bold'
                          : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA] text-[#2D161A]'
                      }`}
                    >
                      <div className="text-left">
                        <span className="block">{win.label}</span>
                        <span className="text-[10px] font-mono opacity-80">{win.time}</span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          isBlocked
                            ? 'bg-red-600 text-white'
                            : 'bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F]'
                        }`}
                      >
                        {isBlocked ? 'Blocked' : 'Open'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Exact Hour Picker Block */}
              <div className="rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] p-3 space-y-2.5">
                <label className="font-semibold text-[#4D0E13] block text-[11px]">
                  Block Exact Time Slot (e.g. booked delivery hour):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={timeInput}
                    onChange={(e) => setTimeInput(e.target.value)}
                    className="flex-1 rounded-xl border border-[#D8C4AC] bg-white p-2 text-xs font-mono font-bold text-[#2D161A]"
                  />
                  <button
                    type="button"
                    onClick={handleAddBlockedTime}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3.5 py-2 text-xs font-bold transition shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Block Time
                  </button>
                </div>

                {selectedRule.blockedCustomTimes && selectedRule.blockedCustomTimes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedRule.blockedCustomTimes.map((t24) => (
                      <span
                        key={t24}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-100 border border-red-300 text-red-900 px-2 py-1 text-[11px] font-mono font-bold"
                      >
                        {formatTime24To12(t24)}
                        <button
                          type="button"
                          onClick={() => handleRemoveBlockedTime(t24)}
                          className="hover:text-red-600"
                          aria-label={`Unblock ${formatTime24To12(t24)}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Block Note */}
              <div className="space-y-1.5">
                <label className="font-semibold text-[#4D0E13] block text-[11px]">
                  Booking Note / Reason (Shown when blocked):
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Write reason for date block"
                    className="flex-1 rounded-xl border border-[#D8C4AC] bg-white p-2 text-xs text-[#2D161A]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="rounded-xl border border-[#4D0E13] bg-[#F6EFEA] text-[#4D0E13] hover:bg-[#C8A49F]/40 px-3 py-2 font-bold text-xs transition shrink-0"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Baked Goods Orders Already Booked on Selected Date */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-base font-bold text-[#2D161A]">
                Baked Goods Orders on {selectedDate}
              </h4>
              <span className="font-mono text-[11px] font-bold text-[#4D0E13]">
                {bakedOrdersOnDate.length} Total
              </span>
            </div>

            {bakedOrdersOnDate.length === 0 ? (
              <div className="rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] p-4 text-center text-[#735659]">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                No baked goods orders scheduled for {selectedDate} yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {bakedOrdersOnDate.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-[#4D0E13]">
                          {ord.orderNumber}
                        </span>
                        <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase bg-white border border-[#C8A49F] text-[#34080C]">
                          {ord.orderCategory === 'joint' ? 'Joint Order' : 'Baked Goods'}
                        </span>
                      </div>
                      <p className="font-semibold text-[#2D161A] truncate">{ord.customerName}</p>
                      <p className="text-[10px] text-[#52393B]">
                        <strong>Order Date:</strong> {formatOrderCreatedDate(ord.createdAt)}
                      </p>
                      <p className="text-[10px] text-[#4D0E13] font-semibold capitalize">
                        <strong>Delivery Date &amp; Time:</strong> {ord.scheduledDate} · {formatPickedOrderTime(ord).label} ({ord.fulfillmentMethod})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectOrder(ord.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-2.5 py-1.5 text-[11px] font-bold shrink-0 transition"
                    >
                      <Eye className="w-3 h-3" /> Inspect
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upcoming Blocked Dates Quick List */}
      {bakedOnlyBlockedSlots.length > 0 && (
        <div className="rounded-3xl bg-white border border-[#D8C4AC] p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#4D0E13]" />
            <h4 className="font-serif text-base font-bold text-[#2D161A]">
              Active Blocked Dates &amp; Time Slots ({bakedOnlyBlockedSlots.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {bakedOnlyBlockedSlots.map((rule) => (
              <div
                key={rule.date}
                className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/50 p-3 flex items-start justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(rule.date);
                    const d = new Date(`${rule.date}T12:00:00`);
                    if (!isNaN(d.getTime())) {
                      setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                    }
                  }}
                  className="text-left min-w-0 flex-1"
                >
                  <strong className="font-mono text-xs text-[#4D0E13] block">{rule.date}</strong>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {rule.blockBakedGoods && (
                      <span className="rounded bg-red-100 text-red-800 px-1.5 py-0.5 text-[9px] font-bold">
                        Baked Goods Blocked
                      </span>
                    )}
                    {rule.blockedWindows?.map((w) => (
                      <span
                        key={w}
                        className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[9px] font-bold capitalize"
                      >
                        {w} Blocked
                      </span>
                    ))}
                    {rule.blockedCustomTimes?.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[9px] font-mono font-bold"
                      >
                        {formatTime24To12(t)}
                      </span>
                    ))}
                  </div>
                  {rule.note && (
                    <p className="text-[10px] text-[#52393B] mt-1 truncate">{rule.note}</p>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => removeBlockedSlot(rule.date)}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-100 shrink-0"
                  title="Remove block"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
