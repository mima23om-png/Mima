import React, { useMemo, useState } from 'react';
import { useBakery } from '../context/BakeryContext';
import { DeliveryWindow, Order } from '../types';
import {
  formatTime24To12,
  getDateBookingStats,
  getTodayOrderCounts,
  isCustomCakeExpressOrder,
  isCustomCakeOrder,
  normalizeTimeTo24,
  toLocalIsoDate
} from '../utils/orderGuards';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Unlock,
  Plus,
  Minus,
  X,
  Cake,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Zap
} from 'lucide-react';

interface OwnerCustomCakeCalendarProps {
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

export const OwnerCustomCakeCalendar: React.FC<OwnerCustomCakeCalendarProps> = ({
  onInspectOrder
}) => {
  const {
    orders,
    blockedSlots,
    bookingLimits,
    upsertBlockedSlot,
    upsertBlockedSlotsBatch,
    notify
  } = useBakery();

  const limit48h = bookingLimits.customCake48hDailyLimit;
  const limit24h = bookingLimits.customCake24hDailyLimit;
  const dailyCustomLimit = limit48h + limit24h;

  const todayIso = toLocalIsoDate(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [timeInput, setTimeInput] = useState<string>('10:00');
  const [noteInput, setNoteInput] = useState<string>('');
  const [orderListFilter, setOrderListFilter] = useState<'scheduled' | 'ordered_on'>('scheduled');

  const todayCounts = useMemo(
    () => getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits),
    [orders, blockedSlots, bookingLimits]
  );

  const selectedRule = useMemo(
    () =>
      blockedSlots.find((b) => b.date === selectedDate) || {
        date: selectedDate,
        blockCustomCake: false,
        blockBakedGoods: false,
        manualCustomSlotsBlocked48h: 0,
        manualCustomSlotsBlocked24h: 0,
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

  const customOrdersForView = useMemo(() => {
    const filtered = orders.filter((ord) => {
      if (ord.status === 'cancelled' || !isCustomCakeOrder(ord)) return false;
      if (orderListFilter === 'scheduled') {
        return ord.scheduledDate === selectedDate;
      }
      if (!ord.createdAt) return false;
      const cDate = new Date(ord.createdAt);
      return !isNaN(cDate.getTime()) && toLocalIsoDate(cDate) === selectedDate;
    });
    return filtered.sort((a, b) =>
      formatPickedOrderTime(a).sortKey.localeCompare(formatPickedOrderTime(b).sortKey)
    );
  }, [orders, selectedDate, orderListFilter]);

  const monthTitle = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const handleToggleCustomDayBlock = () => {
    const next = !selectedRule.blockCustomCake;
    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      blockCustomCake: next,
      note: noteInput.trim() || selectedRule.note
    });
    notify(
      next
        ? `Custom cakes blocked for ${selectedDate}.`
        : `Custom cake bookings reopened on ${selectedDate}.`,
      'info'
    );
  };

  const handleAdjustManualSlots = (tier: '48h' | '24h', delta: number) => {
    const cur =
      tier === '48h'
        ? selectedRule.manualCustomSlotsBlocked48h || 0
        : selectedRule.manualCustomSlotsBlocked24h || 0;
    const cap = tier === '48h' ? limit48h : limit24h;
    const nextVal = Math.max(0, Math.min(cap, cur + delta));
    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      manualCustomSlotsBlocked48h:
        tier === '48h' ? nextVal : selectedRule.manualCustomSlotsBlocked48h || 0,
      manualCustomSlotsBlocked24h:
        tier === '24h' ? nextVal : selectedRule.manualCustomSlotsBlocked24h || 0,
      note: noteInput.trim() || selectedRule.note
    });
    notify(
      `${tier === '48h' ? '48h+ Standard' : '24h Express'} manual slot blocks on ${selectedDate} set to ${nextVal}.`,
      'success'
    );
  };

  const handleClearCustomBlocksOnDate = () => {
    upsertBlockedSlot({
      ...selectedRule,
      date: selectedDate,
      blockCustomCake: false,
      manualCustomSlotsBlocked48h: 0,
      manualCustomSlotsBlocked24h: 0,
      blockedWindows: [],
      blockedCustomTimes: [],
      note: ''
    });
    setNoteInput('');
    notify(`Custom cake blocks cleared for ${selectedDate}.`, 'success');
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
    notify(`Custom cake off-day note saved for ${selectedDate}.`, 'success');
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

  const handleBulkCustomCakeBlock = (dates: string[], block: boolean, scopeLabel: string) => {
    const note = noteInput.trim();
    const updates = dates.map((iso) => {
      const existing = blockedSlots.find((b) => b.date === iso);
      return {
        ...(existing || {}),
        date: iso,
        blockBakedGoods: existing?.blockBakedGoods ?? false,
        blockCustomCake: block,
        note: block ? (note || existing?.note || `${scopeLabel} custom cake off-days`) : existing?.note || ''
      };
    });
    upsertBlockedSlotsBatch(updates);
    notify(
      block
        ? `Custom cakes blocked for ${scopeLabel} (${dates.length} days).`
        : `Custom cakes reopened for ${scopeLabel} (${dates.length} days).`,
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

  const customBlockedRules = useMemo(
    () =>
      blockedSlots.filter(
        (r) =>
          Boolean(r.blockCustomCake) ||
          (r.manualCustomSlotsBlocked48h || 0) > 0 ||
          (r.manualCustomSlotsBlocked24h || 0) > 0 ||
          Boolean(r.blockedWindows?.length) ||
          Boolean(r.blockedCustomTimes?.length)
      ),
    [blockedSlots]
  );

  const manual48 = selectedRule.manualCustomSlotsBlocked48h || 0;
  const manual24 = selectedRule.manualCustomSlotsBlocked24h || 0;
  const used48 = selectedStats.custom48hCount + manual48;
  const used24 = selectedStats.custom24hCount + manual24;

  const todayRule = blockedSlots.find((b) => b.date === todayIso);

  return (
    <div className="space-y-6 text-xs">
      {/* Custom Cake Daily Capacity KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#D8C4AC] p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#735659] block">
              Daily Custom Cake Capacity
            </span>
            <strong className="font-serif text-xl font-bold text-[#2D161A]">
              {dailyCustomLimit} Slots / Day
            </strong>
            <span className="text-[11px] text-[#4D0E13] block mt-0.5">
              {limit48h} (48h+ Standard) + {limit24h} (24h Express)
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] flex items-center justify-center shrink-0">
            <Cake className="w-5 h-5 text-[#4D0E13]" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#C8A49F] p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#735659] block">
              Today&apos;s Intake ({todayIso})
            </span>
            <strong
              className={`font-serif text-xl font-bold ${
                todayCounts.isCustomCakeIntakeBlocked ? 'text-red-700' : 'text-[#4D0E13]'
              }`}
            >
              {todayCounts.isCustomCakeIntakeBlocked ? 'Blocked / Filled' : 'Open for Bookings'}
            </strong>
            <span className="text-[11px] text-[#52393B] block mt-0.5">
              48h+: {Math.max(0, limit48h - todayCounts.custom48hRemainingToday)}/{limit48h} · 24h:{' '}
              {Math.max(0, limit24h - todayCounts.custom24hRemainingToday)}/{limit24h}
            </span>
          </div>
          {todayRule?.blockCustomCake ? (
            <button
              type="button"
              onClick={() => {
                upsertBlockedSlot({ ...todayRule, blockCustomCake: false });
                notify(`Reopened today (${todayIso}) for custom cake bookings!`, 'success');
              }}
              className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold shrink-0"
            >
              Unblock Today
            </button>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-[#4D0E13]" />
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#34080C] text-white p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#C8A49F] block">
              Owner Custom Cake Blocks
            </span>
            <strong className="font-serif text-xl font-bold">
              {customBlockedRules.length} {customBlockedRules.length === 1 ? 'Date' : 'Dates'} Set
            </strong>
            <span className="text-[11px] text-[#C8A49F] block mt-0.5">
              Block full days, hours, or 1–5 slots manually
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-[#C8A49F]" />
          </div>
        </div>
      </div>

      {/* Main Split: Custom Cake Calendar Grid + Day Controls & Custom Cake Order List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#D8C4AC] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#4D0E13] font-bold">
                Custom Cakes Work &amp; Booking Calendar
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

              const cellManual48 = rule?.manualCustomSlotsBlocked48h || 0;
              const cellManual24 = rule?.manualCustomSlotsBlocked24h || 0;
              const cellUsed48 = stats.custom48hCount + cellManual48;
              const cellUsed24 = stats.custom24hCount + cellManual24;
              const cellTotalUsed = cellUsed48 + cellUsed24;

              const dayBlocked =
                Boolean(rule?.blockCustomCake) || cellTotalUsed >= dailyCustomLimit;
              const hasPartial =
                cellManual48 > 0 ||
                cellManual24 > 0 ||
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
                      : dayBlocked
                      ? 'border-red-300 bg-red-50/70 hover:bg-red-50'
                      : hasPartial || cellTotalUsed > 0
                      ? 'border-amber-300 bg-amber-50/40 hover:bg-amber-50'
                      : 'border-[#D8C4AC] bg-[#EEE4DA]/35 hover:bg-[#F6EFEA]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-xs font-bold leading-none px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-[#4D0E13] text-white'
                          : isSelected
                          ? 'text-[#4D0E13]'
                          : 'text-[#2D161A]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {(rule?.blockCustomCake || hasPartial) && (
                      <Lock className="w-3 h-3 text-red-600 shrink-0" />
                    )}
                  </div>

                  <div className="space-y-0.5 w-full">
                    <div
                      className={`rounded px-1 py-0.5 text-[9px] font-mono font-bold leading-tight truncate ${
                        dayBlocked
                          ? 'bg-red-100 text-red-800'
                          : cellTotalUsed > 0
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'text-[#735659]'
                      }`}
                    >
                      {rule?.blockCustomCake
                        ? 'Day Blocked'
                        : `🎂 ${cellTotalUsed}/${dailyCustomLimit}`}
                    </div>

                    {(cellUsed48 > 0 || cellUsed24 > 0) && (
                      <div className="text-[8px] font-mono text-[#52393B] truncate leading-tight">
                        48h:{cellUsed48}/{limit48h} · 24h:{cellUsed24}/{limit24h}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#D8C4AC] text-[11px] text-[#735659]">
            <span>
              🎂 Custom Cakes (Max {dailyCustomLimit}/day: {limit48h} × 48h+ Standard + {limit24h} × 24h Express)
            </span>
            <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
              <Lock className="w-3 h-3" /> Blocked / Manual Lock
            </span>
          </div>

          {/* Whole-Week & Whole-Month Custom Cake Off-Days Controls */}
          <div className="pt-3 border-t border-[#D8C4AC] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#4D0E13] uppercase tracking-wider">
              Bulk Custom Cake Off-Days:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleBulkCustomCakeBlock(getWeekDatesForSelected(), true, 'Selected Week')}
                className="rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 px-3 py-1.5 text-[11px] font-bold transition"
              >
                Block Week
              </button>
              <button
                type="button"
                onClick={() => handleBulkCustomCakeBlock(getWeekDatesForSelected(), false, 'Selected Week')}
                className="rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-3 py-1.5 text-[11px] font-bold transition"
              >
                Reopen Week
              </button>
              <button
                type="button"
                onClick={() => handleBulkCustomCakeBlock(getMonthDatesForView(), true, monthTitle)}
                className="rounded-xl border border-red-400 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 text-[11px] font-bold transition"
              >
                Block {monthTitle}
              </button>
              <button
                type="button"
                onClick={() => handleBulkCustomCakeBlock(getMonthDatesForView(), false, monthTitle)}
                className="rounded-xl border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 text-[#4D0E13] px-3 py-1.5 text-[11px] font-bold transition"
              >
                Reopen {monthTitle}
              </button>
            </div>
          </div>
        </div>

        {/* Selected Date Controls & Custom Cake Orders List */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-white border border-[#C8A49F] p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#D8C4AC] pb-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#4D0E13] font-bold flex items-center gap-1">
                  <CalendarIcon className="w-3.5 h-3.5" /> Selected Work Day Controls
                </span>
                <h3 className="font-serif text-xl font-bold text-[#2D161A] mt-0.5">
                  {formattedSelectedHeading}
                </h3>
              </div>
              <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13]">
                {selectedDate}
              </span>
            </div>

            {/* 48h+ and 24h Manual Slot Blocking Controls (Block 1, 2 or more slots manually) */}
            <div className="space-y-3">
              <span className="font-bold text-[#4D0E13] uppercase tracking-wider text-[11px] block">
                Manual Slot Blocking (Block 1, 2+ Slots on This Day)
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 48h+ Standard Slots */}
                <div className="rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-mono font-bold text-[#735659]">
                      48h+ Standard ({limit48h} Max)
                    </span>
                    <span className="font-mono text-xs font-bold text-[#4D0E13]">
                      {Math.min(limit48h, used48)}/{limit48h}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#52393B]">
                    Booked: <strong>{selectedStats.custom48hCount}</strong> · Manual:{' '}
                    <strong>{manual48}</strong>
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={manual48 <= 0}
                      onClick={() => handleAdjustManualSlots('48h', -1)}
                      className="p-1.5 rounded-lg bg-white border border-[#C8A49F] text-[#4D0E13] disabled:opacity-40 hover:bg-[#F6EFEA]"
                      aria-label="Unblock 1 48h slot"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-[11px] font-bold text-[#2D161A]">
                      {manual48} Blocked
                    </span>
                    <button
                      type="button"
                      disabled={manual48 >= limit48h}
                      onClick={() => handleAdjustManualSlots('48h', 1)}
                      className="p-1.5 rounded-lg bg-[#4D0E13] text-white disabled:opacity-40 hover:bg-[#3D0A0F]"
                      aria-label="Block 1 48h slot"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 24h Express Slots */}
                <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-mono font-bold text-[#4D0E13]">
                      24h Express ({limit24h} Max)
                    </span>
                    <span className="font-mono text-xs font-bold text-[#4D0E13]">
                      {Math.min(limit24h, used24)}/{limit24h}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#52393B]">
                    Booked: <strong>{selectedStats.custom24hCount}</strong> · Manual:{' '}
                    <strong>{manual24}</strong>
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={manual24 <= 0}
                      onClick={() => handleAdjustManualSlots('24h', -1)}
                      className="p-1.5 rounded-lg bg-white border border-[#C8A49F] text-[#4D0E13] disabled:opacity-40 hover:bg-[#EEE4DA]"
                      aria-label="Unblock 1 24h slot"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-[11px] font-bold text-[#2D161A]">
                      {manual24} Blocked
                    </span>
                    <button
                      type="button"
                      disabled={manual24 >= limit24h}
                      onClick={() => handleAdjustManualSlots('24h', 1)}
                      className="p-1.5 rounded-lg bg-[#4D0E13] text-white disabled:opacity-40 hover:bg-[#3D0A0F]"
                      aria-label="Block 1 24h slot"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Block / Unblock Full Day */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleToggleCustomDayBlock}
                className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition ${
                  selectedRule.blockCustomCake
                    ? 'border-red-400 bg-red-50 text-red-900 font-bold'
                    : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA] text-[#2D161A]'
                }`}
              >
                <div className="text-left">
                  <strong className="block text-xs">
                    {selectedRule.blockCustomCake
                      ? '🔒 Custom Cakes Blocked on This Day (Tap to Unblock)'
                      : 'Block Entire Day for Custom Cakes'}
                  </strong>
                  <span className="text-[10px] opacity-80 font-normal">
                    Toggle off-days when you do not want to take custom cake work on {selectedDate}
                  </span>
                </div>
                {selectedRule.blockCustomCake ? (
                  <Lock className="w-4 h-4 text-red-600 shrink-0" />
                ) : (
                  <Unlock className="w-4 h-4 text-[#4D0E13] shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={handleClearCustomBlocksOnDate}
                className="w-full rounded-xl border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 text-[#4D0E13] py-2 px-3 font-bold text-[11px] transition"
              >
                Reset All Custom Cake Blocks on {selectedDate}
              </button>
            </div>

            {/* Time Windows & Specific Work Hours Blocking */}
            <div className="space-y-3 pt-3 border-t border-[#D8C4AC]">
              <span className="font-bold text-[#4D0E13] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Block Work Time Windows &amp; Specific Hours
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

              <div className="rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] p-3 space-y-2.5">
                <label className="font-semibold text-[#4D0E13] block text-[11px]">
                  Block Exact Hour You Don&apos;t Want to Work:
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
                    <Plus className="w-3.5 h-3.5" /> Block Hour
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

              <div className="space-y-1.5">
                <label className="font-semibold text-[#4D0E13] block text-[11px]">
                  Work / Off-Day Note (Optional):
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="e.g. Out of studio after 2pm"
                    className="flex-1 rounded-xl border border-[#D8C4AC] bg-white p-2 text-xs text-[#2D161A]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="rounded-xl border border-[#4D0E13] bg-[#F6EFEA] text-[#4D0E13] hover:bg-[#C8A49F]/40 px-3 py-2 font-bold text-xs transition shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Custom Cake Orders List on Selected Date (Client Name, Order Date, Delivery Date & Time) */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif text-base font-bold text-[#2D161A]">
                Custom Cake Orders ({selectedDate})
              </h4>
              <div className="flex rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setOrderListFilter('scheduled')}
                  className={`px-2 py-1 rounded-md transition ${
                    orderListFilter === 'scheduled'
                      ? 'bg-[#4D0E13] text-white'
                      : 'text-[#52393B]'
                  }`}
                >
                  Delivery Date
                </button>
                <button
                  type="button"
                  onClick={() => setOrderListFilter('ordered_on')}
                  className={`px-2 py-1 rounded-md transition ${
                    orderListFilter === 'ordered_on'
                      ? 'bg-[#4D0E13] text-white'
                      : 'text-[#52393B]'
                  }`}
                >
                  Order Date
                </button>
              </div>
            </div>

            {customOrdersForView.length === 0 ? (
              <div className="rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] p-4 text-center text-[#735659]">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                No custom cake orders{' '}
                {orderListFilter === 'scheduled' ? 'due for delivery' : 'placed'} on {selectedDate}.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {customOrdersForView.map((ord) => {
                  const is24h = isCustomCakeExpressOrder(ord);
                  return (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-[#C8A49F] bg-[#F6EFEA]/70 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#4D0E13]">
                            {ord.orderNumber}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase border ${
                              is24h
                                ? 'bg-amber-100 border-amber-300 text-amber-900'
                                : 'bg-white border-[#C8A49F] text-[#34080C]'
                            }`}
                          >
                            {is24h ? '24h Express' : '48h+ Standard'}
                          </span>
                        </div>
                        <p className="font-bold text-xs text-[#2D161A] truncate">
                          Client: {ord.customerName}
                        </p>
                        <p className="text-[10px] text-[#52393B]">
                          <strong>Order Date:</strong> {formatOrderCreatedDate(ord.createdAt)}
                        </p>
                        <p className="text-[10px] text-[#4D0E13] font-semibold capitalize">
                          <strong>Delivery Date &amp; Time:</strong> {ord.scheduledDate} ·{' '}
                          {formatPickedOrderTime(ord).label} ({ord.fulfillmentMethod})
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
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upcoming Custom Cake Blocks Quick Overview */}
      {customBlockedRules.length > 0 && (
        <div className="rounded-3xl bg-white border border-[#D8C4AC] p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#4D0E13]" />
            <h4 className="font-serif text-base font-bold text-[#2D161A]">
              Active Custom Cake Day, Slot &amp; Time Blocks ({customBlockedRules.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {customBlockedRules.map((rule) => (
              <div
                key={`cc_${rule.date}`}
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
                    {rule.blockCustomCake && (
                      <span className="rounded bg-red-100 text-red-800 px-1.5 py-0.5 text-[9px] font-bold">
                        Custom Cakes Blocked
                      </span>
                    )}
                    {(rule.manualCustomSlotsBlocked48h || 0) > 0 && (
                      <span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[9px] font-bold">
                        48h+: -{rule.manualCustomSlotsBlocked48h} Slot(s)
                      </span>
                    )}
                    {(rule.manualCustomSlotsBlocked24h || 0) > 0 && (
                      <span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[9px] font-bold">
                        24h: -{rule.manualCustomSlotsBlocked24h} Slot(s)
                      </span>
                    )}
                    {rule.blockedWindows?.map((w) => (
                      <span
                        key={w}
                        className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[9px] font-bold capitalize"
                      >
                        {w} Off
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
                  onClick={() => {
                    upsertBlockedSlot({
                      ...rule,
                      blockCustomCake: false,
                      manualCustomSlotsBlocked48h: 0,
                      manualCustomSlotsBlocked24h: 0
                    });
                    notify(`Cleared custom cake block for ${rule.date}.`, 'success');
                  }}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-100 shrink-0"
                  title="Clear custom cake block"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
