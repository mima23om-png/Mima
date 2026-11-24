import React from 'react';

export const CardSkeleton: React.FC = () => {
  return (
    <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 shadow-xs animate-pulse space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-6 w-1/3 bg-[#F4EDE4] rounded-md" />
        <div className="h-5 w-16 bg-[#F4EDE4] rounded-full" />
      </div>
      <div className="h-4 w-2/3 bg-[#F7F2EB] rounded-md" />
      <div className="space-y-2 pt-2">
        <div className="h-3 w-full bg-[#EEE4DA] rounded" />
        <div className="h-3 w-4/5 bg-[#EEE4DA] rounded" />
      </div>
      <div className="pt-4 flex items-center justify-between border-t border-[#F4EDE4]">
        <div className="h-7 w-24 bg-[#EADCCF] rounded-lg" />
        <div className="h-9 w-28 bg-[#D5C2B1] rounded-xl" />
      </div>
    </div>
  );
};

export const OrderTrackSkeleton: React.FC = () => {
  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-pulse">
      {/* Title skeleton */}
      <div className="space-y-2">
        <div className="h-8 w-48 bg-[#EADCCF] rounded-lg" />
        <div className="h-4 w-72 bg-[#F4EDE4] rounded-md" />
      </div>

      {/* Input bar skeleton */}
      <div className="flex gap-2">
        <div className="h-11 flex-1 bg-white border border-[#D8C4AC] rounded-lg" />
        <div className="h-11 w-20 bg-[#D5C2B1] rounded-lg" />
      </div>

      {/* Main Order Card Skeleton */}
      <div className="rounded-xl border border-[#E4D5C5] bg-[#FCFAF7] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-7 w-36 bg-[#EADCCF] rounded-md" />
          <div className="h-6 w-24 bg-[#D5C2B1] rounded-full" />
        </div>
        <div className="h-4 w-52 bg-[#F4EDE4] rounded" />

        {/* 8 Stepper items */}
        <div className="space-y-3 pt-3">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-4 h-4 rounded-full bg-[#EADCCF]" />
              <div
                className="h-3 bg-[#F4EDE4] rounded"
                style={{ width: `${60 + (i * 7) % 35}%` }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Messages Card Skeleton */}
      <div className="rounded-xl border border-[#E4D5C5] bg-[#FCFAF7] p-6 space-y-4">
        <div className="h-6 w-44 bg-[#EADCCF] rounded-md" />
        <div className="space-y-2.5">
          <div className="h-12 w-3/4 bg-[#D8C4AC] rounded-xl mr-auto" />
          <div className="h-12 w-2/3 bg-white border border-[#E4D5C5] rounded-xl ml-auto" />
        </div>
        <div className="flex gap-2 pt-2">
          <div className="h-10 flex-1 bg-white border border-[#D9C4B2] rounded-lg" />
          <div className="h-10 w-20 bg-[#D5C2B1] rounded-lg" />
        </div>
      </div>
    </div>
  );
};

export const CartSkeleton: React.FC = () => {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3 w-48 bg-[#D8C4AC]/60 rounded" />
          <div className="h-9 w-72 bg-[#EADCCF] rounded-xl" />
          <div className="h-4 w-80 bg-[#F4EDE4] rounded" />
        </div>
        <div className="h-9 w-44 bg-[#F4EDE4] border border-[#D8C4AC] rounded-xl" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-24 rounded-2xl bg-[#F6EFEA] border border-[#D8C4AC]/50" />
        <div className="h-24 rounded-2xl bg-white border border-[#D8C4AC]" />
      </div>

      <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 space-y-5">
        {[1, 2].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-5 w-48 bg-[#EADCCF] rounded-md" />
              <div className="h-3 w-3/4 bg-[#F7F2EB] rounded" />
            </div>
            <div className="h-7 w-24 bg-[#EADCCF] rounded-lg" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 h-72 rounded-3xl bg-white border border-[#D8C4AC]" />
        <div className="lg:col-span-5 h-72 rounded-3xl bg-white border border-[#D8C4AC]" />
      </div>
    </div>
  );
};
