import React from 'react';
import { CandleColorId, CandleOptionId, CandleSelection, CandleSettings } from '../types';
import { CANDLE_OPTION_ITEMS, CANDLE_STAPLE_COLORS } from '../data/initialData';
import { Check, Flame } from 'lucide-react';

interface CelebrationCandlesConfiguratorProps {
  selection: CandleSelection;
  onChange: (next: CandleSelection) => void;
  candleSettings: CandleSettings;
}

export const CelebrationCandlesConfigurator: React.FC<CelebrationCandlesConfiguratorProps> = ({
  selection,
  onChange,
  candleSettings
}) => {
  const toggleType = (id: CandleOptionId) => {
    if (candleSettings.optionAvailability[id] === false) return;
    const exists = selection.types.includes(id);
    const nextTypes = exists
      ? selection.types.filter((t) => t !== id)
      : [...selection.types, id];
    onChange({
      ...selection,
      types: nextTypes,
      numberText: id === 'number' && exists ? '' : selection.numberText
    });
  };

  const toggleColor = (id: CandleColorId) => {
    if (candleSettings.colorAvailability[id] === false) return;
    const exists = selection.colors.includes(id);
    const nextColors = exists
      ? selection.colors.filter((c) => c !== id)
      : [...selection.colors, id];
    onChange({
      ...selection,
      colors: nextColors
    });
  };

  return (
    <div className="rounded-2xl border-2 border-[#C8A49F] bg-[#F6EFEA] p-4 sm:p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#4D0E13] text-white flex items-center justify-center shrink-0">
            <Flame className="w-3.5 h-3.5 text-[#C8A49F]" />
          </span>
          <div>
            <h4 className="font-serif font-bold text-sm text-[#2D161A]">
              Customize Your Celebration Candles
            </h4>
            <p className="text-[11px] text-[#735659]">
              Choose candle type(s), short/long lengths, staple or custom colors
            </p>
          </div>
        </div>
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4D0E13] bg-white border border-[#C8A49F] px-2.5 py-1 rounded-lg">
          Quoted Individually
        </span>
      </div>

      {/* Candle Types */}
      <div className="space-y-2">
        <label className="font-semibold text-[#4D0E13] block">
          1. Select Candle Style(s) &amp; Length:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {CANDLE_OPTION_ITEMS.map((opt) => {
            const isAvailable = candleSettings.optionAvailability[opt.id] !== false;
            const isSelected = selection.types.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!isAvailable}
                onClick={() => toggleType(opt.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition flex items-center justify-between gap-2 ${
                  !isAvailable
                    ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-75'
                    : isSelected
                    ? 'border-2 border-[#4D0E13] bg-[#4D0E13] text-white font-bold shadow-2xs'
                    : 'border-[#D8C4AC] bg-white text-[#2D161A] hover:bg-[#EEE4DA]'
                }`}
              >
                <div className="min-w-0">
                  <span className="block text-xs leading-tight">{opt.label}</span>
                  <span
                    className={`block text-[10px] mt-0.5 ${
                      !isAvailable
                        ? 'text-red-600 font-semibold'
                        : isSelected
                        ? 'text-[#E6D2CE]'
                        : 'text-[#735659]'
                    }`}
                  >
                    {!isAvailable ? 'Not available' : opt.group}
                  </span>
                </div>
                {isSelected && isAvailable && (
                  <Check className="w-3.5 h-3.5 text-[#C8A49F] shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {selection.types.includes('number') && (
          <div className="pt-1">
            <label className="text-[11px] font-semibold text-[#4D0E13] block mb-1">
              Which Number(s) Should Be Included?
            </label>
            <input
              type="text"
              value={selection.numberText || ''}
              onChange={(e) => onChange({ ...selection, numberText: e.target.value })}
              placeholder="e.g. 25, 1, 40..."
              className="w-full sm:max-w-xs rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Candle Colors (Staple + Custom Color Input) */}
      <div className="space-y-2 pt-1">
        <label className="font-semibold text-[#4D0E13] block">
          2. Staple Candle Colors (Applies to All Candle Types) or Write a Custom Color:
        </label>
        <div className="flex flex-wrap gap-2">
          {CANDLE_STAPLE_COLORS.map((color) => {
            const isAvailable = candleSettings.colorAvailability[color.id] !== false;
            const isSelected = selection.colors.includes(color.id);
            return (
              <button
                key={color.id}
                type="button"
                disabled={!isAvailable}
                onClick={() => toggleColor(color.id)}
                className={`rounded-xl border px-3 py-2 flex items-center gap-2 transition ${
                  !isAvailable
                    ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-75'
                    : isSelected
                    ? 'border-2 border-[#4D0E13] bg-white text-[#4D0E13] font-bold shadow-2xs'
                    : 'border-[#D8C4AC] bg-white text-[#2D161A] hover:bg-[#EEE4DA]'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-[#D8C4AC] shrink-0"
                  style={{ backgroundColor: color.hex }}
                />
                <span className="text-xs">
                  {color.label}
                  {!isAvailable ? ' (Not available)' : ''}
                </span>
                {isSelected && isAvailable && (
                  <Check className="w-3.5 h-3.5 text-[#4D0E13] shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-1">
          <label className="text-[11px] font-semibold text-[#4D0E13] block mb-1">
            Custom Candle Color (Optional):
          </label>
          <input
            type="text"
            value={selection.customColor || ''}
            onChange={(e) => onChange({ ...selection, customColor: e.target.value })}
            placeholder="Write any custom color(s), e.g. Rose Gold, Champagne, Lilac, Royal Blue..."
            className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A] placeholder-[#9D8580] focus:border-[#4D0E13] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
